import { useEffect, useState } from 'react';
import { ArrowUp, Minus, Plus } from 'lucide-react';

export const Loader = ({ label = 'Loading…' }: { label?: string }) => (
  <div className="loader" role="status">
    <span className="loader-dot" />
    <span className="loader-dot" />
    <span className="loader-dot" />
    <span className="sr-only">{label}</span>
  </div>
);

export const BackToTop = () => {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 400);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <button className={`back-to-top${show ? ' show' : ''}`} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top">
      <ArrowUp size={20} />
    </button>
  );
};

export const QuantityInput = ({ value, onChange, label, min = 1 }: { value: number; onChange: (n: number) => void; label: string; min?: number }) => (
  <div className="quantity">
    <button type="button" onClick={() => onChange(Math.max(min, value - 1))} aria-label={`Decrease ${label}`}>
      <Minus size={14} />
    </button>
    <input
      type="number"
      min={min}
      max={99}
      value={value}
      aria-label={label}
      onChange={(e) => {
        const n = parseInt(e.target.value, 10);
        onChange(Number.isFinite(n) ? Math.min(99, Math.max(min, n)) : min);
      }}
    />
    <button type="button" onClick={() => onChange(Math.min(99, value + 1))} aria-label={`Increase ${label}`}>
      <Plus size={14} />
    </button>
  </div>
);

export const Notice = ({ type = 'info', children }: { type?: 'info' | 'error' | 'success'; children: React.ReactNode }) => (
  <div className={`notice notice-${type}`} role={type === 'error' ? 'alert' : 'status'}>
    {children}
  </div>
);
