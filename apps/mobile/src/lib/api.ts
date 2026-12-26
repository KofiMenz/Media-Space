import * as SecureStore from 'expo-secure-store';
import { API_URL } from './config';
import type {
  AdminBoard, AdminBooking, AdminStats, AdminUser, Board, Booking,
  Inquiry, Payment, Transaction, User,
} from './types';

const TOKEN_KEY = 'mediaspace-token';

export const getToken = () => SecureStore.getItemAsync(TOKEN_KEY);
export const setToken = (t: string | null) =>
  t ? SecureStore.setItemAsync(TOKEN_KEY, t) : SecureStore.deleteItemAsync(TOKEN_KEY);

export function normalizeBoard(b: Board): Board {
  return {
    ...b,
    id: String(b.id),
    contactName: b.contactName ?? b.contact_name,
    whatsapp: b.whatsapp || digitsOnly(b.phone),
    availableFrom: b.availableFrom ?? b.available_from ?? null,
    contact_name: undefined,
    available_from: undefined,
  };
}

const digitsOnly = (p = '') => String(p).replace(/\D/g, '').replace(/^0/, '233');

interface ReqOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
}

async function req<T = unknown>(path: string, { method = 'GET', body, auth = true }: ReqOptions = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

export interface BoardPayload {
  company: string;
  contactName?: string;
  phone: string;
  whatsapp?: string;
  email: string;
  city: string;
  area: string;
  type: string;
  size: string;
  impressions?: number;
  price: number;
  period?: string;
  availableFrom?: string | null;
  description?: string;
  image?: string | null;
  lat?: number | null;
  lng?: number | null;
  featured?: boolean | number;
}

function toApiBoard(b: BoardPayload) {
  return {
    company: b.company,
    contact_name: b.contactName,
    phone: b.phone,
    whatsapp: b.whatsapp,
    email: b.email,
    city: b.city,
    area: b.area,
    type: b.type,
    size: b.size,
    impressions: Number(b.impressions) || 0,
    price: Number(b.price),
    period: b.period || 'per month',
    available_from: b.availableFrom || null,
    description: b.description,
    image: b.image || null,
    lat: b.lat ?? null,
    lng: b.lng ?? null,
    featured: b.featured ? 1 : 0,
  };
}

export interface AppConfig {
  listingFeeGhs: number;
  listingFeeTotalGhs: number;
  listingFeeCommissionPercent: number;
  paymentsEnabled: boolean;
  commissionPercent: number;
}

export interface PaymentInit {
  reference: string;
  authorizationUrl?: string;
  mock: boolean;
}

export const api = {
  // auth
  register: (payload: Record<string, unknown>) =>
    req<{ token: string; user: User }>('/api/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload: { email: string; password: string }) =>
    req<{ token: string; user: User }>('/api/auth/login', { method: 'POST', body: payload, auth: false }),
  me: () => req<{ user: User }>('/api/auth/me'),
  acceptTerms: () => req<{ user: User }>('/api/auth/accept-terms', { method: 'POST' }),

  // boards
  boards: (params: Record<string, string | number | undefined> = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v && v !== 'All').map(([k, v]) => [k, String(v)]),
    ).toString();
    return req<{ boards: Board[] }>(`/api/boards${qs ? `?${qs}` : ''}`, { auth: false })
      .then((d) => ({ ...d, boards: d.boards.map(normalizeBoard) }));
  },
  board: (id: string | number) =>
    req<{ board: Board }>(`/api/boards/${id}`, { auth: false }).then((d) => ({ board: normalizeBoard(d.board) })),
  myBoards: () =>
    req<{ boards: Board[] }>('/api/boards/mine').then((d) => ({ ...d, boards: d.boards.map(normalizeBoard) })),
  createBoard: (payload: BoardPayload) =>
    req<{ board: Board }>('/api/boards', { method: 'POST', body: toApiBoard(payload) })
      .then((d) => ({ board: normalizeBoard(d.board) })),
  updateBoard: (id: string | number, payload: BoardPayload) =>
    req<{ board: Board }>(`/api/boards/${id}`, { method: 'PATCH', body: toApiBoard(payload) })
      .then((d) => ({ board: normalizeBoard(d.board) })),
  deleteBoard: (id: string | number) => req<{ ok: boolean }>(`/api/boards/${id}`, { method: 'DELETE' }),

  // inquiries
  sendInquiry: (payload: { boardId: number; name: string; email: string; phone?: string; message: string }) =>
    req<{ id: number }>('/api/inquiries', { method: 'POST', body: payload }),
  myInquiries: () => req<{ inquiries: Inquiry[] }>('/api/inquiries/mine'),
  sentInquiries: () => req<{ inquiries: Inquiry[] }>('/api/inquiries/sent'),
  setInquiryStatus: (id: number, status: string) =>
    req<{ ok: boolean }>(`/api/inquiries/${id}/status`, { method: 'PATCH', body: { status } }),

  // payments
  config: () => req<AppConfig>('/api/config', { auth: false }),
  initializeListingPayment: (payload: BoardPayload) =>
    req<PaymentInit>('/api/payments/initialize-listing', { method: 'POST', body: toApiBoard(payload) }),
  verifyPayment: (reference: string) =>
    req<{ status: string; boardId?: number }>(`/api/payments/verify/${reference}`),
  myPayments: () => req<{ payments: Payment[] }>('/api/payments/mine'),
  createSubaccount: (payload: { bankCode: string; accountNumber: string }) =>
    req<{ subaccountCode: string; mock?: boolean }>('/api/payments/subaccount', { method: 'POST', body: payload }),

  // bookings
  availability: (boardId: string | number, start: string, end: string) =>
    req<{ available: boolean; conflicts: number }>(
      `/api/boards/${boardId}/availability?start=${start}&end=${end}`, { auth: false }),
  createBooking: (payload: { boardId: number; startDate: string; endDate: string }) =>
    req<{ booking: Booking }>('/api/bookings', { method: 'POST', body: payload }),
  myBookings: () => req<{ bookings: Booking[] }>('/api/bookings/mine'),
  ownerBookings: () => req<{ bookings: Booking[] }>('/api/bookings/owner'),
  setBookingStatus: (id: number, action: 'approve' | 'reject') =>
    req<{ booking: Booking }>(`/api/bookings/${id}`, { method: 'PATCH', body: { action } }),
  payBooking: (id: number) => req<PaymentInit>(`/api/bookings/${id}/pay`, { method: 'POST' }),
  verifyBookingPayment: (reference: string) =>
    req<{ status: string }>(`/api/bookings/payments/verify/${reference}`),

  // admin
  adminStats: () => req<AdminStats>('/api/admin/stats'),
  adminUsers: () => req<{ users: AdminUser[] }>('/api/admin/users'),
  adminSetUserActive: (id: number, isActive: boolean) =>
    req<{ ok: boolean }>(`/api/admin/users/${id}`, { method: 'PATCH', body: { isActive } }),
  adminBoards: () => req<{ boards: AdminBoard[] }>('/api/admin/boards'),
  adminSetBoardStatus: (id: number | string, status: string) =>
    req<{ ok: boolean }>(`/api/admin/boards/${id}`, { method: 'PATCH', body: { status } }),
  adminDeleteBoard: (id: number | string) => req<{ ok: boolean }>(`/api/admin/boards/${id}`, { method: 'DELETE' }),
  adminBookings: () => req<{ bookings: AdminBooking[] }>('/api/admin/bookings'),
  adminCancelBooking: (id: number) =>
    req<{ ok: boolean }>(`/api/admin/bookings/${id}`, { method: 'PATCH', body: { action: 'cancel' } }),
  adminTransactions: () => req<{ transactions: Transaction[] }>('/api/admin/transactions'),
  adminInquiries: () => req<{ inquiries: Inquiry[] }>('/api/admin/inquiries'),
};
