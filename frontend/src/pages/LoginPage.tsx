import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthForm, AuthInput, AuthLayout, AuthLink } from '@/components/auth/AuthUI';
import { useAppDispatch, useAppSelector } from '@/hooks/useAppDispatch';
import { clearError, login } from '@/features/auth/authSlice';

export default function LoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { loading, error } = useAppSelector((s) => s.auth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    dispatch(clearError());
    const result = await dispatch(login({ email, password }));
    if (login.fulfilled.match(result)) navigate('/');
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to continue chatting">
      <AuthForm onSubmit={onSubmit} submitLabel="Login" loading={loading} error={error}>
        <AuthInput
          label="Email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
        <AuthInput
          label="Password"
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
        <div className="text-right text-sm">
          <AuthLink to="/forgot-password">Forgot password?</AuthLink>
        </div>
      </AuthForm>
      <p className="mt-4 text-center text-sm text-[var(--text-secondary)]">
        Don&apos;t have an account? <AuthLink to="/register">Register</AuthLink>
      </p>
    </AuthLayout>
  );
}
