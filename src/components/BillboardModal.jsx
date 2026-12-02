import { useEffect } from 'react';
import BoardVisual from './BoardVisual.jsx';
import InquiryForm from './InquiryForm.jsx';
import BookingWidget from './BookingWidget.jsx';

const fmt = (n) => `GH₵${Number(n).toLocaleString('en-GH')}`;
const typeLabel = { static: 'Static Billboard', digital: 'Digital / LED', mobile: 'Mobile Billboard', banner: 'Banner / Mesh' };

function BillboardModal({ board, onClose, onToggleCompare, isComparing, compareFull, onRequireAuth, commissionPercent = 15 }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!board) return null;

  const waText = encodeURIComponent(
    `Hello ${board.company}, I found your ${board.size} board in ${board.area}, ${board.city} on Media Space and would like to book advertising space.`
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <div className="modal-media"><BoardVisual board={board} large /></div>
        <div className="modal-body">
          <div className="modal-tags">
            <span className="badge badge-type badge-static">{typeLabel[board.type]}</span>
            <span className="badge badge-city">{board.city} · {board.area}</span>
            {board.featured && <span className="badge badge-featured">Featured</span>}
          </div>
          <h2>{board.company}</h2>
          <p className="modal-specs">
            <span>{board.size}</span>
            <span>≈ {board.impressions.toLocaleString('en-GH')} weekly impressions</span>
            <span>Available from {new Date(board.availableFrom + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          </p>
          <p className="modal-price">{fmt(board.price)} <small>{board.period}</small></p>
          <p className="modal-desc">{board.description}</p>

          <div className="contact-box">
            <h4>Location</h4>
            {board.lat != null && board.lng != null ? (
              <>
                <iframe
                  className="board-map"
                  src={`https://maps.google.com/maps?q=${board.lat},${board.lng}&z=15&output=embed`}
                  loading="lazy" title={`Map of ${board.area}, ${board.city}`}
                  referrerPolicy="no-referrer-when-downgrade" allowFullScreen
                />
                <p className="map-coords">GPS: {Number(board.lat).toFixed(4)}, {Number(board.lng).toFixed(4)}</p>
                <a className="btn btn-outline btn-sm"
                  href={`https://www.google.com/maps/dir/?api=1&destination=${board.lat},${board.lng}`}
                  target="_blank" rel="noreferrer">
                  Get directions
                </a>
              </>
            ) : (
              <>
                <p className="map-coords">{board.area}, {board.city}, Ghana</p>
                <a className="btn btn-outline btn-sm"
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${board.area}, ${board.city}, Ghana`)}`}
                  target="_blank" rel="noreferrer">
                  View on Google Maps
                </a>
              </>
            )}
          </div>

          <div className="contact-box">
            <h4>Book this space</h4>
            <BookingWidget board={board} commissionPercent={commissionPercent} onRequireAuth={onRequireAuth} />
          </div>

          <div className="contact-box">
            <h4>Send an inquiry via Media Space</h4>
            <InquiryForm board={board} onRequireAuth={onRequireAuth} />
          </div>

          <div className="contact-box">
            <h4>Or contact owner directly</h4>
            <div className="contact-row">
              <div className="contact-person">
                <strong>{board.contactName}</strong>
                <span>{board.phone}</span>
              </div>
              <div className="contact-links">
                <a className="btn btn-whatsapp"
                  href={`https://wa.me/${board.whatsapp}?text=${waText}`}
                  target="_blank" rel="noreferrer">
                  WhatsApp
                </a>
                <a className="btn btn-outline" href={`tel:${board.phone.replace(/\s/g, '')}`}>Call</a>
                <a className="btn btn-outline" href={`mailto:${board.email}?subject=Booking inquiry — ${board.company} (${board.area}, ${board.city})`}>
                  Email
                </a>
              </div>
            </div>
          </div>

          <button
            className={`btn btn-block ${isComparing ? 'btn-outline-active' : 'btn-outline'}`}
            onClick={() => onToggleCompare(board)}
            disabled={!isComparing && compareFull}
          >
            {isComparing ? 'Remove from comparison' : 'Add to comparison'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default BillboardModal;
