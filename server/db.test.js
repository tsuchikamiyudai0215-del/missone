// お金の決まりを確かめるテスト。動かし方: npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// 本物の data.db は使わない。db.js が台帳を開くときだけ、メモリーの中の台帳にすり替える。必ず db.js より先に書く
const MEMORY_DB = `
  import { DatabaseSync as Original } from 'node:sqlite';
  export class DatabaseSync extends Original { constructor() { super(':memory:'); } }
`;
registerHooks({
  resolve(name, context, next) {
    if (name !== 'node:sqlite' || !context.parentURL?.endsWith('/server/db.js')) return next(name, context);
    return { url: `data:text/javascript,${encodeURIComponent(MEMORY_DB)}`, shortCircuit: true };
  },
});

const d = { ...await import('./db.js') };
// 専用の台帳になっていなければ、残高を消す前にここで止まる
if (d.db.location() !== null) throw new Error('本物の data.db につながっています。上の台帳の切り替えを確かめてください。');
// 機能ごとの data.js を、まとめて d. で呼べるようにする
for (const name of ['users', 'transfers', 'requests', 'transferLinks', 'splits', 'history']) Object.assign(d, await import(`./${name}/data.js`));
const { login, requireLogin } = await import('./auth.js');
const { seedPasswords } = await import('./seed.js');

// seed.js にいる架空の4人
const [yamada, sato, suzuki, takahashi] = ['1234567', '2345678', '3456789', '4567890'];

// ---- くり返し使う道具 ----
const user = (number) => d.getUsers().find((u) => u.accountNumber === number);
const balance = (number) => user(number).balance;            // 残高
const available = (number) => user(number).availableBalance; // 取り置き分を引いた残高
const totalBalance = () => d.getUsers().reduce((sum, u) => sum + u.balance, 0);
const transferCount = () => d.db.prepare('SELECT COUNT(*) AS n FROM transfers').get().n;

// 山田さんから佐藤さんへ3,000円。変えたいところだけ渡す
const send = (change = {}) => d.transfer({
  requestId: 'r1', fromAccountNumber: yamada, toAccountNumber: sato, amount: 3000, message: '', ...change,
});
// 請求・送金リンク・割り勘は、どれも山田さんが作る
const createRequest = () =>
  d.createPaymentRequest({ amount: 500, message: '', requesterAccountNumber: yamada }).paymentRequestId;
const payRequest = (id, payer) => d.payPaymentRequest({ paymentRequestId: id, payerAccountNumber: payer });
const createLink = (amount) =>
  d.createTransferLink({ creationId: crypto.randomUUID(), fromAccountNumber: yamada, amount }).transferLinkId;
const receiveLink = (id, receiver) => d.receiveTransferLink({ transferLinkId: id, accountNumber: receiver });
const createSplit = (totalAmount, peopleCount) =>
  d.createSplit({ name: '忘年会', totalAmount, peopleCount, organizerAccountNumber: yamada });
const paySplit = (id, payer) => d.paySplit({ splitId: id, payerAccountNumber: payer });

// 請求を「何時間前に作ったこと」にする。本当に72時間待たなくて済む。id を渡すと、その1件だけ
const makeOld = (hours, id = null) => d.db.prepare('UPDATE paymentRequests SET createdAt = ? WHERE paymentRequestId = COALESCE(?, paymentRequestId)')
  .run(new Date(Date.now() - hours * 60 * 60 * 1000).toISOString(), id);

// どのテストも、最初の状態から始める
beforeEach(() => d.resetData());

// ---- 送金 ----
test('1. ふつうに送る', () => {
  const before = { yamada: balance(yamada), sato: balance(sato), total: totalBalance() };
  send();
  assert.equal(balance(yamada), before.yamada - 3000);
  assert.equal(balance(sato), before.sato + 3000);
  assert.equal(totalBalance(), before.total);
  assert.equal(transferCount(), 1);
});

test('2. 二重に頼む', () => {
  const before = balance(yamada);
  send({ requestId: 'r1' });
  send({ requestId: 'r1' });
  assert.equal(balance(yamada), before - 3000);
  assert.equal(transferCount(), 1);
});

test('3. 残高ぎりぎり', () => {
  const all = balance(yamada);
  assert.throws(() => send({ amount: all + 1 }), /残高が不足/);
  assert.equal(balance(yamada), all);
  send({ amount: all });
  assert.equal(balance(yamada), 0);
});

test('4. おかしな金額と相手', () => {
  assert.throws(() => send({ amount: 0 }), d.TransferError);
  assert.throws(() => send({ amount: -1 }), d.TransferError);
  assert.throws(() => send({ amount: 1.5 }), d.TransferError);
  assert.throws(() => send({ toAccountNumber: yamada }), d.TransferError);
  assert.equal(transferCount(), 0);
});

test('5. 途中で失敗', () => {
  const before = [balance(yamada), balance(sato)];
  // 記録を足すところで、わざと失敗させる
  d.db.exec("CREATE TRIGGER boom BEFORE INSERT ON transfers BEGIN SELECT RAISE(ABORT, 'stop'); END");
  try {
    assert.throws(() => send(), /stop/);
  } finally {
    d.db.exec('DROP TRIGGER IF EXISTS boom');
  }
  assert.deepEqual([balance(yamada), balance(sato)], before);
});

// ---- 請求 ----
test('6. 2人が払う', () => {
  const id = createRequest();
  const before = balance(yamada);
  payRequest(id, sato);
  assert.throws(() => payRequest(id, suzuki), /支払い済み/);
  assert.equal(balance(yamada), before + 500);
});

test('7. 自分で払う', () => {
  const id = createRequest();
  assert.throws(() => payRequest(id, yamada), /自分の請求/);
});

test('8. 期限の境目', () => {
  const inTime = createRequest();
  makeOld(71);
  payRequest(inTime, sato); // 71時間は払える
  const late = createRequest();
  makeOld(72);
  assert.throws(() => payRequest(late, sato), /期限切れ/);
});

test('9. 知らせの境目', () => {
  const id = createRequest();
  const kindsAt = (hours) => {
    makeOld(hours);
    return d.getRequestNotices(yamada).map((notice) => notice.kind);
  };
  assert.deepEqual(kindsAt(47), []);
  assert.deepEqual(kindsAt(48), ['reminder']); // まだ払われていない
  assert.deepEqual(kindsAt(71), ['reminder']); // 期限切れの直前
  assert.deepEqual(kindsAt(72), ['expired']); // 期限切れ
  makeOld(71);
  payRequest(id, sato);
  assert.deepEqual(kindsAt(48), []); // 払われたら、もう知らせない
  assert.deepEqual(kindsAt(72), []);
});

test('10. 再発行を2回押す', () => {
  const old = createRequest();
  makeOld(72);
  const reissue = () => d.reissuePaymentRequest({ paymentRequestId: old, requesterAccountNumber: yamada });
  const first = reissue();
  const second = reissue();
  assert.equal(first.paymentRequestId, second.paymentRequestId);
  assert.notEqual(first.paymentRequestId, old);
  assert.equal(first.amount, 500);
});

// ---- 送金リンク ----
test('11. 作って取り消す', () => {
  const before = { balance: balance(yamada), available: available(yamada) };
  const id = createLink(3000);
  assert.equal(balance(yamada), before.balance); // 残高はまだ減らない
  assert.equal(available(yamada), before.available - 3000);
  d.cancelTransferLink({ transferLinkId: id, accountNumber: yamada });
  assert.equal(available(yamada), before.available);
});

test('12. 取り置き中に使う', () => {
  createLink(balance(yamada));
  assert.throws(() => send({ amount: 1 }), /残高が不足/);
});

test('13. 2人が受け取る', () => {
  const id = createLink(3000);
  const before = balance(sato);
  assert.throws(() => receiveLink(id, yamada), /自分で作成/);
  receiveLink(id, sato);
  assert.throws(() => receiveLink(id, suzuki), /受け取り済み/);
  assert.equal(balance(sato), before + 3000);
});

// ---- 割り勘 ----
test('14. 割り切れない金額', () => {
  const split = createSplit(10000, 3);
  assert.equal(split.amountPerPerson, 3333);
  assert.equal(split.slotCount, 2); // 作った人のほかに、払う人は2人
  assert.equal(split.organizerAmount, 3334); // 余りの1円は作った人
});

test('15. 枠より多く払う', () => {
  const { splitId } = createSplit(3000, 3);
  const before = balance(sato);
  paySplit(splitId, sato);
  paySplit(splitId, sato); // 2回押しても
  assert.equal(balance(sato), before - 1000); // 1回分だけ
  paySplit(splitId, suzuki); // ここで枠が埋まる
  assert.throws(() => paySplit(splitId, takahashi), /全員支払い済み/);
});

test('16. 誰が払ったか', () => {
  const { splitId } = createSplit(3000, 3);
  paySplit(splitId, sato);
  assert.equal(d.getSplit(splitId, yamada).payments.length, 1); // 作った人には見える
  assert.equal(d.getSplit(splitId, suzuki).payments, undefined); // ほかの人には返さない
});

// ---- 履歴、知らせ、ログイン ----
test('17. 割り勘の履歴', () => {
  const { splitId } = createSplit(3000, 3);
  paySplit(splitId, sato);
  paySplit(splitId, suzuki);
  const history = d.getTransactionHistory(yamada);
  assert.equal(history.length, 1);
  assert.equal(history[0].statusLabel, '集金完了');
});

test('18. 新しい知らせだけ', () => {
  send({ requestId: 'r1', amount: 3000 });
  const { latestId } = d.getReceived(sato, null); // ここまでは知らせた
  send({ requestId: 'r2', amount: 700 });
  const amounts = d.getReceived(sato, latestId).items.map((item) => item.amount);
  assert.deepEqual(amounts, [700]);
});

test('19. なりすまし', () => {
  // サーバーに頼んだつもりで、本人確認の係 requireLogin を直接呼ぶ
  const ask = (headers, body) => {
    const result = { status: 200, passed: false };
    const res = { status(code) { result.status = code; return this; }, json() {} };
    requireLogin({ headers, body, query: {} }, res, () => { result.passed = true; });
    return result;
  };
  const { token } = login(yamada, seedPasswords[yamada]);
  const headers = { authorization: `Bearer ${token}` };
  assert.equal(ask({}, {}).status, 401); // 合鍵なし
  assert.equal(ask(headers, { fromAccountNumber: sato }).status, 403); // 他人の番号
  assert.equal(ask(headers, { fromAccountNumber: yamada }).passed, true); // 本人は通る
});

test('20. 続けて間違える', () => {
  const correct = seedPasswords[suzuki];
  const wrong = correct === '0000' ? '1111' : '0000';
  for (let i = 0; i < 5; i += 1) assert.ok(login(suzuki, wrong).error);
  assert.equal(login(suzuki, correct).status, 429); // 正しくても、1分ほど入れない
});

// ---- 請求の知らせがたまったとき ----
// 未入金3件と期限切れ2件をためて、それぞれの請求の番号を返す
const pileUp = () => {
  const make = (count, hours) => Array.from({ length: count }, () => {
    const id = createRequest();
    makeOld(hours, id);
    return id;
  });
  return { reminders: make(3, 48), expired: make(2, 72) };
};
const noticeCount = (options) => {
  const kinds = d.getRequestNotices(yamada, options).map((notice) => notice.kind);
  const count = (kind) => kinds.filter((k) => k === kind).length;
  return { reminder: count('reminder'), expired: count('expired') };
};
const markSeen = (id, kind, hide = false) =>
  d.markNoticeSeen({ paymentRequestId: id, requesterAccountNumber: yamada, kind, hide });

test('21. たまった知らせの件数', () => {
  pileUp();
  createRequest(); // 作ったばかりの請求は数えない
  assert.deepEqual(noticeCount(), { reminder: 3, expired: 2 });
  assert.deepEqual(d.getRequestNotices(sato), []); // ほかの人には出ない
});

test('22. 1件だけ片付ける', () => {
  const { reminders, expired } = pileUp();
  const all = { includeSeen: true }; // ホームの帯に出る分
  payRequest(reminders[0], sato); // 払われた
  assert.deepEqual(noticeCount(all), { reminder: 2, expired: 2 });
  markSeen(reminders[1], 'reminder', true); // 「次回から表示しない」を押した
  assert.deepEqual(noticeCount(all), { reminder: 1, expired: 2 });
  d.reissuePaymentRequest({ paymentRequestId: expired[0], requesterAccountNumber: yamada }); // 再発行した
  assert.deepEqual(noticeCount(all), { reminder: 1, expired: 1 });
});

test('23. 見た知らせ', () => {
  const { reminders } = pileUp();
  for (const id of reminders) markSeen(id, 'reminder');
  assert.deepEqual(noticeCount(), { reminder: 0, expired: 2 }); // ポップアップにはもう出ない
  assert.deepEqual(noticeCount({ includeSeen: true }), { reminder: 3, expired: 2 }); // ホームの帯には残る
  makeOld(72, reminders[0]);
  assert.deepEqual(noticeCount(), { reminder: 0, expired: 3 }); // 期限が切れたら、もう一度知らせる
});
