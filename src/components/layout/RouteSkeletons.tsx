import { Skeleton } from "@/components/ui/skeleton";

export type RouteSkeletonVariant = "grid" | "detail" | "planner" | "form";

const LIST_ROOTS = ["explore", "stays", "stories", "community", "festivals", "cultures", "saved", "road", "permits"];
const FORM_PATHS = ["/auth", "/reset-password", "/stories/write", "/explore/add", "/road/help/add", "/host", "/me"];

/** Picks the loading shape that matches the page that is about to appear. */
export function routeSkeletonVariant(pathname: string): RouteSkeletonVariant {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/plan" || path.startsWith("/t/")) return "planner";
  if (FORM_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) return "form";
  const [root, second] = path.split("/").filter(Boolean);
  if (root && LIST_ROOTS.includes(root) && second) return "detail";
  return "grid";
}

const Top = () => <div className="h-16 lg:h-[4.5rem]" />;
const delay = (i: number) => ({ animationDelay: `${i * 80}ms` });

function GridSkeleton() {
  return (
    <div className="container mx-auto space-y-6 px-4 pt-10 sm:px-6 lg:px-8">
      <Skeleton className="h-10 w-2/3 max-w-xl rounded-2xl" />
      <Skeleton className="h-5 w-1/2 max-w-md" />
      <div className="flex gap-2 pt-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-9 w-20 rounded-full" style={delay(i)} />
        ))}
      </div>
      <div className="grid gap-6 pt-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="aspect-[4/3] w-full rounded-3xl" style={delay(i)} />
            <Skeleton className="h-5 w-3/4" style={delay(i)} />
            <Skeleton className="h-4 w-1/2" style={delay(i)} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="container mx-auto max-w-4xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="aspect-[16/9] w-full rounded-3xl" />
      <div className="space-y-3">
        <Skeleton className="h-9 w-3/4 rounded-2xl" />
        <div className="flex gap-2">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      </div>
      <div className="space-y-2.5 pt-2">
        {["w-full", "w-full", "w-11/12", "w-full", "w-4/5", "w-2/3"].map((w, i) => (
          <Skeleton key={i} className={`h-4 ${w}`} style={delay(i)} />
        ))}
      </div>
    </div>
  );
}

/** A person's page: avatar, name, tabs and a few cards. */
export function ProfileSkeleton() {
  return (
    <div className="container mx-auto max-w-5xl space-y-6 px-4 pt-20 sm:px-6 lg:pt-24 lg:px-8" aria-busy="true" aria-label="Loading profile">
      <div className="flex items-center gap-4">
        <Skeleton className="h-20 w-20 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2.5">
          <Skeleton className="h-7 w-1/2 max-w-xs rounded-2xl" />
          <Skeleton className="h-4 w-1/3 max-w-[12rem]" />
        </div>
      </div>
      <div className="flex gap-2 overflow-hidden">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-10 w-24 shrink-0 rounded-xl" style={delay(i)} />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-2xl" style={delay(i + 2)} />
        ))}
      </div>
    </div>
  );
}

function PlannerSkeleton() {
  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col gap-3 px-3 pt-3 lg:h-[calc(100vh-4.5rem)] lg:flex-row lg:gap-4 lg:px-4 lg:pt-4">
      <div className="order-2 space-y-3 lg:order-1 lg:w-[400px] lg:shrink-0">
        <div className="flex gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-10 flex-1 rounded-xl" style={delay(i)} />
          ))}
        </div>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-2xl" style={delay(i + 4)} />
        ))}
      </div>
      <Skeleton className="order-1 min-h-[40vh] flex-1 rounded-3xl lg:order-2" />
    </div>
  );
}

function FormSkeleton() {
  return (
    <div className="mx-auto w-full max-w-md space-y-5 px-4 pt-12">
      <Skeleton className="mx-auto h-9 w-2/3 rounded-2xl" />
      <Skeleton className="mx-auto h-4 w-1/2" />
      <div className="space-y-4 pt-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-24" style={delay(i)} />
            <Skeleton className="h-11 w-full rounded-xl" style={delay(i)} />
          </div>
        ))}
      </div>
      <Skeleton className="h-11 w-full rounded-xl" style={delay(3)} />
    </div>
  );
}

const BODIES: Record<RouteSkeletonVariant, () => JSX.Element> = {
  grid: GridSkeleton,
  detail: DetailSkeleton,
  planner: PlannerSkeleton,
  form: FormSkeleton,
};

/** A full-page skeleton shaped like the route that is loading. */
export function RouteSkeleton({ variant }: { variant: RouteSkeletonVariant }) {
  const Body = BODIES[variant];
  return (
    <div className="min-h-screen w-full bg-background" aria-busy="true" aria-label="Loading page">
      <Top />
      <Body />
    </div>
  );
}
