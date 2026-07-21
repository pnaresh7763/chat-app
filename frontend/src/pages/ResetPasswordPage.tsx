import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AuthForm, AuthInput, AuthLayout, AuthLink } from '@/components/auth/AuthUI';
import { authApi } from '@/services/auth.api';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await authApi.resetPassword(token, password);
      navigate('/login');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setError(e.response?.data?.message ?? 'Reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Reset password" subtitle="Choose a new password">
      <AuthForm onSubmit={onSubmit} submitLabel="Reset password" loading={loading} error={error}>
        <AuthInput
          label="New password"
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </AuthForm>
      <p className="mt-4 text-center text-sm text-[var(--text-secondary)]">
        <AuthLink to="/login">Back to login</AuthLink>
      </p>
    </AuthLayout>
  );
}
