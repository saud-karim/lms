import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, MailOpen, MessageCircle, MessagesSquare, PenSquare, Send } from 'lucide-react';
import type { ConversationSummary } from '@hessa/contracts';
import { HttpError } from '@/app/api/client';
import { useSessionUser } from '@/app/auth/AuthContext';
import { fmtShort, fmtTime } from '@/shared/lib/time';
import { Avatar, Button, EmptyState, Field, IconButton, Sheet, View, useToast } from '@/shared/ui';
import { useConversations, useMessageRecipients, useSendMessage, useStartConversation, useThread } from '../api/communication';

const ROLE_LABEL: Record<ConversationSummary['counterpart']['role'], string> = { TEACHER: 'المدرس', STUDENT: 'طالب', PARENT: 'ولي أمر' };
type Filter = 'all' | 'unread' | 'STUDENT' | 'PARENT';
const avOf = (role: string, i: number) => (role === 'PARENT' ? 2 : role === 'TEACHER' ? 0 : (i % 3) + 1);
const isPhone = () => typeof window !== 'undefined' && window.innerWidth <= 1023;

export function MessagesPage() {
  const user = useSessionUser();
  const teacher = user.role === 'OWNER' || user.role === 'ASSISTANT';
  const q = useConversations();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<Filter>('all');
  const [compose, setCompose] = useState(false);
  const all = q.data ?? [];
  const openId = params.get('c') ?? (!isPhone() ? all[0]?.id ?? null : null);
  const open = (id: string | null) => setParams(id ? { c: id } : {}, { replace: !!params.get('c') });
  const list = all.filter((c) => filter === 'all' || (filter === 'unread' ? c.unread > 0 : c.counterpart.role === filter));
  const unread = all.filter((c) => c.unread > 0).length;
  const count = (f: Filter) => all.filter((c) => f === 'all' || (f === 'unread' ? c.unread > 0 : c.counterpart.role === f)).length;

  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      <div className="page-h">
        <div><h1 tabIndex={-1}>الرسائل</h1><p>{teacher ? 'طلاب وأولياء أمور في مكان واحد' : 'كلّم المستر مباشرة'}{unread ? `، ${unread} مش مقروءة` : ''}</p></div>
        {(teacher || all.length === 0) && <Button variant="royal" icon={PenSquare} onClick={() => setCompose(true)}>رسالة جديدة</Button>}
      </div>
      {all.length === 0 && !teacher ? (
        <EmptyState panel icon={MessageCircle} title="مفيش رسايل لسه" actions={<Button variant="royal" icon={PenSquare} onClick={() => setCompose(true)}>ابعت للمستر</Button>}>
          أي سؤال في الدروس أو المواعيد ابعته هنا والمستر هيرد عليك.
        </EmptyState>
      ) : (
        <div className="inbox" data-view={isPhone() && openId ? 'thread' : 'list'}>
          <div className="ib-list">
            {teacher && (
              <div className="ib-f">
                <div className="chips-scroll" role="group" aria-label="فلترة الرسايل">
                  {([['all', 'الكل'], ['unread', 'مش مقروءة'], ['STUDENT', 'طلاب'], ['PARENT', 'أولياء أمور']] as [Filter, string][]).map(([k, l]) => (
                    <button key={k} type="button" className="chip-btn" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l} <span className="cnt">{count(k)}</span></button>
                  ))}
                </div>
              </div>
            )}
            <div className="ib-items">
              {list.length ? list.map((c, i) => (
                <button key={c.id} type="button" className={'ib-it row-btn' + (c.unread ? ' unread' : '')} aria-current={c.id === openId ? 'true' : undefined} onClick={() => open(c.id)}>
                  <Avatar name={c.counterpart.name} i={avOf(c.counterpart.role, i)} />
                  <span className="grow">
                    <span className="t1"><span>{c.counterpart.name}</span>{c.lastMessage && <time>{fmtShort(c.lastMessage.at)}</time>}</span>
                    <span className="rl muted" style={{ display: 'block' }}>{ROLE_LABEL[c.counterpart.role]}{c.subject ? `، ${c.subject}` : ''}</span>
                    <span className="t2">{c.lastMessage ? (c.lastMessage.mine ? 'إنت: ' : '') + c.lastMessage.body : 'مفيش رسايل'}</span>
                  </span>
                  {c.unread > 0 && <span className="ud" aria-label="مش مقروءة" />}
                </button>
              )) : <div className="empty"><p>مفيش رسايل هنا.</p></div>}
            </div>
          </div>
          <div className="thread">
            {openId ? <Thread id={openId} onBack={() => open(null)} /> : (
              <div className="th-empty"><div>
                <span className="e-ic"><MessagesSquare aria-hidden style={{ width: 28, height: 28 }} /></span><b>اختار محادثة من القايمة</b>
                <p className="small">{unread ? `عندك ${unread} رسايل مش مقروءة` : 'كل الرسايل مقروءة'}</p>
                {unread > 0 && <Button variant="ghost" size="sm" icon={MailOpen} style={{ marginTop: 12 }} onClick={() => open(all.find((c) => c.unread)!.id)}>افتح أول رسالة مش مقروءة</Button>}
              </div></div>
            )}
          </div>
        </div>
      )}
      <ComposeSheet open={compose} teacher={teacher} onClose={() => setCompose(false)} onStarted={(id) => { setCompose(false); open(id); }} />
    </View>
  );
}

function Thread({ id, onBack }: { id: string; onBack: () => void }) {
  const q = useThread(id);
  const send = useSendMessage(id);
  const toast = useToast();
  const [text, setText] = useState('');
  const body = useRef<HTMLDivElement>(null);
  const t = q.data;
  useEffect(() => { const b = body.current; if (b) b.scrollTop = b.scrollHeight; }, [t?.messages.length]);
  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const v = text.trim(); if (!v) return;
    try { await send.mutateAsync(v); setText(''); }
    catch (x) { toast(x instanceof HttpError ? x.body.message : 'الرسالة متبعتتش، جرّب تاني', { icon: MessageCircle }); }
  };
  if (q.isPending) return <div className="th-empty"><p className="muted">بنحمّل المحادثة…</p></div>;
  if (!t) return <div className="th-empty"><p className="muted">المحادثة دي مش متاحة.</p></div>;
  const c = t.conversation.counterpart;
  return (
    <>
      <div className="th-h">
        <IconButton className="mob-only" label="رجوع للرسايل" icon={ArrowRight} onClick={onBack} />
        <Avatar name={c.name} i={avOf(c.role, 0)} />
        <span className="grow"><b style={{ display: 'block' }}>{c.name}</b><span className="small muted">{ROLE_LABEL[c.role]}{t.conversation.subject ? `، ${t.conversation.subject}` : ''}</span></span>
      </div>
      <div className="th-b" ref={body} aria-live="polite">
        {t.messages.map((m) => <div key={m.id} className={'bub' + (m.mine ? ' me' : '')}>{m.body}<time>{fmtShort(m.at)}، {fmtTime(m.at)}</time></div>)}
      </div>
      <form className="composer" onSubmit={(e) => void submit(e)}>
        <label className="sr" htmlFor="cmpT">اكتب رسالة</label>
        <textarea id="cmpT" rows={1} placeholder="اكتب رسالة..." value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void submit(); } }} />
        <Button type="submit" variant="royal" icon={Send} aria-label="ابعت" disabled={send.isPending || !text.trim()} style={{ width: 46, padding: 0, minHeight: 46 }} />
      </form>
    </>
  );
}

function ComposeSheet({ open, teacher, onClose, onStarted }: { open: boolean; teacher: boolean; onClose: () => void; onStarted: (id: string) => void }) {
  const start = useStartConversation();
  const [to, setTo] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (open) { setTo(null); setError(null); } }, [open]);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = String(f.get('body') ?? '').trim();
    if (teacher && !to) { setError('اختار الطالب الأول'); return; }
    if (!body) { setError('اكتب الرسالة'); return; }
    try {
      const t = await start.mutateAsync({ participantId: to?.id, subject: String(f.get('subject') ?? ''), body });
      onStarted(t.conversation.id);
    } catch (x) { setError(x instanceof HttpError ? x.body.message : 'الرسالة متبعتتش، جرّب تاني'); }
  };
  return (
    <Sheet open={open} onClose={onClose} title={teacher ? 'رسالة جديدة' : 'رسالة للمستر'}>
      <form className="form" onSubmit={(e) => void submit(e)} noValidate>
        {teacher && <RecipientPicker to={to} onPick={setTo} />}
        <Field id="cmSub" label="الموضوع (اختياري)"><input id="cmSub" name="subject" maxLength={120} autoComplete="off" /></Field>
        <Field id="cmBody" label="الرسالة" error={error}><textarea id="cmBody" name="body" rows={4} maxLength={2000} aria-invalid={!!error} /></Field>
        <Button type="submit" variant="royal" icon={Send} disabled={start.isPending}>ابعت</Button>
      </form>
    </Sheet>
  );
}

/** Teacher-only: search the academy's students and parents. */
function RecipientPicker({ to, onPick }: { to: { id: string; name: string } | null; onPick: (s: { id: string; name: string } | null) => void }) {
  const [search, setSearch] = useState('');
  const recipients = useMessageRecipients(search);
  // Mix roles so parents show even before typing (the API lists students first).
  const options = useMemo(() => {
    const all = recipients.data ?? [];
    const kids = all.filter((r) => r.role !== 'PARENT');
    const parents = all.filter((r) => r.role === 'PARENT');
    const mixed = [];
    for (let i = 0; mixed.length < 6 && (i < kids.length || i < parents.length); i++) {
      if (kids[i]) mixed.push(kids[i]);
      if (parents[i] && mixed.length < 6) mixed.push(parents[i]);
    }
    return mixed;
  }, [recipients.data]);
  return (
    <Field id="cmTo" label="لمين؟">
      {to ? (
        <div className="row" style={{ padding: 0 }}><Avatar name={to.name} i={1} /><span className="grow"><span className="t1">{to.name}</span></span><Button type="button" variant="ghost" size="sm" onClick={() => onPick(null)}>غيّر</Button></div>
      ) : (
        <>
          <input id="cmTo" placeholder="دوّر باسم الطالب أو ولي الأمر أو الكود" value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" />
          <div className="list" style={{ marginTop: 8 }}>
            {options.map((s) => (
              <button key={s.id} type="button" className="row row-btn" onClick={() => onPick({ id: s.id, name: s.name })}>
                <Avatar name={s.name} i={s.role === 'PARENT' ? 3 : 2} /><span className="grow"><span className="t1">{s.name}</span><span className="t2">{s.role === 'PARENT' ? s.detail : `طالب، ${s.detail}`}</span></span>
              </button>
            ))}
          </div>
        </>
      )}
    </Field>
  );
}
