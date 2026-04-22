import React, { useEffect, useState, useCallback, createContext, useContext } from 'react';
import { createPortal } from 'react-dom';

type ToastVariant = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
  duration?: number;
}

interface ToastContextType {
  toast: (message: string, variant?: ToastVariant, duration?: number) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

const variantConfig: Record<ToastVariant, { icon: string; bg: string; text: string }> = {
  success: { icon: 'check_circle', bg: 'bg-secondary/10 border-secondary/20', text: 'text-secondary' },
  error: { icon: 'error', bg: 'bg-error/10 border-error/20', text: 'text-error' },
  warning: { icon: 'warning', bg: 'bg-tertiary/10 border-tertiary/20', text: 'text-tertiary' },
  info: { icon: 'info', bg: 'bg-primary/10 border-primary/20', text: 'text-primary' },
};

function ToastMessage({ item, onDismiss }: { item: ToastItem; onDismiss: (id: string) => void }) {
  const [exiting, setExiting] = useState(false);
  const cfg = variantConfig[item.variant];

  useEffect(() => {
    const timer = setTimeout(() => {
      setExiting(true);
      setTimeout(() => onDismiss(item.id), 300);
    }, item.duration ?? 4000);
    return () => clearTimeout(timer);
  }, [item.id, item.duration, onDismiss]);

  return (
    <div
      className={`flex items-center gap-3 px-5 py-3 rounded-xl border editorial-shadow backdrop-blur-sm ${cfg.bg} ${
        exiting ? 'animate-slide-out' : 'animate-slide-in'
      }`}
      dir="rtl"
    >
      <span className={`material-symbols-outlined text-xl ${cfg.text}`}>{cfg.icon}</span>
      <p className="text-sm font-semibold text-on-surface flex-1">{item.message}</p>
      <button
        onClick={() => { setExiting(true); setTimeout(() => onDismiss(item.id), 300); }}
        className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-on-surface/5 transition-colors"
      >
        <span className="material-symbols-outlined text-[16px] text-on-surface-variant">close</span>
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const toast = useCallback((message: string, variant: ToastVariant = 'info', duration?: number) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts(prev => [...prev, { id, message, variant, duration }]);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {createPortal(
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[9999] flex flex-col gap-3 w-full max-w-md pointer-events-none">
          {toasts.map(item => (
            <div key={item.id} className="pointer-events-auto">
              <ToastMessage item={item} onDismiss={dismiss} />
            </div>
          ))}
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  );
}
