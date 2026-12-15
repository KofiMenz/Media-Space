import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { boardImageUrl } from './config';
import type { Board } from './types';

export const colors = {
  navy: '#0b2545',
  navyDark: '#071a30',
  blue: '#155e97',
  silver: '#a9c3e2',
  silverLight: '#e3edf7',
  gold: '#d4a017',
  goldBright: '#f0b429',
  danger: '#b3261e',
  ink: '#101828',
  muted: '#667085',
  line: '#e4e7ec',
  bg: '#f7f8fa',
  white: '#ffffff',
};

export const fmtGhs = (n: number | string) =>
  `GH₵${Number(n).toLocaleString('en-GH', { maximumFractionDigits: 2 })}`;
export const fmtPesewas = (p: number) =>
  `GH₵${(Number(p) / 100).toLocaleString('en-GH', { maximumFractionDigits: 2 })}`;
export const fmtNum = (n: number) => Number(n).toLocaleString('en-GH');
export const fmtDate = (d?: string | null) =>
  d ? new Date(String(d).replace(' ', 'T') + (String(d).includes('T') ? '' : 'Z'))
    .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const typeLabel: Record<string, string> = {
  static: 'Static', digital: 'Digital', mobile: 'Mobile', banner: 'Banner',
};

// ---------- Buttons ----------
export function Button({ title, onPress, variant = 'primary', disabled, small, style }: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'ghost' | 'gold' | 'danger' | 'whatsapp';
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const bg = {
    primary: colors.blue, outline: colors.white, ghost: 'transparent',
    gold: colors.gold, danger: colors.danger, whatsapp: '#25d366',
  }[variant];
  const fg = variant === 'outline' ? colors.blue : colors.white;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: bg, borderColor: variant === 'outline' ? colors.blue : 'transparent', opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      <Text style={[styles.btnText, small && styles.btnTextSmall, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

// ---------- Form primitives ----------
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.muted} style={styles.input} {...props} />;
}

export function TextArea(props: TextInputProps) {
  return <TextInput multiline style={[styles.input, styles.textarea]} textAlignVertical="top" {...props} />;
}

interface Option { label: string; value: string }

export function Select({ label, value, options, onChange, placeholder, disabled }: {
  label?: string;
  value: string;
  options: Option[];
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable style={[styles.select, disabled && { opacity: 0.5 }]} disabled={disabled} onPress={() => setOpen(true)}>
        <Text style={[styles.selectText, !selected && { color: colors.muted }]}>
          {selected?.label ?? placeholder ?? 'Select…'}
        </Text>
        <Text style={styles.selectChevron}>▾</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setOpen(false)}>
          <View style={styles.modalCard}>
            <ScrollView>
              {options.map((o) => (
                <Pressable
                  key={o.value}
                  style={[styles.option, o.value === value && { backgroundColor: colors.silverLight }]}
                  onPress={() => { onChange(o.value); setOpen(false); }}
                >
                  <Text style={styles.optionText}>{o.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

// ---------- Display ----------
export function BoardImage({ board, large }: { board: Board; large?: boolean }) {
  const uri = boardImageUrl(board.image);
  if (!uri) {
    return (
      <View style={[styles.imageFallback, large && { height: 220 }]}>
        <Text style={styles.imageFallbackText}>{board.company}</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={[styles.image, large && styles.imageLarge]}
      resizeMode="cover"
      accessibilityLabel={`${board.company} billboard`}
    />
  );
}

export function Badge({ label, variant = 'default' }: { label: string; variant?: 'default' | 'gold' | 'blue' | 'green' | 'red' | 'grey' }) {
  const bg = { default: '#344054', gold: colors.gold, blue: colors.blue, green: '#067647', red: colors.danger, grey: colors.muted }[variant];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={styles.badgeText}>{label}</Text>
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={styles.center}>
      <Text style={styles.muted}>{label}</Text>
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.errorBox}>
      <Text style={styles.errorText}>{message}</Text>
      {onRetry ? <Button title="Retry" variant="outline" small onPress={onRetry} style={{ marginTop: 8 }} /> : null}
    </View>
  );
}

export function EmptyState({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <View style={styles.center}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.muted}>{subtitle}</Text> : null}
      {action}
    </View>
  );
}

export function OfflineBanner({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <View style={styles.offline}>
      <Text style={styles.offlineText}>You&rsquo;re offline — showing the last data we could reach. Some actions may fail until your connection returns.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: 10, paddingVertical: 12, paddingHorizontal: 18,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1.5,
  },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8 },
  btnText: { fontWeight: '700', fontSize: 15 },
  btnTextSmall: { fontSize: 13 },
  field: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink, marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: colors.line, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.ink,
    backgroundColor: colors.white,
  },
  textarea: { minHeight: 90 },
  select: {
    borderWidth: 1, borderColor: colors.line, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.white,
  },
  selectText: { fontSize: 15, color: colors.ink, flex: 1 },
  selectChevron: { color: colors.muted, fontSize: 14, marginLeft: 8 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  modalCard: { backgroundColor: colors.white, borderRadius: 16, maxHeight: '70%' },
  option: { paddingVertical: 14, paddingHorizontal: 16 },
  optionText: { fontSize: 15, color: colors.ink },
  image: { width: '100%', height: 170 },
  imageLarge: { height: 230 },
  imageFallback: {
    height: 170, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center',
  },
  imageFallbackText: { color: colors.silver, fontWeight: '700', fontSize: 16 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  badgeText: { color: colors.white, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  card: {
    backgroundColor: colors.white, borderRadius: 14, borderWidth: 1,
    borderColor: colors.line, overflow: 'hidden',
  },
  center: { alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  muted: { color: colors.muted, fontSize: 14 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: colors.ink },
  errorBox: { backgroundColor: '#fef3f2', borderWidth: 1, borderColor: '#fecdca', borderRadius: 10, padding: 14 },
  errorText: { color: colors.danger, fontSize: 14 },
  offline: { backgroundColor: '#fffaeb', borderBottomWidth: 1, borderBottomColor: '#fedf89', padding: 10, paddingHorizontal: 16 },
  offlineText: { color: '#b54708', fontSize: 13 },
});
