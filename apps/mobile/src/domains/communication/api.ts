import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { ChatMessage, ConversationSummary, ConversationThread, MessageRecipient, NotificationList } from '@hessa/contracts';
import { api } from '@/shared/api';

export const useConversations = () =>
  useQuery({ queryKey: ['conversations'], queryFn: () => api('listConversations', { schema: z.array(ConversationSummary) }), refetchInterval: 30_000 });
export const useThread = (id: string) =>
  useQuery({ queryKey: ['conversations', id], queryFn: () => api('getConversation', { params: { id }, schema: ConversationThread }), refetchInterval: 10_000 });
export const useRecipients = (search: string, enabled: boolean) =>
  useQuery({ queryKey: ['recipients', search], enabled, queryFn: () => api('messageRecipients', { query: { search }, schema: z.array(MessageRecipient) }) });

export function useSendMessage(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api('sendMessage', { params: { id }, body: { body }, schema: ChatMessage }),
    onSuccess: (m) => {
      qc.setQueryData<ConversationThread>(['conversations', id], (t) => (t ? { ...t, messages: [...t.messages, m] } : t));
      qc.invalidateQueries({ queryKey: ['conversations'], exact: true });
    },
  });
}
export function useStartConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { participantId?: string; subject: string; body: string }) => api('startConversation', { body: b, schema: ConversationThread }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conversations'] }),
  });
}

export const useNotifications = () =>
  useQuery({ queryKey: ['notifications'], queryFn: () => api('listNotifications', { schema: NotificationList }), refetchInterval: 60_000 });
export function useReadNotification() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | 'all') => (id === 'all' ? api('readAllNotifications') : api('readNotification', { params: { id } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}
