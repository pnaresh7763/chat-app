import { useState, type FormEvent } from 'react';
import { AuthForm, AuthInput, AuthLayout, AuthLink } from '@/components/auth/AuthUI';
import { authApi } from '@/services/auth.api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { data } = await authApi.forgotPassword(email);
      setMessage(data.message);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setError(e.response?.data?.message ?? 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Forgot password" subtitle="We'll email you a reset link">
      {message ? (
        <p className="rounded-lg bg-emerald-500/10 px-3 py-3 text-sm text-[var(--accent)]">
          {message}
        </p>
      ) : (
        <AuthForm onSubmit={onSubmit} submitLabel="Send reset link" loading={loading} error={error}>
          <AuthInput
            label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </AuthForm>
      )}
      <p className="mt-4 text-center text-sm text-[var(--text-secondary)]">
        <AuthLink to="/login">Back to login</AuthLink>
      </p>
    </AuthLayout>
  );
}
