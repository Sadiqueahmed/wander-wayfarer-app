import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import {
  streamCopilot,
  type CopilotMessage,
  type CopilotSuggestion,
  type TripContext,
} from '@/lib/streamCopilot';
import {
  Bot,
  Send,
  Loader2,
  Sparkles,
  MapPin,
  Scissors,
  RefreshCw,
  AlertTriangle,
  Trash2,
  Square,
  Zap,
  MessageCircle,
} from 'lucide-react';

interface ChatEntry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestions?: CopilotSuggestion[];
}

interface CoPilotPanelProps {
  tripContext: TripContext;
  onAddStop?: (placeName: string) => Promise<void> | void;
  onSplitDay?: (dayNumber: number) => void;
}

const QUICK_PROMPTS = [
  'Tighten the pace',
  'Add rest days',
  'Make it budget-friendly',
  'Best photo stops',
  'Permits I need',
  'Monsoon risk',
];

const PROMPT_TEXT: Record<string, string> = {
  'Tighten the pace': 'My plan feels too slow. Tighten the pace without making any driving day unsafe.',
  'Add rest days': 'Where should I add rest or buffer days on this route, and why?',
  'Make it budget-friendly': 'How can I cut the cost of this trip without ruining it? Give specific swaps with ₹ numbers.',
  'Best photo stops': 'What are the best photo and viewpoint stops along this exact route, with the best time of day?',
  'Permits I need': 'Which permits, ILPs and checkpoints do I need for this route, and where do I get them?',
  'Monsoon risk': 'What are the landslide, road-closure and weather risks on this route for my dates, and what is the fallback plan?',
};

const suggestionIcon = (kind: CopilotSuggestion['kind']) => {
  switch (kind) {
    case 'add_stop':
      return <MapPin className="h-4 w-4" />;
    case 'split_day':
      return <Scissors className="h-4 w-4" />;
    case 'replace_activity':
      return <RefreshCw className="h-4 w-4" />;
    default:
      return <AlertTriangle className="h-4 w-4" />;
  }
};

const CoPilotPanel: React.FC<CoPilotPanelProps> = ({ tripContext, onAddStop, onSplitDay }) => {
  const { toast } = useToast();
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [applying, setApplying] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [entries]);

  useEffect(() => {
    if (!streaming) inputRef.current?.focus();
  }, [streaming]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || streaming) return;

    const history: CopilotMessage[] = [
      ...entries.map((e) => ({ role: e.role, content: e.content })),
      { role: 'user' as const, content: question },
    ];

    const assistantId = `a-${Date.now()}`;
    setEntries((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', content: question },
      { id: assistantId, role: 'assistant', content: '' },
    ]);
    setInput('');
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    await streamCopilot(history, tripContext, {
      signal: controller.signal,
      onTextDelta: (delta) => {
        setEntries((prev) =>
          prev.map((e) => (e.id === assistantId ? { ...e, content: e.content + delta } : e)),
        );
      },
      onSuggestions: (suggestions) => {
        setEntries((prev) =>
          prev.map((e) =>
            e.id === assistantId ? { ...e, suggestions: [...(e.suggestions || []), ...suggestions] } : e,
          ),
        );
      },
      onDone: () => {
        setStreaming(false);
        setEntries((prev) =>
          prev.map((e) =>
            e.id === assistantId && !e.content.trim() && !e.suggestions?.length
              ? { ...e, content: 'I could not produce an answer for that. Try rephrasing the question.' }
              : e,
          ),
        );
      },
      onError: (err) => {
        setStreaming(false);
        setEntries((prev) => prev.filter((e) => e.id !== assistantId));
        toast({ title: 'Co-Pilot failed', description: err.message, variant: 'destructive' });
      },
    });

    // streamCopilot returns without onDone/onError when aborted, so settle here:
    // keep any partial answer and mark it as stopped.
    if (controller.signal.aborted) {
      setStreaming(false);
      setEntries((prev) =>
        prev.map((e) =>
          e.id === assistantId
            ? { ...e, content: e.content.trim() ? `${e.content}\n\n(stopped)` : 'Stopped.' }
            : e,
        ),
      );
    }
    if (abortRef.current === controller) abortRef.current = null;
  };

  const applySuggestion = async (s: CopilotSuggestion, key: string) => {
    if (s.kind === 'add_stop' && s.place_name && onAddStop) {
      setApplying(key);
      try {
        await onAddStop(s.place_name);
      } finally {
        setApplying(null);
      }
      return;
    }
    if (s.kind === 'split_day' && s.day_number && onSplitDay) {
      onSplitDay(s.day_number);
    }
  };

  const actionLabel = (s: CopilotSuggestion) => {
    if (s.kind === 'add_stop' && s.place_name) return 'Add to route';
    if (s.kind === 'split_day' && s.day_number) return 'Split this day';
    return null;
  };

  const hasRoute = (tripContext.waypoints?.length || 0) >= 2;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-rose-500 to-pink-400 flex items-center justify-center shadow-md">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Trip Co-Pilot</h2>
            <p className="text-xs text-muted-foreground">
              AI-powered trip advisor — knows your stops, dates & budget
            </p>
          </div>
        </div>
        {entries.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setEntries([])}
            disabled={streaming}
            className="rounded-xl text-xs text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="h-3 w-3 mr-1" /> Clear
          </Button>
        )}
      </div>

      {/* No-route notice */}
      {!hasRoute && (
        <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/15 text-sm text-amber-600 dark:text-amber-400 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          Add your start and end locations first so the Co-Pilot can reason about the real route.
        </div>
      )}

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((q) => (
          <Button
            key={q}
            variant="outline"
            size="sm"
            disabled={streaming}
            onClick={() => send(PROMPT_TEXT[q] || q)}
            className="rounded-xl glass-subtle text-xs hover:border-primary/30 hover:text-primary transition-all group"
          >
            <Zap className="h-3 w-3 mr-1 text-primary/60 group-hover:text-primary transition-colors" />
            {q}
          </Button>
        ))}
      </div>

      {/* Chat Area */}
      <div
        ref={scrollRef}
        className="max-h-[480px] overflow-y-auto space-y-3 rounded-2xl border border-border/30 bg-muted/20 p-4"
      >
        {entries.length === 0 && (
          <div className="text-center py-12 space-y-3">
            <div className="h-14 w-14 mx-auto rounded-2xl bg-gradient-to-br from-rose-500/10 to-pink-400/10 flex items-center justify-center">
              <MessageCircle className="h-7 w-7 text-rose-400/50" />
            </div>
            <p className="text-sm text-muted-foreground max-w-xs mx-auto">
              Try: "Is 4 days enough for Guwahati → Tawang?" or "Where should I break the ride?"
            </p>
          </div>
        )}

        {entries.map((e) => (
          <div key={e.id} className={e.role === 'user' ? 'flex justify-end' : 'space-y-2'}>
            {e.role === 'user' ? (
              <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-gradient-to-r from-primary to-orange-400 text-white px-4 py-2.5 text-sm whitespace-pre-wrap shadow-md">
                {e.content}
              </div>
            ) : (
              <>
                <div className="max-w-[95%] rounded-2xl rounded-bl-sm glass-card px-4 py-3 text-sm whitespace-pre-wrap">
                  {e.content || (
                    <span className="flex items-center text-muted-foreground gap-2">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span className="text-xs">Thinking…</span>
                    </span>
                  )}
                </div>
                {e.suggestions?.map((s, si) => {
                  const key = `${e.id}-${si}`;
                  const label = actionLabel(s);
                  return (
                    <div key={key} className="rounded-xl border border-border/30 bg-card/60 p-3 space-y-2">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <div className="h-6 w-6 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                          {suggestionIcon(s.kind)}
                        </div>
                        <span>{s.title}</span>
                        <Badge variant="secondary" className="ml-auto text-[9px] uppercase tracking-wider">
                          {s.kind.replace('_', ' ')}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground pl-8">{s.reason}</p>
                      {label && (
                        <div className="pl-8">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={applying === key}
                            onClick={() => applySuggestion(s, key)}
                            className="rounded-lg text-xs hover:border-primary/30 hover:text-primary"
                          >
                            {applying === key ? (
                              <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                            ) : (
                              <Sparkles className="h-3 w-3 mr-1" />
                            )}
                            {label}
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </div>
        ))}
      </div>

      {/* Input */}
      <div className="flex gap-2 items-end">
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
          placeholder="Ask the Co-Pilot about your trip…"
          className="min-h-[48px] max-h-32 rounded-xl bg-muted/30 border-border/40 focus:border-primary/40 focus:ring-primary/20 resize-none"
          disabled={streaming}
        />
        {streaming ? (
          <Button
            variant="outline"
            onClick={() => abortRef.current?.abort()}
            aria-label="Stop the Co-Pilot answer"
            className="rounded-xl h-12 w-12 shrink-0"
          >
            <Square className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            onClick={() => send(input)}
            disabled={!input.trim()}
            className="rounded-xl h-12 w-12 shrink-0 bg-gradient-to-r from-primary to-orange-400 text-white shadow-md hover:shadow-lg hover:shadow-primary/20"
          >
            <Send className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
};

export default CoPilotPanel;
