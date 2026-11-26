import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { ChatMessage, ConversationSummary, ConversationThread, MessageRecipient, NotificationList } from '@hessa/contracts';
import { api } from '@/app/api/client';

export const useConversations = () =>
  useQuery({ queryKey: ['conversations'], queryFn: () => api('listConversations', { schema: z.array(ConversationSummary) }) });

/** Teacher-only: students and parents to start a conversation with. */
export const useMessageRecipients = (search: string) =>
  useQuery({
    queryKey: ['conversations', 'recipients', search],
    queryFn: () => api('messageRecipients', { query: { search }, schema: z.array(MessageRecipient) }),
    placeholderData: (prev) => prev,
  });

export function useThread(id: string | null) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ['conversations', id],
    enabled: !!id,
    queryFn: async () => {
      const t = await api('getConversation', { params: { id: id! }, schema: ConversationThread });
      qc.invalidateQueries({ queryKey: ['conversations'], exact: true });
      return t;
    },
  });
}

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
    mutationFn: (b: { participantId?: string; subject?: string; body: string }) => api('startConversation', { body: b, schema: ConversationThread }),
    onSuccess: (t) => {
      qc.setQueryData(['conversations', t.conversation.id], t);
      qc.invalidateQueries({ queryKey: ['conversations'], exact: true });
    },
  });
}

export const useNotifications = () =>
  useQuery({ queryKey: ['notifications'], queryFn: () => api('listNotifications', { schema: NotificationList }) });

export function useReadNotification() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api('readNotification', { params: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

export function useReadAllNotifications() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api('readAllNotifications'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}
