// MISSONE のロゴ(4つの丸と、点線の丸)
//
// 使い方: <LogoMark className="home-logo" />
// 色は文字の色(color)、大きさは CSS の width と height で変える。飾りなので、読み上げはしない。
// viewBox は丸の端ぴったりに合わせてある(まわりに見えない余白を作らない)

export default function LogoMark({ className }) {
  return (
    <svg className={className} viewBox="3 3 94 90" fill="currentColor" aria-hidden="true">
      <circle cx="50" cy="16" r="11" fill="none" stroke="currentColor" strokeWidth="4" strokeDasharray="6 5.52" />
      <circle cx="84" cy="41" r="13" />
      <circle cx="71" cy="80" r="13" />
      <circle cx="29" cy="80" r="13" />
      <circle cx="16" cy="41" r="13" />
    </svg>
  );
}
