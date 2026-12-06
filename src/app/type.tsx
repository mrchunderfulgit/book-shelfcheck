// Type or paste titles. Any format works: one per line, "Title by Author", whole series on one line, typos.

import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput } from 'react-native';

import { Button, Muted } from '@/components/ui';
import { readList } from '@/lib/api';
import { setDraftFromRead } from '@/lib/store';
import { colors, radius, space } from '@/lib/theme';

export default function TypeTitles() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true);
    try {
      const r = await readList({ text });
      setDraftFromRead(r);
      router.replace('/confirm');
    } catch (e: any) {
      Alert.alert('Could not read that', e.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }} keyboardShouldPersistTaps="handled">
        <Muted>
          One book per line works best, but you can paste a whole list. Example: "Cinder, Scarlet, Cress: Marissa Meyer".
          Spelling doesn't need to be perfect.
        </Muted>
        <TextInput
          style={styles.input}
          multiline
          placeholder={'Six of Crows by Leigh Bardugo\nThe Hunger Games\nWonder: R.J. Palacio'}
          placeholderTextColor={colors.textMuted}
          value={text}
          onChangeText={setText}
          autoFocus
          textAlignVertical="top"
        />
        <Button title="Find these books" onPress={go} disabled={!text.trim()} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 220,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.md,
    fontSize: 16,
    color: colors.text,
  },
});
