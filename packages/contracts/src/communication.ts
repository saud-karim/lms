import { z } from 'zod';
import { Id, IsoDate } from './common';

/** communication domain */
export const ConversationSummary = z.object({
  id: Id, subject: z.string(),
  /** The other side of the conversation, from the caller's point of view. */
  counterpart: z.object({ id: Id, name: z.string(), role: z.enum(['TEACHER', 'STUDENT', 'PARENT']) }),
  lastMessage: z.object({ body: z.string(), at: IsoDate, mine: z.boolean() }).nullable(),
  unread: z.number().int(),
});
export type ConversationSummary = z.infer<typeof ConversationSummary>;

export const ChatMessage = z.object({ id: Id, authorId: Id, authorName: z.string(), mine: z.boolean(), body: z.string(), at: IsoDate });
export type ChatMessage = z.infer<typeof ChatMessage>;

export const ConversationThread = z.object({ conversation: ConversationSummary, messages: z.array(ChatMessage) });
export type ConversationThread = z.infer<typeof ConversationThread>;

export const SendMessageRequest = z.object({ body: z.string().trim().min(1).max(2000) });
export type SendMessageRequest = z.infer<typeof SendMessageRequest>;

/** Teachers must name the student/parent; students and parents always open a thread with the academy owner. */
export const StartConversationRequest = z.object({
  participantId: Id.optional(), subject: z.string().max(120).default(''), body: z.string().trim().min(1).max(2000),
});
export type StartConversationRequest = z.infer<typeof StartConversationRequest>;

/** Someone the teacher side can open a conversation with: a student (detail = code) or a parent (detail = children's names). */
export const MessageRecipient = z.object({ id: Id, name: z.string(), role: z.enum(['STUDENT', 'PARENT']), detail: z.string() });
export type MessageRecipient = z.infer<typeof MessageRecipient>;

export const NotificationItem = z.object({ id: Id, title: z.string(), body: z.string(), read: z.boolean(), createdAt: IsoDate });
export type NotificationItem = z.infer<typeof NotificationItem>;
export const NotificationList = z.object({ items: z.array(NotificationItem), unread: z.number().int() });
export type NotificationList = z.infer<typeof NotificationList>;
