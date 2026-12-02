import { useState } from 'react';
import { CITIES, AREAS, BOARD_TYPES, AREA_COORDS } from '../data/billboards.js';

const empty = {
  company: '', contactName: '', phone: '', whatsapp: '', email: '',
  city: 'Accra', area: '', type: 'static', size: '', impressions: '',
  price: '', period: 'per month', availableFrom: '', description: '',
  lat: '', lng: '',
};

function ListBoardModal({ onClose, onSubmit, initial = null, listingFee = 50, listingFeeTotal = null, listingFeeCommissionPercent = 0 }) {
  const totalFee = listingFeeTotal ?? listingFee;
  const [form, setForm] = useState(() => ({
    ...empty,
    ...(initial ? {
      company: initial.company, contactName: initial.contactName ?? initial.contact_name,
      phone: initial.phone, whatsapp: initial.whatsapp, email: initial.email,
      city: initial.city, area: initial.area, type: initial.type, size: initial.size,
      impressions: initial.impressions, price: initial.price, period: initial.period,
      availableFrom: initial.availableFrom ?? initial.available_from,
      description: initial.description, image: initial.image,
      lat: initial.lat ?? '', lng: initial.lng ?? '',
    } : {}),
  }));
  const [done, setDone] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsMsg, setGpsMsg] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const area = form.area || AREAS[form.city][0];
  const areaCoords = AREA_COORDS[`${form.city}|${area}`];
  const effLat = form.lat !== '' ? Number(form.lat) : areaCoords?.[0] ?? null;
  const effLng = form.lng !== '' ? Number(form.lng) : areaCoords?.[1] ?? null;

  const captureGps = () => {
    if (!navigator.geolocation) {
      setGpsMsg('GPS is not supported on this device/browser.');
      return;
    }
    setGpsLoading(true);
    setGpsMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          lat: pos.coords.latitude.toFixed(6),
          lng: pos.coords.longitude.toFixed(6),
        }));
        setGpsLoading(false);
        setGpsMsg('GPS location captured.');
      },
      (err) => {
        setGpsLoading(false);
        setGpsMsg(err.code === err.PERMISSION_DENIED
          ? 'Location permission denied — allow location access or enter coordinates manually.'
          : 'Could not get GPS fix — check location services and try again.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    await onSubmit({ ...form, area, lat: effLat, lng: effLng }, initial?.id);
    setDone(true);
  };

  if (done) {
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal modal-small" onClick={(e) => e.stopPropagation()}>
          <h2>{initial ? 'Board updated!' : 'Board listed!'}</h2>
          <p>{initial ? 'Your changes are live on Media Space.' : 'Payment confirmed — your billboard is now live and visible to advertisers.'}</p>
          <button className="btn btn-primary btn-block" onClick={onClose}>Done</button>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-form" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        <h2>{initial ? 'Edit billboard' : 'List your billboard'}</h2>
        <p className="modal-sub">
          {initial
            ? 'Update your listing details below.'
            : <>Reach thousands of advertisers across Ghana. Publish fee: <strong>GH₵{listingFee}</strong>
                {listingFeeCommissionPercent > 0 && <> + <strong>{listingFeeCommissionPercent}%</strong> commission = <strong>GH₵{totalFee}</strong></>}
                {' '}— payable securely via Paystack (cards, MTN MoMo, Vodafone Cash, AirtelTigo) on publish.</>}
        </p>
        <form onSubmit={submit} className="list-form">
          <label>Company / Owner name *
            <input required value={form.company} onChange={set('company')} placeholder="e.g. Ghana Outdoor Media Ltd" />
          </label>
          <div className="form-row">
            <label>Contact person *
              <input required value={form.contactName} onChange={set('contactName')} placeholder="Full name" />
            </label>
            <label>Phone (WhatsApp) *
              <input required value={form.phone} onChange={set('phone')} placeholder="+233 24 000 0000" />
            </label>
          </div>
          <div className="form-row">
            <label>Email *
              <input required type="email" value={form.email} onChange={set('email')} placeholder="you@company.com" />
            </label>
            <label>WhatsApp number
              <input value={form.whatsapp} onChange={set('whatsapp')} placeholder="233240000000 (optional)" />
            </label>
          </div>
          <div className="form-row-3">
            <label>City *
              <select value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value, area: '' }))}>
                {CITIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label>Area / Landmark
              <select value={form.area} onChange={set('area')}>
                <option value="">Select area…</option>
                {AREAS[form.city].map((a) => <option key={a}>{a}</option>)}
              </select>
            </label>
            <label>Board type
              <select value={form.type} onChange={set('type')}>
                {BOARD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </label>
          </div>
          <div className="form-row">
            <label>Size / Format *
              <input required value={form.size} onChange={set('size')} placeholder="e.g. 10m x 24ft billboard" />
            </label>
            <label>Price (GH₵) *
              <input required type="number" min="0" value={form.price} onChange={set('price')} placeholder="e.g. 5000" />
            </label>
          </div>
          <div className="form-row-3">
            <label>Billing period
              <select value={form.period} onChange={set('period')}>
                <option>per month</option>
                <option>per week</option>
                <option>per campaign (2 weeks)</option>
                <option>per day</option>
              </select>
            </label>
            <label>Weekly impressions (est.)
              <input type="number" min="0" value={form.impressions} onChange={set('impressions')} placeholder="e.g. 200000" />
            </label>
            <label>Available from
              <input type="date" value={form.availableFrom} onChange={set('availableFrom')} />
            </label>
          </div>
          <div className="gps-box">
            <div className="gps-head">
              <label>GPS location of the board</label>
              <button type="button" className="btn btn-outline btn-sm" onClick={captureGps} disabled={gpsLoading}>
                {gpsLoading ? 'Locating…' : 'Use my GPS'}
              </button>
            </div>
            <div className="form-row-3">
              <label>Latitude
                <input type="number" step="any" value={form.lat} onChange={set('lat')} placeholder="e.g. 5.5550" />
              </label>
              <label>Longitude
                <input type="number" step="any" value={form.lng} onChange={set('lng')} placeholder="e.g. -0.1900" />
              </label>
              <label>Pin status
                <span className="gps-hint">
                  {effLat != null && effLng != null
                    ? `Pin: ${Number(effLat).toFixed(5)}, ${Number(effLng).toFixed(5)}`
                    : 'Auto-filled from the selected area — capture GPS for the exact spot.'}
                </span>
              </label>
            </div>
            {effLat != null && effLng != null && (
              <iframe
                className="board-map gps-map"
                src={`https://maps.google.com/maps?q=${effLat},${effLng}&z=16&output=embed`}
                loading="lazy" title="Selected board location"
                referrerPolicy="no-referrer-when-downgrade" allowFullScreen
              />
            )}
            {gpsMsg && <p className="gps-msg">{gpsMsg}</p>}
            <small className="gps-note">
              Stand at the billboard and tap “Use my GPS” for an exact pin — or leave blank to use the area estimate.
              Requires location permission (works over HTTPS / localhost).
            </small>
          </div>
          <label>Description
            <textarea rows="3" value={form.description} onChange={set('description')}
              placeholder="Location details, facing direction, traffic notes, what makes this space special…" />
          </label>
          <button className="btn btn-primary btn-block" type="submit">
            {initial ? 'Save changes' : `Pay GH₵${totalFee} & publish`}
          </button>
        </form>
      </div>
    </div>
  );
}

export default ListBoardModal;
