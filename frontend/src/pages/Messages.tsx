import { useState, useEffect, useRef } from 'react';
import { Send, MessagesSquare } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { messagesApi, type Chat, type Message } from '../services/messagesApi';
import { useAuth } from '../context/AuthContext';
import { useLocale, useMeta } from '../locale';
import EmptyState from '../components/common/EmptyState';
export default function Messages() {
  const { t, i18n } = useLocale(),
    { user } = useAuth();
  useMeta(t('Messages'));
  const [q, setQ] = useSearchParams(),
    [chats, list] = useState<Chat[]>([]),
    [messages, load] = useState<Message[]>([]),
    [error, fail] = useState(false),
    [revision, refresh] = useState(0);
  const id = q.get('id') || chats[0]?.id;
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!user) return;
    let active = true;
    const poll = async () => {
      try {
        const chats = await messagesApi.chats();
        if (!active) return;
        list(chats);
        if (id && chats.some((c) => c.id === id)) {
          const lines = await messagesApi.messages(id);
          if (!active) return;
          load(lines);
          if (lines.some((l) => !l.is_read && l.sender !== user.id)) await messagesApi.read(id);
        }
        fail(false);
      } catch {
        if (active) fail(true);
      }
    };
    poll();
    const timer = setInterval(poll, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [id, user, revision]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages.length, id]);
  return (
    <div className="wrap space-y-5">
      <h1 className="title">{t('Messages')}</h1>
      {!user ? (
        <button className="btn" onClick={() => window.dispatchEvent(new Event('login'))}>
          {t('Sign in')}
        </button>
      ) : error ? (
        <EmptyState error retry={() => refresh((x) => x + 1)} />
      ) : !chats.length ? (
        <div className="panel space-y-4 text-center">
          <MessagesSquare size={38} className="mx-auto text-booking-blue" />
          <p>{t('Contact a host to start')}</p>
          <Link className="btn" to="/search">
            {t('Find a place')}
          </Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-[300px_auto] gap-4">
          <div className="panel fields">
            {chats.map((c) => (
              <button
                key={c.id}
                className={'text-left rounded-xl p-3 ' + (id === c.id ? 'bg-[#dceaf6]' : 'bg-[#f5efe6]')}
                onClick={() => {
                  load([]);
                  setQ({ id: c.id });
                }}
              >
                {c.title} {c.unread > 0 && <b>({c.unread})</b>}
              </button>
            ))}
          </div>
          {id && chats.some((c) => c.id === id) && (
            <div className="panel fields">
              <div ref={log} className="overflow-y-auto h-[48vh] space-y-3" role="log">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={
                      'w-fit max-w-[86%] p-3 rounded-xl break-words ' +
                      (m.sender === user.id ? 'bg-booking-blue text-white ml-auto' : 'bg-[#f5efe6]')
                    }
                  >
                    {m.text}
                    <small className="block mt-1">
                      {new Date(m.created_at).toLocaleString(
                        i18n.language === 'uk' ? 'uk-UA' : 'en-GB',
                        { dateStyle: 'short', timeStyle: 'short' },
                      )}{' '}
                      {m.is_read ? '✓✓' : ''}
                    </small>
                  </div>
                ))}
              </div>
              <form
                key={id}
                className="flex gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const text = String(new FormData(form).get('message')).trim();
                  if (!text) return;
                  try {
                    await messagesApi.send(id, text);
                    form.reset();
                    refresh((x) => x + 1);
                  } catch {
                    fail(true);
                  }
                }}
              >
                <input required name="message" maxLength={2000} placeholder={t('Message')} />
                <button className="btn">
                  <Send size={16} />
                  {t('Send')}
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
