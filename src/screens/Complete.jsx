import { useEffect } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router';
import { playTransferCompleteSound } from '../store/transferCompleteSound.js';
import './Complete.css';

export default function Complete() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const navigationType = useNavigationType();
  const shouldPlaySound = navigationType === 'REPLACE' && state?.playCompletionSound === true;

  useEffect(() => {
    if (!shouldPlaySound) return;
    const controller = new AbortController();
    let timer;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => {
        playTransferCompleteSound(controller.signal).catch(() => {});
      }, 100);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      controller.abort();
    };
  }, [shouldPlaySound]);

  const handleBackHome = () => {
    navigate('/');
  };

  return (
    <main className="complete-screen">
      <div className="check-circle" aria-hidden="true">
        <svg viewBox="0 0 80 80" width="84" height="84">
          <circle cx="40" cy="40" r="36" fill="none" stroke="#008000" strokeWidth="5" />
          <path
            className="check-path"
            d="M24 41l11 11 22-24"
            fill="none"
            stroke="#008000"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <p className="complete-text">送金処理が完了しました</p>

      <button className="btn-secondary" type="button" onClick={handleBackHome}>
        トップ画面に戻る
      </button>
    </main>
  );
}
