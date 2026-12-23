import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// Lightweight delegated cursor-tracking spotlight for Pro Max cards & hero banners
if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches) {
  let rafPending = false;
  let lastEvent = null;

  window.addEventListener(
    'pointermove',
    (e) => {
      lastEvent = e;
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        const ev = lastEvent;
        if (!ev) return;
        const card = ev.target?.closest?.('.pro-card, .pro-hero-banner');
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${(ev.clientX - rect.left).toFixed(1)}px`);
        card.style.setProperty('--my', `${(ev.clientY - rect.top).toFixed(1)}px`);
      });
    },
    { passive: true }
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
