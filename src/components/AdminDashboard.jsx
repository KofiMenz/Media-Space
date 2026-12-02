import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import BoardVisual from './BoardVisual.jsx';

const fmtGhs = (pesewas) => `GH₵${(Number(pesewas) / 100).toLocaleString('en-GH', { maximumFractionDigits: 2 })}`;
const fmtNum = (n) => Number(n).toLocaleString('en-GH');
const typeLabel = { static: 'Static', digital: 'Digital', mobile: 'Mobile', banner: 'Banner' };
const boardStatusLabel = { active: 'Active', pending_payment: 'Awaiting payment', suspended: 'Suspended' };
const bookingStatusLabel = { pending: 'Pending', approved: 'Approved', paid: 'Paid', rejected: 'Rejected', cancelled: 'Cancelled' };
const fmtDate = (d) => d ? new Date(String(d).replace(' ', 'T') + (String(d).includes('T') ? '' : 'Z')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

function AdminDashboard({ onClose }) {
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [boards, setBoards] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [s, u, b, bk, t, iq] = await Promise.all([
        api.adminStats(), api.adminUsers(), api.adminBoards(), api.adminBookings(), api.adminTransactions(), api.adminInquiries(),
      ]);
      setStats(s); setUsers(u.users); setBoards(b.boards); setBookings(bk.bookings);
      setTransactions(t.transactions); setInquiries(iq.inquiries);
    } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggleUser = async (u) => {
    try { await api.adminSetUserActive(u.id, !u.is_active); load(); } catch (e) { alert(e.message); }
  };
  const setBoardStatus = async (id, status) => {
    try { await api.adminSetBoardStatus(id, status); load(); } catch (e) { alert(e.message); }
  };
  const deleteBoard = async (id) => {
    if (!window.confirm('Permanently delete this board and its bookings/inquiries?')) return;
    try { await api.adminDeleteBoard(id); load(); } catch (e) { alert(e.message); }
  };
  const cancelBooking = async (id) => {
    if (!window.confirm('Cancel this booking?')) return;
    try { await api.adminCancelBooking(id); load(); } catch (e) { alert(e.message); }
  };

  const tabs = [
    ['overview', 'Overview'], ['users', 'Users'], ['boards', 'Boards'],
    ['bookings', 'Bookings'], ['transactions', 'Payments'], ['inquiries', 'Inquiries'],
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-dash modal-admin" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <div className="dash-head">
          <div>
            <h2>Admin console</h2>
            <p className="modal-sub">MindsEYE Cr8tive — Media Space platform management</p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={load}>Refresh</button>
        </div>
        {error && <p className="form-error">{error}</p>}

        <div className="auth-tabs">
          {tabs.map(([k, l]) => (
            <button key={k} className={tab === k ? 'auth-tab active' : 'auth-tab'} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>

        {tab === 'overview' && stats && (
          <div className="admin-stats">
            <div className="stat-card"><span>Users</span><strong>{stats.users.total}</strong><em>{stats.users.owners} owners · {stats.users.advertisers} advertisers</em></div>
            <div className="stat-card"><span>Boards live</span><strong>{stats.boards.active}</strong><em>{stats.boards.pendingPayment} awaiting payment · {stats.boards.suspended} suspended</em></div>
            <div className="stat-card"><span>Bookings</span><strong>{stats.bookings.total}</strong><em>{stats.bookings.paid} paid · {stats.bookings.pending} pending</em></div>
            <div className="stat-card gold"><span>Commission earned</span><strong>{fmtGhs(stats.bookings.commissionEarned)}</strong><em>from {fmtGhs(stats.bookings.bookingRevenue)} in rentals</em></div>
            <div className="stat-card"><span>Listing fees</span><strong>{fmtGhs(stats.listingRevenue)}</strong><em>board publishing revenue</em></div>
            <div className="stat-card"><span>Inquiries</span><strong>{stats.inquiries.total}</strong><em>{stats.inquiries.new} unread</em></div>
          </div>
        )}

        {tab === 'users' && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>User</th><th>Role</th><th>Company</th><th>Boards</th><th>Payout</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong><br /><span className="cell-sub">{u.email}</span></td>
                    <td>{u.role}{u.is_admin ? ' · admin' : ''}</td>
                    <td>{u.company || '—'}</td>
                    <td>{u.board_count}</td>
                    <td>{u.has_payout ? 'Linked' : '—'}</td>
                    <td>{u.is_active ? 'Active' : 'Suspended'}</td>
                    <td>
                      {!u.is_admin && (
                        <button className={`btn btn-sm ${u.is_active ? 'btn-outline' : 'btn-primary'}`} onClick={() => toggleUser(u)}>
                          {u.is_active ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'boards' && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Board</th><th>Owner</th><th>Location</th><th>Price</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {boards.map((b) => (
                  <tr key={b.id}>
                    <td><strong>{b.company}</strong><br /><span className="cell-sub">{typeLabel[b.type]} · {b.size}</span></td>
                    <td>{b.owner_company || b.owner_name}<br /><span className="cell-sub">{b.owner_email}</span></td>
                    <td>{b.area}, {b.city}</td>
                    <td>GH₵{Number(b.price).toLocaleString('en-GH')}<br /><span className="cell-sub">{b.period}</span></td>
                    <td>{boardStatusLabel[b.status] || b.status}</td>
                    <td className="cell-actions">
                      {b.status !== 'active' && <button className="btn btn-primary btn-sm" onClick={() => setBoardStatus(b.id, 'active')}>Activate</button>}
                      {b.status === 'active' && <button className="btn btn-outline btn-sm" onClick={() => setBoardStatus(b.id, 'suspended')}>Suspend</button>}
                      <button className="btn btn-ghost btn-sm" onClick={() => deleteBoard(b.id)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'bookings' && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Board</th><th>Advertiser</th><th>Dates</th><th>Amount</th><th>Commission</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {bookings.map((bk) => (
                  <tr key={bk.id}>
                    <td><strong>{bk.board_company}</strong><br /><span className="cell-sub">{bk.area}, {bk.city}</span></td>
                    <td>{bk.advertiser_name}<br /><span className="cell-sub">{bk.advertiser_email}</span></td>
                    <td>{fmtDate(bk.start_date)} → {fmtDate(bk.end_date)}<br /><span className="cell-sub">≈{bk.months} mo</span></td>
                    <td>{fmtGhs(bk.amount)}</td>
                    <td>{fmtGhs(Math.round(bk.amount * bk.commission_percent / 100))}<br /><span className="cell-sub">{bk.commission_percent}%</span></td>
                    <td>{bookingStatusLabel[bk.status] || bk.status}</td>
                    <td>{bk.status !== 'paid' && bk.status !== 'cancelled' && bk.status !== 'rejected' && (
                      <button className="btn btn-ghost btn-sm" onClick={() => cancelBooking(bk.id)}>Cancel</button>
                    )}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'transactions' && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Reference</th><th>Type</th><th>Description</th><th>Payer</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.reference + t.kind}>
                    <td className="cell-sub">{t.reference}</td>
                    <td>{t.kind === 'listing' ? 'Listing fee' : 'Booking'}</td>
                    <td>{t.description}</td>
                    <td className="cell-sub">{t.payer}</td>
                    <td>{fmtGhs(t.amount)}{t.kind === 'listing' && t.commission_amount ? <><br /><span className="cell-sub">incl. {fmtGhs(t.commission_amount)} commission</span></> : null}</td>
                    <td>{t.status}</td>
                    <td className="cell-sub">{fmtDate(t.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'inquiries' && (
          <div className="dash-inquiries">
            {inquiries.map((i) => (
              <div className={`inq-card ${i.status === 'new' ? 'inq-new' : ''}`} key={i.id}>
                <div className="inq-head">
                  <strong>{i.name}</strong>
                  <span className="inq-board">{i.board_company} — {i.area}, {i.city}</span>
                  <span className="inq-date">{fmtDate(i.created_at)}</span>
                </div>
                <p className="inq-msg">{i.message}</p>
                <div className="inq-contact"><a href={`mailto:${i.email}`}>{i.email}</a>{i.advertiser_email && <span className="cell-sub">acct: {i.advertiser_email}</span>}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminDashboard;
