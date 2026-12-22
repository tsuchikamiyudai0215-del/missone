// 共通データ窓口。画面の既存の useUsers() インターフェースを維持する。
// 残高・氏名などは必ずサーバーの SQLite データを使用する。
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { users as legacyUsers, CURRENT_USER_ID } from '../data/users.js';

const UsersContext = createContext(null);
// 既存の /transfer/u2 などの URL と、DBの口座番号を対応させる。
// 仮ログインの口座番号のみ従来の設定から取得する。
const legacyIds = new Map(legacyUsers.map(user => [user.accountNumber, user.id]));
const currentAccountNumber = legacyUsers.find(user => user.id === selectUserId())?.accountNumber;

// 自動で最新の残高を取り直す間隔(ミリ秒)
const REFRESH_INTERVAL = 2000;

// 動作確認用。http://localhost:5173/?user=u2 で開くと、その窓だけ u2 の人になる。
// 画面を移動しても続くように、窓ごとの保存場所(sessionStorage)に覚えておく。
// パスワードの確認はしていないので、本物のログインの代わりにはならない。
function selectUserId() {
  const requested = new URLSearchParams(window.location.search).get('user');
  if (legacyUsers.some(user => user.id === requested)) sessionStorage.setItem('userId', requested);
  return sessionStorage.getItem('userId') ?? CURRENT_USER_ID;
}

function normalizeUsers(payload) {
  if (!Array.isArray(payload?.users) || payload.users.some(user =>
    typeof user.accountNumber !== 'string' || !Number.isSafeInteger(user.balance) || user.balance < 0
  )) {
    throw new Error('ユーザー情報を取得できません。');
  }
  return payload.users.map(user => ({
    ...user,
    id: legacyIds.get(user.accountNumber) ?? user.accountNumber,
  }));
}

// 送金の返事が来なかったときに、自動で送り直す回数
const MAX_RETRIES = 2;
// 結果が分からないままの送金を覚えておく場所
const PENDING_KEY = 'pendingTransfer';

function uncertainError() {
  const error = new Error('送金結果を確認できません。同じ相手に同じ金額でもう一度送っても、二重には送金されません。');
  error.uncertain = true;
  return error;
}

// 送金ごとに受付番号(requestId)を付ける。
// 結果が分からないままの送金と同じ内容なら、同じ番号を使う(サーバーが二重送金を防げる)。
function prepareRequest(content) {
  const pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? 'null');
  if (pending && Object.keys(content).every(key => pending[key] === content[key])) return pending;
  const requestId = Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(36)).join('-');
  const request = { requestId, ...content };
  sessionStorage.setItem(PENDING_KEY, JSON.stringify(request));
  return request;
}

async function postTransfer(request) {
  let response;
  let payload;
  try {
    response = await fetch('/api/transfers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    payload = await response.json();
  } catch {
    throw uncertainError();
  }
  if (response.status === 400 && typeof payload?.error === 'string') throw new Error(payload.error);
  if (!response.ok) throw uncertainError();
  return payload;
}

export function UsersProvider({ children }) {
  const [users, setUsers] = useState(null);
  const [loadError, setLoadError] = useState('');
  const requestVersion = useRef(0);
  const { pathname } = useLocation();

  const refreshUsers = useCallback(async () => {
    const version = ++requestVersion.current;
    try {
      const response = await fetch('/api/users', { cache: 'no-store' });
      if (!response.ok) throw new Error('残高を取得できません。');
      const nextUsers = normalizeUsers(await response.json());
      if (!nextUsers.some(user => user.accountNumber === currentAccountNumber)) {
        throw new Error('ログイン中のユーザーが見つかりません。');
      }
      if (version === requestVersion.current) {
        setUsers(nextUsers);
        setLoadError('');
      }
      return nextUsers;
    } catch (error) {
      if (version === requestVersion.current) setLoadError('データベースから情報を取得できません。');
      throw error;
    }
  }, []);

  // アプリを開いたときと、画面を移るたびに、DBの最新の残高を取り直す
  useEffect(() => {
    refreshUsers().catch(() => {});
  }, [refreshUsers, pathname]);

  // 他の人からの送金が届いたら、残高の表示が自動で変わるようにする(隠れている窓では休む)
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) refreshUsers().catch(() => {});
    }, REFRESH_INTERVAL);
    return () => clearInterval(timer);
  }, [refreshUsers]);

  const currentUser = users?.find(user => user.accountNumber === currentAccountNumber);
  const getUserById = (id) => users?.find(user => user.id === id || user.accountNumber === id);

  // POST が受理されるとDB側で最新残高の検証と残高更新が同じトランザクションで行われる。
  const transfer = useCallback(async (toAccountNumber, amount, message = '') => {
    if (typeof toAccountNumber !== 'string' || !currentAccountNumber) {
      throw new Error('送金先を確認できません。');
    }
    const request = prepareRequest({ fromAccountNumber: currentAccountNumber, toAccountNumber, amount });
    let payload;
    for (let retries = 0; ; retries += 1) {
      try {
        // message は「同じ送金か」の判断に使わないので、受付番号を決めた後で足す
        payload = await postTransfer({ ...request, message });
        break;
      } catch (error) {
        if (!error.uncertain) {
          // サーバーが断った = 送金されていないと確定した
          sessionStorage.removeItem(PENDING_KEY);
          throw error;
        }
        // 返事が来なかっただけで送金済みかもしれない。同じ受付番号なので送り直しても二重にはならない
        if (retries >= MAX_RETRIES) throw error;
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    try {
      const nextUsers = normalizeUsers(payload);
      // 送金前に開始されたGETが後から古い残高で上書きすることを防ぐ。
      requestVersion.current += 1;
      setUsers(nextUsers);
      setLoadError('');
      sessionStorage.removeItem(PENDING_KEY);
      return nextUsers;
    } catch {
      throw uncertainError();
    }
  }, []);

  // 初回取得が終わるまで既存のホームや一覧を描画しない(仮残高は表示しない)。
  if (!users) {
    return (
      <main className="screen">
        <h1>データ取得</h1>
        <p role={loadError ? 'alert' : 'status'}>{loadError || '読み込み中…'}</p>
        {loadError && <button type="button" onClick={() => refreshUsers().catch(() => {})}>再取得</button>}
      </main>
    );
  }

  const value = { users, currentUser, getUserById, refreshUsers, transfer };
  return <UsersContext.Provider value={value}>{children}</UsersContext.Provider>;
}

export function useUsers() {
  const context = useContext(UsersContext);
  if (!context) throw new Error('useUsers は UsersProvider の中で使ってください');
  return context;
}
