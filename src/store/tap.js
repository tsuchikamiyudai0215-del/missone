// かざして送金APIの窓口。自分の窓の位置を伝え続け、つながった相手と結果を受け取る。
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from './session.js';

// 窓の位置を伝える間隔(ミリ秒)。窓が動いたことを知らせる仕組みはブラウザにないので、くり返し調べる
const POLL_INTERVAL = 200;
const SEARCHING = { status: 'searching', side: null, closeness: 0, notice: null };

async function postJson(path, body = {}) {
  let response;
  let payload;
  try {
    response = await apiFetch('/api/tap' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: path === '/leave',
    });
    payload = await response.json();
  } catch {
    throw new Error('サーバーに接続できません。通信状況を確認してください。');
  }
  if (!response.ok) throw new Error(typeof payload?.error === 'string' ? payload.error : '処理に失敗しました。');
  return payload;
}

const getWindowRect = () => ({
  x: window.screenX, y: window.screenY, width: window.outerWidth, height: window.outerHeight,
});

// 結果が決まったら、もう位置を伝えなくてよい
const isFinished = (state) => ['completed', 'declined', 'failed'].includes(state.status);

/**
 * かざす画面を開いている間、相手を探す。
 * role は 'send' か 'receive'。{ state, error, press, accept, decline } を返す
 */
export function useTap({ role, amount, message }) {
  const [state, setState] = useState(SEARCHING);
  const [error, setError] = useState('');
  const pressed = useRef(false);
  const answering = useRef(false);

  useEffect(() => {
    // 画面を開くたびに番号を変えて、前の結果と混ざらないようにする
    const attempt = Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join('-');
    let active = true;
    let timer;
    const leave = () => { postJson('/leave', { attempt }).catch(() => {}); };

    async function poll() {
      const sendPress = pressed.current;
      pressed.current = false;
      let finished = false;
      try {
        const next = await postJson('', { attempt, role, amount, message, rect: getWindowRect(), pressed: sendPress });
        if (!active) return;
        if (!answering.current) {
          setState(next);
          finished = isFinished(next);
        }
        setError('');
      } catch (err) {
        if (!active) return;
        setError(err.message);
      }
      if (!finished) timer = setTimeout(poll, POLL_INTERVAL);
    }

    poll();
    window.addEventListener('pagehide', leave);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, [role, amount, message]);

  const answer = useCallback(async (id, choice) => {
    if (answering.current) return;
    answering.current = true;
    try {
      setState(await postJson(`/${encodeURIComponent(id)}/${choice}`));
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      answering.current = false;
    }
  }, []);

  return {
    state,
    error,
    press: useCallback(() => { pressed.current = true; }, []),
    accept: useCallback((id) => answer(id, 'accept'), [answer]),
    decline: useCallback((id) => answer(id, 'decline'), [answer]),
  };
}
