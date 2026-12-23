import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router';
import { playTransferCompleteSound } from '../store/transferCompleteSound.js';
import CheckMark from '../components/CheckMark.jsx';
import './Complete.css';

export default function Complete() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const navigationType = useNavigationType();
  const shouldPlaySound = navigationType === 'REPLACE' && state?.playCompletionSound === true;

  const soundController = useRef(null);

  // 画面を離れたら、まだ鳴っていない音は鳴らさない
  useEffect(() => () => soundController.current?.abort(), []);

  // チェックマークを描き始めた瞬間に鳴らす。秒数で待つと、画面の表示が遅れたときにずれる
  const handleCheckStart = () => {
    if (!shouldPlaySound) return;
    soundController.current = new AbortController();
    playTransferCompleteSound(soundController.current.signal).catch(() => {});
  };

  const handleBackHome = () => {
    navigate('/');
  };

  return (
    <main className="complete-screen">
      <div className="check-circle">
        <CheckMark color="#008000" onDrawStart={handleCheckStart} />
      </div>

      <p className="complete-text">送金が完了しました</p>

      <button className="btn-secondary" type="button" onClick={handleBackHome}>
        ホームに戻る
      </button>
    </main>
  );
}
