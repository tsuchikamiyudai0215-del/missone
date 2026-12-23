// 送金宛先の一覧(ステップ3・4)
//
// 使い方: <RecipientList users={recipients} onSelect={handleSelect} />

import UserIcon from './UserIcon.jsx';
import './RecipientList.css';

export default function RecipientList({
  users,
  onSelect,
  emptyMessage = '送金できる相手がいません',
}) {
  if (!users || users.length === 0) {
    return (
      <section className="recipient-list">
        <p className="recipient-list-empty">{emptyMessage}</p>
      </section>
    );
  }

  return (
    <section className="recipient-list">
      <ul className="recipient-list-items">
        {users.map((user) => (
          <li key={user.id ?? user.accountNumber} className="recipient-list-item">
            <button
              type="button"
              className="recipient-list-button"
              onClick={() => onSelect(user)}
            >
              <UserIcon user={user} size="sm" />
              <span className="recipient-list-name">{user.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
