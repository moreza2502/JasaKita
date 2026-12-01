'use client';

/** Input rupiah dengan pemisah ribuan (id-ID). `value` & `onChange` memakai string digit mentah, mis. "1500000". */
export default function CurrencyInput({ value, onChange, placeholder, disabled, className = '', id, ariaLabel, suffix }: {
  value: string | number | null | undefined; onChange: (digits: string) => void; placeholder?: string; disabled?: boolean; className?: string; id?: string; ariaLabel?: string; suffix?: string;
}) {
  const digits = String(value ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  const shown = digits ? Number(digits).toLocaleString('id-ID') : '';
  return (
    <div className={`relative ${className}`}>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-ink-faint">Rp</span>
      <input id={id} aria-label={ariaLabel} className={`input !pl-10 tabular-nums ${suffix ? '!pr-16' : ''}`} inputMode="numeric" autoComplete="off" disabled={disabled}
        value={shown} placeholder={placeholder} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 13))} />
      {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-faint">/ {suffix}</span>}
    </div>
  );
}
