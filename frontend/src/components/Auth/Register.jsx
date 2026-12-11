import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight, FiCheck } from 'react-icons/fi';
import { authAPI } from '../../services/api';
import AuthLayout, { AuthField, AuthNotice } from './AuthLayout';

const cropOptions = ['Maize', 'Sorghum', 'Beans', 'Vegetables', 'Cassava', 'Millet', 'Other'];

const Register = () => {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(1);
  const [showPasswordMismatch, setShowPasswordMismatch] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    location: '',
    farmSize: '',
    primaryCrops: [],
    password: '',
    confirmPassword: '',
  });
  const passwordMismatch = showPasswordMismatch && formData.password !== formData.confirmPassword;

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
  };

  const handleCropToggle = (crop) => {
    setFormData((previous) => {
      const exists = previous.primaryCrops.includes(crop);
      return {
        ...previous,
        primaryCrops: exists
          ? previous.primaryCrops.filter((item) => item !== crop)
          : [...previous.primaryCrops, crop],
      };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setError('');

    if (step === 1) {
      if (!formData.name.trim()) {
        setError('Enter your full name.');
        event.currentTarget.elements.namedItem('name').focus();
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        setShowPasswordMismatch(true);
        event.currentTarget.elements.confirmPassword.focus();
        return;
      }
      setShowPasswordMismatch(false);
      setStep(2);
      return;
    }

    if (formData.primaryCrops.length === 0) {
      setError('Select at least one crop.');
      return;
    }

    setLoading(true);

    const email = formData.email.trim().toLowerCase();
    try {
      const response = await authAPI.register({
        name: formData.name.trim(),
        email,
        phone: formData.phone.trim() || undefined,
        location: formData.location.trim(),
        farmSize: formData.farmSize ? parseFloat(formData.farmSize) : undefined,
        primaryCrops: formData.primaryCrops,
        password: formData.password,
      });

      navigate('/verify-email', {
        replace: true,
        state: { email: response.data.email, verificationEmailSent: response.data.verificationEmailSent, from: state?.from }
      });
    } catch (error) {
      const failure = error.response?.data;
      if (failure?.code === 'EMAIL_VERIFICATION_REQUIRED') {
        navigate('/verify-email', { replace: true, state: { email, from: state?.from } });
        return;
      }
      const field = failure?.field || failure?.errors?.[0]?.path;
      if (field && field !== 'primaryCrops') setStep(1);
      setError(failure?.message || failure?.errors?.[0]?.msg || 'Could not create your account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      description="Set up your farmer profile with Smart Farm AI."
      panelClassName="auth-panel-register"
      photo="/media/farmers-market.jpg"
    >
      <ol className="auth-register-steps" aria-label="Registration progress">
        <li aria-current={step === 1 ? 'step' : undefined}><span>1</span> Profile</li>
        <li aria-current={step === 2 ? 'step' : undefined}><span>2</span> Crops</li>
      </ol>

      <form onSubmit={handleSubmit} className="auth-form" aria-busy={loading}>
        {step === 1 ? (
          <div className="auth-register-fields">
            <AuthField label="Full name" name="name" autoComplete="name" maxLength={50} value={formData.name} onChange={handleChange} required />
            <div className="auth-field-with-hint">
              <AuthField label="Email address" name="email" type="email" autoComplete="username" aria-describedby="registration-email-hint" value={formData.email} onChange={handleChange} required />
              <p id="registration-email-hint" className="auth-field-hint">We’ll send a 6-digit verification code to this address.</p>
            </div>
            <AuthField label="Phone (optional)" name="phone" type="tel" autoComplete="tel" value={formData.phone} onChange={handleChange} />
            <div className="auth-field">
              <label htmlFor="registration-location">Location</label>
              <select id="registration-location" name="location" value={formData.location} onChange={handleChange} required>
                <option value="">Choose your location</option>
                {['Kakuma', 'Lodwar', 'Turkana', 'Other'].map((location) => <option value={location} key={location}>{location}</option>)}
              </select>
            </div>
            <div className="col-span-full">
              <AuthField label="Farm size (acres, optional)" name="farmSize" type="number" min="0.1" step="0.01" value={formData.farmSize} onChange={handleChange} />
            </div>
            <div className="auth-field-with-hint">
              <AuthField label="Password" name="password" type="password" autoComplete="new-password" minLength={6} aria-describedby="registration-password-hint" value={formData.password} onChange={handleChange} required />
              <p id="registration-password-hint" className="auth-field-hint">Use at least 6 characters.</p>
            </div>
            <div className="auth-field-with-hint">
              <AuthField label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password"
                value={formData.confirmPassword} onChange={handleChange} required aria-invalid={passwordMismatch || undefined}
                aria-describedby={passwordMismatch ? 'registration-password-mismatch' : undefined} />
              {passwordMismatch && (
                <p id="registration-password-mismatch" className="text-sm text-red-800" role="alert">
                  Passwords don’t match.
                </p>
              )}
            </div>
          </div>
        ) : (
          <fieldset aria-describedby="registration-crop-hint">
            <legend className="auth-register-legend">Which crops do you grow?</legend>
            <p id="registration-crop-hint" className="auth-field-hint">Select at least one crop.</p>
            <div className="auth-register-crops">
              {cropOptions.map((crop) => {
                const selected = formData.primaryCrops.includes(crop);
                return (
                  <button
                    key={crop}
                    type="button"
                    className="auth-register-crop"
                    aria-pressed={selected}
                    disabled={loading}
                    onClick={() => handleCropToggle(crop)}
                  >
                    {crop} {selected && <FiCheck aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        {error && <AuthNotice>{error}</AuthNotice>}
        <div className="auth-register-actions">
          {step === 2 && (
            <button
              type="button"
              className="auth-register-back"
              disabled={loading}
              onClick={() => { setError(''); setStep(1); }}
            >
              <FiArrowLeft aria-hidden="true" /> Back
            </button>
          )}
          <button className="auth-primary" type="submit" disabled={loading}>
            {loading ? 'Creating account…' : step === 1 ? 'Continue' : 'Create account'}
            {!loading && <FiArrowRight aria-hidden="true" />}
          </button>
        </div>
      </form>

      <p className="auth-footer">Already have an account? <Link className="auth-link" to="/login" state={{ from: state?.from }}>Sign in</Link></p>
    </AuthLayout>
  );
};

export default Register;
