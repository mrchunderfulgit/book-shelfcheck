// Home: scan or type books, then see the family library sorted by maturity.

import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, LevelBadge, Muted } from '@/components/ui';
import { isDemoMode, readList } from '@/lib/api';
import { overallPhrase } from '@/lib/labels';
import { getPhotos } from '@/lib/photo';
import { setDraftFromRead, useStore } from '@/lib/store';
import { colors, radius, space } from '@/lib/theme';
import type { LibraryBook, ReadResult } from '@/lib/types';

type Sort = 'mildest' | 'most_mature' | 'newest';
const SORT_LABEL: Record<Sort, string> = { mildest: 'Mildest first', most_mature: 'Most mature first', newest: 'Newest' };

export default function Home() {
  const books = useStore((s) => s.books);
  const [busy, setBusy] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>('mildest');

  const sorted = useMemo(() => sortBooks(books, sort), [books, sort]);
  const grading = books.filter((b) => b.status === 'queued' || b.status === 'grading').length;

  async function scan(source: 'camera' | 'library') {
    try {
      const photos = await getPhotos(source);
      if (!photos.length) return;
      const merged: ReadResult = { input_type: 'other', items: [], unreadable_notes: [] };
      for (let i = 0; i < photos.length; i++) {
        setBusy(photos.length > 1 ? `Reading photo ${i + 1} of ${photos.length}…` : 'Reading your photo…');
        const r = await readList({ imageBase64: photos[i] });
        merged.input_type = r.input_type;
        merged.items.push(...r.items);
        merged.unreadable_notes.push(...r.unreadable_notes);
      }
      setDraftFromRead(merged);
      router.push('/confirm');
    } catch (e: any) {
      Alert.alert('Could not read that', e.message ?? String(e));
    } finally {
      setBusy(null);
    }
  }

  const header = (
    <View style={{ gap: space.md, marginBottom: space.lg }}>
      {isDemoMode && (
        <View style={styles.demo}>
          <Text style={styles.demoTitle}>Demo mode</Text>
          <Muted>
            The server isn't connected yet, so this uses sample data. Scanning shows your family booklist, and only Legend,
            Legendary, and Midnight Sun have sample reports.
          </Muted>
        </View>
      )}
      <Card style={{ gap: space.md }}>
        <Text style={styles.h1}>Check some books</Text>
        <Muted>Snap a shelf, a stack of spines, or a printed book list. You'll check the list before anything is graded.</Muted>
        {busy ? (
          <View style={styles.busy}>
            <ActivityIndicator color={colors.primary} />
            <Text style={{ color: colors.text }}>{busy}</Text>
          </View>
        ) : (
          <>
            <Button title="Take a photo" onPress={() => scan('camera')} />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button title="Choose photos" variant="secondary" onPress={() => scan('library')} style={{ flex: 1 }} />
              <Button title="Type titles" variant="secondary" onPress={() => router.push('/type')} style={{ flex: 1 }} />
            </View>
          </>
        )}
      </Card>

      {books.length > 0 && (
        <View style={styles.listHeader}>
          <Text style={styles.h2}>
            Your books ({books.length}){grading ? ` · grading ${grading}` : ''}
          </Text>
          <Pressable
            onPress={() => setSort(sort === 'mildest' ? 'most_mature' : sort === 'most_mature' ? 'newest' : 'mildest')}
            hitSlop={10}>
            <Text style={styles.sort}>{SORT_LABEL[sort]} ▾</Text>
          </Pressable>
        </View>
      )}
    </View>
  );

  return (
    <FlatList
      data={sorted}
      keyExtractor={(b) => b.key}
      contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }}
      ListHeaderComponent={header}
      ListEmptyComponent={<Muted style={{ textAlign: 'center', marginTop: space.xl }}>No books yet. Scan a list to start.</Muted>}
      ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
      renderItem={({ item }) => <BookRow book={item} />}
    />
  );
}

function BookRow({ book }: { book: LibraryBook }) {
  const r = book.report;
  const level = r?.overall.level ?? 0;
  return (
    <Pressable onPress={() => router.push({ pathname: '/book/[key]', params: { key: book.key } })}>
      <Card style={styles.row}>
        {book.coverUrl ? (
          <Image source={{ uri: book.coverUrl }} style={styles.cover} contentFit="cover" />
        ) : (
          <View style={[styles.cover, styles.coverBlank]}>
            <Text style={{ fontSize: 20 }}>📖</Text>
          </View>
        )}
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.title} numberOfLines={2}>
            {book.title}
          </Text>
          {!!book.author && <Muted>{book.author}</Muted>}
          {book.status === 'done' && r && (
            <>
              {r.enough_information ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
                  <LevelBadge level={level} size="sm" />
                  {level > 0 && (
                    <Text style={styles.small} numberOfLines={2}>
                      {overallPhrase(r)}
                    </Text>
                  )}
                </View>
              ) : (
                <Text style={styles.small}>Not enough information to rate</Text>
              )}
            </>
          )}
          {(book.status === 'queued' || book.status === 'grading') && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {book.status === 'grading' && <ActivityIndicator size="small" color={colors.primary} />}
              <Text style={styles.small}>{book.status === 'grading' ? 'Researching… (about a minute)' : 'Waiting to grade'}</Text>
            </View>
          )}
          {book.status === 'error' && <Text style={[styles.small, { color: colors.danger }]}>Couldn't grade. Tap to retry.</Text>}
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {book.alreadyRead && <Text style={styles.tag}>✓ read</Text>}
            {!!book.parentNote && <Text style={styles.tag}>note: {book.parentNote}</Text>}
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

function sortBooks(books: LibraryBook[], sort: Sort): LibraryBook[] {
  if (sort === 'newest') return books;
  const score = (b: LibraryBook) => {
    if (b.status !== 'done' || !b.report || !b.report.enough_information) return 99; // ungraded at the bottom
    const spreadRank = { none: 0, isolated: 1, occasional: 2, recurring: 3, pervasive: 4 }[b.report.overall.spread];
    return b.report.overall.level * 10 + spreadRank;
  };
  const sorted = [...books].sort((a, b) => score(a) - score(b));
  if (sort === 'most_mature') {
    const graded = sorted.filter((b) => score(b) !== 99).reverse();
    return [...graded, ...sorted.filter((b) => score(b) === 99)];
  }
  return sorted;
}

const styles = StyleSheet.create({
  h1: { fontSize: 22, fontWeight: '700', color: colors.text },
  h2: { fontSize: 17, fontWeight: '700', color: colors.text },
  demo: { backgroundColor: '#FFF6DB', borderRadius: radius.md, padding: space.md, gap: 4, borderWidth: 1, borderColor: '#EED89A' },
  demoTitle: { fontWeight: '700', color: '#7A5B00' },
  busy: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.sm },
  sort: { color: colors.primary, fontWeight: '600' },
  row: { flexDirection: 'row', gap: space.md, padding: space.md },
  cover: { width: 52, height: 78, borderRadius: 6, backgroundColor: colors.border },
  coverBlank: { alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  small: { fontSize: 13, color: colors.textMuted },
  tag: { fontSize: 12, color: colors.flagText, backgroundColor: colors.flagBg, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
});
