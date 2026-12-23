// かざして送金:並べた2つの窓が近づいたら、送る人と受け取る人をつなぐ
//
//   POST /api/tap             … 自分の窓の位置を伝え、今の状態を受け取る(画面が短い間隔でくり返し呼ぶ)
//   POST /api/tap/leave       … かざす画面を離れる
//   POST /api/tap/:id/accept  … 受け取る(ここで初めてお金が動く)
//   POST /api/tap/:id/decline … 受け取らない(お金は動いていないので、つながりを切るだけ)
//
// 位置とつながりは長く残すものではないので、DB には入れずここで覚えておく(サーバーを起動し直すと消える)。
// 本物の NFC ではなく、同じパソコンの画面の上で窓が近いかを見るデモ用の仕組み。

import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { getUsers, transfer, TransferError } from './db.js';

const CONNECT_GAP = 40; // 窓のすき間がこれ以下なら、つながる(ピクセル)
const DISCONNECT_GAP = 160; // つながった後、これより離れたら切れる
const GLOW_GAP = 400; // これより近づくと、向かい合う端が光り始める
const MIN_FACING = 100; // 窓の辺どうしが、これ以上向かい合っていること
const MAX_OVERLAP = 200; // 勢いで重なっても、ここまでは「触れた」とみなす
const STALE_AFTER = 3000; // 位置が届かなくなって、いなくなったとみなすまで(ミリ秒)
const PRESS_WINDOW = 3000; // 「同時に押す」の、ずれてよい時間(ミリ秒)

// 口座番号 → { attempt, role, amount, message, rect, seenAt, pressedAt, wasApart, session }
const people = new Map();

/** 窓 a から見た窓 b の向き(side)と、すき間(gap)。向かい合っていなければ null */
export function getFacing(a, b) {
  const gapX = Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width));
  const gapY = Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height));
  const facingY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  const facingX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  if (facingY >= MIN_FACING && gapX >= -MAX_OVERLAP) {
    return { gap: Math.max(0, gapX), side: b.x > a.x ? 'right' : 'left' };
  }
  if (facingX >= MIN_FACING && gapY >= -MAX_OVERLAP) {
    return { gap: Math.max(0, gapY), side: b.y > a.y ? 'bottom' : 'top' };
  }
  return null;
}

function isTooFar(a, b) {
  const gapX = Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width));
  const gapY = Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height));
  return Math.max(gapX, gapY) > DISCONNECT_GAP;
}

/** つながりを切る。二人とも「相手を探す」に戻る */
function disconnect(session) {
  for (const person of [session.sender, session.receiver]) {
    if (person.session === session) person.session = null;
  }
}

function removePerson(accountNumber) {
  const person = people.get(accountNumber);
  if (!person) return;
  if (person.session?.status === 'connected') disconnect(person.session);
  people.delete(accountNumber);
}

function removeStalePeople(now) {
  for (const [accountNumber, person] of people) {
    if (now - person.seenAt > STALE_AFTER) removePerson(accountNumber);
  }
}

/** つながる相手になれる人(まだ誰ともつながっていない、役割が逆の人) */
function getPartners(person) {
  return [...people.values()].filter((other) => other.role !== person.role && !other.session);
}

function connect(person, partner, manual) {
  const [sender, receiver] = person.role === 'send' ? [person, partner] : [partner, person];
  // 金額とメッセージはここで写しておき、つながった後は変わらないようにする
  const session = {
    id: randomUUID(), status: 'connected', manual, sender, receiver, amount: sender.amount, message: sender.message,
  };
  sender.session = session;
  receiver.session = session;
}

/** 相手を探す。画面に出す { side, gap, notice } を返す */
function findPartner(person, now) {
  const partners = getPartners(person);

  const pressed = (one) => now - one.pressedAt <= PRESS_WINDOW;
  if (pressed(person)) {
    const together = partners.filter(pressed);
    if (together.length === 1) return connect(person, together[0], true);
    if (together.length > 1) return { notice: 'crowded' };
  }

  const facing = partners
    .map((partner) => ({ partner, ...getFacing(person.rect, partner.rect) }))
    .filter((one) => one.gap !== undefined)
    .sort((a, b) => a.gap - b.gap);
  const touching = facing.filter((one) => one.gap <= CONNECT_GAP);
  if (touching.length === 0) {
    if (partners.length > 0) person.wasApart = true;
    const nearest = facing[0];
    return nearest && nearest.gap <= GLOW_GAP
      ? { side: nearest.side, closeness: 1 - (nearest.gap - CONNECT_GAP) / (GLOW_GAP - CONNECT_GAP) }
      : {};
  }
  if (touching.length > 1) return { notice: 'crowded' };

  const { partner, side } = touching[0];
  // 最初から並んでいただけの窓が、勝手につながらないようにする
  if (!person.wasApart && !partner.wasApart) return { side, closeness: 1, notice: 'separate' };
  // 相手から見て、近くに他の人もいるときはつながない
  const rivals = getPartners(partner).filter((other) => getFacing(partner.rect, other.rect)?.gap <= CONNECT_GAP);
  if (rivals.length > 1) return { notice: 'crowded' };
  return connect(person, partner, false);
}

function formatState(person, found = {}) {
  const { session } = person;
  if (!session) return { status: 'searching', side: null, closeness: 0, notice: null, ...found };
  const partner = person === session.sender ? session.receiver : session.sender;
  const { name, icon } = getUsers().find((user) => user.accountNumber === partner.accountNumber);
  return {
    status: session.status,
    id: session.id,
    side: getFacing(person.rect, partner.rect)?.side ?? null,
    partner: { name, icon },
    amount: session.amount,
    message: session.message,
    // 残高などの細かい理由は、送る人にだけ見せる
    error: session.status !== 'failed' ? null
      : person === session.sender ? session.error : '送金できませんでした。相手の画面を確認してもらってください。',
  };
}

function readBody(body) {
  const { attempt, role, amount, message = '', rect } = body ?? {};
  const isRect = rect && ['x', 'y', 'width', 'height'].every((key) => Number.isFinite(rect[key]));
  if (typeof attempt !== 'string' || !/^[a-z0-9-]{1,100}$/.test(attempt) || !['send', 'receive'].includes(role) || !isRect) {
    return null;
  }
  if (role === 'receive') return { attempt, role, rect };
  if (!Number.isSafeInteger(amount) || amount < 1 || typeof message !== 'string' || message.length > 100) return null;
  return { attempt, role, rect, amount, message: message.trim() };
}

export const tapRouter = Router();
tapRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

tapRouter.post('/', (req, res) => {
  const input = readBody(req.body);
  if (!input) return res.status(400).json({ error: '入力内容を確認してください。' });
  const now = Date.now();
  removeStalePeople(now);

  const { accountNumber } = req;
  // attempt は、かざす画面を開くたびに変わる番号。変わったら最初からやり直す
  if (people.get(accountNumber)?.attempt !== input.attempt) {
    removePerson(accountNumber);
    people.set(accountNumber, { accountNumber, wasApart: false, pressedAt: 0, session: null, ...input });
  }
  const person = people.get(accountNumber);
  person.rect = input.rect;
  person.seenAt = now;
  if (req.body.pressed === true) person.pressedAt = now;

  const { session } = person;
  if (session?.status === 'connected' && !session.manual && isTooFar(session.sender.rect, session.receiver.rect)) {
    disconnect(session);
  }
  const found = person.session ? undefined : findPartner(person, now);
  res.json(formatState(person, found));
});

tapRouter.post('/leave', (req, res) => {
  if (people.get(req.accountNumber)?.attempt === req.body?.attempt) removePerson(req.accountNumber);
  res.json({ ok: true });
});

/** つながりの受け取る側の人だけが、受け取る・受け取らないを選べる */
function findReceiver(req, res) {
  const person = people.get(req.accountNumber);
  if (person?.session?.id === req.params.id && person === person.session.receiver) return person;
  res.status(409).json({ error: '相手とのつながりが切れました。もう一度近づけてください。' });
  return null;
}

tapRouter.post('/:id/accept', (req, res) => {
  const person = findReceiver(req, res);
  if (!person) return;
  const { session } = person;
  if (session.status === 'connected') {
    try {
      // つながりの番号を受付番号にするので、2回押しても送金は1回だけ。残高もここで確かめ直す
      transfer({
        requestId: session.id,
        fromAccountNumber: session.sender.accountNumber,
        toAccountNumber: session.receiver.accountNumber,
        amount: session.amount,
        message: session.message,
      });
      session.status = 'completed';
    } catch (error) {
      if (!(error instanceof TransferError)) throw error;
      session.status = 'failed';
      session.error = error.message;
    }
  }
  res.json(formatState(person));
});

tapRouter.post('/:id/decline', (req, res) => {
  const person = findReceiver(req, res);
  if (!person) return;
  if (person.session.status === 'connected') person.session.status = 'declined';
  res.json(formatState(person));
});
