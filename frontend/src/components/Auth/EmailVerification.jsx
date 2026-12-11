import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight, FiMail } from 'react-icons/fi';
import { authAPI } from '../../services/api';
import AuthLayout, { AuthField, AuthNotice } from './AuthLayout';

function VerificationForm({ initialEmail, delivery, legacyLink, from }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState(() => {
    if (delivery === true) return 'We sent a code to ' + initialEmail + '.';
    if (delivery === null) return 'Check your inbox or spam folder for the latest verification code.';
    return '';
  });
  const [error, setError] = useState(() => {
    if (delivery === false) return 'Your account was created. We couldn’t send the verification email. Use the button below to try again.';
    return legacyLink ? 'Request a new verification code to continue.' : '';
  });

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;

    const send = event.nativeEvent.submitter?.value === 'send';
    if (send && !event.currentTarget.elements.namedItem('email').reportValidity()) return;

    const address = email.trim().toLowerCase();
    setError('');
    setMessage('');
    setBusy(send ? 'send' : 'verify');

    try {
      if (send) {
        const response = await authAPI.resendVerification({ email: address });
        setCode('');
        setMessage(response.message);
        return;
      }

      const response = await authAPI.verifyEmail({ email: address, code });
      navigate('/verify-email', { replace: true, state: { verified: true, email: response.email, from } });
    } catch (error) {
      setError(error.response?.data?.message || (send ? 'Could not request a code. Please try again.' : 'Could not verify your email. Please try again.'));
    } finally {
      setBusy('');
    }
  }

  return (
    <AuthLayout recovery title="Verify your email" description="Enter the 6-digit code from your email. The code expires in 10 minutes.">
      <form className="auth-form" aria-busy={Boolean(busy)} onSubmit={handleSubmit}>
        {message && <AuthNotice success>{message}</AuthNotice>}
        <AuthField label="Email address" name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={Boolean(busy)} />
        <AuthField
          label="Verification code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          required
          disabled={Boolean(busy)}
        />
        {error && <AuthNotice>{error}</AuthNotice>}
        <button className="auth-primary" type="submit" disabled={Boolean(busy)}>
          {busy === 'verify' ? 'Verifying…' : 'Verify email'} <FiArrowRight aria-hidden="true" />
        </button>
        <button className="auth-link cursor-pointer" type="submit" value="send" formNoValidate disabled={Boolean(busy)}>
          <FiMail aria-hidden="true" /> {busy === 'send' ? 'Requesting code…' : 'Send a verification code'}
        </button>
      </form>
      <p className="auth-footer"><Link className="auth-link" to="/login" state={{ email, from }}><FiArrowLeft aria-hidden="true" /> Back to sign in</Link></p>
    </AuthLayout>
  );
}

export default function EmailVerification() {
  const { hash, state } = useLocation();
  const email = typeof state?.email === 'string' ? state.email : '';
  if (state?.verified) {
    return (
      <AuthLayout recovery title="Email verified" description="Your Smart Farm AI account is ready to use.">
        <div className="auth-result">
          <Link className="auth-primary w-full" to="/login" replace state={{ email, from: state.from }}>Continue to sign in <FiArrowRight aria-hidden="true" /></Link>
        </div>
      </AuthLayout>
    );
  }
  return <VerificationForm key={email} initialEmail={email} delivery={state?.verificationEmailSent} legacyLink={Boolean(hash)} from={state?.from} />;
}
