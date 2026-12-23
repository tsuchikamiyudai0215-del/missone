// パソコンで見たときに、スマホの枠の中にアプリを表示する。main.jsx で使う。
// 枠の中は iframe なので、アプリ側の画面やポップアップは、本物のスマホと同じ大きさのつもりで作ればよい。
// 本物のスマホで開いたときは枠を付けず、画面いっぱいに出す。
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import './PhoneFrame.css';

const NAME = 'missone-phone';

// いま枠の中(iframe の中)で動いているか
export const inPhone = window.frameElement?.name === NAME;

// 枠を付けるか。途中で窓の大きさを変えても入力中の内容が消えないように、開いたときに1回だけ決める
// localhost はパソコンでしか開けないので、細い窓(2つ並べたときなど)でも付ける
export const needsPhone = !inPhone
  && (window.location.hostname === 'localhost' || window.matchMedia('(min-width: 600px) and (min-height: 500px)').matches);

const getClock = () => new Date().toLocaleTimeString('ja-JP', { hour: 'numeric', minute: '2-digit' });

export default function PhoneFrame() {
  const [src] = useState(() => window.location.href); // 開いた URL の画面を、枠の中に出す
  const [clock, setClock] = useState(getClock);

  useEffect(() => {
    const timer = setInterval(() => setClock(getClock()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="phone">
      <div className="phone-body">
        <iframe
          className="phone-screen"
          name={NAME}
          title="missone"
          src={src}
          onLoad={(event) => event.currentTarget.contentWindow.focus()}
        />
        <div className="phone-status" aria-hidden="true">
          <span className="phone-clock">{clock}</span>
          <span className="phone-camera" />
          <span className="phone-icons">
            <svg viewBox="0 0 18 12" width="18" height="12" fill="currentColor">
              <path d="M0 8h3v4H0zM5 5.5h3V12H5zM10 3h3v9h-3zM15 0h3v12h-3z" />
            </svg>
            <svg viewBox="0 0 18 13" width="17" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M1.5 4.5a11 11 0 0 1 15 0M4.300 7.600a7 7 0 0 1 9.400 0M7.200 10.600a3 3 0 0 1 3.600 0" />
            </svg>
            <svg viewBox="0 0 27 13" width="27" height="13" fill="none" stroke="currentColor">
              <rect x=".5" y=".5" width="22" height="12" rx="3.5" opacity=".45" />
              <rect x="2" y="2" width="19" height="9" rx="2" fill="currentColor" stroke="none" />
              <path d="M24.5 4.5v4" strokeWidth="1.5" strokeLinecap="round" opacity=".45" />
            </svg>
          </span>
        </div>
      </div>
    </div>
  );
}

// 枠の中で画面を移動したら、ブラウザの上の URL も合わせる(再読み込みしても同じ画面に戻れる)
export function PhoneUrl() {
  const { pathname, search, hash } = useLocation();

  useEffect(() => {
    if (inPhone) window.parent.history.replaceState(window.parent.history.state, '', pathname + search + hash);
  }, [pathname, search, hash]);

  return null;
}
