export interface User {
  id: number;
  name: string;
  email: string;
  role: 'advertiser' | 'owner' | string;
  company?: string | null;
  phone?: string | null;
  subaccountCode?: string | null;
  isAdmin?: boolean;
  termsAccepted?: boolean;
}

export interface Board {
  id: string | number;
  company: string;
  contactName?: string;
  contact_name?: string;
  phone: string;
  whatsapp?: string | null;
  email: string;
  city: string;
  area: string;
  type: 'static' | 'digital' | 'mobile' | 'banner' | string;
  size: string;
  impressions: number;
  price: number;
  period: string;
  availableFrom?: string | null;
  available_from?: string | null;
  description?: string;
  image?: string | null;
  lat?: number | null;
  lng?: number | null;
  featured?: number | boolean;
  status?: string;
  owner_company?: string;
  owner_name?: string;
  owner_email?: string;
  hue?: number;
}

export interface Inquiry {
  id: number;
  board_id: number;
  name: string;
  email: string;
  phone?: string | null;
  message: string;
  status: 'new' | 'read' | 'archived' | string;
  created_at: string;
  board_company?: string;
  area?: string;
  city?: string;
  size?: string;
  advertiser_email?: string;
}

export interface Booking {
  id: number;
  board_id: number;
  advertiser_id?: number;
  start_date: string;
  end_date: string;
  months: number;
  amount: number; // pesewas
  commission_percent: number;
  status: 'pending' | 'approved' | 'paid' | 'rejected' | 'cancelled' | string;
  created_at: string;
  board_company?: string;
  area?: string;
  city?: string;
  size?: string;
  board_price?: number;
  advertiser_name?: string;
  advertiser_email?: string;
  owner_company?: string;
}

export interface Payment {
  id: number;
  reference: string;
  board_id?: number;
  amount: number; // pesewas
  fee_amount?: number;
  commission_amount?: number;
  currency?: string;
  status: string;
  channel?: string | null;
  paid_at?: string | null;
  created_at: string;
  board_company?: string;
  area?: string;
  city?: string;
}

export interface AdminStats {
  users: { total: number; advertisers: number; owners: number; suspended: number };
  boards: { total: number; active: number; pendingPayment: number; suspended: number };
  bookings: { total: number; pending: number; paid: number; bookingRevenue: number; commissionEarned: number };
  listingRevenue: number;
  inquiries: { total: number; new: number };
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: string;
  company?: string | null;
  phone?: string | null;
  is_active: number;
  is_admin: number;
  has_payout: number;
  created_at: string;
  board_count: number;
}

export interface AdminBoard extends Board {
  owner_email?: string;
  owner_name?: string;
  owner_company?: string;
}

export interface AdminBooking extends Booking {
  owner_company?: string;
}

export interface Transaction {
  reference: string;
  amount: number;
  commission_amount?: number;
  currency?: string;
  status: string;
  channel?: string | null;
  paid_at?: string | null;
  created_at: string;
  kind: 'listing' | 'booking' | string;
  description?: string;
  payer?: string;
}
