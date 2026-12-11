import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowRight } from 'react-icons/fi';
import { authAPI } from '../../services/api';
import { farmerReturnPath, workspaceHome } from '../../services/session';
import AuthLayout, { AuthField, AuthNotice } from './AuthLayout';

export default function Login() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [searchParams] = useSearchParams();
  const from = farmerReturnPath(state?.from ?? searchParams.get('next'));
  const [email, setEmail] = useState(() => typeof state?.email === 'string' ? state.email : '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);

    try {
      const response = await authAPI.login({ email: email.trim().toLowerCase(), password });
      if (!response?.success || !response.data?.token) {
        setError(response?.message || 'Check your email and password and try again.');
        return;
      }

      const role = response.data.role;
      const destination = role === 'farmer' && from ? from : workspaceHome(role);
      toast.success('Signed in successfully.');
      navigate(destination, { replace: true });
    } catch (error) {
      if (error.response?.data?.code === 'EMAIL_VERIFICATION_REQUIRED') {
        navigate('/verify-email', { replace: true, state: { email: email.trim().toLowerCase(), from } });
        return;
      }
      setError(error.response?.data?.message || 'Could not sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Sign in to Smart Farm AI" description="Access crop disease checks, soil advice, and weather alerts.">
      <form className="auth-form" onSubmit={handleSubmit}>
        <AuthField label="Email address" name="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={loading} />
        <AuthField label="Password" name="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required disabled={loading} />
        <Link className="auth-link auth-help" to="/forgot-password">Forgot password?</Link>
        {error && <AuthNotice>{error}</AuthNotice>}
        <button className="auth-primary" type="submit" disabled={loading}>
          {loading ? 'Signing in…' : 'Sign in'} <FiArrowRight aria-hidden="true" />
        </button>
      </form>
      <div className="auth-footer grid gap-2">
        <p>New to Smart Farm AI? <Link className="auth-link" to="/register" state={{ from }}>Create an account</Link></p>
      </div>
    </AuthLayout>
  );
}
