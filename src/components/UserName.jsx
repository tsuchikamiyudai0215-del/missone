
import './UserName.css';

// ③ ユーザ名(ステップ1)
//
// 使い方: <UserName user={currentUser} />
//
// TODO(ステップ1): user.name を表示する
//   - 見た目は UserName.css を作って書く(BalanceCard を参考に。色や余白は style.css の共通の変数を使う)

import Todo from './Todo.jsx';

export default function UserName({ user }) {
  return (
    <div className="user-name-card">
      <div className="user-icon">
        👤
      </div>

      <div className="user-info">
        <span className="user-label">USER NAME</span>
        <span className="user-name-text">
          {user?.name || 'ユーザー名未設定'}
        </span>
      </div>
    </div>
  );
}
