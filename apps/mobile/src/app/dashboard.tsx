import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { payBooking } from '@/lib/pay';
import { diffBookingStatuses } from '@/lib/notify';
import {
  Badge, BoardImage, Button, Card, ErrorBox, Field, Input, Loading,
  colors, fmtDate, fmtGhs, fmtNum, fmtPesewas, typeLabel,
} from '@/lib/ui';
import type { Board, Booking, Inquiry, Payment } from '@/lib/types';

const BOOKING_STATUS: Record<string, { label: string; variant: 'default' | 'gold' | 'blue' | 'green' | 'red' | 'grey' }> = {
  pending: { label: 'Pending approval', variant: 'gold' },
  approved: { label: 'Approved — awaiting payment', variant: 'blue' },
  paid: { label: 'Paid & confirmed', variant: 'green' },
  rejected: { label: 'Rejected', variant: 'red' },
  cancelled: { label: 'Cancelled', variant: 'grey' },
};
const BOARD_STATUS: Record<string, string> = {
  active: 'Active', pending_payment: 'Awaiting payment', suspended: 'Suspended',
};

function Tabs({ tabs, active, onChange }: { tabs: [string, string][]; active: string; onChange: (k: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
      {tabs.map(([key, label]) => (
        <Pressable key={key} onPress={() => onChange(key)}
          style={[styles.tab, active === key && styles.tabActive]}>
          <Text style={[styles.tabText, active === key && { color: colors.white }]}>{label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export default function Dashboard() {
  const { user, logout, refreshUser } = useAuth();
  const isOwner = user?.role === 'owner';
  const isAdmin = !!user?.isAdmin;
  const [tab, setTab] = useState(isOwner ? 'boards' : 'bookings');

  const [boards, setBoards] = useState<Board[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<number | string | null>(null);
  const [payout, setPayout] = useState({ bankCode: '', accountNumber: '' });
  const [payoutMsg, setPayoutMsg] = useState('');
  const prevBookings = useRef<Booking[]>([]);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      if (isOwner) {
        const [b, i, bk, p] = await Promise.all([
          api.myBoards().catch(() => ({ boards: [] as Board[] })),
          api.myInquiries().catch(() => ({ inquiries: [] as Inquiry[] })),
          api.ownerBookings().catch(() => ({ bookings: [] as Booking[] })),
          api.myPayments().catch(() => ({ payments: [] as Payment[] })),
        ]);
        diffBookingStatuses(prevBookings.current, bk.bookings);
        prevBookings.current = bk.bookings;
        setBoards(b.boards); setInquiries(i.inquiries); setBookings(bk.bookings); setPayments(p.payments);
      } else {
        const [i, bk] = await Promise.all([
          api.sentInquiries().catch(() => ({ inquiries: [] as Inquiry[] })),
          api.myBookings().catch(() => ({ bookings: [] as Booking[] })),
        ]);
        diffBookingStatuses(prevBookings.current, bk.bookings);
        prevBookings.current = bk.bookings;
        setInquiries(i.inquiries); setBookings(bk.bookings);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load dashboard');
    } finally {
      setLoading(false);
    }
  }, [isOwner]);

  useFocusEffect(useCallback(() => { void load(true); }, [load]));

  const removeBoard = (b: Board) => {
    Alert.alert('Delete board', `Delete "${b.company}" listing?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          setBusyId(b.id);
          try { await api.deleteBoard(b.id); setBoards((bs) => bs.filter((x) => String(x.id) !== String(b.id))); }
          catch (e) { Alert.alert('Error', e instanceof Error ? e.message : 'Delete failed'); }
          finally { setBusyId(null); }
        },
      },
    ]);
  };

  const setInquiryStatus = async (id: number, status: string) => {
    try {
      await api.setInquiryStatus(id, status);
      setInquiries((is) => is.map((i) => i.id === id ? { ...i, status } : i));
    } catch (e) { Alert.alert('Error', e instanceof Error ? e.message : 'Update failed'); }
  };

  const bookingAction = async (id: number, action: 'approve' | 'reject') => {
    try {
      const { booking } = await api.setBookingStatus(id, action);
      setBookings((bs) => bs.map((b) => b.id === id ? booking : b));
    } catch (e) { Alert.alert('Error', e instanceof Error ? e.message : 'Update failed'); }
  };

  const pay = async (id: number) => {
    setBusyId(id);
    try {
      const result = await payBooking(id);
      if (result.status === 'paid') {
        Alert.alert('Payment confirmed', 'Your booking is paid and confirmed.');
        await load(true);
      } else if (result.status === 'failed') {
        Alert.alert('Payment failed', 'The payment did not go through. Please try again.');
      } else {
        Alert.alert('Payment pending', 'We could not confirm the payment yet. It will appear once it clears — check back shortly.');
      }
    } catch (e) {
      Alert.alert('Payment error', e instanceof Error ? e.message : 'Payment failed');
    } finally {
      setBusyId(null);
    }
  };

  const savePayout = async () => {
    setPayoutMsg('');
    try {
      const d = await api.createSubaccount(payout);
      setPayoutMsg(`Payout account linked${d.mock ? ' (mock mode)' : ''}. Code: ${d.subaccountCode}`);
      await refreshUser();
    } catch (e) { setPayoutMsg(e instanceof Error ? e.message : 'Failed'); }
  };

  if (!user) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Card style={{ margin: 16, padding: 20, alignItems: 'center' }}>
          <Text style={styles.h2}>Please sign in</Text>
          <Text style={styles.muted}>You need an account to view your dashboard.</Text>
          <Button title="Sign in / Register" onPress={() => router.push('/auth')} style={{ marginTop: 12 }} />
        </Card>
      </View>
    );
  }

  // Owner who hasn't accepted terms yet
  if (isOwner && user.termsAccepted === false) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Card style={{ margin: 16, padding: 20, alignItems: 'center' }}>
          <Text style={styles.h2}>Terms required</Text>
          <Text style={styles.muted}>As a billboard owner you must accept the Terms & Conditions and Owner Agreement before listing boards or receiving bookings.</Text>
          <Button title="Read & accept terms" onPress={() => router.push('/terms')} style={{ marginTop: 12 }} />
        </Card>
      </View>
    );
  }

  const ownerTabs: [string, string][] = [
    ['boards', `My boards (${boards.length})`],
    ['bookings', `Bookings (${bookings.filter((b) => b.status === 'pending').length} new)`],
    ['inquiries', `Inquiries (${inquiries.filter((i) => i.status === 'new').length} new)`],
    ['earnings', 'Earnings & payouts'],
  ];
  const advertiserTabs: [string, string][] = [
    ['bookings', `My bookings (${bookings.length})`],
    ['inquiries', `My inquiries (${inquiries.length})`],
  ];
  const tabs = isOwner ? ownerTabs : advertiserTabs;

  // Owner earnings summary
  const paidBookings = bookings.filter((b) => b.status === 'paid');
  const grossEarned = paidBookings.reduce((s, b) => s + Math.round(b.amount * (1 - b.commission_percent / 100)), 0);
  const commissionPaid = paidBookings.reduce((s, b) => s + Math.round(b.amount * b.commission_percent / 100), 0);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.h2}>{isOwner ? 'Owner dashboard' : 'My account'}</Text>
          <Text style={styles.muted}>{user.name}{user.company ? ` · ${user.company}` : ''}</Text>
          <Text style={styles.muted}>{user.email}</Text>
        </View>
        <View style={{ gap: 6 }}>
          {isAdmin ? <Button title="Admin" variant="gold" small onPress={() => router.push('/admin')} /> : null}
          <Button title="Sign out" variant="outline" small onPress={async () => { await logout(); router.replace('/'); }} />
        </View>
      </View>

      <Tabs tabs={tabs} active={tab} onChange={setTab} />
      {error ? <ErrorBox message={error} onRetry={() => load()} /> : null}
      {loading ? <Loading /> : (
        <ScrollView contentContainerStyle={styles.content}>

          {tab === 'boards' && isOwner && (
            <View style={{ gap: 10 }}>
              <Button title="+ New board" onPress={() => router.push('/list-board')} />
              {boards.length === 0 && <Text style={styles.muted}>No boards yet — add your first listing.</Text>}
              {boards.map((b) => (
                <Card key={b.id} style={styles.rowCard}>
                  <View style={styles.boardRow}>
                    <View style={{ width: 90 }}><BoardImage board={b} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>{b.company}</Text>
                      <Text style={styles.muted}>{b.area}, {b.city} · {typeLabel[b.type] || b.type} · {fmtGhs(b.price)} {b.period}</Text>
                      <Text style={styles.muted}>{b.size} · ≈{fmtNum(b.impressions)} weekly impressions</Text>
                      <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                        <Badge label={BOARD_STATUS[b.status || 'active'] || b.status || 'Active'}
                          variant={b.status === 'active' ? 'green' : b.status === 'suspended' ? 'red' : 'gold'} />
                      </View>
                    </View>
                  </View>
                  <View style={styles.rowActions}>
                    <Button title="View" variant="outline" small onPress={() => router.push(`/board/${b.id}`)} />
                    <Button title="Edit" variant="outline" small onPress={() => router.push({ pathname: '/list-board', params: { id: String(b.id) } })} />
                    <Button title="Delete" variant="danger" small disabled={busyId === b.id} onPress={() => removeBoard(b)} />
                  </View>
                </Card>
              ))}
            </View>
          )}

          {tab === 'bookings' && (
            <View style={{ gap: 10 }}>
              {bookings.length === 0 && <Text style={styles.muted}>No bookings yet.</Text>}
              {bookings.map((bk) => {
                const st = BOOKING_STATUS[bk.status] || { label: bk.status, variant: 'default' as const };
                return (
                  <Card key={bk.id} style={styles.inqCard}>
                    <View style={styles.inqHead}>
                      <Text style={styles.rowTitle}>{isOwner ? bk.advertiser_name : bk.board_company}</Text>
                      <Badge label={st.label} variant={st.variant} />
                    </View>
                    <Text style={styles.muted}>
                      {bk.area}, {bk.city}{bk.size ? ` · ${bk.size}` : ''}
                    </Text>
                    <Text style={styles.muted}>
                      {fmtDate(bk.start_date)} → {fmtDate(bk.end_date)} · ≈{bk.months} month{bk.months === 1 ? '' : 's'} · {fmtPesewas(bk.amount)}
                    </Text>
                    {isOwner && bk.status === 'paid' && (
                      <Text style={styles.earnNote}>
                        You earn ≈{fmtPesewas(Math.round(bk.amount * (1 - bk.commission_percent / 100)))} ({bk.commission_percent}% platform fee)
                      </Text>
                    )}
                    {!isOwner && bk.status === 'approved' && (
                      <Button title={`Pay ${fmtPesewas(bk.amount)}`} small disabled={busyId === bk.id}
                        onPress={() => pay(bk.id)} style={{ marginTop: 8, alignSelf: 'flex-start' }} />
                    )}
                    {isOwner && bk.advertiser_email ? (
                      <Text style={styles.muted}>{bk.advertiser_email}</Text>
                    ) : null}
                    {isOwner && bk.status === 'pending' && (
                      <View style={styles.rowActions}>
                        <Button title="Approve" small onPress={() => bookingAction(bk.id, 'approve')} />
                        <Button title="Reject" variant="ghost" small onPress={() => bookingAction(bk.id, 'reject')} />
                      </View>
                    )}
                  </Card>
                );
              })}
            </View>
          )}

          {tab === 'inquiries' && (
            <View style={{ gap: 10 }}>
              {inquiries.length === 0 && <Text style={styles.muted}>No inquiries yet.</Text>}
              {inquiries.map((i) => (
                <Card key={i.id} style={[styles.inqCard, i.status === 'new' && { borderColor: colors.gold, borderWidth: 2 }]}>
                  <View style={styles.inqHead}>
                    <Text style={styles.rowTitle}>{i.name}</Text>
                    <Text style={styles.muted}>{fmtDate(i.created_at)}</Text>
                  </View>
                  <Text style={styles.muted}>re: {i.board_company} — {i.area}, {i.city}</Text>
                  <Text style={styles.inqMsg}>{i.message}</Text>
                  <Text style={styles.muted}>{i.email}{i.phone ? ` · ${i.phone}` : ''}</Text>
                  {isOwner && (
                    <View style={styles.rowActions}>
                      {i.status === 'new' && <Button title="Mark read" variant="outline" small onPress={() => setInquiryStatus(i.id, 'read')} />}
                      {i.status !== 'archived'
                        ? <Button title="Archive" variant="ghost" small onPress={() => setInquiryStatus(i.id, 'archived')} />
                        : <Button title="Reopen" variant="ghost" small onPress={() => setInquiryStatus(i.id, 'new')} />}
                    </View>
                  )}
                </Card>
              ))}
            </View>
          )}

          {tab === 'earnings' && isOwner && (
            <View style={{ gap: 14 }}>
              <Card style={{ padding: 16 }}>
                <Text style={styles.sectionTitle}>Earnings summary</Text>
                <View style={styles.statRow}><Text style={styles.muted}>Gross rental earnings (paid bookings)</Text><Text style={styles.statVal}>{fmtPesewas(grossEarned)}</Text></View>
                <View style={styles.statRow}><Text style={styles.muted}>Platform commission paid</Text><Text style={styles.statVal}>{fmtPesewas(commissionPaid)}</Text></View>
                <View style={styles.statRow}><Text style={styles.muted}>Payout account</Text><Text style={styles.statVal}>{user.subaccountCode ? 'Linked' : 'Not set up'}</Text></View>
              </Card>

              <Card style={{ padding: 16 }}>
                <Text style={styles.sectionTitle}>Payout setup</Text>
                <Text style={styles.muted}>Link your Ghana bank account to receive your share of every booking automatically via Paystack split settlement.</Text>
                <View style={{ marginTop: 12, gap: 10 }}>
                  <Field label="Bank code"><Input value={payout.bankCode} onChangeText={(v) => setPayout((p) => ({ ...p, bankCode: v }))} placeholder="e.g. 058 (GCB)" keyboardType="number-pad" /></Field>
                  <Field label="Account number"><Input value={payout.accountNumber} onChangeText={(v) => setPayout((p) => ({ ...p, accountNumber: v }))} placeholder="10-digit account number" keyboardType="number-pad" /></Field>
                </View>
                {payoutMsg ? <Text style={payoutMsg.startsWith('Payout') ? styles.okText : styles.errText}>{payoutMsg}</Text> : null}
                <Button title="Link payout account" small onPress={savePayout} style={{ marginTop: 8 }} />
              </Card>

              <Card style={{ padding: 16 }}>
                <Text style={styles.sectionTitle}>Listing payments</Text>
                {payments.length === 0 && <Text style={styles.muted}>No listing payments yet.</Text>}
                {payments.map((p) => (
                  <View key={p.id} style={styles.payRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>{p.board_company} — {p.area}, {p.city}</Text>
                      <Text style={styles.muted}>{fmtDate(p.created_at)} · {p.reference}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.rowTitle}>{fmtPesewas(p.amount)}</Text>
                      <Badge label={p.status} variant={p.status === 'paid' ? 'green' : 'gold'} />
                    </View>
                  </View>
                ))}
              </Card>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 10, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line },
  h2: { fontSize: 20, fontWeight: '800', color: colors.ink },
  muted: { color: colors.muted, fontSize: 13 },
  tabs: { backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 8 },
  tab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.silverLight },
  tabActive: { backgroundColor: colors.blue },
  tabText: { fontSize: 13, fontWeight: '700', color: colors.ink },
  content: { padding: 14, gap: 10, paddingBottom: 40 },
  rowCard: { padding: 12 },
  boardRow: { flexDirection: 'row', gap: 12 },
  rowTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  rowActions: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  inqCard: { padding: 14 },
  inqHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  inqMsg: { fontSize: 14, color: colors.ink, marginTop: 6, lineHeight: 20 },
  earnNote: { fontSize: 12, color: '#067647', marginTop: 6, fontWeight: '600' },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.ink, marginBottom: 8 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  statVal: { fontWeight: '700', color: colors.ink },
  payRow: { flexDirection: 'row', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  okText: { color: '#067647', fontSize: 13, marginTop: 6 },
  errText: { color: colors.danger, fontSize: 13, marginTop: 6 },
});
