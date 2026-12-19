/**
 * Road conditions (P7.2), on /road and in the planner's trip tools.
 *
 * Most trustworthy first: live rider reports (riders confirm or clear them),
 * then official notices with their source and when they were checked, then
 * what the main highways are typically like. Nothing here claims a road is
 * clear unless a rider said so.
 */
import { useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertOctagon,
  AlertTriangle,
  Bike,
  CheckCircle2,
  Clock,
  ExternalLink,
  Landmark,
  Navigation,
  Radio,
  ThumbsUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/design";
import SeasonalOutlookTab from "@/components/northeast/roadwatch/SeasonalOutlookTab";
import { MAJOR_HIGHWAYS } from "@/components/northeast/roadwatch/constants";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import {
  useHighwayDriveTimes,
  useLiveRoadReports,
  useMyRoadVotes,
  useOfficialNotices,
  useRoadVote,
} from "@/hooks/useRoadConditions";
import { confirmationText, reportType, sortLive, timeAgo, type ReportTone, type RoadReport, type RoadVote } from "@/lib/roadReports";
import { mapsLink } from "@/lib/sos";
import { cn } from "@/lib/utils";

const TONE: Record<ReportTone, { icon: typeof AlertTriangle; text: string; border: string }> = {
  danger: { icon: AlertOctagon, text: "text-danger", border: "border-danger/30" },
  warning: { icon: AlertTriangle, text: "text-travel-warning", border: "border-travel-warning/30" },
  info: { icon: CheckCircle2, text: "text-safe", border: "border-safe/30" },
};

const SubHeading = ({ icon: Icon, title, note }: { icon: typeof Radio; title: string; note?: string }) => (
  <div className="mb-3">
    <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
      <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
      {title}
    </h3>
    {note && <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>}
  </div>
);

/* ─── rider reports ─── */

interface ReportCardProps {
  report: RoadReport;
  me?: string;
  myVote?: RoadVote;
  onVote: (vote: RoadVote) => void;
  voting: boolean;
  signInHref: string;
}

const ReportCard = ({ report, me, myVote, onVote, voting, signInHref }: ReportCardProps) => {
  const type = reportType(report.report_type);
  const tone = TONE[type.tone];
  const Icon = tone.icon;
  const confirmed = confirmationText(report);
  const mine = me === report.user_id;

  return (
    <li className={cn("rounded-2xl border bg-card p-4", tone.border)}>
      <div className="flex items-start gap-3">
        <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", tone.text)} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground">
            {type.label}
            <span className="font-normal text-muted-foreground"> · {report.route_name}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            {report.location} · reported {timeAgo(report.created_at)}
            {mine && " by you"}
          </p>
          {report.description && <p className="mt-2 text-sm text-foreground">{report.description}</p>}
          {confirmed && <p className="mt-1.5 text-sm font-medium text-muted-foreground">{confirmed}</p>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {report.lat != null && report.lng != null && (
          <Button asChild variant="outline" size="sm" className="h-11">
            <a href={mapsLink(report.lat, report.lng)} target="_blank" rel="noreferrer">
              <Navigation className="h-4 w-4" aria-hidden="true" />
              Map
            </a>
          </Button>
        )}
        {me ? (
          <>
            <Button
              variant={myVote === "still_there" ? "default" : "outline"}
              size="sm"
              className="h-11"
              aria-pressed={myVote === "still_there"}
              disabled={voting}
              onClick={() => onVote("still_there")}
            >
              <ThumbsUp className="h-4 w-4" aria-hidden="true" />
              Still there
            </Button>
            <Button
              variant={myVote === "cleared" ? "default" : "outline"}
              size="sm"
              className="h-11"
              aria-pressed={myVote === "cleared"}
              disabled={voting}
              onClick={() => onVote("cleared")}
              title={mine ? "Your report will be taken down" : "Two riders saying cleared takes it down"}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {mine ? "It's cleared, take it down" : "Cleared"}
            </Button>
          </>
        ) : (
          <Link to={signInHref} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
            Sign in to confirm or clear
          </Link>
        )}
      </div>
    </li>
  );
};

const RiderReports = ({ compact }: { compact?: boolean }) => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { toast } = useToast();
  const reports = useLiveRoadReports();
  const votes = useMyRoadVotes(user?.id);
  const vote = useRoadVote(user?.id);
  const live = useMemo(() => sortLive(reports.data ?? []), [reports.data]);
  const signInHref = `/auth?redirect=${encodeURIComponent(`${pathname}#conditions`)}`;

  const handleVote = (report: RoadReport, choice: RoadVote) => {
    const current = votes.data?.[report.id];
    vote.mutate(
      { reportId: report.id, vote: choice, current },
      {
        onSuccess: () => {
          if (current === choice) return;
          toast({
            title: choice === "still_there" ? "Thanks for confirming" : "Thanks, noted as cleared",
            description:
              choice === "still_there"
                ? "The report stays up longer so riders behind you see it."
                : report.user_id === user?.id
                  ? "Your report has been taken down."
                  : "When two riders say it's cleared, the report comes down.",
          });
        },
        onError: () =>
          toast({ title: "Couldn't save that", description: "The report may have just expired. Refresh and try again.", variant: "destructive" }),
      },
    );
  };

  return (
    <div>
      <SubHeading icon={Radio} title="Reported by riders" note="Live. Reports come down when they expire or riders clear them." />
      {reports.isLoading ? (
        <Skeleton className="h-28 w-full rounded-2xl" />
      ) : reports.isError ? (
        <p className="text-sm text-muted-foreground">Couldn't load rider reports. Check your connection and refresh.</p>
      ) : live.length === 0 ? (
        <EmptyState
          compact
          icon={Radio}
          title="No live reports right now"
          description="No rider has reported a problem recently. That doesn't mean every road is clear, so check official notices and typical conditions too."
        />
      ) : (
        <ul className={cn("grid gap-3", !compact && "md:grid-cols-2")}>
          {live.map((r) => (
            <ReportCard
              key={r.id}
              report={r}
              me={user?.id}
              myVote={votes.data?.[r.id]}
              onVote={(choice) => handleVote(r, choice)}
              voting={vote.isPending}
              signInHref={signInHref}
            />
          ))}
        </ul>
      )}
    </div>
  );
};

/* ─── official notices ─── */

const OfficialNotices = () => {
  const notices = useOfficialNotices();
  const list = notices.data?.notices ?? [];

  return (
    <div>
      <SubHeading icon={Landmark} title="Official notices" note="From BRO and NHAI notices found online, summarised by AI." />
      {notices.isLoading ? (
        <Skeleton className="h-20 w-full rounded-2xl" />
      ) : notices.isError ? (
        <p className="text-sm text-muted-foreground">Official notices aren't available right now.</p>
      ) : list.length === 0 ? (
        <p className="text-sm text-muted-foreground">No recent official notices for Northeast roads.</p>
      ) : (
        <>
          <ul className="space-y-2">
            {list.map((n) => (
              <li key={n.id} className="rounded-xl border border-border bg-card p-3">
                <p className="text-sm font-semibold text-foreground">
                  {n.name}
                  {n.location && <span className="font-normal text-muted-foreground"> · {n.location}</span>}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">{n.statusText}</p>
                {n.source && (
                  <p className="mt-1 text-sm">
                    {n.sourceUrl ? (
                      <a
                        href={n.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                      >
                        {n.source}
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-muted-foreground">{n.source}</span>
                    )}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-muted-foreground">
            {notices.data?.checkedAt && <>Checked {timeAgo(notices.data.checkedAt)}. </>}
            A notice can be old or summarised wrongly. Open the source before you change plans.
          </p>
        </>
      )}
    </div>
  );
};

/* ─── typical conditions ─── */

const TypicalConditions = ({ compact }: { compact?: boolean }) => {
  const driveTimes = useHighwayDriveTimes(false);
  const asked = driveTimes.isFetching || driveTimes.isFetched;

  return (
    <div>
      <SubHeading icon={Clock} title="Typical conditions" note="What the main highways are usually like. This is not today's status." />
      <ul className={cn("grid gap-3", !compact && "md:grid-cols-2")}>
        {MAJOR_HIGHWAYS.map((hw) => {
          const now = driveTimes.data?.[hw.id];
          return (
            <li key={hw.id} className="rounded-xl border border-border bg-card p-3">
              <p className="text-sm font-semibold text-foreground">{hw.name}</p>
              <p className="text-sm text-muted-foreground">
                {hw.from} → {hw.to}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{hw.typical}</p>
              <p className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-primary">
                <Bike className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {hw.recommendation}
              </p>
              {now && (
                <p className="mt-1.5 text-sm text-foreground">
                  Drive time now: about {now.trafficDuration}
                  {now.distance && ` · ${now.distance}`}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        {!driveTimes.data && (
          <Button variant="ghost" size="sm" className="h-11 px-2" onClick={() => driveTimes.refetch()} disabled={driveTimes.isFetching}>
            <Clock className="h-4 w-4" aria-hidden="true" />
            {driveTimes.isFetching ? "Checking drive times…" : "Check drive times now"}
          </Button>
        )}
        {asked && !driveTimes.isFetching && (
          <p className="text-sm text-muted-foreground">
            {driveTimes.isError ? "Couldn't get drive times. Try again later." : "Drive times from Mapbox. They don't know about landslides or closures."}
          </p>
        )}
      </div>

      <div className="mt-6">
        <SeasonalOutlookTab />
      </div>
    </div>
  );
};

export type RoadConditionsPart = "riders" | "official" | "highways";

interface RoadConditionsProps {
  /** Single column, for narrow places like the planner's trip tools. */
  compact?: boolean;
  /** Only this part (the app's Road conditions screen switches between them, R1.59b). */
  only?: RoadConditionsPart;
}

const RoadConditions = ({ compact, only }: RoadConditionsProps) => {
  if (only === "riders") return <RiderReports compact />;
  if (only === "official") return <OfficialNotices />;
  if (only === "highways") return <TypicalConditions compact />;
  return (
    <div className={compact ? "space-y-8" : "space-y-12"}>
      <RiderReports compact={compact} />
      <OfficialNotices />
      <TypicalConditions compact={compact} />
    </div>
  );
};

export default RoadConditions;
