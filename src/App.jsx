import { useState, useEffect } from 'react';
import InvoiceForm from './components/InvoiceForm';
import InvoiceHistory from './components/InvoiceHistory';
import './index.css';

const API = '/api';

export default function App() {
  const [view, setView] = useState('new');
  const [toast, setToast] = useState(null);

  function showToast(message, type = 'success') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }

  return (
    <div className="app-layout">
      <header className="app-header">
        <h1>⚡ FBR POS System</h1>
        <div className="seller-info">
          Seller: <span>Ahmad and Co</span> &nbsp;|&nbsp; NTN: <span>3820150225923</span> &nbsp;|&nbsp; Punjab
        </div>
      </header>

      <aside className="sidebar">
        <div className="sidebar-section">
          <h3>Navigation</h3>
          <button className={`sidebar-btn ${view === 'new' ? 'active' : ''}`} onClick={() => setView('new')}>
            <span className="icon">🧾</span> New Invoice
          </button>
          <button className={`sidebar-btn ${view === 'history' ? 'active' : ''}`} onClick={() => setView('history')}>
            <span className="icon">📋</span> Invoice History
          </button>
        </div>

        <div className="sidebar-section">
          <h3>Scenarios</h3>
          <div style={{ padding: '0 12px', fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.8 }}>
            <div>✅ SN001 — Standard → Registered</div>
            <div>✅ SN002 — Standard → Unregistered</div>
            <div>✅ SN008 — 3rd Schedule Goods</div>
            <div>✅ SN026 — End Consumer (Std)</div>
            <div>✅ SN027 — End Consumer (3rd)</div>
            <div>✅ SN028 — End Consumer (Reduced)</div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        {view === 'new' && <InvoiceForm apiUrl={API} showToast={showToast} />}
        {view === 'history' && <InvoiceHistory apiUrl={API} showToast={showToast} />}
      </main>

      {toast && (
        <div className={`toast toast-${toast.type}`}>
          {toast.type === 'success' ? '✅' : '❌'} {toast.message}
        </div>
      )}
    </div>
  );
}
