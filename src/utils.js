// どの部品でも使える便利な関数 ⚠️ 共通ファイル(validateAmount はサーバーも使う)

/** 金額を「12,000円」の形にする */
export function formatYen(amount) {
  return `${amount.toLocaleString('ja-JP')}円`;
}

/**
 * 送金金額のチェック。金額のチェックは必ずこの関数を使う。
 *   input   … 入力欄の値(文字列。例: '1000'、'')
 *   balance … 送る人の残高(数値)
 * 返すもの: { amount: 数値に直した金額(だめなときは null), error: エラーの文字(なければ '') }
 */
export function validateAmount(input, balance) {
  // 空のときはエラーを出さない(ボタンを押せないだけ)
  if (input.trim() === '') return { amount: null, error: '' };

  const amount = Number(input);
  if (!Number.isSafeInteger(amount) || amount < 1) {
    return { amount: null, error: '1円以上の整数で入力してください' };
  }
  if (amount > balance) return { amount: null, error: '残高が足りません' };
  return { amount, error: '' };
}
