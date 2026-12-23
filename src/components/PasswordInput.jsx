// パスワード(数字4桁)の入力欄。設定のポップアップで使う
//
// 使い方: <PasswordInput label="今のパスワード" value={値} onChange={変わったときの処理} />
import './PasswordInput.css';

// 全角の数字は半角に直し、数字以外は消す
const toDigits = (text) => text.normalize('NFKC').replace(/\D/g, '').slice(0, 4);

export default function PasswordInput({ label, value, onChange, ...props }) {
  return (
    <label className="password-input">
      <span>{label}</span>
      <input type="password" inputMode="numeric" autoComplete="off" {...props}
        value={value} onChange={(event) => onChange(toDigits(event.target.value))} />
    </label>
  );
}
