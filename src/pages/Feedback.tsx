/**
 * /feedback (M1 beta prep): tell us what's broken, an idea, or info that's wrong.
 * Signed in: saved to `feedback` with the page, website/app, build and screen
 * width, and read by admins in /admin. Signed out: the same message opens as an
 * email, so strangers can't fill the table.
 * ?from=<path> names the page the rider came from.
 */
import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Mail } from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { PageHeader } from "@/components/design";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { isNative } from "@/lib/native/platform";
import { FEEDBACK_KINDS, FEEDBACK_MAX, feedbackContext, feedbackMailto, type FeedbackKind } from "@/lib/feedback";
import { cn } from "@/lib/utils";

const Feedback = () => {
  const [params] = useSearchParams();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [kind, setKind] = useState<FeedbackKind>("bug");
  const [message, setMessage] = useState("");
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const ctx = useMemo(
    () =>
      feedbackContext({
        from: params.get("from"),
        native: isNative(),
        release: __APP_RELEASE__,
        width: typeof window !== "undefined" ? window.innerWidth : undefined,
      }),
    [params],
  );
  const hint = FEEDBACK_KINDS.find((k) => k.value === kind)?.hint ?? "";
  const empty = !message.trim();
  const backTo = ctx.page ?? "/";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (empty) return;
    if (!user) {
      window.location.href = feedbackMailto(kind, message, ctx);
      return;
    }
    setSending(true);
    const { error } = await supabase.from("feedback").insert({ kind, message: message.trim(), ...ctx });
    setSending(false);
    if (error) {
      toast.error(error.code === "P0001" ? error.message : "Couldn't send it. Check your connection and try again.");
      return;
    }
    setSent(true);
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Send feedback — Ridgeloom" description="Tell the Ridgeloom team what's broken, what's wrong, or what would help on your rides." />
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <PageHeader
          back={{ to: backTo, label: "Back" }}
          eyebrow="Beta feedback"
          title="Tell us how it went"
          description="Ridgeloom is new, and riders shape it. Every message is read by the team."
        />

        <div className="mx-auto w-full max-w-xl px-4 pb-16 sm:px-6">
          {sent ? (
            <div className="rounded-2xl border bg-card p-6 text-center" role="status">
              <CheckCircle2 className="mx-auto h-10 w-10 text-safe" aria-hidden="true" />
              <h2 className="mt-3 font-display text-2xl text-foreground">Thank you</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                We've got it. If we need more detail we'll message you here on Ridgeloom.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Button onClick={() => navigate(backTo)}>Back to where you were</Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSent(false);
                    setMessage("");
                    setTried(false);
                  }}
                >
                  Send more
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-6">
              <div className="space-y-2">
                <p id="kind-label" className="text-sm font-medium text-foreground">
                  What is it about?
                </p>
                <div role="radiogroup" aria-labelledby="kind-label" className="grid grid-cols-2 gap-2">
                  {FEEDBACK_KINDS.map((k) => {
                    const active = kind === k.value;
                    return (
                      <button
                        key={k.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setKind(k.value)}
                        className={cn(
                          "min-h-11 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-colors",
                          active ? "border-primary bg-primary/10 text-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {k.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="feedback-message">Your message</Label>
                <Textarea
                  id="feedback-message"
                  rows={6}
                  maxLength={FEEDBACK_MAX}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={hint}
                  aria-invalid={tried && empty}
                  aria-describedby={tried && empty ? "feedback-error" : "feedback-note"}
                />
                <div className="flex justify-between gap-3 text-xs text-muted-foreground">
                  {tried && empty ? (
                    <p id="feedback-error" className="text-destructive">
                      Write a few words first.
                    </p>
                  ) : (
                    <p id="feedback-note">
                      We also send the page{ctx.page ? ` (${ctx.page})` : ""}, whether you're on the {ctx.platform === "android" ? "app" : "website"} and your
                      screen size. Never your location.
                    </p>
                  )}
                  <span className="shrink-0 tabular-nums">
                    {message.trim().length}/{FEEDBACK_MAX}
                  </span>
                </div>
              </div>

              {!loading && !user && (
                <p className="flex items-start gap-2 rounded-xl border bg-card p-3 text-sm text-muted-foreground">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    You're signed out, so this opens as an email from you.{" "}
                    <Link to={`/auth?redirect=${encodeURIComponent(pathname + search)}`} className="font-medium text-primary underline">
                      Sign in
                    </Link>{" "}
                    to send it here instead.
                  </span>
                </p>
              )}

              <Button type="submit" className="w-full" disabled={sending || loading}>
                {sending ? "Sending…" : user || loading ? "Send feedback" : "Open as email"}
              </Button>
            </form>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Feedback;
