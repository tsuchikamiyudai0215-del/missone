// どの部品でも使える便利な関数 ⚠️ 共通ファイル

/** 金額を「12,000円」の形にする */
export function formatYen(amount) {
  return `${amount.toLocaleString('ja-JP')}円`;
}

// TODO(ステップ5): 金額のチェックをする関数をここに作る
//   金額のチェックは、各自がバラバラに書かず、この関数だけを使う。
//
//   export function validateAmount(input, balance) { ... }
//
//   受け取るもの:
//     input   … 入力欄の値(文字列。例: '1000'、''、'abc')
//     balance … 送る人の残高(数値)
//   返すもの:
//     { amount: 数値に直した金額(だめなときは null), error: エラーの文字(問題なければ '') }
//   チェックすること(チームで決めた内容に合わせる):
//     - 空のときは、エラーは出さずに amount を null にする(ボタンを押せないだけ)
//     - 1 円以上の整数か
//     - 残高以下か(超えていたら「残高が足りません」)
