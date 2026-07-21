import type { FormEvent, InputHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-full items-center justify-center bg-[linear-gradient(160deg,#0b141a_0%,#0f2c24_45%,#00a884_160%)] p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-[var(--bg-sidebar)] shadow-2xl">
        <div className="bg-[var(--accent)] px-6 py-8 text-white">
          <div className="mb-4 flex items-center gap-2 text-2xl font-semibold">
            <MessageCircle className="h-7 w-7" />
            ChatApp
          </div>
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-white/80">{subtitle}</p>
        </div>
        <div className="px-6 py-6">{children}</div>
        {footer && (
          <div className="border-t border-[var(--border)] px-6 py-4 text-sm text-[var(--text-secondary)]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

interface AuthFormProps {
  onSubmit: (e: FormEvent) => void;
  children: ReactNode;
  submitLabel: string;
  loading?: boolean;
  error?: string | null;
}

export function AuthForm({ onSubmit, children, submitLabel, loading, error }: AuthFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && (
        <div className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-[var(--danger)]">
          {error}
        </div>
      )}
      {children}
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
      >
        {loading ? 'Please wait…' : submitLabel}
      </button>
    </form>
  );
}

export function AuthInput(props: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const { label, className, ...rest } = props;
  return (
    <label className="block space-y-1.5">
      <span className="text-sm text-[var(--text-secondary)]">{label}</span>
      <input
        {...rest}
        className={`w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2.5 text-[var(--text-primary)] outline-none focus:border-[var(--accent)] ${className ?? ''}`}
      />
    </label>
  );
}

export function AuthLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="text-[var(--accent)] hover:underline">
      {children}
    </Link>
  );
}
