import BoardVisual from './BoardVisual.jsx';

const fmt = (n) => `GH₵${Number(n).toLocaleString('en-GH')}`;

async function shareBoard(board) {
  const url = `${window.location.origin}/?board=${board.id}`;
  const text = `${board.company} — ${board.size} billboard in ${board.area}, ${board.city}. ${fmt(board.price)} ${board.period} on Media Space.`;
  if (navigator.share) {
    try { await navigator.share({ title: 'Media Space — Billboard', text, url }); return; } catch { /* user cancelled or unsupported */ }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    alert('Listing link copied — paste it anywhere to share.');
  } catch {
    prompt('Copy this link:', url);
  }
}

function BillboardCard({ board, selected, compareCount, onToggleCompare, onOpen }) {
  return (
    <article className={`card ${selected ? 'card-selected' : ''}`}>
      <div className="card-media" onClick={() => onOpen(board)} role="button" tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onOpen(board)}>
        <BoardVisual board={board} />
        {board.featured && <span className="badge badge-featured">Featured</span>}
        <span className={`badge badge-type badge-${board.type}`}>
          {{ static: 'Static', digital: 'Digital', mobile: 'Mobile', banner: 'Banner' }[board.type]}
        </span>
      </div>
      <div className="card-body">
        <div className="card-loc">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">
            <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z" />
          </svg>
          {board.area}, {board.city}
        </div>
        <h3 className="card-title" onClick={() => onOpen(board)}>{board.company}</h3>
        <p className="card-desc">{board.size} · {fmt(board.price)} {board.period}</p>
        <p className="card-impressions">≈ {board.impressions.toLocaleString('en-GH')} weekly impressions</p>
        <div className="card-foot">
          <button className="btn btn-ghost" onClick={() => onOpen(board)}>Details & Contact</button>
          <button
            className="btn btn-share"
            onClick={() => shareBoard(board)}
            title="Share this listing"
            aria-label="Share this listing"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
              <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
            </svg>
          </button>
          <button
            className={`btn btn-outline ${selected ? 'btn-outline-active' : ''}`}
            onClick={() => onToggleCompare(board)}
            disabled={!selected && compareCount === 3}
            title={!selected && compareCount === 3 ? 'Max 3 boards to compare' : ''}
          >
            {selected ? '✓ Comparing' : '+ Compare'}
          </button>
        </div>
      </div>
    </article>
  );
}

export default BillboardCard;
