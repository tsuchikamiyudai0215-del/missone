// ③ ユーザ名(ステップ1)
//
// 使い方: <UserName user={currentUser} />
// ホーム画面では、① アイコン(UserIcon)の横に並べている(Home.jsx)。

import './UserName.css';

export default function UserName({ user }) {
  return (
    <div className="user-name">
      <span className="user-name-label">USER NAME</span>
      <span className="user-name-text">{user?.name || 'ユーザー名未設定'}</span>
    </div>
  );
}
