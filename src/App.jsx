import { useMemo, useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './auth.jsx';
import Navbar from './components/Navbar.jsx';
import BillboardCard from './components/BillboardCard.jsx';
import BillboardModal from './components/BillboardModal.jsx';
import CompareModal from './components/CompareModal.jsx';
import ListBoardModal from './components/ListBoardModal.jsx';
import AuthModal from './components/AuthModal.jsx';
import HotSlider from './components/HotSlider.jsx';
import Dashboard from './components/Dashboard.jsx';
import AdminDashboard from './components/AdminDashboard.jsx';
import TermsModal from './components/TermsModal.jsx';
import { SEED_BILLBOARDS, CITIES, AREAS, BOARD_TYPES, BOARD_IMAGE_POOL } from './data/billboards.js';
import { api } from './api.js';
import './App.css';

const fmt = (n) => `GH₵${Number(n).toLocaleString('en-GH')}`;

function Marketplace() {
  const { user } = useAuth();
  const [boards, setBoards] = useState(SEED_BILLBOARDS);
  const [offline, setOffline] = useState(false);
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('All');
  const [area, setArea] = useState('All');
  const [type, setType] = useState('All');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('featured');
  const [selected, setSelected] = useState([]);
  const [detail, setDetail] = useState(null);
  const [showList, setShowList] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [showDash, setShowDash] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [notice, setNotice] = useState('');
  const [authIntent, setAuthIntent] = useState(null); // 'list' | 'inquire' | null
  const [listingFee, setListingFee] = useState(50);
  const [listingFeeTotal, setListingFeeTotal] = useState(55);
  const [listingFeeCommission, setListingFeeCommission] = useState(10);
  const [commissionPercent, setCommissionPercent] = useState(15);

  const refresh = useCallback(async () => {
    try {
      const d = await api.boards();
      setBoards(d.boards.length ? d.boards : SEED_BILLBOARDS);
      setOffline(false);
    } catch {
      setBoards(SEED_BILLBOARDS);
      setOffline(true);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    api.config().then((c) => {
      setListingFee(c.listingFeeGhs);
      setListingFeeTotal(c.listingFeeTotalGhs ?? c.listingFeeGhs);
      setListingFeeCommission(c.listingFeeCommissionPercent || 0);
      setCommissionPercent(c.commissionPercent || 15);
    }).catch(() => {});
    // Returning from Paystack booking checkout: /?booking_payment=verify&reference=...
    const bp = new URLSearchParams(window.location.search);
    if (bp.get('booking_payment') === 'verify' && bp.get('reference')) {
      const ref = bp.get('reference');
      window.history.replaceState({}, '', window.location.pathname);
      api.verifyBookingPayment(ref)
        .then((d) => {
          setNotice(d.status === 'paid'
            ? 'Booking payment confirmed — your billboard dates are locked in!'
            : 'Payment is still pending. Your booking will confirm once payment clears.');
          refresh();
        })
        .catch(() => setNotice('Could not verify your booking payment. Check your dashboard.'));
    }
    // Returning from Paystack checkout: /?payment=verify&reference=...
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') === 'verify' && params.get('reference')) {
      const ref = params.get('reference');
      window.history.replaceState({}, '', window.location.pathname);
      api.verifyPayment(ref)
        .then((d) => {
          setNotice(d.status === 'paid'
            ? 'Payment confirmed — your billboard is now live on Media Space!'
            : 'Payment is still pending. Your board will activate once payment clears.');
          refresh();
        })
        .catch(() => setNotice('Could not verify your payment. Check your dashboard.'));
    }
  }, [refresh]);

  const filtered = useMemo(() => {
    let list = boards.filter((b) => {
      if (city !== 'All' && b.city !== city) return false;
      if (area !== 'All' && b.area !== area) return false;
      if (type !== 'All' && b.type !== type) return false;
      if (maxPrice && Number(b.price) > Number(maxPrice)) return false;
      if (query) {
        const q = query.toLowerCase();
        const hay = `${b.company} ${b.area} ${b.city} ${b.description || ''} ${b.size}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sort === 'price-asc') list = [...list].sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') list = [...list].sort((a, b) => b.price - a.price);
    if (sort === 'impressions') list = [...list].sort((a, b) => b.impressions - a.impressions);
    if (sort === 'area') list = [...list].sort((a, b) => a.city.localeCompare(b.city) || a.area.localeCompare(b.area));
    return list;
  }, [boards, query, city, area, type, maxPrice, sort]);

  const toggleCompare = (b) => {
    setSelected((s) => (s.some((x) => x.id === b.id) ? s.filter((x) => x.id !== b.id) : s.length >= 3 ? s : [...s, b]));
  };

  const handleListBoard = () => {
    if (!user) { setAuthIntent('list'); setShowAuth(true); return; }
    if (user.role !== 'owner') { setNotice('Your account is an advertiser account. Register or sign in with a billboard owner account to list boards.'); return; }
    if (offline) { setNotice('The server is offline — listings can\'t be saved right now.'); return; }
    setShowList(true);
  };

  const handleAuthSuccess = () => {
    setShowAuth(false);
    if (authIntent === 'list') handleListBoard();
    setAuthIntent(null);
  };

  const addBoard = async (form) => {
    const image = form.image || BOARD_IMAGE_POOL[Math.floor(Math.random() * BOARD_IMAGE_POOL.length)];
    // Pay-first: charge the listing fee BEFORE the board record is created.
    // The server creates the board (status active) only after payment settles.
    const pay = await api.initializeListingPayment({ ...form, image });
    if (pay.authorizationUrl) {
      window.location.href = pay.authorizationUrl;
      return; // page unloads
    }
    await api.verifyPayment(pay.reference);
    await refresh();
  };

  const contactFromCompare = (b) => { setShowCompare(false); setDetail(b); };

  const stats = useMemo(() => ({
    boards: filtered.length,
    cities: new Set(filtered.map((b) => b.city)).size,
  }), [filtered]);

  // Deep link: /?board=ID opens that board's detail modal
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('board');
    if (!id) return;
    const found = boards.find((b) => String(b.id) === String(id));
    if (found) setDetail(found);
  }, [boards]);

  // Top 5 "hot" spaces: featured first, then highest impressions
  const hotBoards = useMemo(() =>
    [...boards]
      .sort((a, b) => (Number(b.featured) - Number(a.featured)) || (b.impressions - a.impressions))
      .slice(0, 5),
    [boards]);

  return (
    <div id="top">
      <Navbar
        onListBoard={handleListBoard}
        compareCount={selected.length}
        onViewCompare={() => setShowCompare(true)}
        onLogin={() => { setAuthIntent(null); setShowAuth(true); }}
        onDashboard={() => setShowDash(true)}
        onAdmin={() => setShowAdmin(true)}
      />
      {offline && (
        <div className="offline-bar">API offline — showing sample listings. Start the server with <code>npm run server</code>.</div>
      )}

      {/* HERO */}
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-copy">
            <p className="hero-eyebrow">Ghana's billboard marketplace</p>
            <h1>Find the perfect <span className="hl-g">space</span> for your <span className="hl-r">brand</span></h1>
            <p className="hero-sub">
              Compare billboard photos, sizes and costs across Accra, Kumasi, Tema, Takoradi and Cape Coast —
              then contact owners directly. Or list your own boards and reach thousands of advertisers.
            </p>
            <div className="hero-stats">
              <div><strong>{boards.length}+</strong><span>billboards listed</span></div>
              <div><strong>5</strong><span>cities covered</span></div>
              <div><strong>Direct</strong><span>owner contact</span></div>
            </div>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="hero-board hero-board-1"><span>OSU · ACCRA</span></div>
            <div className="hero-board hero-board-2"><span>KUMASI · ADUM</span></div>
            <div className="hero-board hero-board-3"><span>TEMA · MARKET</span></div>
          </div>
        </div>

        {/* SEARCH / FILTER BAR */}
        <div className="filterbar" id="boards">
          <div className="filterbar-inner">
            <div className="filter-search">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                <path d="M15.5 14h-.8l-.3-.3a6.5 6.5 0 1 0-.7.7l.3.3v.8l5 5 1.5-1.5-5-5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z" />
              </svg>
              <input
                type="search" placeholder="Search area, company, size…"
                value={query} onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select value={city} onChange={(e) => { setCity(e.target.value); setArea('All'); }} aria-label="City">
              <option value="All">All Cities</option>
              {CITIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Area" disabled={city === 'All'}>
              <option value="All">All Areas</option>
              {(city === 'All' ? Object.values(AREAS).flat() : AREAS[city]).map((a) => <option key={a}>{a}</option>)}
            </select>
            <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Board type">
              <option value="All">All Types</option>
              {BOARD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <select value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} aria-label="Max price">
              <option value="">Any price</option>
              {[3000, 5000, 8000, 12000].map((p) => <option key={p} value={p}>Under {fmt(p)}</option>)}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
              <option value="featured">Featured first</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="impressions">Most impressions</option>
              <option value="area">By city & area</option>
            </select>
          </div>
        </div>
      </section>

      {/* HOT BILLBOARD SPACES SLIDER */}
      <HotSlider boards={hotBoards} onOpen={setDetail} />

      {/* RESULTS */}
      <section className="results">
        <div className="results-bar">
          <h2>{stats.boards} billboard{stats.boards === 1 ? '' : 's'}
            <span className="results-sub"> in {stats.cities} cit{stats.cities === 1 ? 'y' : 'ies'}</span>
          </h2>
          {(query || city !== 'All' || area !== 'All' || type !== 'All' || maxPrice) && (
            <button className="btn btn-ghost btn-sm" onClick={() => {
              setQuery(''); setCity('All'); setArea('All'); setType('All'); setMaxPrice('');
            }}>Clear filters</button>
          )}
        </div>
        {filtered.length === 0 ? (
          <div className="empty">
            <h3>No boards match your search</h3>
            <p>Try widening your filters — or list a board and be the first in your area.</p>
            <button className="btn btn-primary" onClick={handleListBoard}>List Your Board</button>
          </div>
        ) : (
          <div className="grid">
            {filtered.map((b) => (
              <BillboardCard
                key={b.id} board={b}
                selected={selected.some((s) => s.id === b.id)}
                compareCount={selected.length}
                onToggleCompare={toggleCompare}
                onOpen={setDetail}
              />
            ))}
          </div>
        )}
      </section>

      {/* HOW IT WORKS */}
      <section className="how" id="how">
        <h2>How Media Space works</h2>
        <div className="how-grid">
          <div className="how-step">
            <span className="how-num">1</span>
            <h3>Search & compare</h3>
            <p>Filter by city, area, board type and budget. Compare up to 3 boards side-by-side on size, price and reach.</p>
          </div>
          <div className="how-step">
            <span className="how-num">2</span>
            <h3>Contact owners directly</h3>
            <p>Message owners through the platform or via WhatsApp, phone or email — no middlemen, no commission.</p>
          </div>
          <div className="how-step">
            <span className="how-num">3</span>
            <h3>Book your space</h3>
            <p>Agree terms directly with the owner, share your creative, and go live on your chosen dates.</p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="cta" id="cities">
        <div>
          <h2>Own billboard space?</h2>
          <p>List your boards free on Media Space and put them in front of advertisers nationwide — from Osu to Kejetia, Harbour to Castle Road.</p>
        </div>
        <button className="btn btn-gold btn-lg" onClick={handleListBoard}>List Your Billboard — Free</button>
      </section>

      <footer className="footer">
        <div className="footer-inner">
          <div>
            <strong>Media Space</strong>
            <p>Ghana's billboard marketplace — connecting advertisers with billboard owners.</p>
          </div>
          <div>
            <strong>Developer</strong>
            <p>MindsEYE Cr8tive Limited</p>
          </div>
          <div>
            <strong>Follow us</strong>
            <div className="social-links">
              <a href="https://facebook.com/MediaSpaceGH" target="_blank" rel="noreferrer" aria-label="Facebook" title="@MediaSpaceGH">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12z"/></svg>
              </a>
              <a href="https://instagram.com/mediaspace.gh" target="_blank" rel="noreferrer" aria-label="Instagram" title="@mediaspace.gh">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2.2c3.2 0 3.6 0 4.9.07 1.2.05 1.8.25 2.2.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.4.36 1 .41 2.2.06 1.3.07 1.6.07 4.85s0 3.6-.07 4.85c-.05 1.2-.25 1.8-.41 2.2a3.7 3.7 0 0 1-.9 1.38c-.42.42-.82.68-1.38.9-.4.16-1 .36-2.2.41-1.3.06-1.6.07-4.9.07s-3.6 0-4.85-.07c-1.2-.05-1.8-.25-2.2-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.4-.36-1-.41-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.07-4.85c.05-1.2.25-1.8.41-2.2.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.4-.16 1-.36 2.2-.41C8.4 2.2 8.8 2.2 12 2.2zm0 1.8c-3.15 0-3.5 0-4.75.07-1.07.05-1.65.23-2.04.38-.51.2-.88.44-1.26.82-.38.38-.62.75-.82 1.26-.15.39-.33.97-.38 2.04-.07 1.25-.07 1.6-.07 4.75s0 3.5.07 4.75c.05 1.07.23 1.65.38 2.04.2.51.44.88.82 1.26.38.38.75.62 1.26.82.39.15.97.33 2.04.38 1.25.07 1.6.07 4.75.07s3.5 0 4.75-.07c1.07-.05 1.65-.23 2.04-.38.51-.2.88-.44 1.26-.82.38-.38.62-.75.82-1.26.15-.39.33-.97.38-2.04.07-1.25.07-1.6.07-4.75s0-3.5-.07-4.75c-.05-1.07-.23-1.65-.38-2.04a3.4 3.4 0 0 0-.82-1.26 3.4 3.4 0 0 0-1.26-.82c-.39-.15-.97-.33-2.04-.38-1.25-.07-1.6-.07-4.75-.07zm0 3.07a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 8.23a3.23 3.23 0 1 0 0-6.46 3.23 3.23 0 0 0 0 6.46zm6.4-8.42a1.17 1.17 0 1 1-2.34 0 1.17 1.17 0 0 1 2.34 0z"/></svg>
              </a>
              <a href="https://x.com/MediaSpaceGH" target="_blank" rel="noreferrer" aria-label="X (Twitter)" title="@MediaSpaceGH">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L1.5 2h6.4l4.4 5.9L18.9 2zm-1.1 18h1.7L7.1 3.8H5.3L17.8 20z"/></svg>
              </a>
              <a href="https://linkedin.com/company/mindseye-cr8tive" target="_blank" rel="noreferrer" aria-label="LinkedIn" title="MindsEYE Cr8tive Limited">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.9-3s-2.1 1.4-2.1 2.9v5.7H9.2V9h3.4v1.6h.1a3.8 3.8 0 0 1 3.4-1.9c3.7 0 4.3 2.4 4.3 5.6v6.2zM5.3 7.4a2.1 2.1 0 1 1 0-4.2 2.1 2.1 0 0 1 0 4.2zM7.1 20.5H3.5V9h3.6v11.5z"/></svg>
              </a>
              <a href="https://tiktok.com/@mediaspace.gh" target="_blank" rel="noreferrer" aria-label="TikTok" title="@mediaspace.gh">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9.4a6 6 0 1 0 5 5.9V8.7a7.3 7.3 0 0 0 4.3 1.4V7a4.3 4.3 0 0 1-3.1-1.2z"/></svg>
              </a>
              <a href="https://wa.me/233240000000?text=Hello%20Media%20Space" target="_blank" rel="noreferrer" aria-label="WhatsApp" title="Chat on WhatsApp">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.4 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.5.5c-.2.2-.3.4-.1.7.2.3.9 1.5 2 2.4 1.4 1.2 2.5 1.6 2.9 1.7.3.2.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2 .9c.3.2.5.3.6.4.1.2.1.7-.1 1.3z"/></svg>
              </a>
            </div>
          </div>
          <div>
            <strong>Cities</strong>
            <p>{CITIES.join(' · ')}</p>
          </div>
        </div>
        <p className="footer-copy">© {new Date().getFullYear()} MindsEYE Cr8tive Limited. All rights reserved.</p>
      </footer>

      {detail && (
        <BillboardModal
          board={detail} onClose={() => setDetail(null)}
          onToggleCompare={toggleCompare}
          isComparing={selected.some((s) => s.id === detail.id)}
          compareFull={selected.length >= 3 && !selected.some((s) => s.id === detail.id)}
          onRequireAuth={() => { setAuthIntent('inquire'); setShowAuth(true); }}
          commissionPercent={commissionPercent}
        />
      )}
      {showCompare && (
        <CompareModal
          boards={selected} onClose={() => setShowCompare(false)}
          onRemove={(id) => setSelected((s) => s.filter((x) => String(x.id) !== String(id)))}
          onContact={contactFromCompare}
        />
      )}
      {showList && (
        <ListBoardModal onClose={() => setShowList(false)} onSubmit={addBoard} listingFee={listingFee} listingFeeTotal={listingFeeTotal} listingFeeCommissionPercent={listingFeeCommission} />
      )}
      {showDash && (
        <Dashboard
          onClose={() => setShowDash(false)}
          onOpenBoard={(b) => setDetail(b)}
        />
      )}
      {showAdmin && <AdminDashboard onClose={() => setShowAdmin(false)} />}
      {showAuth && (
        <AuthModal onClose={() => { setShowAuth(false); setAuthIntent(null); }} onSuccess={handleAuthSuccess} />
      )}
      {notice && (
        <div className="modal-backdrop" onClick={() => setNotice('')}>
          <div className="modal modal-small" onClick={(e) => e.stopPropagation()}>
            <h2>Account type</h2>
            <p>{notice}</p>
            <button className="btn btn-primary btn-block" onClick={() => setNotice('')}>OK</button>
          </div>
        </div>
      )}
      {user?.role === 'owner' && !user.isAdmin && !user.termsAccepted && <TermsModal />}
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <Marketplace />
    </AuthProvider>
  );
}

export default App;
