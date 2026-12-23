// 取引履歴の絞り込みタブ(すべて / 進行中 / 入出金)
import './HistoryTabs.css';

const TABS = [
  { id: 'all', label: 'すべて' },
  { id: 'progress', label: '進行中' },
  { id: 'settled', label: '入出金' },
];

export default function HistoryTabs({ activeTab, onChange }) {
  return (
    <nav className="history-tabs" aria-label="取引履歴の絞り込み">
      {TABS.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            className={
              isActive
                ? 'history-tabs-button history-tabs-button-active'
                : 'history-tabs-button'
            }
            aria-pressed={isActive}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}
