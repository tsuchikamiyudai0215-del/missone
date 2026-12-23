// 画面の切り替え(ルーティング)
//
// URL ごとに、どの画面を表示するかを決める。
//   /                   → ホーム
//   /recipients         → 送金宛先一覧
//   /transfer/u2        → 送金画面(u2 は宛先のユーザ ID)
//   /complete           → 送金完了
//   /transfer-link      → 送金リンク作成
//   /transfer-link/番号 → 送金リンクの共有・確認
//   /receive/番号       → 送金リンクから受け取る
//   /tap                → かざして送る(受け取る側は、どの画面でもよい)
//   /request            → 請求を作る
//   /request/番号       → できた請求リンクの表示
//   /pay/番号           → 請求リンクを開いた人の支払い画面
//   /pay/番号/complete  → 支払い完了
//   /pay/番号/expired   → リンク無効(72時間を過ぎたとき)
//   /request-history    → 請求の履歴
//   /request-status/番号 → 請求 1 件の支払い状況
//   /split              → 割り勘を作る
//   /split/番号         → 割り勘のリンク(作った人にはリンクの表示、他の人には支払い画面)
//   /split/番号/status  → 割り勘の支払い状況(作った人だけ)
//   /settings           → 設定
//
// 画面を移動するときは、部品の中で useNavigate() を使う。
//   const navigate = useNavigate();
//   navigate('/transfer/u2');
//
// ⚠️ 全員が使う共通ファイル。新しい画面を足すときは、チームに一言伝えてから
//    <Route> を 1 行追加する。

import { Routes, Route, Navigate } from 'react-router';
import BottomTabs from './components/BottomTabs.jsx';
import ReceivedNotice from './components/ReceivedNotice.jsx';
import Home from './screens/Home.jsx';
import Recipients from './screens/Recipients.jsx';
import Transfer from './screens/Transfer.jsx';
import Complete from './screens/Complete.jsx';
import TransferLinkCreate from './screens/TransferLinkCreate.jsx';
import TransferLinkDetails from './screens/TransferLinkDetails.jsx';
import RequestCreate from './screens/RequestCreate.jsx';
import RequestLink from './screens/RequestLink.jsx';
import Pay from './screens/Pay.jsx';
import PayComplete from './screens/PayComplete.jsx';
import PayExpired from './screens/PayExpired.jsx';
import RequestHistory from './screens/RequestHistory.jsx';
import RequestStatus from './screens/RequestStatus.jsx';
import SplitCreate from './screens/SplitCreate.jsx';
import Split from './screens/Split.jsx';
import SplitStatus from './screens/SplitStatus.jsx';
import Tap from './screens/Tap.jsx';
import TapReceiver from './screens/TapReceiver.jsx';
import Settings from './screens/Settings.jsx';

export default function App() {
  return (
    <>
    {/* どの画面を開いていても、かざして受け取れるようにする */}
    <TapReceiver />
    {/* お金が届いたことを、どの画面でも知らせる */}
    <ReceivedNotice />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/recipients" element={<Recipients />} />
      <Route path="/transfer/:userId" element={<Transfer />} />
      <Route path="/complete" element={<Complete />} />
      <Route path="/transfer-link" element={<TransferLinkCreate />} />
      <Route path="/transfer-link/:transferLinkId" element={<TransferLinkDetails />} />
      <Route path="/receive/:transferLinkId" element={<TransferLinkDetails receive />} />
      <Route path="/request" element={<RequestCreate />} />
      <Route path="/request/:requestId" element={<RequestLink />} />
      <Route path="/pay/:requestId" element={<Pay />} />
      <Route path="/pay/:requestId/complete" element={<PayComplete />} />
      <Route path="/pay/:requestId/expired" element={<PayExpired />} />
      <Route path="/request-history" element={<RequestHistory />} />
      <Route path="/tap" element={<Tap />} />
      <Route path="/split" element={<SplitCreate />} />
      <Route path="/split/:splitId" element={<Split />} />
      <Route path="/split/:splitId/status" element={<SplitStatus />} />
      <Route path="/request-status/:requestId" element={<RequestStatus />} />
      <Route path="/settings" element={<Settings />} />
      {/* 知らない URL はホームに戻す */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    {/* どの画面でも下に出るタブ */}
    <BottomTabs />
    </>
  );
}
