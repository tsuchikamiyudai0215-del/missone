// 完了のチェックマーク(丸と太いチェック)。アプリの中のチェックマークは、すべてこの部品を使う
//
// 使い方: <CheckMark color="var(--color-success)" />
// 色は color、大きさは size で変える。animated={false} にすると、描く動きをつけない。
// onDrawStart は、チェックを描き始めた瞬間に呼ばれる(完了の音を合わせるときに使う)。
import './CheckMark.css';

export default function CheckMark({ color = 'currentColor', size = 84, animated = true, onDrawStart }) {
  return (
    <svg className="check-mark" viewBox="0 0 80 80" width={size} height={size} fill="none" stroke={color} aria-hidden="true">
      <circle cx="40" cy="40" r="36" strokeWidth="5" />
      <path
        className={animated ? 'check-mark-path' : undefined}
        onAnimationStart={onDrawStart}
        d="M24 41l11 11 22-24"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
