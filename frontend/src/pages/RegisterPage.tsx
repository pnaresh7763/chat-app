import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthForm, AuthInput, AuthLayout, AuthLink } from '@/components/auth/AuthUI';
import { useAppDispatch, useAppSelector } from '@/hooks/useAppDispatch';
import { clearError, register } from '@/features/auth/authSlice';

export default function RegisterPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { loading, error } = useAppSelector((s) => s.auth);
  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
  });

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    dispatch(clearError());
    const result = await dispatch(register(form));
    if (register.fulfilled.match(result)) navigate('/');
  };

  return (
    <AuthLayout title="Create account" subtitle="Join ChatApp in seconds">
      <AuthForm onSubmit={onSubmit} submitLabel="Register" loading={loading} error={error}>
        <AuthInput
          label="Full name"
          required
          value={form.fullName}
          onChange={(e) => setForm({ ...form, fullName: e.target.value })}
        />
        <AuthInput
          label="Username"
          required
          value={form.username}
          onChange={(e) => setForm({ ...form, username: e.target.value })}
        />
        <AuthInput
          label="Email"
          type="email"
          required
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <AuthInput
          label="Password"
          type="password"
          required
          minLength={8}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
      </AuthForm>
      <p className="mt-4 text-center text-sm text-[var(--text-secondary)]">
        Already have an account? <AuthLink to="/login">Login</AuthLink>
      </p>
    </AuthLayout>
  );
}
