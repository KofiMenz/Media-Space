import { useState } from 'react';
import { useAuth } from '../auth.jsx';

function AuthModal({ onClose, onSuccess }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login'); // login | register
  const [role, setRole] = useState('advertiser');
  const [form, setForm] = useState({ name: '', email: '', password: '', company: '', phone: '' });
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      if (mode === 'login') await login(form.email, form.password);
      else await register({ ...form, role, acceptTerms });
      onSuccess?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-small" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <h2>{mode === 'login' ? 'Welcome back' : 'Create account'}</h2>
        <div className="auth-tabs">
          <button className={mode === 'login' ? 'auth-tab active' : 'auth-tab'} onClick={() => setMode('login')}>Sign in</button>
          <button className={mode === 'register' ? 'auth-tab active' : 'auth-tab'} onClick={() => setMode('register')}>Register</button>
        </div>

        {mode === 'register' && (
          <div className="role-picker">
            <button type="button" className={role === 'advertiser' ? 'role-card active' : 'role-card'} onClick={() => setRole('advertiser')}>
              <strong>Advertiser</strong><span>Book billboard space</span>
            </button>
            <button type="button" className={role === 'owner' ? 'role-card active' : 'role-card'} onClick={() => setRole('owner')}>
              <strong>Billboard Owner</strong><span>List & sell your boards</span>
            </button>
          </div>
        )}

        <form onSubmit={submit} className="list-form">
          {mode === 'register' && (
            <>
              <label>Full name *<input required value={form.name} onChange={set('name')} placeholder="Your name" /></label>
              {role === 'owner' && (
                <label>Company name *<input required value={form.company} onChange={set('company')} placeholder="e.g. Ghana Outdoor Media Ltd" /></label>
              )}
              <label>Phone<input value={form.phone} onChange={set('phone')} placeholder="+233 … (optional)" /></label>
            </>
          )}
          <label>Email *<input required type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" /></label>
          {mode === 'register' && role === 'owner' && (
            <label className="terms-check">
              <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} required />
              <span>I have read and agree to the <strong>Terms &amp; Conditions</strong> and <strong>Owner Commission Agreement</strong> (listing fee, platform commission, payout terms).</span>
            </label>
          )}
          <label>Password *<input required type="password" minLength={8} value={form.password} onChange={set('password')} placeholder={mode === 'register' ? 'Min. 8 characters' : 'Your password'} /></label>
          {error && <p className="form-error">{error}</p>}
          <button className="btn btn-primary btn-block" disabled={busy} type="submit">
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>
        {mode === 'register' && (
          <p className="auth-hint">Demo logins: demo@mediaspace.gh / password123 (owner) · advertiser@mediaspace.gh / advertiser123</p>
        )}
      </div>
    </div>
  );
}

export default AuthModal;
