import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import { api } from '../api.js';

function InquiryForm({ board, onRequireAuth }) {
  const { user } = useAuth();
  const [message, setMessage] = useState(`Hello ${board.company}, I'm interested in advertising on your ${board.size} board in ${board.area}, ${board.city}. Please share availability and rates.`);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (sent) {
    return <p className="inq-sent">✓ Inquiry sent! The owner will respond via your contact details. Track it under “My inquiries”.</p>;
  }

  if (!user) {
    return (
      <div className="inq-guest">
        <p>Sign in as an advertiser to send an inquiry directly through Media Space.</p>
        <button className="btn btn-outline btn-sm" onClick={onRequireAuth}>Sign in to inquire</button>
      </div>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api.sendInquiry({
        boardId: Number(board.id), name: user.name, email: user.email,
        phone: user.phone || '', message,
      });
      setSent(true);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <form className="inq-form" onSubmit={submit}>
      <textarea rows="3" value={message} onChange={(e) => setMessage(e.target.value)} required />
      {error && <p className="form-error">{error}</p>}
      <button className="btn btn-primary btn-sm" disabled={busy || !message.trim()}>
        {busy ? 'Sending…' : 'Send inquiry'}
      </button>
    </form>
  );
}

export default InquiryForm;
