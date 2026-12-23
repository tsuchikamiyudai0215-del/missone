// 割り勘リンクの表示とコピー(作った人だけに見せる)
import { useState } from 'react';
import { getSplitLink, getSplitShareText } from '../store/splits.js';
import './SplitLinkCard.css';

export default function SplitLinkCard({ split }) {
  const [copyStatus, setCopyStatus] = useState('');
  const link = getSplitLink(split.splitId);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(getSplitShareText(split));
      setCopyStatus('メッセージとリンクをコピーしました。');
    } catch {
      setCopyStatus('自動コピーできませんでした。上のリンクを長押し(右クリック)してコピーしてください。');
    }
  }

  return (
    <section className="split-link-card">
      <h2>共有用リンク</h2>
      <a className="split-link-card-url" href={link}>{link}</a>
      <button type="button" onClick={handleCopy}>リンクをコピー</button>
      {copyStatus && <p role="status">{copyStatus}</p>}
    </section>
  );
}
