import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import MapView, { Marker } from 'react-native-maps';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as Location from 'expo-location';
import { api, type BoardPayload } from '@/lib/api';
import { payListing } from '@/lib/pay';
import { AREA_COORDS, AREAS, BOARD_IMAGE_POOL, BOARD_TYPES, CITIES, PERIODS } from '@/lib/data';
import { Button, Card, Field, Input, Loading, Select, TextArea, colors, fmtGhs } from '@/lib/ui';
import type { Board } from '@/lib/types';

interface FormState {
  company: string; contactName: string; phone: string; whatsapp: string; email: string;
  city: string; area: string; type: string; size: string;
  impressions: string; price: string; period: string; availableFrom: string;
  description: string; lat: string; lng: string;
}

const empty: FormState = {
  company: '', contactName: '', phone: '', whatsapp: '', email: '',
  city: 'Accra', area: '', type: 'static', size: '', impressions: '',
  price: '', period: 'per month', availableFrom: '', description: '', lat: '', lng: '',
};

const toISODate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function fromBoard(b: Board): FormState {
  return {
    company: b.company, contactName: b.contactName || b.contact_name || '',
    phone: b.phone, whatsapp: b.whatsapp || '', email: b.email,
    city: b.city, area: b.area, type: b.type, size: b.size,
    impressions: String(b.impressions ?? ''), price: String(b.price),
    period: b.period || 'per month', availableFrom: b.availableFrom || b.available_from || '',
    description: b.description || '',
    lat: b.lat != null ? String(b.lat) : '', lng: b.lng != null ? String(b.lng) : '',
  };
}

export default function ListBoardScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = !!id;

  const [form, setForm] = useState<FormState>(empty);
  const [initial, setInitial] = useState<Board | null>(null);
  const [loadingBoard, setLoadingBoard] = useState(editing);
  const [fee, setFee] = useState({ base: 50, total: 55, commission: 10 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsMsg, setGpsMsg] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);

  useEffect(() => {
    api.config().then((c) => {
      setFee({
        base: c.listingFeeGhs,
        total: c.listingFeeTotalGhs ?? c.listingFeeGhs,
        commission: c.listingFeeCommissionPercent || 0,
      });
    }).catch(() => {});
    if (editing && id) {
      api.board(id)
        .then((d) => { setInitial(d.board); setForm(fromBoard(d.board)); })
        .catch((e) => setError(e instanceof Error ? e.message : 'Could not load board'))
        .finally(() => setLoadingBoard(false));
    }
  }, [editing, id]);

  const set = (k: keyof FormState) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const area = form.area || AREAS[form.city]?.[0] || '';
  const areaCoords = AREA_COORDS[`${form.city}|${area}`];
  const effLat = form.lat !== '' ? Number(form.lat) : areaCoords?.[0] ?? null;
  const effLng = form.lng !== '' ? Number(form.lng) : areaCoords?.[1] ?? null;

  const captureGps = async () => {
    setGpsLoading(true); setGpsMsg('');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setGpsMsg('Location permission denied — allow location access or enter coordinates manually.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setForm((f) => ({
        ...f,
        lat: pos.coords.latitude.toFixed(6),
        lng: pos.coords.longitude.toFixed(6),
      }));
      setGpsMsg('GPS location captured.');
    } catch {
      setGpsMsg('Could not get GPS fix — check location services and try again.');
    } finally {
      setGpsLoading(false);
    }
  };

  const onDatePicked = (_e: DateTimePickerEvent, d?: Date) => {
    setShowDatePicker(false);
    if (d) setForm((f) => ({ ...f, availableFrom: toISODate(d) }));
  };

  const submit = async () => {
    setError('');
    const required: (keyof FormState)[] = ['company', 'contactName', 'phone', 'email', 'size', 'price'];
    for (const k of required) {
      if (!form[k]?.trim()) { setError('Please fill in all required fields.'); return; }
    }
    if (!area) { setError('Please select an area.'); return; }

    const payload: BoardPayload = {
      company: form.company.trim(),
      contactName: form.contactName.trim(),
      phone: form.phone.trim(),
      whatsapp: form.whatsapp.trim() || undefined,
      email: form.email.trim(),
      city: form.city,
      area,
      type: form.type,
      size: form.size.trim(),
      impressions: Number(form.impressions) || 0,
      price: Number(form.price),
      period: form.period,
      availableFrom: form.availableFrom || null,
      description: form.description.trim() || undefined,
      lat: effLat, lng: effLng,
    };

    setBusy(true);
    try {
      if (editing && initial) {
        await api.updateBoard(initial.id, payload);
        Alert.alert('Board updated', 'Your changes are live on Media Space.', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      } else {
        // Pay-first: charge the listing fee BEFORE the board record is created.
        const image = BOARD_IMAGE_POOL[Math.floor(Math.random() * BOARD_IMAGE_POOL.length)];
        const result = await payListing({ ...payload, image });
        if (result.status === 'paid') {
          Alert.alert('Board listed!', 'Payment confirmed — your billboard is now live and visible to advertisers.', [
            { text: 'OK', onPress: () => router.replace('/dashboard') },
          ]);
        } else if (result.status === 'pending') {
          Alert.alert('Payment pending', 'We could not confirm your payment yet. Your board will appear once payment clears — check My boards later.');
          router.replace('/dashboard');
        } else {
          setError('Payment failed or was cancelled. Your board was not published.');
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  if (loadingBoard) return <Loading label="Loading board…" />;

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Card style={styles.card}>
        <Text style={styles.title}>{editing ? 'Edit billboard' : 'List your billboard'}</Text>
        <Text style={styles.sub}>
          {editing
            ? 'Update your listing details below.'
            : <>Reach thousands of advertisers across Ghana. Publish fee: <Text style={{ fontWeight: '700' }}>GH₵{fee.base}</Text>
                {fee.commission > 0 && <> + <Text style={{ fontWeight: '700' }}>{fee.commission}%</Text> commission = <Text style={{ fontWeight: '700' }}>GH₵{fee.total}</Text></>}
                {' '}— payable securely via Paystack (cards, MTN MoMo, Vodafone Cash, AirtelTigo) on publish.</>}
        </Text>

        <Field label="Company / Owner name *"><Input value={form.company} onChangeText={set('company')} placeholder="e.g. Ghana Outdoor Media Ltd" /></Field>
        <Field label="Contact person *"><Input value={form.contactName} onChangeText={set('contactName')} placeholder="Full name" /></Field>
        <Field label="Phone (WhatsApp) *"><Input value={form.phone} onChangeText={set('phone')} placeholder="+233 24 000 0000" keyboardType="phone-pad" /></Field>
        <Field label="Email *"><Input value={form.email} onChangeText={set('email')} placeholder="you@company.com" keyboardType="email-address" autoCapitalize="none" /></Field>
        <Field label="WhatsApp number (optional)"><Input value={form.whatsapp} onChangeText={set('whatsapp')} placeholder="233240000000" keyboardType="phone-pad" /></Field>

        <Select
          label="City *"
          value={form.city}
          options={CITIES.map((c) => ({ value: c, label: c }))}
          onChange={(v) => setForm((f) => ({ ...f, city: v, area: '' }))}
        />
        <Select
          label="Area / Landmark"
          value={area}
          options={[{ value: '', label: 'Select area…' }, ...(AREAS[form.city] || []).map((a) => ({ value: a, label: a }))]}
          onChange={set('area')}
        />
        <Select
          label="Board type"
          value={form.type}
          options={BOARD_TYPES.map((t) => ({ value: t.value, label: t.label }))}
          onChange={set('type')}
        />
        <Field label="Size / Format *"><Input value={form.size} onChangeText={set('size')} placeholder="e.g. 10m x 24ft billboard" /></Field>
        <Field label="Price (GH₵) *"><Input value={form.price} onChangeText={set('price')} placeholder="e.g. 5000" keyboardType="decimal-pad" /></Field>

        <Select label="Billing period" value={form.period} options={PERIODS.map((p) => ({ value: p, label: p }))} onChange={set('period')} />
        <Field label="Weekly impressions (est.)"><Input value={form.impressions} onChangeText={set('impressions')} placeholder="e.g. 200000" keyboardType="number-pad" /></Field>
        <Field label="Available from">
          <PressableDate value={form.availableFrom} onPress={() => setShowDatePicker(true)} />
        </Field>
        {showDatePicker && (
          <DateTimePicker value={form.availableFrom ? new Date(form.availableFrom + 'T00:00:00') : new Date()} mode="date" onChange={onDatePicked} />
        )}

        {/* GPS */}
        <View style={styles.gpsBox}>
          <View style={styles.gpsHead}>
            <Text style={styles.gpsTitle}>GPS location of the board</Text>
            <Button title={gpsLoading ? 'Locating…' : 'Use my GPS'} variant="outline" small disabled={gpsLoading} onPress={captureGps} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Field label="Latitude"><Input value={form.lat} onChangeText={set('lat')} placeholder="5.5550" keyboardType="numbers-and-punctuation" /></Field></View>
            <View style={{ flex: 1 }}><Field label="Longitude"><Input value={form.lng} onChangeText={set('lng')} placeholder="-0.1900" keyboardType="numbers-and-punctuation" /></Field></View>
          </View>
          <Text style={styles.gpsHint}>
            {effLat != null && effLng != null
              ? `Pin: ${Number(effLat).toFixed(5)}, ${Number(effLng).toFixed(5)}`
              : 'Auto-filled from the selected area — capture GPS for the exact spot.'}
          </Text>
          {effLat != null && effLng != null && (
            <View style={styles.mapWrap}>
              <MapView
                style={{ flex: 1 }}
                initialRegion={{ latitude: effLat, longitude: effLng, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
              >
                <Marker coordinate={{ latitude: effLat, longitude: effLng }} title="Board location" />
              </MapView>
            </View>
          )}
          {gpsMsg ? <Text style={styles.gpsMsg}>{gpsMsg}</Text> : null}
          <Text style={styles.gpsNote}>
            Stand at the billboard and tap “Use my GPS” for an exact pin — or leave blank to use the area estimate.
          </Text>
        </View>

        <Field label="Description">
          <TextArea value={form.description} onChangeText={set('description')}
            placeholder="Location details, facing direction, traffic notes, what makes this space special…" />
        </Field>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button
          title={busy ? 'Processing…' : editing ? 'Save changes' : `Pay ${fmtGhs(fee.total)} & publish`}
          disabled={busy}
          onPress={submit}
          style={{ marginBottom: 8 }}
        />
        {!editing && <Text style={styles.note}>Secure payment via Paystack. Your board goes live only after payment clears.</Text>}
      </Card>
    </ScrollView>
  );
}

function PressableDate({ value, onPress }: { value: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.dateBtn}>
      <Text style={value ? styles.dateText : styles.datePlaceholder}>
        {value || 'Select date'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { padding: 14, paddingBottom: 40 },
  card: { padding: 18 },
  title: { fontSize: 20, fontWeight: '800', color: colors.ink },
  sub: { fontSize: 13, color: colors.muted, marginTop: 6, marginBottom: 16, lineHeight: 19 },
  gpsBox: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 14, marginBottom: 14, backgroundColor: colors.bg },
  gpsHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  gpsTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  gpsHint: { fontSize: 12, color: colors.muted, marginTop: 8 },
  mapWrap: { height: 160, borderRadius: 10, overflow: 'hidden', marginTop: 10 },
  gpsMsg: { fontSize: 12, color: colors.blue, marginTop: 8 },
  gpsNote: { fontSize: 11, color: colors.muted, marginTop: 8 },
  dateBtn: {
    borderWidth: 1, borderColor: colors.line, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12, backgroundColor: colors.white,
  },
  dateText: { fontSize: 15, color: colors.ink },
  datePlaceholder: { fontSize: 15, color: colors.muted },
  error: { color: colors.danger, fontSize: 14, marginBottom: 10 },
  note: { fontSize: 12, color: colors.muted, textAlign: 'center' },
});
