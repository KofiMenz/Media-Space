import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { Button, Card, colors } from '@/lib/ui';

const TERMS = [
  ['Terms & Conditions', 'By using Media Space you agree to provide accurate information, honour booking agreements made with billboard owners, and use the platform only for lawful advertising purposes.'],
  ['Owner Commission Agreement', 'Board owners pay a one-time listing fee plus a percentage commission on publication, and a platform commission (default 15%) is automatically deducted from each rental payment via Paystack split settlement. Payouts are made to the bank account linked in your payout settings.'],
  ['Payments', 'All payments are processed securely by Paystack (cards, MTN MoMo, Vodafone Cash, AirtelTigo). Media Space never stores your card or mobile money PIN.'],
  ['Content & Listings', 'Owners are responsible for the accuracy of their board details, photos, GPS coordinates and pricing. Media Space may suspend listings that are misleading or violate these terms.'],
];

export default function TermsScreen() {
  const { acceptTerms } = useAuth();

  const accept = async () => {
    try {
      await acceptTerms();
      router.replace('/dashboard');
    } catch {
      router.replace('/dashboard');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Card style={styles.card}>
        <Text style={styles.title}>Terms & Owner Agreement</Text>
        {TERMS.map(([h, body]) => (
          <View key={h} style={styles.item}>
            <Text style={styles.heading}>{h}</Text>
            <Text style={styles.body}>{body}</Text>
          </View>
        ))}
        <Button title="I have read and agree" onPress={accept} style={{ marginTop: 8 }} />
        <Button title="Not now" variant="ghost" onPress={() => router.back()} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16 },
  card: { padding: 20 },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, marginBottom: 16 },
  item: { marginBottom: 14 },
  heading: { fontSize: 15, fontWeight: '700', color: colors.blue, marginBottom: 4 },
  body: { fontSize: 14, color: colors.ink, lineHeight: 20 },
});
