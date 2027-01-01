import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { supabase } from '../lib/supabase.js';
import { Icon, Avatar, Empty } from '../components/ui.jsx';
import { fmtTime, fmtShort } from '../lib/utils.js';
import { SignInGate } from './Me.jsx';

export default function Messages({ route, go }) {
  const { user } = useStore();
  if (!user) return <SignInGate why="Sign in to send and receive messages." />;
  return route.with ? <Thread otherId={route.with} go={go} /> : <Inbox go={go} />;
}

function Inbox({ go }) {
  const { user } = useStore();
  const [convos, setConvos] = useState(null);

  const load = async () => {
    const { data } = await supabase.from('messages').select('*').or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`).order('created_at', { ascending: false }).limit(300);
    const by = new Map();
    (data || []).forEach((m) => {
      const other = m.sender_id === user.id ? m.recipient_id : m.sender_id;
      if (!by.has(other)) by.set(other, { other, last: m, unread: 0 });
      if (m.recipient_id === user.id && !m.read_at) by.get(other).unread++;
    });
    const ids = [...by.keys()];
    if (ids.length) {
      const { data: ps } = await supabase.from('profiles').select('id, username, display_name, avatar_url').in('id', ids);
      (ps || []).forEach((p) => { by.get(p.id).p = p; });
    }
    setConvos([...by.values()]);
  };

  useEffect(() => {
    load();
    const ch = supabase.channel('inbox-' + user.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient_id=eq.${user.id}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []); // eslint-disable-line

  return (
    <>
      <div className="row between mb12">
        <div className="small muted">Text messages with your training friends</div>
        <button className="btn-primary btn-sm" onClick={() => go('me', 'people')}><Icon n="edit" /> New message</button>
      </div>
      <div className="log-box">
        {convos === null ? <Empty icon="loader-2">Loading…</Empty> : !convos.length ? <Empty icon="message-circle">No messages yet. Find someone in Community to say hi.</Empty> :
          convos.map((c) => (
            <button key={c.other} className="person" onClick={() => go('me', 'messages', { with: c.other })}>
              <Avatar url={c.p?.avatar_url} name={c.p?.display_name || c.p?.username || '?'} />
              <div className="grow">
                <div className="row between"><span className="log-name">{c.p?.display_name || c.p?.username || 'Member'}</span><span className="small muted">{fmtShort(c.last.created_at)}</span></div>
                <div className="log-sub" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: c.unread ? 700 : 400, color: c.unread ? 'var(--text)' : undefined }}>
                  {c.last.sender_id === user.id ? 'You: ' : ''}{c.last.body}</div>
              </div>
              {c.unread > 0 && <span className="unread" aria-label={`${c.unread} unread`} />}
            </button>
          ))}
      </div>
    </>
  );
}

function Thread({ otherId, go }) {
  const { user, toast } = useStore();
  const [p, setP] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const body = useRef(null);

  const markRead = async () => {
    await supabase.from('messages').update({ read_at: new Date().toISOString() }).eq('sender_id', otherId).eq('recipient_id', user.id).is('read_at', null);
    dispatchEvent(new Event('bat:read'));
  };

  useEffect(() => {
    supabase.from('profiles').select('id, username, display_name, avatar_url').eq('id', otherId).maybeSingle().then(({ data }) => setP(data));
    supabase.from('messages').select('*')
      .or(`and(sender_id.eq.${user.id},recipient_id.eq.${otherId}),and(sender_id.eq.${otherId},recipient_id.eq.${user.id})`)
      .order('created_at', { ascending: true }).limit(500)
      .then(({ data }) => { setMsgs(data || []); markRead(); });
    const ch = supabase.channel(`thread-${user.id}-${otherId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient_id=eq.${user.id}` }, (e) => {
        if (e.new.sender_id === otherId) { setMsgs((m) => [...m, e.new]); markRead(); }
      }).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [otherId]); // eslint-disable-line

  useEffect(() => { body.current?.scrollTo({ top: body.current.scrollHeight, behavior: 'smooth' }); }, [msgs.length]);

  const send = async () => {
    const t = text.trim();
    if (!t || sending) return;
    setSending(true);
    const { data, error } = await supabase.from('messages').insert({ recipient_id: otherId, body: t.slice(0, 2000) }).select().single();
    setSending(false);
    if (error) { toast(error.message.includes('row-level') ? "You can't message this person." : 'Message failed to send'); return; }
    setMsgs((m) => [...m, data]); setText('');
  };

  let lastDay = '';
  return (
    <div className="chat">
      <div className="chat-h">
        <button className="icon-btn" onClick={() => go('me', 'messages')} aria-label="Back"><Icon n="arrow-left" /></button>
        <Avatar url={p?.avatar_url} name={p?.display_name || p?.username || '?'} size={36} />
        <button className="grow" style={{ background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer' }} onClick={() => go('me', 'user', { with: otherId })}>
          <div className="log-name">{p?.display_name || p?.username || 'Member'}</div>{p && <div className="log-sub">@{p.username}</div>}
        </button>
      </div>
      <div className="chat-body" ref={body}>
        {!msgs.length && <Empty icon="hand-stop">Say hi 👋 — share a win or ask for a workout.</Empty>}
        {msgs.map((m) => {
          const d = fmtShort(m.created_at);
          const showDay = d !== lastDay; lastDay = d;
          return (
            <div key={m.id} style={{ display: 'contents' }}>
              {showDay && <div className="small muted center" style={{ margin: '6px 0' }}>{d}</div>}
              <div className={`msg ${m.sender_id === user.id ? 'me' : 'them'}`}>{m.body}<div className="msg-t">{fmtTime(m.created_at)}</div></div>
            </div>
          );
        })}
      </div>
      <form className="chat-in" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea rows={1} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="Message…" aria-label="Message"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); send(); } }} />
        <button className="btn-primary" disabled={!text.trim() || sending} aria-label="Send"><Icon n="send" /></button>
      </form>
    </div>
  );
}
