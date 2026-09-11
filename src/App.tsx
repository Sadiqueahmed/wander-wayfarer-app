import { useState, lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import { usePushSubscription } from "./hooks/usePushSubscription";
import SplashLoader from "./components/SplashLoader";
import ErrorBoundary from "./components/ErrorBoundary";
import DiagnosticsPanel from "./components/DiagnosticsPanel";
import RealtimeProvider from "./components/RealtimeProvider";

const PlanTrip = lazy(() => import("./pages/PlanTrip"));
const CommunityDetail = lazy(() => import("./pages/CommunityDetail"));
const AIPlanner = lazy(() => import("./pages/AIPlanner"));
const About = lazy(() => import("./pages/About"));
const Destinations = lazy(() => import("./pages/Destinations"));
const DestinationDetail = lazy(() => import("./pages/DestinationDetail"));
const Campendium = lazy(() => import("./pages/Campendium"));
const Northeast = lazy(() => import("./pages/Northeast"));
const Guides = lazy(() => import("./pages/Guides"));
const GuideDetail = lazy(() => import("./pages/GuideDetail"));
const WriteGuide = lazy(() => import("./pages/WriteGuide"));
const Community = lazy(() => import("./pages/Community"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Profile = lazy(() => import("./pages/Profile"));
const UserProfile = lazy(() => import("./pages/UserProfile"));
const Messages = lazy(() => import("./pages/Messages"));
const VendorDashboard = lazy(() => import("./pages/VendorDashboard"));
const Reputation = lazy(() => import("./pages/Reputation"));
const SavedPosts = lazy(() => import("./pages/SavedPosts"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AssistantWidget = lazy(() => import("./components/assistant/AssistantWidget"));

const RouteFallback = () => (
  <div className="min-h-screen w-full bg-background" aria-busy="true" aria-label="Loading" />
);

const queryClient = new QueryClient();

function PushSubscriptionManager() {
  usePushSubscription();
  return null;
}

const App = () => {
  const [showSplash, setShowSplash] = useState(() => {
    if (sessionStorage.getItem("tw_splash_shown")) return false;
    sessionStorage.setItem("tw_splash_shown", "1");
    return true;
  });

  return (
    <>
      {showSplash && <SplashLoader onComplete={() => setShowSplash(false)} />}
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <PushSubscriptionManager />
          <RealtimeProvider />
          <Toaster />
          <Sonner />
          <DiagnosticsPanel />
          <BrowserRouter>
            <a href="#main-content" className="skip-link">Skip to main content</a>
            <Suspense fallback={<RouteFallback />}>
              <ErrorBoundary>
              <main id="main-content" tabIndex={-1}>
              <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/plan" element={<PlanTrip />} />
              <Route path="/ai-planner" element={<AIPlanner />} />
              <Route path="/about" element={<About />} />
              <Route path="/destinations" element={<Destinations />} />
              <Route path="/destinations/:id" element={<DestinationDetail />} />
              <Route path="/campendium" element={<Campendium />} />
              <Route path="/northeast" element={<Northeast />} />
              <Route path="/guides" element={<Guides />} />
              <Route path="/guides/write" element={<WriteGuide />} />
              <Route path="/guides/:slug" element={<GuideDetail />} />
              <Route path="/community" element={<Community />} />
              <Route path="/community/:id" element={<CommunityDetail />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/user/:userId" element={<UserProfile />} />
              <Route path="/messages" element={<Messages />} />
              <Route path="/vendor-dashboard" element={<VendorDashboard />} />
              <Route path="/reputation" element={<Reputation />} />
              <Route path="/saved" element={<SavedPosts />} />
              
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
              </Routes>
              </main>
              <AssistantWidget />
              </ErrorBoundary>
            </Suspense>
          </BrowserRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </>
  );
};

export default App;
