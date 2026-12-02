import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth.jsx';
import { api } from '../api.js';
import { BOARD_IMAGE_POOL } from '../data/billboards.js';
import BoardVisual from './BoardVisual.jsx';
import ListBoardModal from './ListBoardModal.jsx';

const fmt = (n) => `GH₵${Number(n).toLocaleString('en-GH')}`;
const fmtPesewas = (p) => `GH₵${(Number(p) / 100).toLocaleString('en-GH', { maximumFractionDigits: 2 })}`;
const typeLabel = { static: 'Static', digital: 'Digital', mobile: 'Mobile', banner: 'Banner' };
const bookingStatus = {
  pending: ['Pending approval', 'inq-new'],
  approved: ['Approved — awaiting payment', ''],
  paid: ['Paid & confirmed', ''],
  rejected: ['Rejected', ''],
  cancelled: ['Cancelled', ''],
};
const fmtDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function Dashboard({ onClose, onOpenBoard }) {
  const { user } = useAuth();
  const isOwner = user.role === 'owner';
  const [tab, setTab] = useState(isOwner ? 'boards' : 'bookings');
  const [boards, setBoards] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [listingFee, setListingFee] = useState(50);
  const [listingFeeTotal, setListingFeeTotal] = useState(55);
  const [listingFeeCommission, setListingFeeCommission] = useState(10);
  const [payout, setPayout] = useState({ bankCode: '', accountNumber: '' });
  const [payoutMsg, setPayoutMsg] = useState('');

  useEffect(() => {
    api.config().then((c) => {
      setListingFee(c.listingFeeGhs);
      setListingFeeTotal(c.listingFeeTotalGhs ?? c.listingFeeGhs);
      setListingFeeCommission(c.listingFeeCommissionPercent || 0);
    }).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setError('');
    try {
      if (isOwner) {
        const [b, i, bk] = await Promise.all([api.myBoards(), api.myInquiries(), api.ownerBookings()]);
        setBoards(b.boards); setInquiries(i.inquiries); setBookings(bk.bookings);
      } else {
        const [i, bk] = await Promise.all([api.sentInquiries(), api.myBookings()]);
        setInquiries(i.inquiries); setBookings(bk.bookings);
      }
    } catch (e) { setError(e.message); }
  }, [isOwner]);

  useEffect(() => { load(); }, [load]);

  const remove = async (id) => {
    if (!window.confirm('Delete this board listing?')) return;
    setBusyId(id);
    try { await api.deleteBoard(id); setBoards((bs) => bs.filter((b) => b.id !== id)); }
    catch (e) { alert(e.message); }
    finally { setBusyId(null); }
  };

  const setStatus = async (id, status) => {
    try {
      await api.setInquiryStatus(id, status);
      setInquiries((is) => is.map((i) => i.id === id ? { ...i, status } : i));
    } catch (e) { alert(e.message); }
  };

  const bookingAction = async (id, action) => {
    try {
      const { booking } = await api.setBookingStatus(id, action);
      setBookings((bs) => bs.map((b) => b.id === id ? booking : b));
    } catch (e) { alert(e.message); }
  };

  const payBooking = async (id) => {
    setBusyId(id);
    try {
      const pay = await api.payBooking(id);
      if (pay.authorizationUrl) { window.location.href = pay.authorizationUrl; return; }
      await api.verifyBookingPayment(pay.reference);
      await load();
    } catch (e) { alert(e.message); }
    finally { setBusyId(null); }
  };

  const submitBoard = async (form, id) => {
    if (id) {
      const { board } = await api.updateBoard(id, form);
      setBoards((bs) => bs.map((b) => b.id === id ? board : b));
      return;
    }
    const image = form.image || BOARD_IMAGE_POOL[Math.floor(Math.random() * BOARD_IMAGE_POOL.length)];
    // Pay-first: fee is charged before the board record is created
    const pay = await api.initializeListingPayment({ ...form, image });
    if (pay.authorizationUrl) {
      window.location.href = pay.authorizationUrl;
      return;
    }
    await api.verifyPayment(pay.reference);
    const fresh = await api.myBoards();
    setBoards(fresh.boards);
  };

  const savePayout = async (e) => {
    e.preventDefault();
    setPayoutMsg('');
    try {
      const d = await api.createSubaccount(payout);
      setPayoutMsg(`Payout account linked${d.mock ? ' (mock mode)' : ''}. Code: ${d.subaccountCode}`);
    } catch (err) { setPayoutMsg(err.message); }
  };

  const tabs = isOwner
    ? [['boards', `My boards (${boards.length})`], ['bookings', `Bookings (${bookings.filter((b) => b.status === 'pending').length} new)`], ['inquiries', `Inquiries (${inquiries.filter((i) => i.status === 'new').length} new)`], ['payout', 'Payout setup']]
    : [['bookings', `My bookings (${bookings.length})`], ['inquiries', 'My inquiries']];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-dash" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <div className="dash-head">
          <div>
            <h2>{isOwner ? 'Owner dashboard' : 'My account'}</h2>
            <p className="modal-sub">{user.name}{user.company ? ` · ${user.company}` : ''} · {user.email}</p>
          </div>
          {isOwner && <button className="btn btn-primary" onClick={() => setEditing('new')}>+ New board</button>}
        </div>

        {error && <p className="form-error">{error}</p>}

        <div className="auth-tabs">
          {tabs.map(([key, label]) => (
            <button key={key} className={tab === key ? 'auth-tab active' : 'auth-tab'} onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>

        {tab === 'boards' && isOwner && (
          <div className="dash-boards">
            {boards.length === 0 && <p className="dash-empty">No boards yet — add your first listing.</p>}
            {boards.map((b) => (
              <div className="dash-board" key={b.id}>
                <div className="dash-board-img"><BoardVisual board={b} /></div>
                <div className="dash-board-info">
                  <strong>{b.company}</strong>
                  <span>{b.area}, {b.city} · {typeLabel[b.type]} · {fmt(b.price)} {b.period}</span>
                  <span className="dash-meta">
                    {b.size} · ≈{Number(b.impressions).toLocaleString('en-GH')} weekly impressions
                    {b.status === 'pending_payment' && <em className="status-pending"> · awaiting payment</em>}
                    {b.status === 'suspended' && <em className="status-suspended"> · suspended</em>}
                  </span>
                </div>
                <div className="dash-board-actions">
                  <button className="btn btn-outline btn-sm" onClick={() => onOpenBoard?.(b)}>View</button>
                  <button className="btn btn-outline btn-sm" onClick={() => setEditing(b)}>Edit</button>
                  <button className="btn btn-outline btn-sm" disabled={busyId === b.id} onClick={() => remove(b.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'bookings' && (
          <div className="dash-inquiries">
            {bookings.length === 0 && <p className="dash-empty">No bookings yet.</p>}
            {bookings.map((bk) => {
              const [label, cls] = bookingStatus[bk.status] || [bk.status, ''];
              return (
                <div className={`inq-card ${cls}`} key={bk.id}>
                  <div className="inq-head">
                    <strong>{isOwner ? bk.advertiser_name : bk.board_company}</strong>
                    <span className="inq-board">
                      {isOwner ? `${bk.area}, ${bk.city}` : `${bk.area}, ${bk.city} · ${bk.size}`}
                    </span>
                    <span className={`inq-status inq-status-${bk.status}`}>{label}</span>
                  </div>
                  <p className="inq-msg">
                    {fmtDate(bk.start_date)} → {fmtDate(bk.end_date)} · ≈{bk.months} month{bk.months === 1 ? '' : 's'} ·{' '}
                    <strong>{fmtPesewas(bk.amount)}</strong>
                    {isOwner && bk.status === 'paid' && (
                      <span className="booking-split">
                        {' '}· you earn ≈{fmtPesewas(Math.round(bk.amount * (1 - bk.commission_percent / 100)))}
                        {' '}({bk.commission_percent}% platform fee)
                      </span>
                    )}
                  </p>
                  <div className="inq-contact">
                    {isOwner && <a href={`mailto:${bk.advertiser_email}`}>{bk.advertiser_email}</a>}
                    {!isOwner && bk.status === 'approved' && (
                      <button className="btn btn-primary btn-sm" disabled={busyId === bk.id} onClick={() => payBooking(bk.id)}>
                        {busyId === bk.id ? 'Processing…' : `Pay ${fmtPesewas(bk.amount)}`}
                      </button>
                    )}
                  </div>
                  {isOwner && bk.status === 'pending' && (
                    <div className="inq-actions">
                      <button className="btn btn-primary btn-sm" onClick={() => bookingAction(bk.id, 'approve')}>Approve</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => bookingAction(bk.id, 'reject')}>Reject</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'inquiries' && (
          <div className="dash-inquiries">
            {inquiries.length === 0 && <p className="dash-empty">No inquiries yet.</p>}
            {inquiries.map((i) => (
              <div className={`inq-card ${i.status === 'new' ? 'inq-new' : ''}`} key={i.id}>
                <div className="inq-head">
                  <strong>{i.name}</strong>
                  <span className="inq-board">re: {i.board_company} — {i.area}, {i.city}</span>
                  <span className="inq-date">{new Date(i.created_at.replace(' ', 'T') + 'Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </div>
                <p className="inq-msg">{i.message}</p>
                <div className="inq-contact">
                  <a href={`mailto:${i.email}`}>{i.email}</a>
                  {i.phone && <a href={`tel:${i.phone}`}>{i.phone}</a>}
                </div>
                {isOwner && (
                  <div className="inq-actions">
                    {i.status === 'new' && <button className="btn btn-outline btn-sm" onClick={() => setStatus(i.id, 'read')}>Mark read</button>}
                    {i.status !== 'archived' && <button className="btn btn-ghost btn-sm" onClick={() => setStatus(i.id, 'archived')}>Archive</button>}
                    {i.status === 'archived' && <button className="btn btn-ghost btn-sm" onClick={() => setStatus(i.id, 'new')}>Reopen</button>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'payout' && isOwner && (
          <div className="payout-box">
            <h3>Payout account</h3>
            <p className="modal-sub">
              Link your Ghana bank account to receive your share of every booking automatically.
              Media Space keeps {user ? '' : ''}a platform commission on each rental.
            </p>
            <form className="list-form" onSubmit={savePayout}>
              <div className="form-row">
                <label>Bank code
                  <input required value={payout.bankCode} onChange={(e) => setPayout((p) => ({ ...p, bankCode: e.target.value }))} placeholder="e.g. 058 (GCB)" />
                </label>
                <label>Account number
                  <input required value={payout.accountNumber} onChange={(e) => setPayout((p) => ({ ...p, accountNumber: e.target.value }))} placeholder="10-digit account number" />
                </label>
              </div>
              {payoutMsg && <p className={payoutMsg.startsWith('Payout') ? 'inq-sent' : 'form-error'}>{payoutMsg}</p>}
              <button className="btn btn-primary" type="submit">Link payout account</button>
            </form>
          </div>
        )}
      </div>

      {editing && (
        <ListBoardModal
          initial={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSubmit={submitBoard}
          listingFee={listingFee}
          listingFeeTotal={listingFeeTotal}
          listingFeeCommissionPercent={listingFeeCommission}
        />
      )}
    </div>
  );
}

export default Dashboard;
