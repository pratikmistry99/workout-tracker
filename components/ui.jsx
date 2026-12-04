import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, X, Home, CalendarDays, TrendingUp, Menu } from 'lucide-react';

// Height of the on-screen keyboard (iOS/Android), so sheets can sit above it.
function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setInset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);
  return inset;
}

// Rendered into <body> so no ancestor (animations, sticky headers, the tab bar)
// can clip it or stack above it.
export function Sheet({ title, onClose, children }) {
  const keyboard = useKeyboardInset();
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fadeIn" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ marginBottom: keyboard, maxHeight: `calc(100% - ${keyboard}px - 2rem)` }}
        className="relative w-full max-w-lg bg-ink-800 border-t border-white/[0.08] rounded-t-[28px] px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] animate-sheetUp overflow-y-auto transition-[margin] duration-150"
      >
        <div className="mx-auto w-10 h-1.5 rounded-full bg-white/15 mb-4" />
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-2xl font-bold uppercase tracking-wide">{title}</h2>
          <button onClick={onClose} className="icon-btn h-10 w-10" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

export function Toggle({ checked, onChange, label, hint }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full flex items-center gap-4 py-3.5 text-left"
    >
      <div className="flex-1 min-w-0">
        <div className="text-[15px] text-zinc-100 font-medium">{label}</div>
        {hint && <div className="text-xs text-zinc-500 mt-0.5">{hint}</div>}
      </div>
      <span className={`relative w-12 h-7 rounded-full transition flex-shrink-0 ${checked ? 'bg-lime-400' : 'bg-white/10'}`}>
        <span className={`absolute top-1 left-1 w-5 h-5 rounded-full shadow transition-transform ${checked ? 'translate-x-5 bg-black' : 'bg-white'}`} />
      </span>
    </button>
  );
}

export function PageHeader({ title, onBack, backLabel = 'Back', right, eyebrow }) {
  return (
    <div className="pt-[max(1.25rem,env(safe-area-inset-top))] mb-6">
      {onBack && (
        <button onClick={onBack} className="flex items-center gap-1 text-zinc-400 -ml-1.5 py-2 pr-3 mb-1 active:text-zinc-100 transition">
          <ChevronLeft className="w-5 h-5" />
          <span className="text-sm font-medium">{backLabel}</span>
        </button>
      )}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && <div className="label mb-1">{eyebrow}</div>}
          <h1 className="font-display text-[40px] leading-[0.95] font-bold uppercase tracking-tight text-zinc-50">{title}</h1>
        </div>
        {right}
      </div>
    </div>
  );
}

const TABS = [
  { key: 'home', label: 'Today', Icon: Home },
  { key: 'history', label: 'History', Icon: CalendarDays },
  { key: 'progress', label: 'Progress', Icon: TrendingUp },
  { key: 'more', label: 'More', Icon: Menu },
];

export function TabBar({ tab, onChange }) {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 bg-ink/80 backdrop-blur-xl border-t border-white/[0.06] pb-safe">
      <div className="max-w-lg mx-auto grid grid-cols-4">
        {TABS.map(({ key, label, Icon }) => {
          const on = tab === key;
          return (
            <button
              key={key}
              onClick={() => onChange(key)}
              aria-current={on ? 'page' : undefined}
              className={`flex flex-col items-center gap-1 pt-2.5 pb-2 transition ${on ? 'text-lime-400' : 'text-zinc-500 active:text-zinc-300'}`}
            >
              <Icon className="w-[22px] h-[22px]" strokeWidth={on ? 2.4 : 2} />
              <span className="text-[10px] font-semibold uppercase tracking-wider">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div
      key={toast.id}
      role="status"
      className="fixed left-1/2 top-[max(1rem,env(safe-area-inset-top))] z-[60] animate-toastIn pointer-events-none"
      style={{ transform: 'translateX(-50%)' }}
    >
      <div className={`flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl border backdrop-blur-xl ${
        toast.kind === 'pr' ? 'bg-amber-400/15 border-amber-400/40' : 'bg-ink-700/90 border-white/10'
      }`}>
        {toast.icon && <span className="text-xl" aria-hidden>{toast.icon}</span>}
        <div>
          <div className={`text-sm font-bold ${toast.kind === 'pr' ? 'text-amber-300' : 'text-zinc-100'}`}>{toast.title}</div>
          {toast.body && <div className="text-xs text-zinc-400 mt-0.5">{toast.body}</div>}
        </div>
      </div>
    </div>
  );
}

// Muscle chips used on cards.
export function MuscleTags({ muscles, labels, max = 3 }) {
  const primary = Object.entries(muscles).sort((a, b) => b[1] - a[1]).slice(0, max);
  if (!primary.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {primary.map(([m, f]) => (
        <span key={m} className={`text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-md ${f >= 1 ? 'bg-white/[0.08] text-zinc-300' : 'bg-white/[0.04] text-zinc-500'}`}>
          {labels[m]?.label || m}
        </span>
      ))}
    </div>
  );
}
