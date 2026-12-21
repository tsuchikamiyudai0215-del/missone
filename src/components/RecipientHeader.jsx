// STEP4: 選択された送金先のアイコン・氏名を表示する。
import UserIcon from './UserIcon.jsx';
import './RecipientHeader.css';

export default function RecipientHeader({ user }) {
  return (
    <section className="recipient-header" aria-label="送金先">
      <UserIcon user={user} size="lg" />
      <div className="recipient-header-details">
        <h2>送金先</h2>
        <p>{user.name}</p>
      </div>
    </section>
  );
}
