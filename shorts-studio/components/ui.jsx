'use client';
import { ICON_PATHS } from '../lib/icons.mjs';

export function Icon({ name, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {(ICON_PATHS[name] || ICON_PATHS.bulb).map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

export function Segmented({ label, value, options, onChange }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} className={value === o.id ? 'on' : ''} onClick={() => onChange(o.id)} disabled={o.disabled} title={o.title}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Notice({ kind = 'info', children, onClose }) {
  return (
    <div className={`notice ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <Icon name="alert" />
      <div>{children}</div>
      {onClose && (
        <button type="button" className="icon-btn" aria-label="Dismiss" onClick={onClose}>
          <Icon name="x" size={16} />
        </button>
      )}
    </div>
  );
}

export function FileButton({ accept, onFile, icon = 'upload', children, disabled }) {
  return (
    <label className={`btn small ${disabled ? 'disabled' : ''}`}>
      <Icon name={icon} size={15} />
      {children}
      <input
        type="file"
        accept={accept}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onFile(f);
        }}
      />
    </label>
  );
}
