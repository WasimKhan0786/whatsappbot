import React, { useEffect, useState, useRef } from 'react';
import { Sparkles, CheckCircle2, ShieldCheck, Cpu, Clock, Radio } from 'lucide-react';

const BOOT_STEPS = [
  'Initializing Baileys WebSocket bridge...',
  'Loading VIP Whitelist & E.164 normalizer...',
  'Calibrating Gemini AI persona engine...',
  'Syncing delay timers & schedule overrides...',
  'Studio ready',
];

const SUBSYSTEMS = [
  { key: 'ws', label: 'WhatsApp Socket', threshold: 25, icon: Radio },
  { key: 'wl', label: 'VIP Whitelist', threshold: 50, icon: ShieldCheck },
  { key: 'ai', label: 'Gemini AI Core', threshold: 75, icon: Cpu },
  { key: 'tm', label: 'Timing Engine', threshold: 100, icon: Clock },
];

/**
 * Glassmorphic SaaS startup pre-loader designed for Wasim Khan's WhatsApp AI Studio.
 * Inspired by 21st.dev Block Grid Loader (id 5597).
 */
export default function StartupLoader({
  onComplete,
  isReady = true,
  startPercent = 10,
  stepIntervalMs = 95,
  readyDwellMs = 900,
  exitTransitionMs = 620,
}) {
  const [progress, setProgress] = useState(startPercent);
  const [stepIndex, setStepIndex] = useState(0);
  const [exiting, setExiting] = useState(false);

  const isReadyRef = useRef(isReady);
  useEffect(() => {
    isReadyRef.current = isReady;
  }, [isReady]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setProgress(100);
      setStepIndex(BOOT_STEPS.length - 1);
      const t = setTimeout(() => {
        setExiting(true);
        setTimeout(() => onComplete?.(), 220);
      }, 350);
      return () => clearTimeout(t);
    }

    let current = startPercent;
    let exitTimer;
    let doneTimer;

    const timer = setInterval(() => {
      if (current < 99) {
        current += 1;
        setProgress(current);
        setStepIndex(Math.min(BOOT_STEPS.length - 2, Math.floor((current / 100) * (BOOT_STEPS.length - 1))));
      } else if (isReadyRef.current) {
        clearInterval(timer);
        setProgress(100);
        setStepIndex(BOOT_STEPS.length - 1);
        exitTimer = setTimeout(() => {
          setExiting(true);
          doneTimer = setTimeout(() => onComplete?.(), exitTransitionMs);
        }, readyDwellMs);
      }
    }, stepIntervalMs);

    return () => {
      clearInterval(timer);
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [onComplete, startPercent, stepIntervalMs, readyDwellMs, exitTransitionMs]);

  const blockDelays = [0, 0.14, 0.28, 0.14, 0.28, 0.42, 0.28, 0.42, 0.56];
  const isComplete = progress >= 100;

  return (
    <div
      className={`startup-loader-overlay ${exiting ? 'is-exiting' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Loading WhatsApp AI Studio"
    >
      <div className="pro-dot-grid startup-loader-grid" aria-hidden="true" />
      <div className="startup-loader-glow" aria-hidden="true" />

      <div className={`startup-loader-card ${isComplete ? 'is-ready' : ''}`}>
        <div className="startup-block-matrix" aria-hidden="true">
          {blockDelays.map((delay, idx) => (
            <span
              key={idx}
              className="startup-block-tile"
              style={{ animationDelay: `${delay}s` }}
            />
          ))}
        </div>

        <div className="startup-brand-row">
          <Sparkles size={17} color="var(--accent-emerald)" />
          <span className="startup-brand-title">WhatsApp AI Studio</span>
          <span className="pro-badge pro-badge-emerald">PRO</span>
        </div>

        <div className="startup-dev-tag">
          Powered by <strong>Wasim Khan</strong>
          <span className="startup-tag-sep">·</span>
          <span>21st.dev MCP</span>
        </div>

        {/* Subsystem Live Readiness Grid */}
        <div className="startup-subsystems">
          {SUBSYSTEMS.map((sub) => {
            const Icon = sub.icon;
            const online = progress >= sub.threshold;
            return (
              <div
                key={sub.key}
                className={`startup-sub-item ${online ? 'is-online' : ''}`}
              >
                <Icon size={13} />
                <span>{sub.label}</span>
                {online && <CheckCircle2 size={12} className="startup-sub-check" />}
              </div>
            );
          })}
        </div>

        {/* Shimmering Emerald Progress Bar */}
        <div className="startup-progress-wrap">
          <div className="startup-progress-track">
            <div
              className="startup-progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="startup-progress-meta">
            <span className={`startup-step-text ${isComplete ? 'is-ready' : ''}`}>
              {isComplete && <CheckCircle2 size={13} color="var(--accent-emerald)" />}
              {BOOT_STEPS[stepIndex]}
            </span>
            <span className="pro-tabular startup-pct">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
