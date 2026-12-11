import { useId, useState } from 'react';
import { FiAlertCircle, FiCheckCircle, FiEye, FiEyeOff } from 'react-icons/fi';
import './auth.css';

export default function AuthLayout({ title, description, recovery = false, panelClassName, photo, children }) {
  const panelClass = ['auth-panel', recovery && 'auth-panel-recovery', panelClassName].filter(Boolean).join(' ');

  return (
    <div className="auth-page">
      <section className={panelClass} aria-labelledby="auth-title">
        {recovery && (
          <div className="auth-recovery-brand">
            <img src="/SMART%20FARM%20AI%20LOGO.png" alt="Smart Farm AI" />
          </div>
        )}
        <div className="auth-panel-body">
          <div className="auth-content">
            <h1 id="auth-title">{title}</h1>
            {description && <p className="auth-description">{description}</p>}
            {children}
          </div>
        </div>
        {!recovery && (
          <div className={photo ? 'auth-photo auth-photo-custom' : 'auth-photo'} aria-hidden="true">
            {photo && <img src={photo} alt="" loading="lazy" />}
          </div>
        )}
      </section>
    </div>
  );
}

export function AuthField({ label, type = 'text', disabled, ...props }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className={isPassword ? 'auth-password' : undefined}>
        <input id={id} type={isPassword && visible ? 'text' : type} disabled={disabled} {...props} />
        {isPassword && (
          <button
            type="button"
            className="auth-password-toggle"
            aria-controls={id}
            aria-label={visible ? 'Hide ' + label.toLowerCase() : 'Show ' + label.toLowerCase()}
            onClick={() => setVisible((current) => !current)}
            disabled={disabled}
          >
            {visible ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
          </button>
        )}
      </div>
    </div>
  );
}

export function AuthNotice({ children, success = false }) {
  return (
    <div className={success ? 'auth-notice auth-notice-success' : 'auth-notice'} role={success ? 'status' : 'alert'}>
      {success ? <FiCheckCircle aria-hidden="true" /> : <FiAlertCircle aria-hidden="true" />}
      <div>{children}</div>
    </div>
  );
}
