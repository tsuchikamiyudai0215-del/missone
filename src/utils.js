// どの画面でも使える便利な関数

/** 金額を「12,000円」の形にする */
export function formatYen(amount) {
  return `${amount.toLocaleString('ja-JP')}円`;
}

/**
 * innerHTML に文字を埋め込むときに使う。
 * 名前やメッセージに < や > が入っていても、画面が壊れないようにする。
 *   例: app.innerHTML = `<p>${escapeHtml(user.name)}</p>`;
 */
export function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
