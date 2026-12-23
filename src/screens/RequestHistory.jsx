// 取引履歴画面(送金・受取・URL送金・請求・割り勘の統合履歴) URL: /request-history

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { getTransactionHistory } from '../store/history.js';
import { getRequestNotices } from '../store/paymentRequests.js';
import { useUsers } from '../store/UsersContext.jsx';
import HistoryTabs from '../components/HistoryTabs.jsx';
import TransactionHistoryCard from '../components/TransactionHistoryCard.jsx';
import TransactionDetailDialog from '../components/TransactionDetailDialog.jsx';
import './RequestHistory.css';

function getEmptyMessage(noticeFilter, activeTab) {
  if (noticeFilter) return '対象の請求はありません。';
  if (activeTab === 'progress') return '進行中の請求・送金リンク・割り勘はありません。';
  if (activeTab === 'settled') return '入出金の履歴はまだありません。';
  return 'まだ取引履歴はありません。';
}

export default function RequestHistory() {
  const { currentUser, refreshUsers } = useUsers();
  const [searchParams] = useSearchParams();
  const noticeFilter = ['reminder', 'expired'].includes(searchParams.get('notice'))
    ? searchParams.get('notice')
    : null;
  const [activeTab, setActiveTab] = useState('all');
  const [items, setItems] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [status, setStatus] = useState('loading');
  const [reloadToken, setReloadToken] = useState(0);
  const silentReloadRef = useRef(false);

  const accountNumber = currentUser?.accountNumber;

  useEffect(() => {
    if (!accountNumber) return undefined;
    const controller = new AbortController();
    let active = true;
    const isSilent = silentReloadRef.current;
    silentReloadRef.current = false;
    if (!isSilent) setStatus('loading');

    const historyPromise = getTransactionHistory(controller.signal);
    const noticesPromise = noticeFilter
      ? getRequestNotices(accountNumber, { includeSeen: true }).then(
        (notices) =>
          new Set(
            notices
              .filter((notice) => notice.kind === noticeFilter)
              .map((notice) => notice.paymentRequestId),
          ),
      )
      : Promise.resolve(null);

    Promise.all([historyPromise, noticesPromise])
      .then(([rows, noticeIds]) => {
        if (!active) return;
        const nextItems = noticeIds
          ? rows.filter(
            (item) =>
              item.isRequester &&
              item.paymentRequestId &&
              noticeIds.has(item.paymentRequestId) &&
              item.status !== 'paid' &&
              (noticeFilter === 'expired'
                ? item.status === 'expired'
                : item.status === 'reminder'),
          )
          : rows;
        setItems(nextItems);
        setSelectedItem((prev) => {
          if (!prev) return null;
          return rows.find((row) => row.id === prev.id) ?? prev;
        });
        setStatus('ready');
      })
      .catch((error) => {
        if (active && error?.name !== 'AbortError' && !isSilent) {
          setStatus('error');
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accountNumber, reloadToken, noticeFilter]);

  const handleDialogUpdated = useCallback(({ refreshBalance = false } = {}) => {
    silentReloadRef.current = true;
    setReloadToken((value) => value + 1);
    if (refreshBalance) {
      refreshUsers().catch(() => {});
    }
  }, [refreshUsers]);

  const visibleItems = noticeFilter
    ? items
    : activeTab === 'progress'
      ? items.filter((item) => item.isInProgress)
      : activeTab === 'settled'
        ? items.filter((item) => item.isSettled)
        : items;

  const handleSelect = (item) => {
    setSelectedItem(item);
  };

  return (
    <main className="screen request-history">
      <header className="request-history-heading">
        <Link className="request-history-back" to="/">
          ‹ ホーム
        </Link>
        <h1>
          {noticeFilter === 'reminder'
            ? '未入金の請求'
            : noticeFilter === 'expired'
              ? '期限切れの請求'
              : '取引履歴'}
        </h1>
        {noticeFilter && (
          <Link className="request-history-back" to="/request-history">
            すべての取引履歴を表示
          </Link>
        )}
      </header>

      {!noticeFilter && <HistoryTabs activeTab={activeTab} onChange={setActiveTab} />}

      {status === 'loading' && <p className="loading-text" role="status">取引履歴を読み込んでいます…</p>}

      {status === 'error' && (
        <div className="request-history-error">
          <p role="alert">取引履歴を取得できませんでした。</p>
          <button
            type="button"
            className="request-history-retry"
            onClick={() => setReloadToken((value) => value + 1)}
          >
            再取得
          </button>
        </div>
      )}

      {status === 'ready' && visibleItems.length === 0 && (
        <p className="request-history-empty">{getEmptyMessage(noticeFilter, activeTab)}</p>
      )}

      {status === 'ready' && visibleItems.length > 0 && (
        <ul className="request-history-list">
          {visibleItems.map((item) => (
            <li key={item.id}>
              <TransactionHistoryCard item={item} onSelect={handleSelect} />
            </li>
          ))}
        </ul>
      )}

      {selectedItem && (
        <TransactionDetailDialog
          key={selectedItem.id}
          item={selectedItem}
          currentUser={currentUser}
          onUpdated={handleDialogUpdated}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </main>
  );
}
