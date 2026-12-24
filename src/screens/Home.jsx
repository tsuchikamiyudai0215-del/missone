// ホーム画面(ステップ1・2)
//
// 画面のファイルは「部品を並べるだけ」にする。
// 中身は components/ の各部品ファイルに書く(1人1部品を担当)。
//

import { Link } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import UserIcon from '../components/UserIcon.jsx';
import AccountNumber from '../components/AccountNumber.jsx';
import UserName from '../components/UserName.jsx';
import BalanceCard from '../components/BalanceCard.jsx';
import LogoMark from '../components/LogoMark.jsx';
import RequestNotifications from '../components/RequestNotifications.jsx';
import './Home.css';

export default function Home() {
  const { currentUser } = useUsers();

  return (
    <main className="screen home">
      {/* いちばん後ろに、うっすら出すロゴ */}
      <LogoMark className="home-logo" />

      <header className="home-header">
        <h1>ホーム</h1>
        <Link className="home-settings" to="/settings" aria-label="設定">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M10.3 3.75h3.4l.5 2.6 1.6.9 2.5-.9 1.7 3-2 1.7v1.9l2 1.7-1.7 3-2.5-.9-1.6.9-.5 2.6h-3.4l-.5-2.6-1.6-.9-2.5.9-1.7-3 2-1.7v-1.9l-2-1.7 1.7-3 2.5.9 1.6-.9z" />
          </svg>
        </Link>
      </header>

      {/* ① アイコンと ③ 名前を横に並べる */}
      <div className="home-profile">
        <UserIcon user={currentUser} />
        <UserName user={currentUser} />
      </div>

      <RequestNotifications key={currentUser?.accountNumber} accountNumber={currentUser?.accountNumber} />

      <AccountNumber user={currentUser} />
      <BalanceCard user={currentUser} />
    </main>
  );
}
