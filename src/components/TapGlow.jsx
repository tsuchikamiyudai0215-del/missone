// かざす:相手の窓と向かい合う端の光。窓の外には描けないので、画面のふちを光らせる
import './TapGlow.css';

export default function TapGlow({ state }) {
  const connected = ['connected', 'completed'].includes(state.status);
  if (!state.side) return null;
  return (
    <span
      className={`tap-glow tap-glow-${state.side}${connected ? ' tap-glow-connected' : ''}`}
      ref={(element) => element?.style.setProperty('--tap-closeness', connected ? 1 : state.closeness)}
      aria-hidden="true"
    />
  );
}
