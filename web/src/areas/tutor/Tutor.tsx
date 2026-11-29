// Tutor: conversations with a model through T3 Code on the server's machine. `/tutor` lists them and starts new ones;
// `/tutor/<id>` is one conversation. What the tutor concludes about a skill comes back as events and moves
// the abacus, so each reply shows what it recorded.

import { createElement, Fragment, useCallback, useEffect, useRef, useState } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { Page } from '../../app/Frame.tsx';
import { useRoute } from '../../app/router.ts';
import { content } from '../../core/content.ts';
import { aboutLearner } from '../../core/about.ts';
import { PROFILE } from '../../../../engine/content/profile.ts';
import { api, ServerError } from '../../data/api.ts';
import { setStudyArea, useLearner } from '../../data/store.ts';
import { dayAndTime, percent } from '../../ui/format.ts';
import { Bead, cx, Icon, Press, Sheet } from '../../ui/kit.tsx';
import { Markdown } from '../../ui/Markdown.tsx';

css('areas/tutor/tutor.css');

/** What the tutor is told about the learner, from this device's copy of the record. */
const about = () => aboutLearner(useLearner.getState().state, Date.now());

type Thread = { id: string; title: string; mode: string; focus: string; status: 'idle' | 'thinking' | 'error'; error: string | null; updatedAt: number };
type Message = { id: number; role: 'user' | 'assistant'; text: string; at: number; assessments: string | null };
type Status = { running: boolean; connected: boolean; modes: Record<string, { label: string; blurb: string }> };
type Recorded = { assess?: { skill: string; label: string; level: number; note: string }[]; next?: string[] };

const FOCUS: Record<string, string> = {
  chat: 'What do you want to ask?',
  diagnose: 'A topic: binary search, caching, STAR stories...',
  mock: 'A round: coding, system design, behavioral...',
  review: 'What you will paste: a story, a design, a solution',
  deepdive: PROFILE.deepDive.placeholder,
};

const message = (e: unknown) => (e instanceof ServerError ? e.message : 'Something went wrong');

export default function Tutor() {
  const { rest } = useRoute();
  setStudyArea('tutor');
  return rest[0] ? <Conversation key={rest[0]} id={rest[0]} /> : <Conversations />;
}

function Conversations() {
  const { go } = useRoute();
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [problem, setProblem] = useState('');
  const [starting, setStarting] = useState(false);
  const [mode, setMode] = useState('chat');
  const [focus, setFocus] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [t, s] = await Promise.all([api<{ threads: Thread[] }>('/api/tutor/threads'), api<Status>('/api/tutor/status')]);
      setThreads(t.threads);
      setStatus(s);
      setProblem('');
    } catch (e) {
      setProblem(message(e));
    }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 10_000);
    return () => clearInterval(t);
  }, [load]);

  async function start() {
    setBusy(true);
    try {
      const { thread } = await api<{ thread: Thread }>('/api/tutor/threads', { body: { mode, focus: focus.trim(), about: about() } });
      setStarting(false);
      go(`/tutor/${thread.id}`);
    } catch (e) {
      setProblem(message(e));
    } finally {
      setBusy(false);
    }
  }

  const modes = Object.entries(status?.modes ?? {});
  const ready = status?.running && status.connected;

  return (
    <Page className="tutor">
      <header className="tutor__head">
        <h1 className="t-display">Tutor</h1>
        <p className="t-quiet">
          {status === null ? (problem || 'Reaching the server') : !status.running ? 'T3 Code is not running on the server.' : !status.connected ? 'SEL is not connected to T3 Code yet: see Settings.' : 'A model on the server, through T3 Code.'}
        </p>
        <Press icon="plus" onClick={() => setStarting(true)} disabled={!ready}>New conversation</Press>
      </header>

      {problem && status !== null && <p className="tutor__problem">{problem}</p>}

      <ul className="threads">
        {(threads ?? []).map((t) => (
          <li key={t.id}>
            <button type="button" className="thread" onClick={() => go(`/tutor/${t.id}`)}>
              <Bead d={1.75} state={t.status === 'error' ? 'hot' : t.status === 'thinking' ? 'unknown' : 'dim'} />
              <span className="thread__text">
                <span className="thread__title">{t.title}</span>
                <span className="t-label">
                  {t.status === 'thinking' ? 'Answering' : t.status === 'error' ? 'Stopped' : (status?.modes[t.mode]?.label ?? t.mode)}
                </span>
              </span>
              <span className="t-label">{dayAndTime(t.updatedAt)}</span>
            </button>
          </li>
        ))}
      </ul>
      {threads?.length === 0 && <p className="t-quiet">No conversations yet.</p>}

      <Sheet open={starting} onClose={() => setStarting(false)} title="New conversation">
        <div className="newtalk">
          <ul className="newtalk__modes">
            {modes.map(([id, m]) => (
              <li key={id}>
                <button type="button" className="newtalk__mode" aria-pressed={mode === id} onClick={() => setMode(id)}>
                  <Bead d={1.5} state={mode === id ? 'unknown' : 'seat'} />
                  <span className="thread__text">
                    <span className="thread__title">{m.label}</span>
                    <span className="t-label">{m.blurb}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <label className="field">
            <span>{FOCUS[mode] ?? 'What about?'}</span>
            <input className="input" value={focus} onChange={(e) => setFocus(e.target.value)} maxLength={300} onKeyDown={(e) => e.key === 'Enter' && !busy && void start()} />
          </label>
          {problem && <p className="tutor__problem">{problem}</p>}
          <Press onClick={() => void start()} disabled={busy}>{busy ? 'Starting' : 'Start'}</Press>
        </div>
      </Sheet>
    </Page>
  );
}

function Conversation({ id }: { id: string }) {
  const { go, back } = useRoute();
  const syncNow = useLearner((s) => s.syncNow);
  const { findConcept, unitOf } = content();
  const [thread, setThread] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const [sending, setSending] = useState(false);
  const [removing, setRemoving] = useState(false);
  const last = useRef(0);
  const end = useRef<HTMLDivElement>(null);
  const was = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ thread: Thread; messages: Message[] }>(`/api/tutor/threads/${id}?after=${last.current}`);
      setThread(r.thread);
      if (r.messages.length) {
        last.current = r.messages[r.messages.length - 1].id;
        setMessages((m) => [...m, ...r.messages.filter((x) => !m.some((y) => y.id === x.id))]);
      }
      // When the tutor finishes, what it recorded about skills is already on the server: pull it.
      if (was.current === 'thinking' && r.thread.status !== 'thinking') void syncNow();
      was.current = r.thread.status;
      setProblem('');
    } catch (e) {
      setProblem(message(e));
    }
  }, [id, syncNow]);

  const thinking = thread?.status === 'thinking';
  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), thinking ? 2500 : 12_000);
    return () => clearInterval(t);
  }, [load, thinking]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, thinking]);

  async function send() {
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      await api(`/api/tutor/threads/${id}/messages`, { body: { text: clean, about: about() } });
      setText('');
      await load();
    } catch (e) {
      setProblem(message(e));
    } finally {
      setSending(false);
    }
  }

  async function remove() {
    try {
      await api(`/api/tutor/threads/${id}`, { method: 'DELETE' });
      back('/tutor');
    } catch (e) {
      setProblem(message(e));
    }
  }

  return (
    <div className="talk">
      <header className="talk__head">
        <button type="button" className="key" onClick={() => back('/tutor')} aria-label="Back to conversations">
          <Icon name="back" />
        </button>
        <h1 className="t-head">{thread?.title ?? 'Conversation'}</h1>
        {removing ? (
          <Press kind="quiet" size="small" onClick={() => void remove()}>Delete it</Press>
        ) : (
          <button type="button" className="key" onClick={() => setRemoving(true)} aria-label="Delete this conversation">
            <Icon name="trash" />
          </button>
        )}
      </header>

      <div className="talk__lines">
        {messages.map((m) => {
          let recorded: Recorded = {};
          try {
            recorded = m.assessments ? JSON.parse(m.assessments) : {};
          } catch {
            // An older message with nothing usable recorded.
          }
          return (
            <article key={m.id} className={cx('line', m.role === 'user' && 'line--mine')}>
              {m.role === 'user' ? <p className="selectable">{m.text}</p> : <Markdown>{m.text}</Markdown>}
              {recorded.assess?.map((a) => (
                <p key={a.skill} className="line__recorded">
                  <Bead d={0.875} />
                  <span>
                    <strong>
                      {a.label} {percent(a.level)}
                    </strong>{' '}
                    {a.note}
                  </span>
                </p>
              ))}
              {recorded.next?.map((cid) => {
                const c = findConcept(cid);
                const u = unitOf(cid);
                return c && u ? (
                  <Press key={cid} kind="quiet" size="small" onClick={() => go(`/play/${u.track}/${u.id}/${c.id}`)}>{c.title}</Press>
                ) : null;
              })}
              <p className="t-label line__at">{dayAndTime(m.at)}</p>
            </article>
          );
        })}
        {thinking && (
          <p className="line line--thinking t-label">
            <Bead d={0.875} state="unknown" />
            The tutor is answering
          </p>
        )}
        {thread?.status === 'error' && thread.error && <p className="tutor__problem">{thread.error}</p>}
        {problem && <p className="tutor__problem">{problem}</p>}
        <div ref={end} />
      </div>

      <form
        className="talk__write"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <textarea
          className="input"
          rows={Math.min(6, Math.max(1, text.split('\n').length))}
          value={text}
          placeholder={thinking ? 'Wait for the answer' : 'Write to the tutor'}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && matchMedia('(min-width: 900px)').matches) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <button type="submit" className="talk__send" disabled={!text.trim() || sending || thinking} aria-label="Send">
          <Icon name="send" />
        </button>
      </form>
    </div>
  );
}
