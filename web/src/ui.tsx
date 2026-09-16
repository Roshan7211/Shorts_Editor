import type { ReactNode } from 'react';

/** Small shared primitives so the screens stay readable. */

export function Panel({
  title,
  subtitle,
  actions,
  children,
}: {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[var(--color-edge)] bg-[var(--color-panel)] p-5">
      {(title || actions) && (
        <header className="mb-4 flex items-start justify-between gap-4">
          <div>
            {title && <h2 className="text-lg font-semibold tracking-tight">{title}</h2>}
            {subtitle && <p className="mt-1 text-sm text-cream/55">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Button({
  children,
  onClick,
  variant = 'default',
  disabled,
  type = 'button',
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'default' | 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  const styles = {
    default: 'bg-[var(--color-edge)] hover:bg-[#3c3934] text-cream',
    primary: 'bg-[var(--color-clay)] hover:bg-[#f05f49] text-white font-semibold',
    ghost: 'bg-transparent hover:bg-[var(--color-edge)] text-cream/70',
    danger: 'bg-transparent hover:bg-red-900/40 text-red-300/80',
  }[variant];

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`rounded-lg px-3.5 py-2 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${styles}`}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-cream/50">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-cream/40">{hint}</span>}
    </label>
  );
}

const inputBase =
  'w-full rounded-lg border border-[var(--color-edge)] bg-[#131210] px-3 py-2 text-sm text-cream ' +
  'placeholder:text-cream/25 focus:border-[var(--color-clay)] focus:outline-none';

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={inputBase} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputBase} min-h-20 resize-y leading-relaxed`} />;
}

export function Banner({ kind, children }: { kind: 'error' | 'warn' | 'info'; children: ReactNode }) {
  const styles = {
    error: 'border-red-500/30 bg-red-950/40 text-red-200',
    warn: 'border-amber-500/30 bg-amber-950/30 text-amber-100',
    info: 'border-[var(--color-edge)] bg-[#131210] text-cream/70',
  }[kind];
  return <div className={`rounded-lg border px-4 py-3 text-sm ${styles}`}>{children}</div>;
}

export function Spinner() {
  return (
    <span className="inline-block size-3.5 animate-spin rounded-full border-2 border-cream/25 border-t-[var(--color-clay)]" />
  );
}
