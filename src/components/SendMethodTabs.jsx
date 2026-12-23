// 送金のしかたを選ぶ切り替え。「送金する」を押した後の画面の一番上に置く
import { NavLink } from 'react-router';
import './SendMethodTabs.css';

export default function SendMethodTabs() {
  return (
    <nav className="send-method-tabs" aria-label="送金のしかた">
      <NavLink to="/recipients" replace>相手を選んで送る</NavLink>
      <NavLink to="/tap" replace>かざして送る</NavLink>
    </nav>
  );
}
