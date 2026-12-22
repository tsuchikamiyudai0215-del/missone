// components/MessageInput.jsx
export default function MessageInput({ value, onChange, maxLength = 100 }) {
  return (
    <div className="message-input">
      <label htmlFor="transfer-message">メッセージ（任意）</label>
      <textarea
        id="transfer-message"
        rows={3}
        value={value}
        maxLength={maxLength}
        placeholder="ありがとう！など（入力しなくても送金できます）"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}