import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import MapView, { Marker } from 'react-native-maps';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCompare } from '@/lib/compare';
import {
  Badge, BoardImage, Button, Card, ErrorBox, Loading, TextArea,
  colors, fmtDate, fmtGhs, fmtNum, typeLabel,
} from '@/lib/ui';
import type { Board } from '@/lib/types';

const toISODate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function BookingWidget({ board }: { board: Board }) {
  const { user } = useAuth();
  const [start, setStart] = useState<Date | null>(null);
  const [end, setEnd] = useState<Date | null>(null);
  const [picking, setPicking] = useState<'start' | 'end' | null>(null);
  const [avail, setAvail] = useState<boolean | null>(null);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [commissionPercent, setCommissionPercent] = useState(15);

  useEffect(() => {
    api.config().then((c) => setCommissionPercent(c.commissionPercent || 15)).catch(() => {});
  }, []);

  const days = start && end ? Math.ceil((end.getTime() - start.getTime()) / 86400000) : 0;
  const months = days > 0 ? Math.max(0.5, Math.round((days / 30) * 10) / 10) : 0;
  const total = months ? board.price * months : 0;

  const onPick = (_e: DateTimePickerEvent, d?: Date) => {
    setPicking(null);
    if (!d) return;
    if (picking === 'start') { setStart(d); setEnd(null); setAvail(null); }
    else if (picking === 'end') { setEnd(d); setAvail(null); }
  };

  const checkAvailability = async () => {
    setError(''); setAvail(null);
    if (!start || !end || days <= 0) { setError('Pick a valid date range'); return; }
    try {
      const d = await api.availability(board.id, toISODate(start), toISODate(end));
      setAvail(d.available);
      if (!d.available) setError('Those dates clash with an existing booking.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not check availability');
    }
  };

  const submit = async () => {
    if (!user) { router.push('/auth'); return; }
    setBusy(true); setError('');
    try {
      await api.createBooking({
        boardId: Number(board.id),
        startDate: toISODate(start!),
        endDate: toISODate(end!),
      });
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create booking');
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <Card style={styles.section}>
        <Text style={styles.okText}>✓ Booking request sent! The owner will review it — once approved you can pay securely to confirm your dates.</Text>
        <Button title="View my bookings" variant="outline" small onPress={() => router.push('/dashboard')} style={{ marginTop: 10 }} />
      </Card>
    );
  }

  return (
    <Card style={styles.section}>
      <Text style={styles.sectionTitle}>Book this space</Text>
      <View style={styles.dateRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Start date</Text>
          <Pressable style={styles.dateBtn} onPress={() => setPicking('start')}>
            <Text style={start ? styles.dateText : styles.datePlaceholder}>
              {start ? fmtDate(toISODate(start)) : 'Select start'}
            </Text>
          </Pressable>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>End date</Text>
          <Pressable style={[styles.dateBtn, !start && { opacity: 0.5 }]} disabled={!start} onPress={() => setPicking('end')}>
            <Text style={end ? styles.dateText : styles.datePlaceholder}>
              {end ? fmtDate(toISODate(end)) : 'Select end'}
            </Text>
          </Pressable>
        </View>
      </View>
      {picking && (
        <DateTimePicker
          value={picking === 'start' ? (start ?? new Date()) : (end ?? start ?? new Date())}
          mode="date"
          minimumDate={new Date()}
          onChange={onPick}
        />
      )}
      {days > 0 && (
        <Text style={styles.quote}>
          ≈ {months} month{months === 1 ? '' : 's'} · <Text style={{ fontWeight: '800' }}>{fmtGhs(total)}</Text>
          <Text style={styles.feeNote}> (includes {commissionPercent}% platform fee)</Text>
        </Text>
      )}
      <View style={styles.dateActions}>
        <Button title="Check availability" variant="outline" small disabled={!start || !end} onPress={checkAvailability} />
        <Button
          title={busy ? 'Sending…' : !user ? 'Sign in to book' : 'Request booking'}
          small
          disabled={busy || !start || !end || avail === false}
          onPress={submit}
        />
      </View>
      {avail === true && <Text style={styles.okSmall}>✓ Dates available</Text>}
      {error ? <Text style={styles.errText}>{error}</Text> : null}
    </Card>
  );
}

function InquirySection({ board }: { board: Board }) {
  const { user } = useAuth();
  const [message, setMessage] = useState(
    `Hello ${board.company}, I'm interested in advertising on your ${board.size} board in ${board.area}, ${board.city}. Please share availability and rates.`,
  );
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!user) { router.push('/auth'); return; }
    setBusy(true); setError('');
    try {
      await api.sendInquiry({
        boardId: Number(board.id), name: user.name, email: user.email,
        phone: user.phone || '', message,
      });
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send inquiry');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.section}>
      <Text style={styles.sectionTitle}>Send an inquiry via Media Space</Text>
      {sent ? (
        <Text style={styles.okText}>✓ Inquiry sent! The owner will respond via your contact details. Track it under “My inquiries”.</Text>
      ) : !user ? (
        <View>
          <Text style={styles.muted}>Sign in as an advertiser to send an inquiry directly through Media Space.</Text>
          <Button title="Sign in to inquire" variant="outline" small onPress={() => router.push('/auth')} style={{ marginTop: 10 }} />
        </View>
      ) : (
        <View>
          <TextArea value={message} onChangeText={setMessage} placeholder="Your message…" />
          {error ? <Text style={styles.errText}>{error}</Text> : null}
          <Button title={busy ? 'Sending…' : 'Send inquiry'} small disabled={busy || !message.trim()} onPress={submit} />
        </View>
      )}
    </Card>
  );
}

export default function BoardDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isSelected, toggle, full } = useCompare();
  const [board, setBoard] = useState<Board | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const d = await api.board(id);
      setBoard(d.board);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Board not found');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  if (loading) return <Loading />;
  if (error || !board) return <ErrorBox message={error || 'Board not found'} onRetry={load} />;

  const selected = isSelected(board.id);
  const contactName = board.contactName || board.contact_name || '';
  const waText = encodeURIComponent(
    `Hello ${board.company}, I found your ${board.size} board in ${board.area}, ${board.city} on Media Space and would like to book advertising space.`,
  );
  const hasCoords = board.lat != null && board.lng != null;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <BoardImage board={board} large />
      <View style={styles.badgeRow}>
        {board.featured ? <Badge label="Featured" variant="gold" /> : null}
        <Badge label={typeLabel[board.type] || board.type} variant="blue" />
        <Badge label={`${board.city} · ${board.area}`} variant="default" />
      </View>

      <Card style={styles.section}>
        <Text style={styles.company}>{board.company}</Text>
        <Text style={styles.specs}>
          {board.size} · ≈ {fmtNum(board.impressions)} weekly impressions
        </Text>
        {board.availableFrom ? (
          <Text style={styles.specs}>Available from {fmtDate(board.availableFrom)}</Text>
        ) : null}
        <Text style={styles.price}>{fmtGhs(board.price)} <Text style={styles.period}>{board.period}</Text></Text>
        {board.description ? <Text style={styles.desc}>{board.description}</Text> : null}
        {board.owner_company ? <Text style={styles.owner}>Listed by {board.owner_company}</Text> : null}
      </Card>

      {/* Location */}
      <Card style={styles.section}>
        <Text style={styles.sectionTitle}>Location</Text>
        {hasCoords ? (
          <>
            <View style={styles.mapWrap}>
              <MapView
                style={styles.map}
                initialRegion={{
                  latitude: Number(board.lat), longitude: Number(board.lng),
                  latitudeDelta: 0.02, longitudeDelta: 0.02,
                }}
              >
                <Marker coordinate={{ latitude: Number(board.lat), longitude: Number(board.lng) }}
                  title={`${board.area}, ${board.city}`} />
              </MapView>
            </View>
            <Text style={styles.coords}>GPS: {Number(board.lat).toFixed(4)}, {Number(board.lng).toFixed(4)}</Text>
            <Button
              title="Get directions"
              variant="outline" small
              onPress={() => Linking.openURL(
                `https://www.google.com/maps/dir/?api=1&destination=${board.lat},${board.lng}`).catch(() => {})}
            />
          </>
        ) : (
          <>
            <Text style={styles.muted}>{board.area}, {board.city}, Ghana</Text>
            <Button
              title="View on Google Maps"
              variant="outline" small
              onPress={() => Linking.openURL(
                `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${board.area}, ${board.city}, Ghana`)}`).catch(() => {})}
              style={{ marginTop: 8 }}
            />
          </>
        )}
      </Card>

      <BookingWidget board={board} />
      <InquirySection board={board} />

      {/* Direct contact */}
      <Card style={styles.section}>
        <Text style={styles.sectionTitle}>Or contact owner directly</Text>
        <Text style={styles.contactName}>{contactName}</Text>
        <Text style={styles.muted}>{board.phone}</Text>
        <View style={styles.contactRow}>
          {board.whatsapp ? (
            <Button title="WhatsApp" variant="whatsapp" small
              onPress={() => Linking.openURL(`https://wa.me/${board.whatsapp}?text=${waText}`).catch(() => {})} />
          ) : null}
          <Button title="Call" variant="outline" small
            onPress={() => Linking.openURL(`tel:${String(board.phone).replace(/\s/g, '')}`).catch(() => {})} />
          <Button title="Email" variant="outline" small
            onPress={() => Linking.openURL(
              `mailto:${board.email}?subject=${encodeURIComponent(`Booking inquiry — ${board.company} (${board.area}, ${board.city})`)}`).catch(() => {})} />
        </View>
      </Card>

      <Button
        title={selected ? 'Remove from comparison' : 'Add to comparison'}
        variant={selected ? 'gold' : 'outline'}
        disabled={!selected && full}
        onPress={() => {
          const added = toggle(board);
          if (!added && !selected) Alert.alert('Compare limit', 'You can compare up to 3 boards.');
          else if (added) router.push('/compare');
        }}
        style={{ marginBottom: 24 }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: 32 },
  badgeRow: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 6 },
  section: { margin: 14, marginBottom: 0, padding: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.ink, marginBottom: 10 },
  company: { fontSize: 20, fontWeight: '800', color: colors.ink },
  specs: { fontSize: 13, color: colors.muted, marginTop: 4 },
  price: { fontSize: 22, fontWeight: '800', color: colors.blue, marginTop: 8 },
  period: { fontSize: 13, fontWeight: '500', color: colors.muted },
  desc: { fontSize: 14, color: colors.ink, marginTop: 10, lineHeight: 20 },
  owner: { fontSize: 12, color: colors.muted, marginTop: 8 },
  mapWrap: { borderRadius: 10, overflow: 'hidden', height: 180 },
  map: { flex: 1 },
  coords: { fontSize: 12, color: colors.muted, marginTop: 6 },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink, marginBottom: 6 },
  dateRow: { flexDirection: 'row', gap: 10 },
  dateBtn: {
    borderWidth: 1, borderColor: colors.line, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12, backgroundColor: colors.bg,
  },
  dateText: { fontSize: 15, color: colors.ink },
  datePlaceholder: { fontSize: 15, color: colors.muted },
  quote: { fontSize: 14, color: colors.ink, marginTop: 12 },
  feeNote: { color: colors.muted, fontSize: 12 },
  dateActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  okText: { color: '#067647', fontSize: 14, lineHeight: 20 },
  okSmall: { color: '#067647', fontSize: 13, marginTop: 8 },
  errText: { color: colors.danger, fontSize: 13, marginTop: 8 },
  muted: { color: colors.muted, fontSize: 14 },
  contactName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  contactRow: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
});
