import { useState, lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Index from "./pages/Index";
import { usePushSubscription } from "./hooks/usePushSubscription";
import ErrorBoundary from "./components/ErrorBoundary";
import RealtimeProvider from "./components/RealtimeProvider";
import { MomentsProvider } from "./components/community/moments/MomentsProvider";
import { AuthProvider } from "./providers/AuthProvider";
import { ThemeProvider } from "./providers/ThemeProvider";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";
import { AdminRoute } from "./components/auth/AdminRoute";
import { AnimatedRoutes, HashScroller } from "./components/layout/PageTransition";
import RouteProgress from "./components/layout/RouteProgress";
import RouteAnalytics from "./components/telemetry/RouteAnalytics";
import OfflineBanner from "./components/OfflineBanner";
import NativePushBridge from "./components/NativePushBridge";
import AppUpdater from "./components/AppUpdater";
import AppConfigGate from "./components/AppConfigGate";
import { isNative } from "./lib/native/platform";
import AIPlannerRedirect from "./components/routing/AIPlannerRedirect";
import Redirect from "./components/routing/Redirect";
import NortheastRedirect from "./components/routing/NortheastRedirect";

const PlanTrip = lazy(() => import("./pages/PlanTrip"));
const TripPage = lazy(() => import("./pages/Trip"));
const SharedTrip = lazy(() => import("./pages/SharedTrip"));
const CommunityDetail = lazy(() => import("./pages/CommunityDetail"));
const CommunityPost = lazy(() => import("./pages/CommunityPost"));
const Notifications = lazy(() => import("./pages/Notifications"));
const About = lazy(() => import("./pages/About"));
const Feedback = lazy(() => import("./pages/Feedback"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const DeleteAccount = lazy(() => import("./pages/DeleteAccount"));
const Guidelines = lazy(() => import("./pages/Guidelines"));
const Explore = lazy(() => import("./pages/Explore"));
const Place = lazy(() => import("./pages/Place"));
const AddPlace = lazy(() => import("./pages/AddPlace"));
const RideMode = lazy(() => import("./pages/RideMode"));
const JoinRide = lazy(() => import("./pages/JoinRide"));
const WatchRide = lazy(() => import("./pages/WatchRide"));
const AddHelpPoint = lazy(() => import("./pages/AddHelpPoint"));
const Stays = lazy(() => import("./pages/Stays"));
const Rentals = lazy(() => import("./pages/Rentals"));
const Cafes = lazy(() => import("./pages/Cafes"));
const Host = lazy(() => import("./pages/Host"));
const HostListingEdit = lazy(() => import("./pages/HostListingEdit"));
const StayListing = lazy(() => import("./pages/StayListing"));
const Road = lazy(() => import("./pages/Road"));
const RideTool = lazy(() => import("./pages/RideTool"));
const OfflineTrips = lazy(() => import("./pages/OfflineTrips"));
const Permits = lazy(() => import("./pages/Permits"));
const Cultures = lazy(() => import("./pages/Cultures"));
const CulturePage = lazy(() => import("./pages/CulturePage"));
const Festivals = lazy(() => import("./pages/Festivals"));
const Festival = lazy(() => import("./pages/Festival"));
const NermRedirect = lazy(() => import("./pages/NermRedirect"));
const Convoy = lazy(() => import("./pages/Convoy"));
const StateGuide = lazy(() => import("./pages/StateGuide"));
const Stories = lazy(() => import("./pages/Stories"));
const Story = lazy(() => import("./pages/Story"));
const WriteStory = lazy(() => import("./pages/WriteStory"));
const Community = lazy(() => import("./pages/Community"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Profile = lazy(() => import("./pages/Profile"));
const UserProfile = lazy(() => import("./pages/UserProfile"));
const Messages = lazy(() => import("./pages/Messages"));
const SavedPosts = lazy(() => import("./pages/SavedPosts"));
const Admin = lazy(() => import("./pages/Admin"));
const NotFound = lazy(() => import("./pages/NotFound"));
// Dev-only: production builds leave the diagnostics drawer out entirely.
const DiagnosticsPanel = import.meta.env.DEV ? lazy(() => import("./components/DiagnosticsPanel")) : null;
const DesignKit = import.meta.env.DEV ? lazy(() => import("./pages/dev/DesignKit")) : null;
const AssistantWidget = lazy(() => import("./components/assistant/AssistantWidget"));
const MobileBottomNav = lazy(() => import("./components/navigation/MobileBottomNav"));
// App-only (P11.7): the back button, system bars and the first-launch welcome.
// Loaded only inside the Android app, so the website never downloads it.
const NativeAppShell = isNative() ? lazy(() => import("./components/navigation/NativeAppShell")) : null;
const Welcome = lazy(() => import("./pages/Welcome"));


function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        gcTime: 5 * 60 * 1000,
        retry: (failureCount, error) => {
          // Don't retry auth/permission errors.
          const status = (error as { status?: number })?.status;
          if (status === 401 || status === 403 || status === 404) return false;
          return failureCount < 2;
        },
        refetchOnWindowFocus: false,
      },
      mutations: { retry: 0 },
    },
  });
}

function PushSubscriptionManager() {
  usePushSubscription();
  return null;
}

const App = () => {
  // Stable for the lifetime of the app (survives re-renders and HMR).
  const [queryClient] = useState(createQueryClient);

  return (
    <>
      <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
        <TooltipProvider>
          <PushSubscriptionManager />
          <RealtimeProvider />
          <Toaster />
          <Sonner />
          {DiagnosticsPanel && (
            <Suspense fallback={null}>
              <DiagnosticsPanel />
            </Suspense>
          )}
          <BrowserRouter>
            <a href="#main-content" className="skip-link">Skip to main content</a>
            <RouteProgress />
            <RouteAnalytics />
            <NativePushBridge />
            <AppUpdater />
            {NativeAppShell && (
              <Suspense fallback={null}>
                <NativeAppShell />
              </Suspense>
            )}
            <OfflineBanner />
            <HashScroller />
            <MomentsProvider>
            <ErrorBoundary>
              <main id="main-content" tabIndex={-1} className="relative min-h-screen">
              <AppConfigGate>
              <AnimatedRoutes>
              {(location) => (
              <Routes location={location}>
              <Route path="/" element={<Index />} />
              <Route path="/plan" element={<PlanTrip />} />
              <Route path="/trips/:id" element={<ProtectedRoute><TripPage /></ProtectedRoute>} />
              <Route path="/t/:slug" element={<SharedTrip />} />
              {/* Retired pages: keep old links working. */}
              <Route path="/ai-planner" element={<AIPlannerRedirect />} />
              <Route path="/about" element={<About />} />
              <Route path="/feedback" element={<Feedback />} />
              <Route path="/welcome" element={<Welcome />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/delete-account" element={<DeleteAccount />} />
              <Route path="/guidelines" element={<Guidelines />} />
              <Route path="/cookies" element={<Navigate to="/privacy#cookies" replace />} />
              <Route path="/explore" element={<Explore />} />
              <Route path="/explore/add" element={<ProtectedRoute><AddPlace /></ProtectedRoute>} />
              <Route path="/explore/state/:slug" element={<StateGuide />} />
              <Route path="/explore/:slug" element={<Place />} />
              <Route path="/destinations" element={<Redirect to="/explore" />} />
              <Route path="/destinations/:id" element={<Redirect to="/explore/:id" />} />
              <Route path="/road" element={<Road />} />
              <Route path="/road/help/add" element={<ProtectedRoute><AddHelpPoint /></ProtectedRoute>} />
              <Route path="/road/ride" element={<RideMode />} />
              <Route path="/road/:tool" element={<RideTool />} />
              <Route path="/ride/join/:code" element={<ProtectedRoute><JoinRide /></ProtectedRoute>} />
              <Route path="/watch/:token" element={<WatchRide />} />
              <Route path="/campendium" element={<Navigate to="/stays" replace />} />
              <Route path="/stays" element={<Stays />} />
              <Route path="/rentals" element={<Rentals />} />
              <Route path="/cafes" element={<Cafes />} />
              <Route path="/stays/:slug" element={<StayListing />} />
              <Route path="/offline" element={<OfflineTrips />} />
              <Route path="/northeast" element={<NortheastRedirect />} />
              <Route path="/permits" element={<Permits />} />
              <Route path="/cultures" element={<Cultures />} />
              <Route path="/cultures/:slug" element={<CulturePage />} />
              <Route path="/festivals" element={<Festivals />} />
              <Route path="/festivals/:slug" element={<Festival />} />
              <Route path="/nerm" element={<NermRedirect />} />
              <Route path="/convoys/:id" element={<Convoy />} />
              <Route path="/stories" element={<Stories />} />
              <Route path="/stories/write" element={<ProtectedRoute><WriteStory /></ProtectedRoute>} />
              <Route path="/stories/:slug" element={<Story />} />
              <Route path="/guides" element={<Redirect to="/stories" />} />
              <Route path="/guides/write" element={<Redirect to="/stories/write" />} />
              <Route path="/guides/:slug" element={<Redirect to="/stories/:slug" />} />
              <Route path="/community" element={<Community />} />
              <Route path="/community/post/:id" element={<CommunityPost />} />
              {/* Old or guessed link to the clubs list (R1.61d). */}
              <Route path="/community/clubs" element={<Navigate to="/community?tab=clubs" replace />} />
              <Route path="/community/:id" element={<CommunityDetail />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/me" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
              <Route path="/me/:tab" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
              <Route path="/profile" element={<Redirect to="/me" />} />
              <Route path="/user/:userId" element={<UserProfile />} />
              <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
              <Route path="/host" element={<ProtectedRoute><Host /></ProtectedRoute>} />
              <Route path="/host/listings/:id" element={<ProtectedRoute><HostListingEdit /></ProtectedRoute>} />
              {/* The vendor dashboard was retired in P5.3; hosts use /host (P5.4). */}
              <Route path="/vendor-dashboard" element={<Navigate to="/host" replace />} />
              <Route path="/reputation" element={<Navigate to="/community" replace />} />
              <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
              <Route path="/saved" element={<ProtectedRoute><SavedPosts /></ProtectedRoute>} />
              <Route path="/admin" element={<AdminRoute><Admin /></AdminRoute>} />
              
              {DesignKit && <Route path="/dev/kit" element={<DesignKit />} />}
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
              </Routes>
              )}
              </AnimatedRoutes>
              </AppConfigGate>
              </main>
              <Suspense fallback={null}>
                <AssistantWidget />
                <MobileBottomNav />
              </Suspense>
            </ErrorBoundary>
            </MomentsProvider>
          </BrowserRouter>
        </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
      </ThemeProvider>
    </>
  );
};

export default App;
