// 別の画面へ移動するボタン
//
// 使い方: <PageButton to="/request">請求する</PageButton>
//         <PageButton to="/" secondary>ホームに戻る</PageButton>  … 目立たせない見た目
// お金を動かすなど、移動の前に処理があるボタンには使わない。

import { useNavigate } from 'react-router';
import './PageButton.css';

export default function PageButton({ to, secondary = false, children }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      className={secondary ? 'page-button page-button-secondary' : 'page-button'}
      onClick={() => navigate(to)}
    >
      {children}
    </button>
  );
}
