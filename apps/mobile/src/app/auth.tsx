import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { Button, Card, Field, Input, colors } from '@/lib/ui';

export default function AuthScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<'advertiser' | 'owner'>('advertiser');
  const [form, setForm] = useState({ name: '', email: '', password: '', company: '', phone: '' });
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    setError(''); setBusy(true);
    try {
      if (mode === 'login') {
        const user = await login(form.email.trim(), form.password);
        afterAuth(user.role);
      } else {
        const user = await register({
          name: form.name.trim(), email: form.email.trim(), password: form.password,
          role, company: role === 'owner' ? form.company.trim() : undefined,
          phone: form.phone.trim() || undefined,
          acceptTerms: role === 'owner' ? acceptTerms : undefined,
        });
        afterAuth(user.role);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      setBusy(false);
    }
  };

  const afterAuth = (userRole: string) => {
    router.back();
    // If they registered as an owner, dashboard will prompt for terms/listing.
    if (mode === 'register' && userRole === 'owner') router.push('/dashboard');
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Card style={styles.card}>
        <Text style={styles.title}>{mode === 'login' ? 'Welcome back' : 'Create account'}</Text>
        <View style={styles.tabs}>
          <Button title="Sign in" variant={mode === 'login' ? 'primary' : 'ghost'} small onPress={() => { setMode('login'); setError(''); }} style={{ flex: 1 }} />
          <Button title="Register" variant={mode === 'register' ? 'primary' : 'ghost'} small onPress={() => { setMode('register'); setError(''); }} style={{ flex: 1 }} />
        </View>

        {mode === 'register' && (
          <View style={styles.roleRow}>
            {(['advertiser', 'owner'] as const).map((r) => (
              <Button
                key={r}
                title={r === 'advertiser' ? 'Advertiser — book space' : 'Billboard Owner — list boards'}
                variant={role === r ? 'primary' : 'outline'}
                small
                onPress={() => setRole(r)}
                style={{ flex: 1 }}
              />
            ))}
          </View>
        )}

        {mode === 'register' && (
          <>
            <Field label="Full name *"><Input value={form.name} onChangeText={set('name')} placeholder="Your name" /></Field>
            {role === 'owner' && (
              <Field label="Company name *"><Input value={form.company} onChangeText={set('company')} placeholder="e.g. Ghana Outdoor Media Ltd" /></Field>
            )}
            <Field label="Phone (optional)"><Input value={form.phone} onChangeText={set('phone')} placeholder="+233 …" keyboardType="phone-pad" /></Field>
          </>
        )}
        <Field label="Email *"><Input value={form.email} onChangeText={set('email')} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" /></Field>

        {mode === 'register' && role === 'owner' && (
          <Button
            title={acceptTerms ? '✓ I agree to the Terms & Owner Agreement' : '☐ I agree to the Terms & Owner Agreement'}
            variant={acceptTerms ? 'outline' : 'ghost'}
            small
            onPress={() => setAcceptTerms((v) => !v)}
            style={{ marginBottom: 14, alignSelf: 'flex-start' }}
          />
        )}

        <Field label="Password *">
          <Input value={form.password} onChangeText={set('password')} placeholder={mode === 'register' ? 'Min. 8 characters' : 'Your password'} secureTextEntry />
        </Field>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button title={busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} disabled={busy} onPress={submit} />

        {mode === 'register' && (
          <Text style={styles.hint}>Demo logins: demo@mediaspace.gh / password123 (owner) · advertiser@mediaspace.gh / advertiser123</Text>
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16 },
  card: { padding: 20 },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, marginBottom: 14 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  roleRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  error: { color: colors.danger, fontSize: 14, marginBottom: 10 },
  hint: { color: colors.muted, fontSize: 12, marginTop: 14, lineHeight: 17 },
});
