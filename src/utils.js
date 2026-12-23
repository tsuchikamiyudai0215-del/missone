// どの部品でも使える便利な関数 ⚠️ 共通ファイル(validateAmount はサーバーも使う)

/** 金額を「12,000円」の形にする */
export function formatYen(amount) {
  return `${amount.toLocaleString('ja-JP')}円`;
}

/** 1回の送金・請求で扱える金額の上限(割り勘は合計金額の上限) */
export const MAX_AMOUNT = 1000000;

/** 割り勘に入れられる人数(作る人を含む) */
export const SPLIT_MIN_PEOPLE = 2;
export const SPLIT_MAX_PEOPLE = 50;

/**
 * 割り勘の1人分を計算する(画面・サーバー共通)。端数は切り捨て、余りは作った人が持つ。
 * 計算できないときは null を返す。
 */
export function calculateSplit(totalAmount, peopleCount) {
  if (!Number.isSafeInteger(totalAmount) || !Number.isSafeInteger(peopleCount)) return null;
  if (peopleCount < SPLIT_MIN_PEOPLE || peopleCount > SPLIT_MAX_PEOPLE || totalAmount < peopleCount) return null;
  const slotCount = peopleCount - 1; // 作った人の分を除いた、払ってもらう人数
  const amountPerPerson = Math.floor(totalAmount / peopleCount);
  return { slotCount, amountPerPerson, organizerAmount: totalAmount - amountPerPerson * slotCount };
}

/** 入力金額が1円以上・上限以下・残高以下の整数かをチェックする(画面・サーバー共通)。 */
export function validateAmount(input, balance) {
  if (input === '') return { amount: null, error: '' };
  if (typeof input !== 'string' || !/^\d+$/.test(input)) {
    return { amount: null, error: '1円以上の整数を入力してください。' };
  }
  const amount = Number(input);
  if (!Number.isSafeInteger(amount) || amount < 1) {
    return { amount: null, error: '1円以上の有効な金額を入力してください。' };
  }
  if (amount > MAX_AMOUNT) return { amount: null, error: `1回の上限は${formatYen(MAX_AMOUNT)}です。` };
  if (!Number.isSafeInteger(balance) || balance < 0) {
    return { amount: null, error: '残高を確認できません。' };
  }
  if (amount > balance) return { amount: null, error: '残高が不足しています。' };
  return { amount, error: '' };
}
