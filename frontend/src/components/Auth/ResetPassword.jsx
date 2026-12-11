import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowLeft, FiLock } from 'react-icons/fi';
import { authAPI } from '../../services/api';
import AuthLayout, { AuthField, AuthNotice } from './AuthLayout';

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    if (password !== confirmation) {
      setError({ text: 'The passwords don’t match. Enter the same password in both fields.' });
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const response = await authAPI.resetPassword(token, { password });
      authAPI.logout();
      toast.success(response.message || 'Your password was updated.');
      navigate('/login', { replace: true });
    } catch (error) {
      const failure = error.response?.data;
      setError({
        text: failure?.message || failure?.errors?.[0]?.msg || 'Could not update your password. Please try again.',
        showRecovery: failure?.code === 'INVALID_RESET_LINK',
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout recovery title="Reset your password" description="Choose a new password for your Smart Farm AI account.">
      <form className="auth-form" onSubmit={handleSubmit} aria-busy={loading}>
        <div className="auth-field-with-hint">
          <AuthField label="New password" name="password" type="password" autoComplete="new-password" aria-describedby="reset-password-hint" value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} required disabled={loading} />
          <p id="reset-password-hint" className="auth-field-hint">Use at least 6 characters.</p>
        </div>
        <AuthField label="Confirm new password" name="confirmation" type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} minLength={6} required disabled={loading} />
        {error && (
          <AuthNotice>
            <p>{error.text}</p>
            {error.showRecovery && <Link className="auth-link" to="/forgot-password">Request a new reset link</Link>}
          </AuthNotice>
        )}
        <button className="auth-primary" type="submit" disabled={loading}>
          <FiLock aria-hidden="true" /> {loading ? 'Saving…' : 'Save new password'}
        </button>
      </form>
      <div className="auth-footer"><Link className="auth-link" to="/login"><FiArrowLeft aria-hidden="true" /> Back to sign in</Link></div>
    </AuthLayout>
  );
}
