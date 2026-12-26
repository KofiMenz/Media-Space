import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useCompare } from '@/lib/compare';
import { BoardImage, Button, EmptyState, colors, fmtDate, fmtGhs, fmtNum, typeLabel } from '@/lib/ui';
import type { Board } from '@/lib/types';

const rows: { label: string; fn: (b: Board) => string }[] = [
  { label: 'Location', fn: (b) => `${b.area}, ${b.city}` },
  { label: 'Type', fn: (b) => typeLabel[b.type] || b.type },
  { label: 'Size', fn: (b) => b.size },
  { label: 'Price', fn: (b) => `${fmtGhs(b.price)} ${b.period}` },
  { label: 'Weekly impressions', fn: (b) => `≈ ${fmtNum(b.impressions)}` },
  { label: 'Available from', fn: (b) => fmtDate(b.availableFrom ?? b.available_from) },
  { label: 'Company', fn: (b) => b.company },
  { label: 'Contact', fn: (b) => b.contactName || b.contact_name || '—' },
];

export default function CompareScreen() {
  const { selected, remove } = useCompare();

  if (selected.length === 0) {
    return (
      <EmptyState
        title="Nothing to compare yet"
        subtitle="Add up to 3 boards from the marketplace or a board's detail page."
        action={<Button title="Browse boards" onPress={() => router.replace('/')} style={{ marginTop: 12 }} />}
      />
    );
  }

  return (
    <ScrollView horizontal contentContainerStyle={styles.scroll}>
      <View>
        {/* header row */}
        <View style={styles.row}>
          <View style={[styles.labelCell, { height: 190 }]} />
          {selected.map((b) => (
            <View key={b.id} style={styles.colHead}>
              <View style={styles.colImageWrap}>
                <BoardImage board={b} />
                <Text style={styles.remove} onPress={() => remove(b.id)}>✕</Text>
              </View>
              <Text style={styles.colName} numberOfLines={2}>{b.company}</Text>
              <Text style={styles.colLoc}>{b.area}, {b.city}</Text>
              <Button title="Contact owner" small onPress={() => router.push(`/board/${b.id}`)} style={{ marginTop: 8 }} />
            </View>
          ))}
        </View>
        {rows.map((r) => (
          <View key={r.label} style={styles.row}>
            <View style={styles.labelCell}><Text style={styles.labelText}>{r.label}</Text></View>
            {selected.map((b) => (
              <View key={b.id} style={styles.valueCell}>
                <Text style={styles.valueText}>{r.fn(b)}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const COL_W = 200;
const styles = StyleSheet.create({
  scroll: { padding: 12 },
  row: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.line },
  labelCell: { width: 130, justifyContent: 'center', paddingRight: 10 },
  labelText: { fontSize: 12, fontWeight: '700', color: colors.muted, textTransform: 'uppercase' },
  colHead: { width: COL_W, padding: 8, alignItems: 'center' },
  colImageWrap: { width: '100%', borderRadius: 10, overflow: 'hidden' },
  remove: { position: 'absolute', top: 6, right: 6, backgroundColor: 'rgba(0,0,0,0.6)', color: colors.white, borderRadius: 12, width: 22, height: 22, textAlign: 'center', lineHeight: 22, fontSize: 12, overflow: 'hidden' },
  colName: { fontWeight: '800', fontSize: 14, color: colors.ink, marginTop: 8, textAlign: 'center' },
  colLoc: { fontSize: 12, color: colors.muted, textAlign: 'center' },
  valueCell: { width: COL_W, padding: 10, justifyContent: 'center' },
  valueText: { fontSize: 13, color: colors.ink, textAlign: 'center' },
});
