import React, { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between gap-2">
          <span className="flex items-center">
            <Bot className="h-5 w-5 mr-2 text-primary" />
            Trip Co-Pilot
          </span>
          {entries.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setEntries([])} disabled={streaming}>
              <Trash2 className="h-4 w-4 mr-1" /> Clear
            </Button>
          )}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Ask anything about this route — pacing, permits, fuel gaps, stays, weather risk. It already knows your
          stops, dates, budget and vehicle.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {!hasRoute && (
          <div className="p-3 bg-muted rounded-lg text-sm text-muted-foreground">
            Add your start and end locations first so the Co-Pilot can reason about the real route.
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((q) => (
            <Button
              key={q}
              variant="outline"
              size="sm"
              disabled={streaming}
              onClick={() => send(PROMPT_TEXT[q] || q)}
            >
              <Sparkles className="h-3 w-3 mr-1" />
              {q}
            </Button>
          ))}
        </div>

        <div
          ref={scrollRef}
          className="max-h-[420px] overflow-y-auto space-y-3 rounded-lg border bg-muted/30 p-3"
        >
          {entries.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-6">
              Try: “Is 4 days enough for Guwahati → Tawang?” or “Where should I break the ride?”
            </p>
          )}

          {entries.map((e) => (
            <div key={e.id} className={e.role === 'user' ? 'flex justify-end' : 'space-y-2'}>
              {e.role === 'user' ? (
                <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary text-primary-foreground px-3 py-2 text-sm whitespace-pre-wrap">
                  {e.content}
                </div>
              ) : (
                <>
                  <div className="max-w-[95%] rounded-2xl rounded-bl-sm bg-card border px-3 py-2 text-sm whitespace-pre-wrap">
                    {e.content || (
                      <span className="flex items-center text-muted-foreground">
                        <Loader2 className="h-3 w-3 mr-2 animate-spin" /> Thinking…
                      </span>
                    )}
                  </div>
                  {e.suggestions?.map((s, si) => {
                    const key = `${e.id}-${si}`;
                    const label = actionLabel(s);
                    return (
                      <div key={key} className="rounded-lg border bg-card p-3 space-y-1.5">
                        <div className="flex items-center gap-2 text-sm font-medium">
                          {suggestionIcon(s.kind)}
                          <span>{s.title}</span>
                          <Badge variant="secondary" className="ml-auto text-[10px] uppercase">
                            {s.kind.replace('_', ' ')}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{s.reason}</p>
                        {label && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={applying === key}
                            onClick={() => applySuggestion(s, key)}
                          >
                            {applying === key ? (
                              <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                            ) : (
                              <Sparkles className="h-3 w-3 mr-1" />
                            )}
                            {label}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          ))}
        </div>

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
            className="min-h-[44px] max-h-32"
            disabled={streaming}
          />
          {streaming ? (
            <Button variant="outline" onClick={() => abortRef.current?.abort()}>
              <Square className="h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={() => send(input)} disabled={!input.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default CoPilotPanel;
