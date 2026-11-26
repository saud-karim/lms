import { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useSendMessage, useThread } from '@/domains/communication/api';
import { errorMessage } from '@/shared/api/client';
import { time } from '@/shared/format';
import { Button, ErrorState, Loading, Txt } from '@/shared/ui/kit';
import { fonts, useTheme } from '@/shared/ui/theme';

export default function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useThread(id);
  const send = useSendMessage(id);
  const { c } = useTheme();
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const list = useRef<FlatList>(null);

  async function onSend() {
    const body = text.trim();
    if (!body) return;
    setErr(null);
    try { await send.mutateAsync(body); setText(''); } catch (e) { setErr(errorMessage(e)); }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.page }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: q.data?.conversation.counterpart.name ?? 'المحادثة' }} />
      {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : (
        <FlatList
          ref={list}
          data={q.data.messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, gap: 8 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          refreshing={q.isRefetching}
          onRefresh={() => void q.refetch()}
          ListEmptyComponent={<Txt v="muted">ابدأ الكلام…</Txt>}
          renderItem={({ item: m }) => (
            <View style={{ alignSelf: m.mine ? 'flex-start' : 'flex-end', maxWidth: '82%', backgroundColor: m.mine ? c.royal : c.surface, borderRadius: 16, padding: 10, borderWidth: m.mine ? 0 : 1, borderColor: c.line }}>
              {!m.mine ? <Txt v="small">{m.authorName}</Txt> : null}
              <Txt v="body" color={m.mine ? c.onRoyal : undefined}>{m.body}</Txt>
              <Txt v="muted" color={m.mine ? '#C9D0FF' : undefined} style={{ fontSize: 11 }}>{time(m.at)}</Txt>
            </View>
          )}
        />
      )}
      {err ? <Txt v="bold" color={c.coralText} style={{ paddingHorizontal: 16 }}>{err}</Txt> : null}
      <View style={{ flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 1, borderColor: c.line, backgroundColor: c.surface }}>
        <TextInput
          value={text} onChangeText={setText} placeholder="اكتب رسالتك…" placeholderTextColor={c.muted} multiline maxLength={2000}
          style={{ flex: 1, minHeight: 46, maxHeight: 120, backgroundColor: c.sunken, borderRadius: 14, paddingHorizontal: 12, color: c.text, fontFamily: fonts.body, textAlign: 'left' }}
          accessibilityLabel="نص الرسالة"
        />
        <Button label="ابعت" onPress={onSend} loading={send.isPending} disabled={!text.trim()} />
      </View>
    </KeyboardAvoidingView>
  );
}
