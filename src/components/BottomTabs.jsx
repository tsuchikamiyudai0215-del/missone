// どの画面でも下に出るタブ。App.jsx に1つだけ置く。
// 長押しすると、つまみが指に付いてくる。離した所に一番近いタブへ移動する。
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import './BottomTabs.css';

const HOLD_MS = 250; // これより長く押すと、つまみが動かせるようになる(普通のクリックでは動かさない)
const MOVE_PX = 8; // 長押しになる前にこれより動いたら、長押しをやめる

// paths は、そのタブを選択中にする URL の先頭部分
const TABS = [
  { label: 'ホーム', to: '/', paths: [''], icon: 'M4 11 12 4l8 7M6 9.5V20h12V9.5M10 20v-6h4v6' },
  { label: '送金', to: '/recipients', paths: ['recipients', 'transfer', 'complete', 'transfer-link', 'receive', 'tap'], icon: 'M5 19 19 5M8 5h11v11' },
  { label: '請求', to: '/request', paths: ['request', 'pay'], icon: 'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M9 8h6M9 12h6M9 16h4' },
  { label: '割り勘', to: '/split', paths: ['split'], icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 12V3M12 12l7.8 4.5M12 12l-7.8 4.5' },
  { label: '取引履歴', to: '/request-history', paths: ['request-history', 'request-status'], icon: 'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1' },
];

export default function BottomTabs() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const barRef = useRef(null);
  const grab = useRef({}); // つまんでいる間の位置。描き直しは要らないので state にしない
  const goTop = useRef(false);
  const current = Math.max(0, TABS.findIndex((tab) => tab.paths.includes(pathname.split('/')[1])));

  useEffect(() => () => clearTimeout(grab.current.timer), []);

  // 新しい画面に変わるのと同時に、一番上へ戻す(先に戻すと、前の画面が一瞬飛んで見える)
  useLayoutEffect(() => {
    if (goTop.current) window.scrollTo(0, 0);
    goTop.current = false;
  }, [pathname]);

  function select(index) {
    if (pathname === TABS[index].to) {
      window.scrollTo(0, 0);
      return;
    }
    goTop.current = true;
    navigate(TABS[index].to);
  }

  function handlePointerDown(event) {
    if (event.button !== 0) return;
    clearTimeout(grab.current.timer);
    grab.current = {
      startX: event.clientX,
      timer: setTimeout(() => {
        grab.current.lifted = true;
        barRef.current?.classList.add('is-lifted');
      }, HOLD_MS),
    };
  }

  function handlePointerMove(event) {
    const { startX, lifted, timer } = grab.current;
    if (startX === undefined) return;
    const distance = event.clientX - startX;
    if (!lifted) {
      if (Math.abs(distance) > MOVE_PX) clearTimeout(timer);
      return;
    }
    const tabWidth = barRef.current.querySelector('button').offsetWidth;
    const position = Math.min(TABS.length - 1, Math.max(0, current + distance / tabWidth));
    grab.current.position = position;
    barRef.current.style.setProperty('--tab', position);
  }

  function release(shouldSelect) {
    const { timer, position = current } = grab.current;
    const target = Math.round(position);
    const moved = target !== current; // 少し動いただけなら、普通のクリックとして扱う
    clearTimeout(timer);
    grab.current = { moved };
    barRef.current.classList.remove('is-lifted');
    barRef.current.style.removeProperty('--tab');
    if (shouldSelect && moved) select(target);
  }

  // 滑らせて選んだ直後の click で、別のタブを押したことにしない(キーボードの click は detail が 0)
  function handleClickCapture(event) {
    if (grab.current.moved && event.detail !== 0) event.stopPropagation();
    grab.current.moved = false;
  }

  return (
    <nav
      ref={barRef}
      className={`bottom-tabs at-${current}`}
      aria-label="メインメニュー"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={() => release(true)}
      onPointerLeave={() => release(true)}
      onPointerCancel={() => release(false)}
      onClickCapture={handleClickCapture}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="bottom-tabs-pill" aria-hidden="true" />
      {TABS.map((tab, index) => (
        <button key={tab.to} type="button" aria-current={index === current ? 'page' : undefined} onClick={() => select(index)}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d={tab.icon} />
          </svg>
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
