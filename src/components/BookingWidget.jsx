import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import { api } from '../api.js';

const fmtGhs = (pesewasOrGhs, isPesewas = false) =>
  `GH₵${(isPesewas ? pesewasOrGhs / 100 : pesewasOrGhs).toLocaleString('en-GH', { maximumFractionDigits: 2 })}`;

function BookingWidget({ board, commissionPercent = 15, onRequireAuth, onBooked }) {
  const { user } = useAuth();
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [avail, setAvail] = useState(null); // true/false/null
  const [result, setResult] = useState(null); // 'sent' | error
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const days = start && end ? Math.ceil((new Date(end) - new Date(start)) / 86400000) : 0;
  const months = days > 0 ? Math.max(0.5, Math.round((days / 30) * 10) / 10) : 0;
  const total = months ? board.price * months : 0;

  const checkAvailability = async () => {
    setError(''); setAvail(null);
    if (!start || !end || days <= 0) { setError('Pick a valid date range'); return; }
    try {
      const d = await api.availability(board.id, start, end);
      setAvail(d.available);
      if (!d.available) setError('Those dates clash with an existing booking.');
    } catch (e) { setError(e.message); }
  };

  const submit = async () => {
    if (!user) return onRequireAuth();
    setBusy(true); setError('');
    try {
      await api.createBooking({ boardId: Number(board.id), startDate: start, endDate: end });
      setResult('sent');
      onBooked?.();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  if (result === 'sent') {
    return <p className="inq-sent">✓ Booking request sent! The owner will review it — once approved you can pay securely to confirm your dates.</p>;
  }

  return (
    <div className="booking-widget">
      <div className="booking-dates">
        <label>Start date<input type="date" value={start} min={new Date().toISOString().slice(0, 10)} onChange={(e) => { setStart(e.target.value); setAvail(null); }} /></label>
        <label>End date<input type="date" value={end} min={start || new Date().toISOString().slice(0, 10)} onChange={(e) => { setEnd(e.target.value); setAvail(null); }} /></label>
      </div>
      {days > 0 && (
        <p className="booking-quote">
          ≈ {months} month{months === 1 ? '' : 's'} · <strong>{fmtGhs(total)}</strong>
          <span className="booking-fee"> (includes {commissionPercent}% platform fee)</span>
        </p>
      )}
      <div className="booking-actions">
        <button className="btn btn-outline btn-sm" onClick={checkAvailability} disabled={!start || !end}>
          Check availability
        </button>
        <button className="btn btn-primary btn-sm" onClick={submit} disabled={busy || !start || !end || avail === false}>
          {busy ? 'Sending…' : !user ? 'Sign in to book' : 'Request booking'}
        </button>
      </div>
      {avail === true && <p className="booking-ok">✓ Dates available</p>}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

export default BookingWidget;
