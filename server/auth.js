// ログイン
//
// パスワードが合っていたら「合鍵」(トークン)を作って画面に渡す。
// 画面は毎回その合鍵を付けて送ってくるので、誰の操作かをサーバーが判断できる。
// 合鍵は窓ごとに覚えるので(src/store/session.js)、窓を並べると別の人になれる。
//
// - パスワードと合鍵は、元に戻せない形に変えてから保存する。DB を見られても使えないようにするため
// - 続けて間違えると、しばらくログインできなくなる

import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db } from './db.js';
import { seedPasswords } from './seed.js';

const SESSION_MS = 12 * 60 * 60 * 1000; // 合鍵の期限(12時間)
const MAX_FAILURES = 5; // 続けて間違えられる回数。4桁は総当たりされやすいので制限する
const LOCK_MS = 60 * 1000;

db.exec(`
  DROP TABLE IF EXISTS credentials; -- 前の形(pinHash)の表。下の passwords に置きかえた
  CREATE TABLE IF NOT EXISTS passwords (
    accountNumber TEXT PRIMARY KEY NOT NULL,  -- 口座番号
    salt          TEXT NOT NULL,              -- 人ごとに違う、変換用の文字
    passwordHash  TEXT NOT NULL               -- 変換したパスワード
  );
  CREATE TABLE IF NOT EXISTS sessions (
    tokenHash     TEXT PRIMARY KEY NOT NULL,  -- 変換した合鍵
    accountNumber TEXT NOT NULL,              -- 口座番号
    expiresAt     INTEGER NOT NULL            -- 期限
  );
`);

const hashPassword = (password, salt) => scryptSync(password, salt, 32);
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

/** パスワードをダミーデータ(seed.js の seedPasswords)に戻す */
export function resetCredentials() {
  db.exec('DELETE FROM passwords');
  addMissingCredentials();
}

function addMissingCredentials() {
  const exists = db.prepare('SELECT 1 FROM passwords WHERE accountNumber = ?');
  const insert = db.prepare('INSERT INTO passwords (accountNumber, salt, passwordHash) VALUES (?, ?, ?)');
  for (const [accountNumber, password] of Object.entries(seedPasswords)) {
    if (exists.get(accountNumber)) continue;
    const salt = randomBytes(16).toString('hex');
    insert.run(accountNumber, salt, hashPassword(password, salt).toString('hex'));
  }
}
addMissingCredentials();

// 口座番号ごとの、続けて間違えた回数(サーバーを止めると 0 に戻る)
const failures = new Map();

/** パスワードを確かめる。合っていれば null、だめなら { error, status } を返す(間違えた回数はログインと合わせて数える) */
export function checkPassword(accountNumber, password) {
  const failed = failures.get(accountNumber);
  if (failed?.lockedUntil > Date.now()) {
    return { status: 429, error: '間違いが続いたため、1分ほど待ってからもう一度お試しください。' };
  }
  const row = db.prepare('SELECT * FROM passwords WHERE accountNumber = ?').get(accountNumber);
  // 口座番号がないときも同じ計算と同じ返事をする(どの口座番号があるかを探られないようにする)
  const hash = hashPassword(password, row?.salt ?? 'no-such-account');
  const ok = row && timingSafeEqual(hash, Buffer.from(row.passwordHash, 'hex'));
  if (!ok) {
    const count = (failed?.lockedUntil ? 0 : failed?.count ?? 0) + 1;
    failures.set(accountNumber, { count, lockedUntil: count >= MAX_FAILURES ? Date.now() + LOCK_MS : 0 });
    return { status: 401, error: 'パスワードが違います。' };
  }
  failures.delete(accountNumber);
  return null;
}

/** パスワードを確かめて、合鍵を返す。だめなら { error, status } を返す */
export function login(accountNumber, password) {
  const failed = checkPassword(accountNumber, password);
  // どちらが違うかは教えない(どの口座番号があるかを探られないようにする)
  if (failed?.status === 401) return { status: 401, error: '口座番号またはパスワードが違います。' };
  return failed ?? { token: createSession(accountNumber) };
}

/** 本人だと確かめた後に呼ぶ。新しい合鍵を作って返す */
export function createSession(accountNumber) {
  const token = randomBytes(32).toString('base64url');
  db.prepare('DELETE FROM sessions WHERE expiresAt <= ?').run(Date.now());
  db.prepare('INSERT INTO sessions (tokenHash, accountNumber, expiresAt) VALUES (?, ?, ?)')
    .run(hashToken(token), accountNumber, Date.now() + SESSION_MS);
  return token;
}

function readToken(req) {
  return req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
}

export function logout(req) {
  const token = readToken(req);
  if (token) db.prepare('DELETE FROM sessions WHERE tokenHash = ?').run(hashToken(token));
}

// 画面が「自分」として送ってくる口座番号の名前
const SELF_KEYS = ['fromAccountNumber', 'requesterAccountNumber', 'payerAccountNumber'];

/** ログインしていなければ断る。していれば req.accountNumber に本人の口座番号を入れる */
export function requireLogin(req, res, next) {
  const token = readToken(req);
  const session = token && db.prepare('SELECT accountNumber FROM sessions WHERE tokenHash = ? AND expiresAt > ?')
    .get(hashToken(token), Date.now());
  if (!session) return res.status(401).json({ error: 'ログインしてください。' });

  // 他人の口座番号を送ってきたら断る(なりすましを防ぐ)
  const claimed = SELF_KEYS.flatMap((key) => [req.body?.[key], req.query?.[key]]).filter((value) => value !== undefined);
  if (claimed.some((value) => value !== session.accountNumber)) {
    return res.status(403).json({ error: 'ログイン中の人と違うため、処理できません。画面を開き直してください。' });
  }
  req.accountNumber = session.accountNumber;
  next();
}
