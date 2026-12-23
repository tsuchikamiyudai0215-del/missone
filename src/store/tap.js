// かざして送金APIの窓口。自分の窓の位置を伝え続け、つながった相手と結果を受け取る。
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from './session.js';

// 窓の位置を伝える間隔(ミリ秒)。窓が動いたことを知らせる仕組みはブラウザにないので、くり返し調べる
const POLL_INTERVAL = 200;
// 送る人が誰もいない間の間隔(ミリ秒)。開いているだけの窓が、サーバーを忙しくしないようにする
const IDLE_INTERVAL = 1000;
const SEARCHING = { status: 'searching', side: null, closeness: 0, notice: null, caller: null };

// この窓が送っている最中は、同時に受け取らない
let sendingNow = 0;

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

// 始めるたびに番号を変えて、前の結果と混ざらないようにする
const createAttempt = () => Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join('-');

// 結果が決まったら、もう位置を伝えなくてよい
const isFinished = (state) => ['completed', 'declined', 'failed'].includes(state.status);

/**
 * 位置を伝え続ける。getContent() が返した内容を一緒に送る(null なら、その回は休む)。
 * 止めるための関数を返す
 */
function startPolling({ getContent, onState, onError }) {
  const attempt = createAttempt();
  let active = true;
  let timer;
  const leave = () => { postJson('/leave', { attempt }).catch(() => {}); };

  async function poll() {
    const content = getContent();
    let interval = IDLE_INTERVAL;
    if (content) {
      try {
        const next = await postJson('', { attempt, rect: getWindowRect(), ...content });
        if (!active) return;
        onState(next);
        if (isFinished(next)) return;
        if (next.active !== false) interval = POLL_INTERVAL;
      } catch (error) {
        if (!active) return;
        onError(error.message);
      }
    }
    timer = setTimeout(poll, interval);
  }

  poll();
  window.addEventListener('pagehide', leave);
  return () => {
    active = false;
    clearTimeout(timer);
    window.removeEventListener('pagehide', leave);
    leave();
  };
}

/** 送る人用。画面を開いている間、相手を探す。{ state, error, call } を返す */
export function useTapSend({ amount, message }) {
  const [state, setState] = useState(SEARCHING);
  const [error, setError] = useState('');
  const calling = useRef(false);

  useEffect(() => {
    sendingNow += 1;
    const stop = startPolling({
      getContent: () => {
        const call = calling.current;
        calling.current = false;
        return { role: 'send', amount, message, call };
      },
      onState: (next) => { setState(next); setError(''); },
      onError: setError,
    });
    return () => {
      sendingNow -= 1;
      stop();
    };
  }, [amount, message]);

  /** 近くの人の画面に「送ろうとしています」と出す */
  const call = useCallback(() => { calling.current = true; }, []);
  return { state, error, call };
}

/** 受け取る人用。アプリを開いている間、ずっと動く。{ state, error, answer, accept, decline, reset } を返す */
export function useTapReceive() {
  const [round, setRound] = useState(0);
  const [state, setState] = useState(SEARCHING);
  const [error, setError] = useState('');
  const answered = useRef(null);
  const choosing = useRef(false);

  useEffect(() => {
    setState(SEARCHING);
    setError('');
    return startPolling({
      getContent: () => {
        // 隠れている窓と、送っている最中の窓では受け取らない(位置が届かなくなると、サーバーが外す)
        if (document.hidden || sendingNow > 0) {
          setState(SEARCHING);
          return null;
        }
        const answer = answered.current;
        answered.current = null;
        return { role: 'receive', answer };
      },
      onState: (next) => { if (!choosing.current) setState(next); },
      onError: () => {}, // 裏で動いているだけなので、つながらなくても画面には出さない
    });
  }, [round]);

  const reset = useCallback(() => setRound((value) => value + 1), []);

  const choose = useCallback(async (id, choice) => {
    if (choosing.current) return;
    choosing.current = true;
    try {
      setState(await postJson(`/${encodeURIComponent(id)}/${choice}`));
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      choosing.current = false;
    }
  }, []);

  return {
    state,
    error,
    reset,
    answer: useCallback((attempt) => { answered.current = attempt; }, []),
    accept: useCallback((id) => choose(id, 'accept'), [choose]),
    decline: useCallback((id) => choose(id, 'decline'), [choose]),
  };
}
