// Confirm screen: the parent checks and fixes the list before anything is graded.
// Plain books start checked. Handwritten suggestions, crossed-out lines, unclear items, and non-books start unchecked.

import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, Muted, SectionTitle } from '@/components/ui';
import { isDemoMode } from '@/lib/api';
import { addDraftRow, clearDraft, commitDraft, updateDraft, useStore } from '@/lib/store';
import { colors, radius, space } from '@/lib/theme';
import type { DraftBook } from '@/lib/types';

const GROUPS: { id: DraftBook['group']; title: string; hint?: string }[] = [
  { id: 'books', title: 'Books found' },
  { id: 'suggestions', title: 'Possible extra books?', hint: 'Handwritten notes that look like more titles. Tap to include.' },
  { id: 'crossed_out', title: 'Crossed out on the list', hint: 'Include these anyway?' },
  { id: 'unclear', title: "Couldn't read clearly", hint: 'Type the title if you know it.' },
  { id: 'not_books', title: "These don't look like books", hint: 'Skipped unless you check them.' },
];

export default function Confirm() {
  const draft = useStore((s) => s.draft);
  const notes = useStore((s) => s.draftNotes);
  const [editing, setEditing] = useState<string | null>(null);

  if (!draft) {
    return (
      <View style={{ padding: space.lg }}>
        <Muted>Nothing to check. Go back and scan a list.</Muted>
      </View>
    );
  }

  const count = draft.filter((d) => d.include && d.title.trim()).length;

  function grade() {
    const added = commitDraft();
    router.dismissTo('/');
    if (added < count) {
      Alert.alert('Already in your library', `${count - added} of these were already graded or queued, so they were skipped.`);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 120 }}>
        <Muted>
          Found {draft.length} item{draft.length === 1 ? '' : 's'}. Uncheck anything you don't want graded, and tap a title to
          fix it. Nothing is graded until you tap the button.
        </Muted>
        {notes.map((n, i) => (
          <Text key={i} style={styles.note}>
            ⚠︎ {n}
          </Text>
        ))}

        {GROUPS.map((g) => {
          const rows = draft.filter((d) => d.group === g.id);
          if (!rows.length) return null;
          return (
            <View key={g.id}>
              <SectionTitle>
                {g.title} ({rows.length})
              </SectionTitle>
              {g.hint && <Muted style={{ marginBottom: space.sm }}>{g.hint}</Muted>}
              <Card style={{ padding: 0 }}>
                {rows.map((d, i) => (
                  <Row key={d.id} d={d} first={i === 0} editing={editing === d.id} onEdit={() => setEditing(editing === d.id ? null : d.id)} />
                ))}
              </Card>
            </View>
          );
        })}

        <Button title="+ Add a book" variant="secondary" onPress={() => { addDraftRow(); }} style={{ marginTop: space.lg }} />
        <Button title="Cancel" variant="danger" onPress={() => { clearDraft(); router.back(); }} style={{ marginTop: space.sm }} />
      </ScrollView>
      <View style={styles.footer}>
        <Button title={count ? `Grade ${count} book${count === 1 ? '' : 's'}` : 'Pick at least one book'} onPress={grade} disabled={!count} />
      </View>
    </View>
  );
}

function Row({ d, first, editing, onEdit }: { d: DraftBook; first: boolean; editing: boolean; onEdit: () => void }) {
  const isNew = d.rawText === 'Added by you' && !d.title;
  return (
    <View style={[styles.row, !first && styles.rowBorder]}>
      <Pressable
        onPress={() => updateDraft(d.id, { include: !d.include })}
        hitSlop={8}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: d.include }}
        style={[styles.check, d.include && styles.checkOn]}>
        {d.include && <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text>}
      </Pressable>
      <View style={{ flex: 1 }}>
        {editing || isNew ? (
          <View style={{ gap: 6 }}>
            <TextInput
              style={styles.input}
              value={d.title}
              placeholder="Title"
              placeholderTextColor={colors.textMuted}
              onChangeText={(t) => updateDraft(d.id, { title: t })}
              autoFocus
            />
            <TextInput
              style={styles.input}
              value={d.author}
              placeholder="Author (optional)"
              placeholderTextColor={colors.textMuted}
              onChangeText={(t) => updateDraft(d.id, { author: t })}
              onSubmitEditing={onEdit}
            />
          </View>
        ) : (
          <Pressable onPress={onEdit}>
            <Text style={styles.title}>{d.title || '(no title)'}</Text>
            <Text style={styles.sub}>
              {[d.author, d.lineNumber ? `line ${d.lineNumber}` : null].filter(Boolean).join(' · ')}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
              {d.alreadyRead && <Text style={styles.tag}>✓ already read</Text>}
              {!!d.parentNote && <Text style={styles.tag}>{d.parentNote}</Text>}
              {d.confidence === 'low' && <Text style={[styles.tag, styles.warn]}>unsure of spelling</Text>}
              {!d.matched && !isDemoMode && (d.group === 'books' || d.group === 'suggestions') && (
                <Text style={[styles.tag, styles.warn]}>no catalog match</Text>
              )}
            </View>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: space.sm, color: '#7A5B00', fontSize: 14 },
  row: { flexDirection: 'row', gap: space.md, padding: space.md, alignItems: 'flex-start' },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  check: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  sub: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  tag: { fontSize: 12, color: colors.flagText, backgroundColor: colors.flagBg, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  warn: { color: '#7A5B00', backgroundColor: '#FFF6DB' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: 8,
    fontSize: 15,
    color: colors.text,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: space.lg,
    paddingBottom: space.xl,
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
