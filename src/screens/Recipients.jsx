// 送金宛先一覧画面(ステップ3・4)

import { useNavigate } from 'react-router';
import { useUsers } from '../store/UsersContext.jsx';
import RecipientList from '../components/RecipientList.jsx';

export default function Recipients() {
  const navigate = useNavigate();
  const { users, currentUser } = useUsers();

  const recipients = users.filter((user) => user.id !== currentUser?.id);

  const handleSelect = (user) => {
    navigate(`/transfer/${user.id}`);
  };

  return (
    <main className="screen recipients">
      <h1>送金相手を選択</h1>
      <RecipientList users={recipients} onSelect={handleSelect} />
    </main>
  );
}

