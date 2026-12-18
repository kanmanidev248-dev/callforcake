import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface RadioSelectOption {
  value: string;
  label: string;
}

interface RadioSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: RadioSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
}

/** Custom dropdown whose options render as themed radio choices (no native blue select highlight). */
const RadioSelect = ({ value, onChange, options, placeholder = 'Select an option', disabled = false, ariaLabel }: RadioSelectProps) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={`radio-select${open ? ' is-open' : ''}${disabled ? ' is-disabled' : ''}`} ref={wrapRef}>
      <button
        type="button"
        className="radio-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={current ? '' : 'radio-select-placeholder'}>{current ? current.label : placeholder}</span>
        <ChevronDown size={16} className="radio-select-chevron" aria-hidden />
      </button>

      {open && (
        <div id={listId} className="radio-select-menu" role="radiogroup" aria-label={ariaLabel}>
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                type="button"
                key={opt.value}
                role="radio"
                aria-checked={active}
                className={`radio-select-option${active ? ' active' : ''}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                <span className="radio-dot" aria-hidden />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default RadioSelect;
