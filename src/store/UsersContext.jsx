// 共通データ窓口。画面の既存の useUsers() インターフェースを維持する。
// 残高・氏名などは必ずサーバーの SQLite データを使用する。
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { users as legacyUsers, CURRENT_USER_ID } from '../data/users.js';

const UsersContext = createContext(null);
// 既存の /transfer/u2 などの URL と、DBの口座番号を対応させる。
// 仮ログインの口座番号のみ従来の設定から取得する。
const legacyIds = new Map(legacyUsers.map(user => [user.accountNumber, user.id]));
const currentAccountNumber = legacyUsers.find(user => user.id === CURRENT_USER_ID)?.accountNumber;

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

  const currentUser = users?.find(user => user.accountNumber === currentAccountNumber);
  const getUserById = (id) => users?.find(user => user.id === id || user.accountNumber === id);

  // POST が受理されるとDB側で最新残高の検証と残高更新が同じトランザクションで行われる。
  const transfer = useCallback(async (toAccountNumber, amount, message = '') => {
    if (typeof toAccountNumber !== 'string' || !currentAccountNumber) {
      throw new Error('送金先を確認できません。');
    }
    const normalizedMessage = typeof message === 'string' ? message.trim() : '';
    if (normalizedMessage.length > 100) {
      throw new Error('メッセージは100文字以内で入力してください。');
    }

    let response;
    try {
      response = await fetch('/api/transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromAccountNumber: currentAccountNumber,
          toAccountNumber,
          amount,
          message: normalizedMessage,
        }),
      });
    } catch {
      const error = new Error('通信エラーで送金結果を確認できません。再送金する前に残高を確認してください。');
      error.uncertain = true;
      throw error;
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      const error = new Error('送金結果を確認できません。再送金する前に残高を確認してください。');
      error.uncertain = true;
      throw error;
    }
    if (!response.ok) {
      const error = new Error(response.status === 400 && typeof payload.error === 'string'
        ? payload.error : '送金結果を確認できません。再送金する前に残高を確認してください。');
      error.uncertain = response.status !== 400;
      throw error;
    }

    try {
      const nextUsers = normalizeUsers(payload);
      // 送金前に開始されたGETが後から古い残高で上書きすることを防ぐ。
      requestVersion.current += 1;
      setUsers(nextUsers);
      setLoadError('');
      return nextUsers;
    } catch {
      const error = new Error('送金後の情報を取得できません。再送金する前に残高を確認してください。');
      error.uncertain = true;
      throw error;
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