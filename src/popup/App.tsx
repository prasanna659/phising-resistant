import React, { useEffect, useState } from 'react';

interface HistoryItem {
  id: string;
  title: string;
  riskLevel: 'safe' | 'caution' | 'danger';
  timestamp: number;
}

const App: React.FC = () => {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [blocklistCount, setBlocklistCount] = useState(0);

  useEffect(() => {
    loadHistory();
    loadBlocklistCount();
  }, []);

  const loadHistory = async () => {
    const result = await chrome.storage.local.get('history');
    const historyData = result.history || [];
    setHistory(historyData);
  };

  const loadBlocklistCount = async () => {
    const result = await chrome.storage.local.get('blocklist');
    const blocklist = result.blocklist || [];
    setBlocklistCount(blocklist.length);
  };

  const formatTime = (timestamp: number): string => {
    const now = Date.now();
    const diff = now - timestamp;
    
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return `${Math.floor(diff / 86400000)}d ago`;
  };

  const getRiskIcon = (level: string): string => {
    switch (level) {
      case 'safe': return '✓';
      case 'caution': return '⚠';
      case 'danger': return '✗';
      default: return '?';
    }
  };

  return (
    <div className="popup-container">
      <div className="header">
        <div className="header-title">
          🛡 Guardian
        </div>
        <div className="header-status">
          <span>●</span>
          <span>Protecting this session</span>
        </div>
      </div>

      <div className="content">
        <div className="section-title">Recent checks</div>
        
        {history.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🛡</div>
            <div>No transaction history yet</div>
          </div>
        ) : (
          <div className="history-list">
            {history.slice(0, 10).map((item) => (
              <div key={item.id} className="history-item">
                <div className={`history-icon ${item.riskLevel}`}>
                  {getRiskIcon(item.riskLevel)}
                </div>
                <div className="history-details">
                  <div className="history-title">{item.title}</div>
                  <div className="history-time">{formatTime(item.timestamp)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="footer">
        <div className="footer-stat">
          Blocklist: <strong>{blocklistCount.toLocaleString()}</strong> addresses
        </div>
        <div className="footer-stat">
          Last updated: <strong>today</strong>
        </div>
      </div>
    </div>
  );
};

export default App;
