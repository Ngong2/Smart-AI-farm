import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight, FiShield } from 'react-icons/fi';
import { authAPI } from '../../services/api';
import { getStoredUser } from '../../services/session';
import { AuthField, AuthNotice } from './AuthLayout';
import FarmPhoto from '../Layout/FarmPhoto';

export default function AdminLogin() {
  const navigate = useNavigate();
  const isAdmin = localStorage.getItem('token') && getStoredUser()?.role === 'admin';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (isAdmin) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;

    const submittedUsername = username.trim();
    if (!submittedUsername) {
      setError('Enter your admin username or email.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const response = await authAPI.adminLogin({ username: submittedUsername, password });
      if (!response?.success || !response.data?.token) {
        setError(response?.message || 'Check your admin sign-in details and try again.');
        return;
      }

      navigate('/dashboard', { replace: true });
    } catch (error) {
      setError(error.response?.data?.message || 'Could not sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page grid min-h-dvh place-items-center">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-farm-line bg-white shadow-[0_20px_60px_#133f2c17] md:grid-cols-[0.92fr_1fr]">
        <div className="admin-login-photo photo-hero flex flex-col justify-between gap-12 px-6 py-5 md:min-h-[525px] md:px-9 md:py-8">
          <FarmPhoto className="photo-hero-image" src="/media/field-hero.jpg" width="1440" height="810" />
          <div className="flex items-center gap-3 text-lg font-bold tracking-tight">
            <img className="rounded-lg" src="/media/brand-mark.png" width="42" height="42" alt="" />
            Smart Farm AI
          </div>
          <div className="hidden max-w-xs md:block">
            <p className="font-serif text-4xl leading-tight tracking-tight text-white">Platform administration</p>
            <p className="mt-3 text-sm leading-6 text-farm-surface">Review field activity, publish advisories, and respond to support requests.</p>
          </div>
        </div>

        <section className="auth-panel-body" aria-labelledby="admin-title">
          <div className="auth-content">
            <span className="mb-4 grid size-11 place-items-center rounded-xl bg-farm-soft text-xl text-farm-green">
              <FiShield aria-hidden="true" />
            </span>
            <h1 id="admin-title">Admin sign-in</h1>
            <p className="auth-description">Sign in with your administrator credentials.</p>

            <form className="auth-form" onSubmit={handleSubmit}>
              <AuthField
                label="Username or admin email"
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
                disabled={loading}
              />
              <AuthField
                label="Password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                disabled={loading}
              />
              {error && <AuthNotice>{error}</AuthNotice>}
              <button className="auth-primary" type="submit" disabled={loading}>
                {loading ? 'Signing in…' : 'Sign in'} <FiArrowRight aria-hidden="true" />
              </button>
            </form>

            <div className="auth-footer">
              <Link className="auth-link" to="/"><FiArrowLeft aria-hidden="true" /> Back to website</Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
