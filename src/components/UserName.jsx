import './UserName.css';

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
