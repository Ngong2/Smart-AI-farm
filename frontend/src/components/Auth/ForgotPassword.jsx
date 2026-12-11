import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft, FiMail } from 'react-icons/fi';
import { authAPI } from '../../services/api';
import AuthLayout, { AuthField, AuthNotice } from './AuthLayout';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);

    try {
      const emailAddress = email.trim().toLowerCase();
      await authAPI.forgotPassword({ email: emailAddress });
      setEmail(emailAddress);
      setSubmitted(true);
    } catch (error) {
      setError(error.response?.data?.message || 'Could not send a reset link. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      recovery
      title={submitted ? 'Check your email' : 'Forgot your password?'}
      description={submitted ? undefined : 'Enter the email address you use to sign in. We’ll send you a link to reset your password.'}
    >
      {submitted ? (
        <div className="auth-result">
          <AuthNotice success>If <strong>{email}</strong> matches an account, check your inbox or spam folder for a password reset link.</AuthNotice>
          <button type="button" className="auth-link cursor-pointer" onClick={() => setSubmitted(false)}>Request another link</button>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} aria-busy={loading}>
          <AuthField label="Email address" name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required disabled={loading} />
          {error && <AuthNotice>{error}</AuthNotice>}
          <button className="auth-primary" type="submit" disabled={loading}>
            <FiMail aria-hidden="true" /> {loading ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}
      <div className="auth-footer"><Link className="auth-link" to="/login"><FiArrowLeft aria-hidden="true" /> Back to sign in</Link></div>
    </AuthLayout>
  );
}
