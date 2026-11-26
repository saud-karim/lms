import { Injectable } from '@nestjs/common';
import type {
  ChatMessage, ConversationSummary, ConversationThread, MessageRecipient, NotificationList, StartConversationRequest,
} from '@hessa/contracts';
import type { Conversation, Message } from '@prisma/client';
import { AuthUser, isTeacher } from '../../shared/auth/auth-user';
import { Clock } from '../../shared/clock';
import { Errors } from '../../shared/errors/domain-error';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { UsersService } from '../identity/users/users.service';
import { TenancyService } from '../tenancy/tenancy.service';

/**
 * Owns Conversation, Message, Announcement and Notification.
 * A conversation is between the academy's teacher side (OWNER/ASSISTANT, who all share the inbox) and one
 * student or parent. Students/parents only ever see conversations where they are the participant.
 */
@Injectable()
export class CommunicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenancy: TenancyService,
    private readonly users: UsersService,
    private readonly clock: Clock,
  ) {}

  // ── conversations ──

  /** Teacher side: students and parents of the academy to start a conversation with. */
  messageRecipients(tenantId: string, search: string): Promise<MessageRecipient[]> {
    return this.tenancy.searchStudentsAndParents(tenantId, search);
  }

  async listConversations(user: AuthUser): Promise<ConversationSummary[]> {
    const where = isTeacher(user) ? { tenantId: user.tenantId } : { tenantId: user.tenantId, participantId: user.userId };
    const conversations = await this.prisma.conversation.findMany({ where, orderBy: { createdAt: 'desc' } });
    if (conversations.length === 0) return [];
    const messages = await this.prisma.message.findMany({
      where: { tenantId: user.tenantId, conversationId: { in: conversations.map((c) => c.id) } }, orderBy: { createdAt: 'asc' },
    });
    const summaries = await this.summaries(user, conversations, messages);
    return summaries.sort((a, b) => (b.lastMessage?.at ?? '').localeCompare(a.lastMessage?.at ?? ''));
  }

  async startConversation(user: AuthUser, dto: StartConversationRequest): Promise<ConversationThread> {
    let teacherId: string;
    let participantId: string;
    if (isTeacher(user)) {
      if (!dto.participantId) throw Errors.invalid('PARTICIPANT_REQUIRED', 'اختار الطالب أو ولي الأمر');
      const m = await this.tenancy.getMembership(user.tenantId, dto.participantId);
      if (!m || (m.role !== 'STUDENT' && m.role !== 'PARENT')) throw Errors.notFound('المستخدم');
      teacherId = user.userId;
      participantId = dto.participantId;
    } else {
      const owner = await this.tenancy.ownerOf(user.tenantId);
      if (!owner) throw Errors.notFound('المدرس');
      teacherId = owner;
      participantId = user.userId;
    }
    const existing = await this.prisma.conversation.findFirst({ where: { tenantId: user.tenantId, participantId }, orderBy: { createdAt: 'asc' } });
    const conversation = existing ?? await this.prisma.conversation.create({
      data: { tenantId: user.tenantId, teacherId, participantId, subject: dto.subject, createdAt: this.clock.now() },
    });
    await this.post(user, conversation, dto.body);
    return this.thread(user, conversation.id);
  }

  /** The conversation with its messages; marks it read for the caller's side. */
  async thread(user: AuthUser, conversationId: string): Promise<ConversationThread> {
    const conversation = await this.requireAccess(user, conversationId);
    const now = this.clock.now();
    await this.prisma.conversation.updateMany({
      where: { id: conversation.id, tenantId: user.tenantId },
      data: isTeacher(user) ? { teacherReadAt: now } : { participantReadAt: now },
    });
    const fresh = { ...conversation, ...(isTeacher(user) ? { teacherReadAt: now } : { participantReadAt: now }) };
    const messages = await this.prisma.message.findMany({ where: { tenantId: user.tenantId, conversationId: conversation.id }, orderBy: { createdAt: 'asc' } });
    const [summary] = await this.summaries(user, [fresh], messages);
    const names = await this.users.namesByIds([...new Set(messages.map((m) => m.authorId))]);
    return { conversation: summary, messages: messages.map((m) => this.toMessage(user, m, names)) };
  }

  async send(user: AuthUser, conversationId: string, body: string): Promise<ChatMessage> {
    const conversation = await this.requireAccess(user, conversationId);
    return this.post(user, conversation, body);
  }

  private async post(user: AuthUser, conversation: Conversation, body: string): Promise<ChatMessage> {
    const now = this.clock.now();
    const msg = await this.prisma.message.create({
      data: { tenantId: user.tenantId, conversationId: conversation.id, authorId: user.userId, body: body.trim(), createdAt: now },
    });
    await this.prisma.conversation.updateMany({
      where: { id: conversation.id, tenantId: user.tenantId },
      data: isTeacher(user) ? { teacherReadAt: now } : { participantReadAt: now },
    });
    const names = await this.users.namesByIds([user.userId]);
    const recipient = isTeacher(user) ? conversation.participantId : conversation.teacherId;
    await this.notify(user.tenantId, recipient, `رسالة جديدة من ${names.get(user.userId) ?? ''}`.trim(), body.trim().slice(0, 140));
    return this.toMessage(user, msg, names);
  }

  /** 404 for other tenants' conversations and for students/parents who are not the participant. */
  private async requireAccess(user: AuthUser, conversationId: string): Promise<Conversation> {
    const c = await this.prisma.conversation.findFirst({ where: { id: conversationId, tenantId: user.tenantId } });
    if (!c || (!isTeacher(user) && c.participantId !== user.userId)) throw Errors.notFound('المحادثة');
    return c;
  }

  private async summaries(user: AuthUser, conversations: Conversation[], messages: Message[]): Promise<ConversationSummary[]> {
    const teacher = isTeacher(user);
    const counterpartIds = [...new Set(conversations.map((c) => (teacher ? c.participantId : c.teacherId)))];
    const [names, members] = await Promise.all([
      this.users.namesByIds(counterpartIds),
      teacher ? this.tenancy.rolesOf(user.tenantId, counterpartIds) : Promise.resolve(new Map<string, string>()),
    ]);
    return conversations.map((c) => {
      const mine = messages.filter((m) => m.conversationId === c.id);
      const last = mine.at(-1);
      const readAt = teacher ? c.teacherReadAt : c.participantReadAt;
      const fromOther = (m: Message) => (teacher ? m.authorId === c.participantId : m.authorId !== c.participantId);
      const counterpartId = teacher ? c.participantId : c.teacherId;
      return {
        id: c.id, subject: c.subject,
        counterpart: {
          id: counterpartId, name: names.get(counterpartId) ?? '',
          role: teacher ? (members.get(counterpartId) === 'PARENT' ? 'PARENT' as const : 'STUDENT' as const) : 'TEACHER' as const,
        },
        lastMessage: last ? { body: last.body, at: last.createdAt.toISOString(), mine: last.authorId === user.userId } : null,
        unread: mine.filter((m) => fromOther(m) && (!readAt || m.createdAt > readAt)).length,
      };
    });
  }

  private toMessage(user: AuthUser, m: Message, names: Map<string, string>): ChatMessage {
    return { id: m.id, authorId: m.authorId, authorName: names.get(m.authorId) ?? '', mine: m.authorId === user.userId, body: m.body, at: m.createdAt.toISOString() };
  }

  /** Latest message written to the participant by the teacher side, used as the parent report's note. */
  async latestTeacherNote(tenantId: string, participantId: string): Promise<string | null> {
    const conversations = await this.prisma.conversation.findMany({ where: { tenantId, participantId } });
    if (conversations.length === 0) return null;
    const messages = await this.prisma.message.findMany({
      where: { tenantId, conversationId: { in: conversations.map((c) => c.id) }, authorId: { not: participantId } },
      orderBy: { createdAt: 'desc' }, take: 1,
    });
    return messages[0]?.body ?? null;
  }

  // ── notifications ──

  async notify(tenantId: string, userId: string, title: string, body: string): Promise<void> {
    await this.prisma.notification.create({ data: { tenantId, userId, title, body, createdAt: this.clock.now() } });
  }

  async notifyMany(tenantId: string, userIds: string[], title: string, body: string): Promise<void> {
    if (userIds.length === 0) return;
    const createdAt = this.clock.now();
    await this.prisma.notification.createMany({ data: userIds.map((userId) => ({ tenantId, userId, title, body, createdAt })) });
  }

  async listNotifications(tenantId: string, userId: string): Promise<NotificationList> {
    const [rows, unread] = await Promise.all([
      this.prisma.notification.findMany({ where: { tenantId, userId }, orderBy: { createdAt: 'desc' }, take: 50 }),
      this.prisma.notification.count({ where: { tenantId, userId, readAt: null } }),
    ]);
    return {
      items: rows.map((n) => ({ id: n.id, title: n.title, body: n.body, read: n.readAt !== null, createdAt: n.createdAt.toISOString() })),
      unread,
    };
  }

  async markRead(tenantId: string, userId: string, id: string): Promise<void> {
    const n = await this.prisma.notification.findFirst({ where: { id, tenantId, userId } });
    if (!n) throw Errors.notFound('الإشعار');
    if (!n.readAt) await this.prisma.notification.updateMany({ where: { id, tenantId, userId, readAt: null }, data: { readAt: this.clock.now() } });
  }

  async markAllRead(tenantId: string, userId: string): Promise<void> {
    await this.prisma.notification.updateMany({ where: { tenantId, userId, readAt: null }, data: { readAt: this.clock.now() } });
  }
}
