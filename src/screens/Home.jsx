// ホーム画面(ステップ1・2)
//
// 画面のファイルは「部品を並べるだけ」にする。
// 中身は components/ の各部品ファイルに書く(1人1部品を担当)。
//

import { useUsers } from '../store/UsersContext.jsx';
import UserIcon from '../components/UserIcon.jsx';
import AccountNumber from '../components/AccountNumber.jsx';
import UserName from '../components/UserName.jsx';
import BalanceCard from '../components/BalanceCard.jsx';
import RecipientNavigationButton from '../components/RecipientNavigationButton.jsx';
import RequestNavigationButton from '../components/RequestNavigationButton.jsx';
import RequestHistoryButton from '../components/RequestHistoryButton.jsx';
import PasskeyRegister from '../components/PasskeyRegister.jsx';
import './Home.css';

export default function Home() {
  const { currentUser, logout } = useUsers();

  return (
    <main className="screen home">
      <h1>ホーム</h1>

      {/* ① アイコンと ③ 名前を横に並べる */}
      <div className="home-profile">
        <UserIcon user={currentUser} />
        <UserName user={currentUser} />
      </div>

      <AccountNumber user={currentUser} />
      <BalanceCard user={currentUser} />
      <RecipientNavigationButton />
      <RequestNavigationButton />
      <RequestHistoryButton />
      <PasskeyRegister />
      <button type="button" className="home-logout" onClick={logout}>ログアウト</button>
    </main>
  );
}
