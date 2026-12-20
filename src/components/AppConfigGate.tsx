/**
 * RR1: applies the app config to the page. A paused feature's pages show
 * "Paused for now" with a way on; an Android build older than the server's
 * minimum gets "Update Ridgeloom" — except on Ride Mode, SOS and road help,
 * which work on any build and stay one tap away from the update screen.
 */
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { App as CapApp } from "@capacitor/app";
import { LifeBuoy, PauseCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppConfig } from "@/hooks/useAppConfig";
import { buildTooOld, FEATURE_LABEL, featureForPath, OPEN_ON_OLD_BUILD, parseBuild, PLAY_STORE_URL, type Feature } from "@/lib/appConfig";
import { isNative } from "@/lib/native/platform";

/** The installed Android build (versionCode), or null on the website / if unknown. */
function useInstalledBuild(): number | null {
  const q = useQuery({
    queryKey: ["installed-build"],
    queryFn: async () => parseBuild((await CapApp.getInfo()).build),
    enabled: isNative(),
    staleTime: Infinity,
    retry: false,
  });
  return q.data ?? null;
}

const Screen = ({ children, testId }: { children: ReactNode; testId: string }) => (
  <div className="flex min-h-[70svh] items-center justify-center px-6 py-16" data-testid={testId}>
    <div className="w-full max-w-sm text-center">{children}</div>
  </div>
);

const HelpLink = () => (
  <Link to="/road" className="mt-3 inline-flex min-h-11 items-center gap-2 px-2 text-sm font-medium text-primary underline-offset-4 hover:underline">
    <LifeBuoy className="h-4 w-4" aria-hidden="true" />
    Ride Mode, SOS and road help
  </Link>
);

export const FeaturePaused = ({ feature }: { feature: Feature }) => (
  <Screen testId="feature-paused">
    <PauseCircle className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden="true" />
    <h1 className="mt-4 font-display text-3xl text-foreground">{FEATURE_LABEL[feature]} is paused for now</h1>
    <p className="mt-2 text-sm text-muted-foreground">
      We switched it off for a short while to fix something. Nothing you saved is lost, and the rest of Ridgeloom works as usual.
    </p>
    <Button asChild className="mt-6 h-12 w-full text-base">
      <Link to="/">Back to Home</Link>
    </Button>
    <HelpLink />
  </Screen>
);

const UpdateRequired = ({ note }: { note: string | null }) => (
  <div className="fixed inset-0 z-[100] overflow-y-auto bg-background" role="dialog" aria-modal="true" aria-labelledby="update-title">
    <Screen testId="update-required">
      <RefreshCw className="mx-auto h-10 w-10 text-primary" aria-hidden="true" />
      <h1 id="update-title" className="mt-4 font-display text-3xl text-foreground">
        Update Ridgeloom
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This version is too old to work with Ridgeloom now. The update takes a minute, and your trips and offline maps stay on the phone.
      </p>
      {note && <p className="mt-3 text-sm text-foreground">{note}</p>}
      <Button asChild className="mt-6 h-12 w-full text-base">
        <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer">
          Update on Google Play
        </a>
      </Button>
      <HelpLink />
    </Screen>
  </div>
);

const AppConfigGate = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();
  const { config, fresh } = useAppConfig();
  const build = useInstalledBuild();
  const feature = featureForPath(pathname);

  const tooOld = isNative() && fresh && buildTooOld(build, config.minAndroidBuild) && !OPEN_ON_OLD_BUILD(pathname);

  return (
    <>
      {feature && config.paused.includes(feature) ? <FeaturePaused feature={feature} /> : children}
      {tooOld && <UpdateRequired note={config.updateNote} />}
    </>
  );
};

export default AppConfigGate;
