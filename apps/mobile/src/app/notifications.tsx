import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ensureNotificationPermission, getHistory, markAllRead, type AppNotification } from '@/lib/notify';
import { Button, Card, EmptyState, colors, fmtDate } from '@/lib/ui';

export default function NotificationsScreen() {
  const [items, setItems] = useState<AppNotification[]>([]);

  const load = useCallback(async () => {
    await ensureNotificationPermission();
    setItems(await getHistory());
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const markRead = async () => {
    await markAllRead();
    setItems((is) => is.map((n) => ({ ...n, read: true })));
  };

  return (
    <View style={{ flex: 1 }}>
      {items.length > 0 && (
        <View style={styles.head}>
          <Text style={styles.count}>{items.filter((n) => !n.read).length} unread</Text>
          <Button title="Mark all read" variant="ghost" small onPress={markRead} />
        </View>
      )}
      <FlatList
        data={items}
        keyExtractor={(n) => n.id}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        ListEmptyComponent={
          <EmptyState
            title="No notifications yet"
            subtitle="Booking updates, payment confirmations and account activity will appear here."
          />
        }
        renderItem={({ item }) => (
          <Card style={[styles.card, !item.read && { borderLeftWidth: 4, borderLeftColor: colors.gold }]}>
            <View style={styles.row}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.date}>{fmtDate(item.createdAt)}</Text>
            </View>
            <Text style={styles.body}>{item.body}</Text>
          </Card>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.white },
  count: { fontSize: 13, fontWeight: '700', color: colors.muted },
  card: { padding: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '800', color: colors.ink, flex: 1 },
  date: { fontSize: 11, color: colors.muted },
  body: { fontSize: 14, color: colors.ink, marginTop: 4, lineHeight: 20 },
});
