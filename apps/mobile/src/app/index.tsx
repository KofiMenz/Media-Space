import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList, Pressable, RefreshControl, Share, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCompare } from '@/lib/compare';
import { AREAS, BOARD_TYPES, CITIES } from '@/lib/data';
import { BoardImage, Badge, Button, Card, EmptyState, ErrorBox, Loading, OfflineBanner, Select, colors, fmtGhs, fmtNum, typeLabel } from '@/lib/ui';
import type { Board } from '@/lib/types';

const PRICE_OPTIONS = [
  { value: '', label: 'Any price' },
  { value: '3000', label: 'Under GH₵3,000' },
  { value: '5000', label: 'Under GH₵5,000' },
  { value: '8000', label: 'Under GH₵8,000' },
  { value: '12000', label: 'Under GH₵12,000' },
];
const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured first' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'impressions', label: 'Most impressions' },
  { value: 'area', label: 'By city & area' },
];

export default function Marketplace() {
  const { user } = useAuth();
  const { selected, toggle, full, isSelected } = useCompare();
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);

  const [query, setQuery] = useState('');
  const [city, setCity] = useState('All');
  const [area, setArea] = useState('All');
  const [type, setType] = useState('All');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('featured');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = {};
      if (city !== 'All') params.city = city;
      if (area !== 'All') params.area = area;
      if (type !== 'All') params.type = type;
      if (maxPrice) params.maxPrice = maxPrice;
      if (query.trim()) params.q = query.trim();
      if (sort !== 'featured') params.sort = sort;
      const d = await api.boards(params);
      setBoards(d.boards);
      setOffline(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load boards');
      setOffline(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [city, area, type, maxPrice, query, sort]);

  const firstLoad = useRef(true);
  useEffect(() => {
    if (firstLoad.current) { firstLoad.current = false; return; }
    queueMicrotask(() => void load());
  }, [load]);
  useFocusEffect(useCallback(() => { void load(true); }, [load]));

  // Debounced search
  const [searchInput, setSearchInput] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQuery(searchInput), 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      if (!state.isConnected) setOffline(true);
    });
    return unsub;
  }, []);

  const filtered = useMemo(() => {
    let list = [...boards];
    if (sort === 'featured') {
      list.sort((a, b) => (Number(b.featured) - Number(a.featured)) || (b.impressions - a.impressions));
    }
    return list;
  }, [boards, sort]);

  const shareBoard = async (b: Board) => {
    try {
      await Share.share({
        message: `${b.company} — ${b.size} billboard in ${b.area}, ${b.city}. ${fmtGhs(b.price)} ${b.period} on Media Space.`,
      });
    } catch { /* cancelled */ }
  };

  const clearFilters = () => {
    setSearchInput(''); setQuery(''); setCity('All'); setArea('All');
    setType('All'); setMaxPrice(''); setSort('featured');
  };
  const hasFilters = query || city !== 'All' || area !== 'All' || type !== 'All' || maxPrice || sort !== 'featured';

  const openAuth = () => router.push('/auth');
  const openDashboard = () => {
    if (!user) return openAuth();
    if (user.role === 'owner' && user.termsAccepted === false) router.push('/terms');
    else router.push('/dashboard');
  };
  const openListBoard = () => {
    if (!user) return openAuth();
    if (user.role !== 'owner') {
      setError('Your account is an advertiser account. Register or sign in with a billboard owner account to list boards.');
      return;
    }
    if (offline) {
      setError("The server is offline — listings can't be saved right now.");
      return;
    }
    router.push('/list-board');
  };

  const areaOptions = useMemo(() => {
    const areas = city === 'All' ? Object.values(AREAS).flat() : AREAS[city] || [];
    return [{ value: 'All', label: 'All Areas' }, ...areas.map((a) => ({ value: a, label: a }))];
  }, [city]);

  const cityOptions = [{ value: 'All', label: 'All Cities' }, ...CITIES.map((c) => ({ value: c, label: c }))];
  const typeOptions = [{ value: 'All', label: 'All Types' }, ...BOARD_TYPES.map((t) => ({ value: t.value, label: t.label }))];

  const renderBoard = ({ item }: { item: Board }) => {
    const selected = isSelected(item.id);
    return (
      <Card style={[styles.boardCard, selected && { borderColor: colors.gold, borderWidth: 2 }]}>
        <Pressable onPress={() => router.push(`/board/${item.id}`)}>
          <View>
            <BoardImage board={item} />
            <View style={styles.badgeRow}>
              {item.featured ? <Badge label="Featured" variant="gold" /> : null}
              <Badge label={typeLabel[item.type] || item.type} variant="blue" />
            </View>
          </View>
        </Pressable>
        <View style={styles.boardBody}>
          <Text style={styles.loc}>📍 {item.area}, {item.city}</Text>
          <Pressable onPress={() => router.push(`/board/${item.id}`)}>
            <Text style={styles.company}>{item.company}</Text>
          </Pressable>
          <Text style={styles.spec}>{item.size} · {fmtGhs(item.price)} {item.period}</Text>
          <Text style={styles.impressions}>≈ {fmtNum(item.impressions)} weekly impressions</Text>
          <View style={styles.cardActions}>
            <Button title="Details" variant="outline" small onPress={() => router.push(`/board/${item.id}`)} style={{ flex: 1 }} />
            <Button title="↗" variant="ghost" small onPress={() => shareBoard(item)} />
            <Button
              title={selected ? '✓ Comparing' : '+ Compare'}
              variant={selected ? 'gold' : 'outline'}
              small
              disabled={!selected && full}
              onPress={() => toggle(item)}
            />
          </View>
        </View>
      </Card>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      {/* Hero */}
      <View style={styles.hero}>
        <Text style={styles.heroEyebrow}>Ghana&rsquo;s billboard marketplace</Text>
        <Text style={styles.heroTitle}>Find the perfect space for your brand</Text>
        <Text style={styles.heroSub}>
          Compare billboard photos, sizes and costs across Accra, Kumasi, Tema, Takoradi and Cape Coast.
        </Text>
      </View>

      <OfflineBanner visible={offline} />

      {/* Filters */}
      <View style={styles.filters}>
        <TextInput
          style={styles.search}
          placeholder="Search area, company, size…"
          placeholderTextColor={colors.muted}
          value={searchInput}
          onChangeText={setSearchInput}
        />
        <Select label="City" value={city} options={cityOptions} onChange={(v) => { setCity(v); setArea('All'); }} />
        <Select label="Area" value={area} options={areaOptions} onChange={setArea} disabled={city === 'All'} />
        <Select label="Type" value={type} options={typeOptions} onChange={setType} />
        <Select label="Max price" value={maxPrice} options={PRICE_OPTIONS} onChange={setMaxPrice} />
        <Select label="Sort" value={sort} options={SORT_OPTIONS} onChange={setSort} />
        {hasFilters ? <Button title="Clear filters" variant="ghost" small onPress={clearFilters} /> : null}
      </View>

      {/* Compare bar */}
      {selected.length > 0 && (
        <View style={styles.compareBar}>
          <Text style={styles.compareText}>{selected.length}/3 selected</Text>
          <Button
            title="Compare now"
            variant="gold" small
            onPress={() => router.push('/compare')}
          />
        </View>
      )}

      {/* Results */}
      {loading ? (
        <Loading />
      ) : error && boards.length === 0 ? (
        <ErrorBox message={error} onRetry={() => load()} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(b) => String(b.id)}
          renderItem={renderBoard}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListHeaderComponent={
            <Text style={styles.resultsCount}>
              {filtered.length} billboard{filtered.length === 1 ? '' : 's'}
            </Text>
          }
          ListEmptyComponent={
            <EmptyState
              title="No boards match your search"
              subtitle="Try widening your filters — or list a board and be the first in your area."
              action={<Button title="List Your Board" onPress={openListBoard} style={{ marginTop: 12 }} />}
            />
          }
        />
      )}

      {/* Bottom action bar */}
      <View style={styles.actionBar}>
        <Button title="☰ Menu" variant="outline" small onPress={openDashboard} style={{ flex: 1 }} />
        <Button title="＋ List board" variant="gold" small onPress={openListBoard} style={{ flex: 1 }} />
        <Button title="🔔" variant="outline" small onPress={() => router.push('/notifications')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.navy, padding: 20, paddingTop: 16 },
  heroEyebrow: { color: colors.goldBright, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  heroTitle: { color: colors.white, fontSize: 24, fontWeight: '800', marginTop: 4 },
  heroSub: { color: colors.silver, fontSize: 13, marginTop: 6 },
  filters: { padding: 14, gap: 10, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line },
  search: {
    borderWidth: 1, borderColor: colors.line, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, color: colors.ink, backgroundColor: colors.bg,
  },
  compareBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#fef9e7', paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: '#fedf89',
  },
  compareText: { color: '#b54708', fontWeight: '600', fontSize: 13 },
  list: { padding: 14, gap: 14, paddingBottom: 90 },
  resultsCount: { fontSize: 14, fontWeight: '700', color: colors.muted, marginBottom: 4 },
  boardCard: { marginBottom: 0 },
  badgeRow: { position: 'absolute', top: 10, left: 10, gap: 6 },
  boardBody: { padding: 12 },
  loc: { fontSize: 12, color: colors.muted },
  company: { fontSize: 17, fontWeight: '800', color: colors.ink, marginTop: 2 },
  spec: { fontSize: 14, color: colors.blue, fontWeight: '600', marginTop: 4 },
  impressions: { fontSize: 12, color: colors.muted, marginTop: 2 },
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'center' },
  actionBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', gap: 8, padding: 10,
    backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line,
  },
});
