import React, { useEffect, useRef, useState } from 'react';
import FabLabel from '@/components/FabLabel';
import { useLocation, useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import {
  streamAssistant,
  type AssistantAction,
  type AssistantMessage,
  type AssistantSource,
} from '@/lib/streamAssistant';
import { Loader2, Send, Square, X, MessageCircleQuestion, ArrowRight, BookOpen, RotateCw } from 'lucide-react';
import guideMark from '@/assets/guide-mark.png';
import { useIsMobile } from '@/hooks/use-mobile';
import { isNative } from '@/lib/native/platform';
import { OPEN_GUIDE_EVENT } from '@/lib/guide';

interface Entry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: AssistantSource[];
  actions?: AssistantAction[];
}

const STARTERS = [
  
  'How do I plan a trip here?',
  'Do I need a permit for Arunachal?',
  'Where can I see road conditions?',
  'How do I export my itinerary?',
];

const HIDDEN_PATHS = ['/auth', '/reset-password', '/welcome', '/road/ride', '/watch/'];

const AssistantWidget: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  // On phones, /plan is a full-screen map with a bottom sheet (which has its own
  // Co-Pilot chat); the floating launcher would cover the sheet.
  const isMobile = useIsMobile();
  const isMobilePlanner = isMobile && location.pathname.startsWith('/plan');
  // Community on phones has its own "+" button; two stacked buttons covered
  // the posts' Save action (impeccable critique, R1.30c).
  const isMobileCommunity = isMobile && location.pathname.startsWith('/community');
  // Messages is a full-height chat: the launcher would sit on the Send button.
  // In the app nothing floats over the screens (R1.61a): the top bar on Home and Ride opens the guide.
  const hideLauncher = isNative() || isMobilePlanner || isMobileCommunity || location.pathname.startsWith('/messages');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The question whose answer failed, so "Try again" can resend it.
  const [failedQuestion, setFailedQuestion] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [entries, open]);

  useEffect(() => {
    if (open && !streaming) inputRef.current?.focus();
  }, [open, streaming]);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_GUIDE_EVENT, show);
    return () => window.removeEventListener(OPEN_GUIDE_EVENT, show);
  }, []);

  if (HIDDEN_PATHS.some((p) => location.pathname.startsWith(p))) return null;

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || streaming) return;
    setError(null);
    setFailedQuestion(null);

    const history: AssistantMessage[] = [
      ...entries.map((e) => ({ role: e.role, content: e.content })),
      { role: 'user' as const, content: question },
    ];

    const assistantId = `a-${Date.now()}`;
    const userId = `u-${Date.now()}`;
    setEntries((prev) => [
      ...prev,
      { id: userId, role: 'user', content: question },
      { id: assistantId, role: 'assistant', content: '' },
    ]);
    setInput('');
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token ?? null;

    const patch = (fn: (e: Entry) => Entry) =>
      setEntries((prev) => prev.map((e) => (e.id === assistantId ? fn(e) : e)));

    await streamAssistant(history, `${location.pathname}${location.hash}`, token, {
      signal: controller.signal,
      onSources: (sources) => patch((e) => ({ ...e, sources })),
      onTextDelta: (delta) => patch((e) => ({ ...e, content: e.content + delta })),
      onAction: (action) =>
        patch((e) => ({
          ...e,
          actions: [...(e.actions || []).filter((a) => a.path !== action.path), action],
        })),
      onDone: () => {
        setStreaming(false);
        patch((e) =>
          !e.content.trim()
            ? { ...e, content: 'I could not answer that one. Try asking it a different way.' }
            : e,
        );
      },
      onError: (err) => {
        setStreaming(false);
        // Keep a partial answer; otherwise drop the empty bubble and the question,
        // so "Try again" doesn't ask it twice.
        setEntries((prev) => {
          const answer = prev.find((e) => e.id === assistantId);
          if (answer?.content.trim()) return prev;
          return prev.filter((e) => e.id !== assistantId && e.id !== userId);
        });
        setError(err.message);
        setFailedQuestion(question);
      },
    });
  };

  // Stop: the stream returns silently on abort, so end the turn here. Without
  // this the reply stayed on "Looking it up…" for good.
  const stop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setEntries((prev) => {
      const last = prev[prev.length - 1];
      return last?.role === 'assistant' && !last.content.trim()
        ? [...prev.slice(0, -1), { ...last, content: 'Stopped.' }]
        : prev;
    });
  };

  const go = (path: string) => {
    const [pathname, hash] = path.split('#');
    navigate(hash ? `${pathname}#${hash}` : pathname);
    setOpen(false);
  };

  return (
    <>
      {!open && !hideLauncher && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open the Ridgeloom guide"
          className="group fixed fab-offset right-4 md:right-6 z-40 flex items-center rounded-full bg-primary text-primary-foreground shadow-lg p-1.5 md:p-2 hover:opacity-90 transition-opacity tap-target"
        >
          <img src={guideMark} alt="" width={512} height={512} loading="lazy" className="h-8 w-8 shrink-0 rounded-full bg-background/90 p-0.5" />
          <FabLabel className="pl-2 pr-2">Ask the guide</FabLabel>
        </button>
      )}

      {open && (
        <div className="fixed inset-x-0 bottom-0 sm:inset-x-auto sm:right-4 sm:bottom-4 z-[60] w-full sm:w-[400px] px-safe">
          <div className="flex flex-col bg-card border border-border rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[85vh] sm:max-h-[600px] h-[85vh] sm:h-[600px]">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-muted/40">
              <img src={guideMark} alt="" width={512} height={512} loading="lazy" className="h-7 w-7" />
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-tight">Ridgeloom Guide</p>
                <p className="text-xs text-muted-foreground leading-tight truncate">
                  Knows this app and the Northeast
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto"
                aria-label="Close the guide"
                onClick={() => {
                  if (streaming) stop();
                  setOpen(false);
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3">
              {entries.length === 0 && (
                <div className="space-y-3">
                  <div className="rounded-2xl rounded-bl-sm border bg-background px-3 py-2 text-sm">
                    Hi! Ask me anything about planning a trip here — permits, pacing, saved trips, exports or
                    where to find a feature.
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {STARTERS.map((s) => (
                      <Button key={s} variant="outline" size="sm" className="text-xs" onClick={() => send(s)}>
                        <MessageCircleQuestion className="h-3 w-3 mr-1" />
                        {s}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {entries.map((e) =>
                e.role === 'user' ? (
                  <div key={e.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary text-primary-foreground px-3 py-2 text-sm whitespace-pre-wrap">
                      {e.content}
                    </div>
                  </div>
                ) : (
                  <div key={e.id} className="space-y-2">
                    <div className="text-sm leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_li]:mb-1 [&_strong]:font-semibold [&_a]:underline">
                      {e.content ? (
                        <ReactMarkdown>{e.content}</ReactMarkdown>
                      ) : (
                        <span className="flex items-center text-muted-foreground">
                          <Loader2 className="h-3 w-3 mr-2 animate-spin" /> Looking it up…
                        </span>
                      )}
                    </div>

                    {!!e.actions?.length && (
                      <div className="flex flex-wrap gap-2">
                        {e.actions.map((a) => (
                          <Button key={a.path} size="sm" variant="secondary" onClick={() => go(a.path)}>
                            {a.label}
                            <ArrowRight className="h-3 w-3 ml-1" />
                          </Button>
                        ))}
                      </div>
                    )}

                    {!!e.sources?.length && e.content && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <BookOpen className="h-3 w-3 text-muted-foreground" />
                        {e.sources.map((s) => (
                          <Badge
                            key={`${s.title}-${s.url}`}
                            variant="outline"
                            className="text-xs font-normal cursor-pointer"
                            onClick={() => s.url && go(s.url)}
                          >
                            {s.title}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ),
              )}

              {error && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  <span className="flex-1">{error}</span>
                  {failedQuestion && (
                    <Button size="sm" variant="outline" className="h-7 shrink-0 text-xs" onClick={() => send(failedQuestion)}>
                      <RotateCw className="h-3 w-3 mr-1" />
                      Try again
                    </Button>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-border p-2 flex items-end gap-2 pb-safe">
              <Textarea
                ref={inputRef}
                value={input}
                onChange={(ev) => setInput(ev.target.value)}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' && !ev.shiftKey) {
                    ev.preventDefault();
                    send(input);
                  }
                }}
                placeholder="Ask about the app or your trip…"
                rows={1}
                className="min-h-[44px] max-h-28 resize-none"
                disabled={streaming}
              />
              {streaming ? (
                <Button variant="outline" size="icon" className="h-11 w-11 shrink-0" aria-label="Stop" onClick={stop}>
                  <Square className="h-4 w-4" />
                </Button>
              ) : (
                <Button size="icon" className="h-11 w-11 shrink-0" aria-label="Send" onClick={() => send(input)} disabled={!input.trim()}>
                  <Send className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AssistantWidget;
