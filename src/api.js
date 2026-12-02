const TOKEN_KEY = 'mediaspace-token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY);

export function normalizeBoard(b) {
  return {
    ...b,
    id: String(b.id),
    contactName: b.contact_name ?? b.contactName,
    whatsapp: b.whatsapp || digitsOnly(b.phone),
    availableFrom: b.available_from || b.availableFrom,
    contact_name: undefined, available_from: undefined,
  };
}
const digitsOnly = (p = '') => String(p).replace(/\D/g, '').replace(/^0/, '233');

async function req(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  // auth
  register: (payload) => req('/api/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) => req('/api/auth/login', { method: 'POST', body: payload, auth: false }),
  me: () => req('/api/auth/me'),
  acceptTerms: () => req('/api/auth/accept-terms', { method: 'POST' }),
  // boards
  boards: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v && v !== 'All')).toString();
    return req(`/api/boards${qs ? '?' + qs : ''}`, { auth: false }).then((d) => ({ ...d, boards: d.boards.map(normalizeBoard) }));
  },
  myBoards: () => req('/api/boards/mine').then((d) => ({ ...d, boards: d.boards.map(normalizeBoard) })),
  createBoard: (payload) => req('/api/boards', { method: 'POST', body: toApiBoard(payload) }).then((d) => ({ board: normalizeBoard(d.board) })),
  updateBoard: (id, payload) => req(`/api/boards/${id}`, { method: 'PATCH', body: toApiBoard(payload) }).then((d) => ({ board: normalizeBoard(d.board) })),
  deleteBoard: (id) => req(`/api/boards/${id}`, { method: 'DELETE' }),
  // inquiries
  sendInquiry: (payload) => req('/api/inquiries', { method: 'POST', body: payload }),
  myInquiries: () => req('/api/inquiries/mine'),
  sentInquiries: () => req('/api/inquiries/sent'),
  setInquiryStatus: (id, status) => req(`/api/inquiries/${id}/status`, { method: 'PATCH', body: { status } }),
  // payments
  config: () => req('/api/config', { auth: false }),
  initializeListingPayment: (payload) => req('/api/payments/initialize-listing', { method: 'POST', body: toApiBoard(payload) }),
  initializePayment: (boardId) => req('/api/payments/initialize', { method: 'POST', body: { boardId } }),
  verifyPayment: (reference) => req(`/api/payments/verify/${reference}`),
  myPayments: () => req('/api/payments/mine'),
  createSubaccount: (payload) => req('/api/payments/subaccount', { method: 'POST', body: payload }),
  // bookings
  availability: (boardId, start, end) =>
    req(`/api/boards/${boardId}/availability?start=${start}&end=${end}`, { auth: false }),
  createBooking: (payload) => req('/api/bookings', { method: 'POST', body: payload }),
  myBookings: () => req('/api/bookings/mine'),
  ownerBookings: () => req('/api/bookings/owner'),
  setBookingStatus: (id, action) => req(`/api/bookings/${id}`, { method: 'PATCH', body: { action } }),
  payBooking: (id) => req(`/api/bookings/${id}/pay`, { method: 'POST' }),
  verifyBookingPayment: (reference) => req(`/api/bookings/payments/verify/${reference}`),
  // admin
  adminStats: () => req('/api/admin/stats'),
  adminUsers: () => req('/api/admin/users'),
  adminSetUserActive: (id, isActive) => req(`/api/admin/users/${id}`, { method: 'PATCH', body: { isActive } }),
  adminBoards: () => req('/api/admin/boards'),
  adminSetBoardStatus: (id, status) => req(`/api/admin/boards/${id}`, { method: 'PATCH', body: { status } }),
  adminDeleteBoard: (id) => req(`/api/admin/boards/${id}`, { method: 'DELETE' }),
  adminBookings: () => req('/api/admin/bookings'),
  adminCancelBooking: (id) => req(`/api/admin/bookings/${id}`, { method: 'PATCH', body: { action: 'cancel' } }),
  adminTransactions: () => req('/api/admin/transactions'),
  adminInquiries: () => req('/api/admin/inquiries'),
};

function toApiBoard(b) {
  return {
    company: b.company, contact_name: b.contactName ?? b.contact_name,
    phone: b.phone, whatsapp: b.whatsapp, email: b.email,
    city: b.city, area: b.area, type: b.type, size: b.size,
    impressions: Number(b.impressions) || 0, price: Number(b.price),
    period: b.period || 'per month', available_from: b.availableFrom || b.available_from || null,
    description: b.description, image: b.image || null, lat: b.lat ?? null, lng: b.lng ?? null, featured: b.featured ? 1 : 0,
  };
}
