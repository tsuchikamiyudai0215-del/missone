// リンク無効の画面(ステップ10) URL: /pay/請求の番号/expired
//
// 期限(72時間)を過ぎた請求リンクを開くと、支払い画面(Pay.jsx)からここへ移動する。
// TODO(画面の担当): 見た目を整える

import { Link } from 'react-router';

export default function PayExpired() {
  return (
    <main className="screen pay-expired">
      <h1>この請求リンクは無効です</h1>
      <p>支払いの期限(発行から72時間)が過ぎました。請求した人に、新しいリンクを送ってもらってください。</p>
      <Link to="/">ホームに戻る</Link>
    </main>
  );
}
