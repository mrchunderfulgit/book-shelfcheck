// Small shared building blocks: buttons, cards, the level badge, and the "how much of the book" bar.

import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { SPREAD_FILL } from '@/lib/labels';
import { colors, levelBg, levelColors, radius, space } from '@/lib/theme';
import { PEAK_LABELS, type Spread } from '@/lib/types';

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.buttonPrimary : styles.buttonSecondary,
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={primary ? colors.primaryText : colors.primary} />
      ) : (
        <Text
          style={[
            styles.buttonText,
            { color: primary ? colors.primaryText : variant === 'danger' ? colors.danger : colors.primary },
          ]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function LevelBadge({ level, size = 'md' }: { level: number; size?: 'sm' | 'md' | 'lg' }) {
  const pad = size === 'lg' ? 12 : size === 'md' ? 8 : 5;
  const font = size === 'lg' ? 18 : size === 'md' ? 14 : 12;
  return (
    <View style={[styles.badge, { backgroundColor: levelBg[level], borderColor: levelColors[level], paddingHorizontal: pad * 1.4, paddingVertical: pad / 1.6 }]}>
      <Text style={{ color: levelColors[level], fontWeight: '700', fontSize: font }}>{PEAK_LABELS[level]}</Text>
    </View>
  );
}

/** Five dots for Peak 0-4. */
export function PeakDots({ peak }: { peak: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 3 }} accessibilityLabel={`Peak ${peak} of 4`}>
      {[1, 2, 3, 4].map((i) => (
        <View
          key={i}
          style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i <= peak ? levelColors[peak] : colors.border }}
        />
      ))}
    </View>
  );
}

/** A thin bar that fills by the rough share of the book. A band, not an exact percent. */
export function SpreadBar({ spread, level }: { spread: Spread; level: number }) {
  return (
    <View style={styles.spreadTrack}>
      <View style={[styles.spreadFill, { width: `${SPREAD_FILL[spread] * 100}%`, backgroundColor: levelColors[level] }]} />
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

export function Muted({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
  },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonSecondary: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  buttonText: { fontSize: 16, fontWeight: '600' },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badge: { borderRadius: 999, borderWidth: 1.5, alignSelf: 'flex-start' },
  spreadTrack: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden', flex: 1 },
  spreadFill: { height: 6, borderRadius: 3 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: space.xl,
    marginBottom: space.sm,
  },
  muted: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
});
