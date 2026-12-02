import BoardVisual from './BoardVisual.jsx';

const fmt = (n) => `GH₵${Number(n).toLocaleString('en-GH')}`;
const typeLabel = { static: 'Static', digital: 'Digital', mobile: 'Mobile', banner: 'Banner' };

function CompareModal({ boards, onRemove, onClose, onContact }) {
  if (!boards.length) return null;
  const rows = [
    ['Location', (b) => `${b.area}, ${b.city}`],
    ['Type', (b) => typeLabel[b.type]],
    ['Size', (b) => b.size],
    ['Price', (b) => `${fmt(b.price)} ${b.period}`],
    ['Weekly impressions', (b) => `≈ ${b.impressions.toLocaleString('en-GH')}`],
    ['Available from', (b) => new Date(b.availableFrom + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })],
    ['Company', (b) => b.company],
    ['Contact', (b) => b.contactName],
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-compare" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <h2>Compare boards</h2>
        <div className="compare-scroll">
          <table className="compare-table">
            <thead>
              <tr>
                <th></th>
                {boards.map((b) => (
                  <th key={b.id} className="compare-col">
                    <button className="compare-remove" onClick={() => onRemove(b.id)} aria-label={`Remove ${b.company}`}>×</button>
                    <BoardVisual board={b} />
                    <div className="compare-name">{b.company}</div>
                    <div className="compare-loc">{b.area}, {b.city}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, fn]) => (
                <tr key={label}>
                  <td className="compare-label">{label}</td>
                  {boards.map((b) => <td key={b.id}>{fn(b)}</td>)}
                </tr>
              ))}
              <tr>
                <td className="compare-label">Action</td>
                {boards.map((b) => (
                  <td key={b.id}>
                    <button className="btn btn-primary btn-sm" onClick={() => onContact(b)}>Contact owner</button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default CompareModal;
