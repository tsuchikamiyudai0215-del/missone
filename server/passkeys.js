// 顔・指紋でのログイン(パスキー。Windows Hello など)
//
// 顔や指紋のデータは、パソコンの外に出ない。ここに届くのは「本人を確認した」という署名だけで、
// サーバーは登録のときに受け取った公開鍵で、その署名が本物かを確かめる。
// 確かめる計算は自作せず、@simplewebauthn/server に任せる。
//
// 使えるのは、登録したパソコンの http://localhost:5173 だけ(他の場所で使うには HTTPS が必要)。

import { createHash, randomUUID } from 'node:crypto';
import { Router } from 'express';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import { checkPassword, createSession } from './auth.js';
import { db } from './db.js';

const RP_ID = 'localhost';
const ORIGIN = 'http://localhost:5173';
const CHALLENGE_MS = 2 * 60 * 1000;

db.exec(`
  CREATE TABLE IF NOT EXISTS passkeys (
    credentialId  TEXT PRIMARY KEY NOT NULL,  -- パスキーの番号
    accountNumber TEXT NOT NULL,              -- 口座番号
    publicKey     BLOB NOT NULL,              -- 公開鍵(これだけではログインできない)
    counter       INTEGER NOT NULL,           -- 使った回数(複製に気づくため)
    createdAt     TEXT NOT NULL               -- 登録した日時
  );
`);

const findByAccount = db.prepare('SELECT credentialId FROM passkeys WHERE accountNumber = ?');
const deleteByAccount = db.prepare('DELETE FROM passkeys WHERE accountNumber = ?');
const findById = db.prepare('SELECT * FROM passkeys WHERE credentialId = ?');

// 1回だけ使える問題文(challenge)。同じ署名の使い回しを防ぐ
const challenges = new Map();

function saveChallenge(challenge, accountNumber = null) {
  for (const [id, item] of challenges) if (item.expiresAt <= Date.now()) challenges.delete(id);
  const challengeId = randomUUID();
  challenges.set(challengeId, { challenge, accountNumber, expiresAt: Date.now() + CHALLENGE_MS });
  return challengeId;
}

function takeChallenge(challengeId, accountNumber = null) {
  const item = challenges.get(challengeId);
  challenges.delete(challengeId);
  return item && item.expiresAt > Date.now() && item.accountNumber === accountNumber ? item.challenge : null;
}

const EXPIRED = { error: '時間が切れました。もう一度お試しください。' };

// --- ログインする前に使う -------------------------------------------------

export const passkeyLoginRouter = Router();

// POST /api/passkeys/login-options … 本人確認の問題文を渡す
passkeyLoginRouter.post('/login-options', async (req, res) => {
  const options = await generateAuthenticationOptions({ rpID: RP_ID, userVerification: 'required' });
  res.json({ challengeId: saveChallenge(options.challenge), options });
});

// POST /api/passkeys/login { challengeId, response } → { token }
passkeyLoginRouter.post('/login', async (req, res) => {
  const { challengeId, response } = req.body ?? {};
  const expectedChallenge = takeChallenge(challengeId);
  if (!expectedChallenge) return res.status(400).json(EXPIRED);
  const passkey = typeof response?.id === 'string' ? findById.get(response.id) : undefined;
  if (!passkey) {
    return res.status(401).json({ error: 'この顔・指紋の登録が見つかりません。パスワードでログインして、登録し直してください。' });
  }
  const result = await verifyAuthenticationResponse({
    response,
    expectedChallenge,
    expectedOrigin: ORIGIN,
    expectedRPID: RP_ID,
    credential: { id: passkey.credentialId, publicKey: new Uint8Array(passkey.publicKey), counter: passkey.counter },
    requireUserVerification: true,
  }).catch(() => null);
  if (!result?.verified) return res.status(401).json({ error: '本人を確認できませんでした。' });

  db.prepare('UPDATE passkeys SET counter = ? WHERE credentialId = ?')
    .run(result.authenticationInfo.newCounter, passkey.credentialId);
  res.set('Cache-Control', 'no-store').json({ token: createSession(passkey.accountNumber) });
});

// --- ログインした後に使う(requireLogin の後に置く) -----------------------

export const passkeyRouter = Router();

// GET /api/passkeys … 自分が登録済みか
passkeyRouter.get('/', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ registered: Boolean(findByAccount.get(req.accountNumber)) });
});

// 登録・変更・解除の前に、今のパスワードを確かめる。ログインしたままの窓を、他の人に触られたときのため
function requirePassword(req, res, next) {
  const password = req.body?.password;
  if (typeof password !== 'string' || !/^\d{4}$/.test(password)) {
    return res.status(400).json({ error: 'パスワードは4桁の数字で入力してください。' });
  }
  const failed = checkPassword(req.accountNumber, password);
  if (failed) return res.status(failed.status === 401 ? 403 : failed.status).json({ error: failed.error });
  next();
}

// POST /api/passkeys/register-options { password } … 登録・変更を始める
passkeyRouter.post('/register-options', requirePassword, async (req, res) => {
  const { name } = db.prepare('SELECT name FROM users WHERE accountNumber = ?').get(req.accountNumber);
  const options = await generateRegistrationOptions({
    rpName: 'missone',
    rpID: RP_ID,
    userID: new Uint8Array(createHash('sha256').update(`missone:${req.accountNumber}`).digest()),
    userName: name, // Windows Hello で人を選ぶときに出る名前
    userDisplayName: name,
    authenticatorSelection: {
      authenticatorAttachment: 'platform', // USB の鍵ではなく、このパソコンの Windows Hello を使う
      residentKey: 'required', // 口座番号を入れずにログインできるようにする
      userVerification: 'required', // 顔・指紋・PIN の確認を必ず行う
    },
  });
  res.json({ challengeId: saveChallenge(options.challenge, req.accountNumber), options });
});

// POST /api/passkeys/register { challengeId, response } … 公開鍵を保存する。前の登録があれば置きかえる
// (challengeId は、上でパスワードを確かめた人にしか渡らない)
passkeyRouter.post('/register', async (req, res) => {
  const { challengeId, response } = req.body ?? {};
  const expectedChallenge = takeChallenge(challengeId, req.accountNumber);
  if (!expectedChallenge) return res.status(400).json(EXPIRED);
  const result = await verifyRegistrationResponse({
    response,
    expectedChallenge,
    expectedOrigin: ORIGIN,
    expectedRPID: RP_ID,
    requireUserVerification: true,
  }).catch(() => null);
  if (!result?.verified) return res.status(400).json({ error: '登録できませんでした。もう一度お試しください。' });

  const { id, publicKey, counter } = result.registrationInfo.credential;
  if (findById.get(id)) return res.status(409).json({ error: 'すでに登録されています。' });
  deleteByAccount.run(req.accountNumber);
  db.prepare('INSERT INTO passkeys (credentialId, accountNumber, publicKey, counter, createdAt) VALUES (?, ?, ?, ?, ?)')
    .run(id, req.accountNumber, publicKey, counter, new Date().toISOString());
  res.status(201).json({ registered: true });
});

// POST /api/passkeys/unregister { password } … 自分の登録を消す。前の顔・指紋では、もうログインできなくなる
passkeyRouter.post('/unregister', requirePassword, (req, res) => {
  deleteByAccount.run(req.accountNumber);
  res.json({ registered: false });
});
