// どの部品でも使える便利な関数 ⚠️ 共通ファイル(validateAmount はサーバーも使う)

/** 金額を「12,000円」の形にする */
export function formatYen(amount) {
  return `${amount.toLocaleString('ja-JP')}円`;
}

/** 入力金額が1円以上・残高以下の整数かをチェックする(画面・サーバー共通)。 */
export function validateAmount(input, balance) {
  if (input === '') return { amount: null, error: '' };
  if (typeof input !== 'string' || !/^\d+$/.test(input)) {
    return { amount: null, error: '1円以上の整数を入力してください。' };
  }
  const amount = Number(input);
  if (!Number.isSafeInteger(amount) || amount < 1) {
    return { amount: null, error: '1円以上の有効な金額を入力してください。' };
  }
  if (!Number.isSafeInteger(balance) || balance < 0) {
    return { amount: null, error: '残高を確認できません。' };
  }
  if (amount > balance) return { amount: null, error: '残高が不足しています。' };
  return { amount, error: '' };
}
