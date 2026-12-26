import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api } from '@/lib/api';
import {
  Badge, Button, Card, ErrorBox, Loading, colors, fmtDate, fmtGhs,
} from '@/lib/ui';
import type {
  AdminBoard, AdminBooking, AdminStats, AdminUser, Inquiry, Transaction,
} from '@/lib/types';

const TABS: [string, string][] = [
  ['overview', 'Overview'], ['users', 'Users'], ['boards', 'Boards'],
  ['bookings', 'Bookings'], ['transactions', 'Payments'], ['inquiries', 'Inquiries'],
];

function StatCard({ label, value, sub, gold }: { label: string; value: string; sub?: string; gold?: boolean }) {
  return (
    <Card style={[styles.statCard, gold && { borderColor: colors.gold, borderWidth: 2 }]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      {sub ? <Text style={styles.statSub}>{sub}</Text> : null}
    </Card>
  );
}

export default function AdminScreen() {
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [boards, setBoards] = useState<AdminBoard[]>([]);
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [forbidden, setForbidden] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [s, u, b, bk, t, iq] = await Promise.all([
        api.adminStats(), api.adminUsers(), api.adminBoards(), api.adminBookings(), api.adminTransactions(), api.adminInquiries(),
      ]);
      setStats(s); setUsers(u.users); setBoards(b.boards.map((x) => ({ ...x, id: String(x.id) })));
      setBookings(bk.bookings); setTransactions(t.transactions); setInquiries(iq.inquiries);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to load';
      if (msg.includes('Admin access') || msg.includes('403')) setForbidden(true);
      else setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const toggleUser = async (u: AdminUser) => {
    try { await api.adminSetUserActive(u.id, !u.is_active); load(); }
    catch (e) { Alert.alert('Error', e instanceof Error ? e.message : 'Update failed'); }
  };
  const setBoardStatus = async (b: AdminBoard, status: string) => {
    try { await api.adminSetBoardStatus(b.id, status); load(); }
    catch (e) { Alert.alert('Error', e instanceof Error ? e.message : 'Update failed'); }
  };
  const deleteBoard = (b: AdminBoard) => {
    Alert.alert('Delete board', `Permanently delete "${b.company}" and its bookings/inquiries?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try { await api.adminDeleteBoard(b.id); load(); }
          catch (e) { Alert.alert('Error', e instanceof Error ? e.message : 'Delete failed'); }
        },
      },
    ]);
  };
  const cancelBooking = (bk: AdminBooking) => {
    Alert.alert('Cancel booking', 'Cancel this booking?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Cancel booking', style: 'destructive',
        onPress: async () => {
          try { await api.adminCancelBooking(bk.id); load(); }
          catch (e) { Alert.alert('Error', e instanceof Error ? e.message : 'Update failed'); }
        },
      },
    ]);
  };

  if (forbidden) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Card style={{ margin: 16, padding: 20, alignItems: 'center' }}>
          <Text style={styles.h2}>Admin access required</Text>
          <Text style={styles.muted}>This account does not have administrator privileges.</Text>
          <Button title="Go back" variant="outline" onPress={() => router.back()} style={{ marginTop: 12 }} />
        </Card>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabBar} contentContainerStyle={{ gap: 8, padding: 10 }}>
        {TABS.map(([k, l]) => (
          <Pressable key={k} onPress={() => setTab(k)} style={[styles.tab, tab === k && styles.tabActive]}>
            <Text style={[styles.tabText, tab === k && { color: colors.white }]}>{l}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Button title="Refresh" variant="ghost" small onPress={load} style={{ alignSelf: 'flex-end', marginRight: 12 }} />
      {error ? <ErrorBox message={error} onRetry={load} /> : null}
      {loading ? <Loading /> : (
        <ScrollView contentContainerStyle={styles.content}>

          {tab === 'overview' && stats && (
            <View style={{ gap: 10 }}>
              <StatCard label="Users" value={String(stats.users.total)} sub={`${stats.users.owners} owners · ${stats.users.advertisers} advertisers · ${stats.users.suspended} suspended`} />
              <StatCard label="Boards live" value={String(stats.boards.active)} sub={`${stats.boards.pendingPayment} awaiting payment · ${stats.boards.suspended} suspended`} />
              <StatCard label="Bookings" value={String(stats.bookings.total)} sub={`${stats.bookings.paid} paid · ${stats.bookings.pending} pending`} />
              <StatCard gold label="Commission earned" value={fmtGhs(stats.bookings.commissionEarned)} sub={`from ${fmtGhs(stats.bookings.bookingRevenue)} in rentals`} />
              <StatCard label="Listing fees" value={fmtGhs(stats.listingRevenue)} sub="board publishing revenue" />
              <StatCard label="Inquiries" value={String(stats.inquiries.total)} sub={`${stats.inquiries.new} unread`} />
            </View>
          )}

          {tab === 'users' && users.map((u) => (
            <Card key={u.id} style={styles.rowCard}>
              <View style={styles.rowHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{u.name}{u.is_admin ? ' · admin' : ''}</Text>
                  <Text style={styles.muted}>{u.email}</Text>
                  <Text style={styles.muted}>{u.role}{u.company ? ` · ${u.company}` : ''} · {u.board_count} board(s)</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Badge label={u.is_active ? 'Active' : 'Suspended'} variant={u.is_active ? 'green' : 'red'} />
                  {u.has_payout ? <Badge label="Payout linked" variant="blue" /> : null}
                  {!u.is_admin && (
                    <Button title={u.is_active ? 'Suspend' : 'Activate'} variant={u.is_active ? 'outline' : 'primary'} small
                      onPress={() => toggleUser(u)} />
                  )}
                </View>
              </View>
            </Card>
          ))}

          {tab === 'boards' && boards.map((b) => (
            <Card key={b.id} style={styles.rowCard}>
              <View style={styles.rowHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{b.company}</Text>
                  <Text style={styles.muted}>{b.type} · {b.size}</Text>
                  <Text style={styles.muted}>{b.area}, {b.city} · {fmtGhs(b.price)} {b.period}</Text>
                  <Text style={styles.muted}>{b.owner_company || b.owner_name} · {b.owner_email}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Badge label={b.status || 'active'} variant={b.status === 'active' ? 'green' : b.status === 'suspended' ? 'red' : 'gold'} />
                  {b.status !== 'active' && <Button title="Activate" variant="primary" small onPress={() => setBoardStatus(b, 'active')} />}
                  {b.status === 'active' && <Button title="Suspend" variant="outline" small onPress={() => setBoardStatus(b, 'suspended')} />}
                  <Button title="Delete" variant="danger" small onPress={() => deleteBoard(b)} />
                </View>
              </View>
            </Card>
          ))}

          {tab === 'bookings' && bookings.map((bk) => {
            const cancellable = !['paid', 'cancelled', 'rejected'].includes(bk.status);
            return (
              <Card key={bk.id} style={styles.rowCard}>
                <View style={styles.rowHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{bk.board_company}</Text>
                    <Text style={styles.muted}>{bk.area}, {bk.city}</Text>
                    <Text style={styles.muted}>{bk.advertiser_name} · {bk.advertiser_email}</Text>
                    <Text style={styles.muted}>{fmtDate(bk.start_date)} → {fmtDate(bk.end_date)} · ≈{bk.months} mo</Text>
                    <Text style={styles.muted}>{fmtGhs(bk.amount)} · commission {fmtGhs(Math.round(bk.amount * bk.commission_percent / 100))} ({bk.commission_percent}%)</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <Badge label={bk.status} variant={bk.status === 'paid' ? 'green' : bk.status === 'pending' ? 'gold' : 'grey'} />
                    {cancellable && <Button title="Cancel" variant="danger" small onPress={() => cancelBooking(bk)} />}
                  </View>
                </View>
              </Card>
            );
          })}

          {tab === 'transactions' && transactions.map((t) => (
            <Card key={t.reference + t.kind} style={styles.rowCard}>
              <View style={styles.rowHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{t.description || t.reference}</Text>
                  <Text style={styles.muted}>{t.kind === 'listing' ? 'Listing fee' : 'Booking'} · {t.payer}</Text>
                  <Text style={styles.muted}>{fmtDate(t.created_at)} · {t.reference}</Text>
                  {t.kind === 'listing' && t.commission_amount ? (
                    <Text style={styles.muted}>incl. {fmtGhs(t.commission_amount)} commission</Text>
                  ) : null}
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.rowTitle}>{fmtGhs(t.amount)}</Text>
                  <Badge label={t.status} variant={t.status === 'paid' ? 'green' : 'gold'} />
                </View>
              </View>
            </Card>
          ))}

          {tab === 'inquiries' && inquiries.map((i) => (
            <Card key={i.id} style={[styles.rowCard, i.status === 'new' && { borderColor: colors.gold, borderWidth: 2 }]}>
              <Text style={styles.rowTitle}>{i.name} — {i.board_company}</Text>
              <Text style={styles.muted}>{i.area}, {i.city} · {fmtDate(i.created_at)} · {i.advertiser_email || i.email}</Text>
              <Text style={styles.inqMsg}>{i.message}</Text>
            </Card>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: { backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.silverLight },
  tabActive: { backgroundColor: colors.blue },
  tabText: { fontSize: 13, fontWeight: '700', color: colors.ink },
  content: { padding: 12, gap: 10, paddingBottom: 40 },
  statCard: { padding: 16 },
  statLabel: { fontSize: 12, fontWeight: '700', color: colors.muted, textTransform: 'uppercase' },
  statValue: { fontSize: 24, fontWeight: '800', color: colors.ink, marginTop: 4 },
  statSub: { fontSize: 12, color: colors.muted, marginTop: 4 },
  rowCard: { padding: 14 },
  rowHead: { flexDirection: 'row', gap: 10 },
  rowTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 12, color: colors.muted, marginTop: 2 },
  inqMsg: { fontSize: 14, color: colors.ink, marginTop: 6, lineHeight: 20 },
  h2: { fontSize: 18, fontWeight: '800', color: colors.ink, marginBottom: 6 },
});
