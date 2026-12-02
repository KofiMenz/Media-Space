import { useAuth } from '../auth.jsx';

function Navbar({ onListBoard, compareCount, onViewCompare, onLogin, onDashboard, onAdmin }) {
  const { user, logout } = useAuth();

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <a className="brand" href="#top">
          <span className="brand-mark">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" aria-hidden="true">
              <rect x="3" y="9" width="18" height="9" rx="1.5" fill="#d4a017" />
              <rect x="9" y="3" width="1.6" height="18" fill="#d4a017" />
              <rect x="13.4" y="3" width="1.6" height="18" fill="#d4a017" />
              <rect x="5.5" y="12" width="4" height="3" fill="#155e97" />
              <rect x="14.5" y="12" width="4" height="3" fill="#a9c3e2" />
            </svg>
          </span>
          <span className="brand-text">
            <strong>Media Space</strong>
            <small>by MindsEYE Cr8tive Ltd</small>
          </span>
        </a>
        <nav className="nav-links">
          <a href="#boards">Browse Boards</a>
          <a href="#how">How it works</a>
          <a href="#cities">Cities</a>
        </nav>
        <div className="nav-actions">
          {compareCount > 0 && (
            <button className="btn btn-compare" onClick={onViewCompare}>
              Compare ({compareCount})
            </button>
          )}
          {user ? (
            <>
              {user.isAdmin && <button className="btn btn-gold" onClick={onAdmin}>Admin</button>}
              <button className="btn btn-outline" onClick={onDashboard}>
                {user.role === 'owner' ? 'Dashboard' : 'My inquiries'}
              </button>
              <span className="user-chip" title={user.email}>{user.name.split(' ')[0]}</span>
              <button className="btn btn-ghost" onClick={logout}>Sign out</button>
            </>
          ) : (
            <button className="btn btn-outline" onClick={onLogin}>Sign in</button>
          )}
          {user?.role === 'owner' ? (
            <button className="btn btn-primary" onClick={onListBoard}>+ New Board</button>
          ) : (
            <button className="btn btn-primary" onClick={onListBoard}>+ List Your Board</button>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;
