// Single-book report: a 3-second answer at the top, detail below for parents who want it.

import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, LevelBadge, Muted, PeakDots, SectionTitle, SpreadBar } from '@/components/ui';
import { reportProblem } from '@/lib/api';
import {
  CATEGORY_LABELS,
  CONFIDENCE_LABELS,
  overallPhrase,
  PROMINENCE_LABELS,
  SPREAD_LABELS,
  SPREAD_SHORT,
  THEME_LABELS,
} from '@/lib/labels';
import { regrade, removeBook, useStore } from '@/lib/store';
import { colors, levelColors, radius, space } from '@/lib/theme';
import type { BookReport, CategoryScore } from '@/lib/types';

export default function BookScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const book = useStore((s) => s.books.find((b) => b.key === key));

  if (!book) {
    return (
      <View style={{ padding: space.lg }}>
        <Muted>This book was removed.</Muted>
      </View>
    );
  }

  const r = book.report;

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 64 }}>
      <View style={styles.header}>
        {book.coverUrl ? (
          <Image source={{ uri: book.coverUrl }} style={styles.cover} contentFit="cover" />
        ) : (
          <View style={[styles.cover, { alignItems: 'center', justifyContent: 'center' }]}>
            <Text style={{ fontSize: 28 }}>📖</Text>
          </View>
        )}
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.title}>{r?.title || book.title}</Text>
          <Muted>{[r?.author || book.author, r?.published_year].filter(Boolean).join(' · ')}</Muted>
          {!!r?.series_name && (
            <Muted>
              {r.series_name}
              {r.series_number ? `, book ${r.series_number}` : ''}
            </Muted>
          )}
          {(book.alreadyRead || book.parentNote) && (
            <Muted>{[book.alreadyRead && '✓ already read', book.parentNote && `your note: ${book.parentNote}`].filter(Boolean).join(' · ')}</Muted>
          )}
        </View>
      </View>

      {(book.status === 'queued' || book.status === 'grading') && (
        <Card style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
          <ActivityIndicator color={colors.primary} />
          <Muted style={{ flex: 1 }}>
            {book.status === 'grading'
              ? 'Researching reviews and content guides. New books take about a minute.'
              : 'Waiting in line to be graded.'}
          </Muted>
        </Card>
      )}

      {book.status === 'error' && (
        <Card style={{ gap: space.md }}>
          <Text style={{ color: colors.danger, fontWeight: '600' }}>Couldn't grade this book</Text>
          <Muted>{book.error}</Muted>
          <Button title="Try again" onPress={() => regrade(book.key)} />
        </Card>
      )}

      {r && <Report r={r} />}

      <View style={{ gap: space.sm, marginTop: space.xl }}>
        {r && <ProblemBox cacheKey={r.cache_key} />}
        {r && (
          <Button
            title="Re-grade with fresh research"
            variant="secondary"
            onPress={() =>
              Alert.alert('Re-grade?', 'This runs a new AI search for this book (a few cents to about 40 cents).', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Re-grade', onPress: () => regrade(book.key, true) },
              ])
            }
          />
        )}
        <Button
          title="Remove from my list"
          variant="danger"
          onPress={() => {
            removeBook(book.key);
            router.back();
          }}
        />
      </View>
    </ScrollView>
  );
}

function Report({ r }: { r: BookReport }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const present = r.categories.filter((c) => c.peak > 0).sort((a, b) => b.peak - a.peak);
  const absent = r.categories.filter((c) => c.peak === 0);
  const flags = r.theme_flags.filter((t) => t.prominence !== 'none');
  const noFlags = r.theme_flags.filter((t) => t.prominence === 'none');
  const level = r.overall.level;

  if (!r.enough_information) {
    return (
      <Card style={{ gap: space.sm }}>
        <Text style={styles.h2}>Not enough information to rate this book</Text>
        <Muted>{r.confidence_reason}</Muted>
        <Muted>Rather than guess, ShelfCheck leaves this one for you to check. Try fixing the title or author and re-grading.</Muted>
        <Sources r={r} />
      </Card>
    );
  }

  return (
    <View>
      <Card style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' }}>
          <LevelBadge level={level} size="lg" />
          {level > 0 && (
            <Text style={[styles.overallText, { color: levelColors[level] }]}>
              {overallPhrase(r)}
            </Text>
          )}
        </View>
        <Text style={styles.verdict}>{r.verdict}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {!!r.reference_age && <Text style={styles.pill}>Guides say {r.reference_age}</Text>}
          <Text style={[styles.pill, r.confidence === 'low' && styles.pillWarn]}>{CONFIDENCE_LABELS[r.confidence]}</Text>
        </View>
      </Card>

      <SectionTitle>What's in it</SectionTitle>
      <Card style={{ padding: 0 }}>
        {present.length === 0 && (
          <View style={{ padding: space.lg }}>
            <Muted>No content concerns found in any category.</Muted>
          </View>
        )}
        {present.map((c, i) => (
          <CategoryRow key={c.id} c={c} first={i === 0} open={openId === c.id} onPress={() => setOpenId(openId === c.id ? null : c.id)} />
        ))}
        {absent.length > 0 && (
          <View style={[styles.catRow, present.length > 0 && styles.rowBorder]}>
            <Muted>
              <Text style={{ fontWeight: '600' }}>Not found: </Text>
              {absent.map((c) => CATEGORY_LABELS[c.id].toLowerCase()).join(', ')}
            </Muted>
          </View>
        )}
      </Card>
      <Muted style={{ marginTop: space.sm, fontSize: 12 }}>
        Dots show how strong it gets (Mild to Explicit). The bar shows roughly how much of the book it fills. Tap a row for details.
      </Muted>

      {r.hot_spots.length > 0 && (
        <>
          <SectionTitle>Hot spots</SectionTitle>
          <Card style={{ gap: space.md }}>
            {r.hot_spots.map((h, i) => (
              <View key={i} style={{ gap: 2 }}>
                <Text style={styles.hotWhere}>
                  {h.where} · {CATEGORY_LABELS[h.category]}
                </Text>
                <Text style={styles.body}>{h.description}</Text>
              </View>
            ))}
          </Card>
        </>
      )}

      <SectionTitle>Themes</SectionTitle>
      <Muted style={{ marginBottom: space.sm }}>Facts, not ratings. These never change the overall level; you decide what matters for your family.</Muted>
      <Card style={{ gap: space.md }}>
        {flags.map((t) => (
          <View key={t.id} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
              <Text style={styles.flagName}>{THEME_LABELS[t.id]}</Text>
              <Text style={styles.flagPill}>{PROMINENCE_LABELS[t.prominence]}</Text>
              {t.spread !== 'none' && <Text style={styles.flagPill}>{SPREAD_SHORT[t.spread]}</Text>}
            </View>
            <Text style={styles.body}>{t.note}</Text>
            {!!t.where && <Muted style={{ fontSize: 13 }}>Where: {t.where}</Muted>}
          </View>
        ))}
        {noFlags.length > 0 && (
          <Muted>
            <Text style={{ fontWeight: '600' }}>None found: </Text>
            {noFlags.map((t) => THEME_LABELS[t.id]).join(', ')}
          </Muted>
        )}
      </Card>

      {!!r.series_note && (
        <>
          <SectionTitle>Series</SectionTitle>
          <Card>
            <Text style={styles.body}>{r.series_note}</Text>
          </Card>
        </>
      )}

      {r.talk_prompts.length > 0 && (
        <>
          <SectionTitle>Talk about it</SectionTitle>
          <Card style={{ gap: space.sm }}>
            {r.talk_prompts.map((p, i) => (
              <Text key={i} style={styles.body}>
                • {p}
              </Text>
            ))}
          </Card>
        </>
      )}

      <SectionTitle>Sources & confidence</SectionTitle>
      <Card style={{ gap: space.sm }}>
        <Muted>{r.confidence_reason}</Muted>
        <Sources r={r} />
        <Muted style={{ fontSize: 12, marginTop: space.sm }}>
          Graded by AI from published reviews and guides, not from reading the full text. Amounts are estimates. A guide, not a
          guarantee. Graded {new Date(r.graded_at).toLocaleDateString()}.
        </Muted>
      </Card>
    </View>
  );
}

function CategoryRow({ c, first, open, onPress }: { c: CategoryScore; first: boolean; open: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.catRow, !first && styles.rowBorder]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Text style={styles.catName}>{CATEGORY_LABELS[c.id]}</Text>
        <PeakDots peak={c.peak} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 6 }}>
        <SpreadBar spread={c.spread} level={c.peak} />
        <Text style={styles.spreadText}>{SPREAD_SHORT[c.spread]}</Text>
      </View>
      {open ? (
        <View style={{ gap: 4, marginTop: space.sm }}>
          <Text style={styles.body}>{c.note}</Text>
          <Muted style={{ fontSize: 13 }}>
            {SPREAD_LABELS[c.spread]}
            {c.where ? ` · ${c.where}` : ''}
          </Muted>
          {c.context === 'glamorized' && <Muted style={{ fontSize: 13, color: colors.danger }}>Shown as cool or appealing</Muted>}
          {c.context === 'shown_as_wrong' && <Muted style={{ fontSize: 13 }}>Shown as wrong, with consequences</Muted>}
        </View>
      ) : (
        <Text style={[styles.body, { marginTop: 4 }]} numberOfLines={1}>
          {c.note}
        </Text>
      )}
    </Pressable>
  );
}

function Sources({ r }: { r: BookReport }) {
  if (!r.sources.length) return <Muted>No sources were returned.</Muted>;
  return (
    <View style={{ gap: 6 }}>
      {r.sources.map((s, i) => (
        <Pressable key={i} onPress={() => WebBrowser.openBrowserAsync(s.url)}>
          <Text style={styles.link} numberOfLines={2}>
            {s.title || s.url}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function ProblemBox({ cacheKey }: { cacheKey: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  if (!open) return <Button title="Report a problem with this report" variant="secondary" onPress={() => setOpen(true)} />;
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.h2}>What's wrong?</Text>
      <TextInput
        style={styles.input}
        multiline
        value={text}
        onChangeText={setText}
        placeholder="e.g. There's a much more graphic scene in chapter 30 than this says."
        placeholderTextColor={colors.textMuted}
        textAlignVertical="top"
      />
      <Button
        title="Send"
        loading={busy}
        disabled={!text.trim()}
        onPress={async () => {
          setBusy(true);
          try {
            await reportProblem(cacheKey, text.trim());
            setOpen(false);
            setText('');
            Alert.alert('Thanks', "Saved. We'll use it to fix the grading.");
          } catch (e: any) {
            Alert.alert('Could not send', e.message);
          } finally {
            setBusy(false);
          }
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', gap: space.lg, marginBottom: space.lg },
  cover: { width: 90, height: 135, borderRadius: 8, backgroundColor: colors.border },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  h2: { fontSize: 17, fontWeight: '700', color: colors.text },
  overallText: { fontSize: 16, fontWeight: '600', flexShrink: 1 },
  verdict: { fontSize: 16, lineHeight: 23, color: colors.text },
  pill: { fontSize: 13, color: colors.textMuted, backgroundColor: colors.bg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  pillWarn: { color: '#7A5B00', backgroundColor: '#FFF6DB' },
  catRow: { padding: space.md },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  catName: { fontSize: 15, fontWeight: '600', color: colors.text, flex: 1 },
  spreadText: { fontSize: 12, color: colors.textMuted, width: 72, textAlign: 'right' },
  body: { fontSize: 15, lineHeight: 21, color: colors.text },
  hotWhere: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  flagName: { fontSize: 15, fontWeight: '600', color: colors.flagText },
  flagPill: { fontSize: 12, color: colors.flagText, backgroundColor: colors.flagBg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  link: { color: colors.primary, fontSize: 14, textDecorationLine: 'underline' },
  input: { minHeight: 90, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: space.sm, fontSize: 15, color: colors.text },
});
