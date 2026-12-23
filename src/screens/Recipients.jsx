// 送金宛先一覧画面(ステップ3・4・11)
//
// - 上: 銀行選択(プルダウン)と口座番号入力(7桁)の検索フォーム
// - 中: 検索結果の表(口座番号をもとに送金先を選択)
// - 下: 登録済みの友達のみを一覧表示

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { apiFetch } from '../store/session.js';
import { useUsers } from '../store/UsersContext.jsx';
import RecipientSearchForm from '../components/RecipientSearchForm.jsx';
import RecipientSearchResult from '../components/RecipientSearchResult.jsx';
import RecipientList from '../components/RecipientList.jsx';
import TransferLinkButton from '../components/TransferLinkButton.jsx';
import SendMethodTabs from '../components/SendMethodTabs.jsx';
import './Recipients.css';

function normalizeAccountInput(value) {
  return value
    .replace(/[０-９]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0))
    .replace(/\D/g, '')
    .slice(0, 7);
}

export default function Recipients() {
  const navigate = useNavigate();
  const { currentUser, getUserById } = useUsers();

  const [banks, setBanks] = useState([]);
  const [friends, setFriends] = useState([]);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [retry, setRetry] = useState(0);

  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searched, setSearched] = useState(false);
  const [searchResult, setSearchResult] = useState(null);
  const searchVersion = useRef(0);

  const currentAccountNumber = currentUser?.accountNumber;

  useEffect(() => {
    if (!currentAccountNumber) return;
    let active = true;
    setLoadStatus('loading');

    Promise.all([
      apiFetch('/api/banks', { cache: 'no-store' }),
      apiFetch('/api/friends', { cache: 'no-store' }),
    ])
      .then(async ([banksRes, friendsRes]) => {
        if (!banksRes.ok || !friendsRes.ok) {
          throw new Error('送金先情報を取得できませんでした。');
        }
        const [banksPayload, friendsPayload] = await Promise.all([
          banksRes.json(),
          friendsRes.json(),
        ]);
        if (!active) return;
        const nextBanks = Array.isArray(banksPayload?.banks) ? banksPayload.banks : [];
        const nextFriends = Array.isArray(friendsPayload?.friends) ? friendsPayload.friends : [];
        setBanks(nextBanks);
        setFriends(nextFriends);
        setBankCode((prev) =>
          prev && nextBanks.some((bank) => bank.bankCode === prev)
            ? prev
            : (nextBanks[0]?.bankCode ?? ''),
        );
        setLoadStatus('ready');
      })
      .catch(() => {
        if (active) setLoadStatus('error');
      });

    return () => {
      active = false;
    };
  }, [currentAccountNumber, retry]);

  const handleSelect = (user) => {
    const known = getUserById(user.accountNumber);
    const targetId = known?.id ?? user.id ?? user.accountNumber;
    navigate(`/transfer/${encodeURIComponent(targetId)}`);
  };

  const handleBankChange = (nextBankCode) => {
    setBankCode(nextBankCode);
    setSearchError('');
  };

  const handleAccountChange = (rawValue) => {
    setAccountNumber(normalizeAccountInput(rawValue));
    setSearchError('');
  };

  const handleSearch = async (event) => {
    event.preventDefault();
    if (!bankCode) {
      setSearchError('銀行を選択してください。');
      return;
    }
    const trimmed = accountNumber.trim();
    if (!/^\d{7}$/.test(trimmed)) {
      setSearchError('口座番号は7桁の数字で入力してください。');
      return;
    }

    const version = ++searchVersion.current;
    setSearching(true);
    setSearchError('');

    try {
      const response = await apiFetch(
        `/api/recipients/search?bankCode=${encodeURIComponent(bankCode)}&accountNumber=${encodeURIComponent(trimmed)}`,
        { cache: 'no-store' },
      );
      const payload = await response.json().catch(() => ({}));
      if (version !== searchVersion.current) return;
      if (!response.ok) {
        setSearched(false);
        setSearchResult(null);
        setSearchError(
          typeof payload?.error === 'string'
            ? payload.error
            : '口座の検索に失敗しました。',
        );
        return;
      }
      setSearchResult(payload?.recipient ?? null);
      setSearched(true);
    } catch {
      if (version === searchVersion.current) {
        setSearchError('サーバーに接続できませんでした。もう一度お試しください。');
      }
    } finally {
      if (version === searchVersion.current) {
        setSearching(false);
      }
    }
  };

  return (
    <main className="screen recipients">
      <header className="recipients-heading">
        <Link className="recipients-back" to="/">
          ‹ ホーム
        </Link>
        <h1>送金相手を選択</h1>
      </header>

      <SendMethodTabs />

      <RecipientSearchForm
        banks={banks}
        bankCode={bankCode}
        accountNumber={accountNumber}
        onBankChange={handleBankChange}
        onAccountNumberChange={handleAccountChange}
        onSubmit={handleSearch}
        searching={searching}
        error={searchError}
      />

      <RecipientSearchResult
        searched={searched}
        recipient={searchResult}
        onSelect={handleSelect}
      />

      <section className="recipients-friends" aria-label="友達一覧">
        <h2 className="recipients-friends-title">友達</h2>

        {loadStatus === 'loading' && <p className="loading-text" role="status">友達一覧を読み込んでいます…</p>}

        {loadStatus === 'error' && (
          <div className="recipients-error">
            <p role="alert">友達一覧を取得できませんでした。</p>
            <button
              type="button"
              className="recipients-retry"
              onClick={() => setRetry((value) => value + 1)}
            >
              再取得
            </button>
          </div>
        )}

        {loadStatus === 'ready' && (
          <RecipientList
            users={friends}
            onSelect={handleSelect}
            emptyMessage="登録されている友達がいません"
          />
        )}
      </section>

      <footer className="recipients-footer">
        <TransferLinkButton />
      </footer>
    </main>
  );
}
