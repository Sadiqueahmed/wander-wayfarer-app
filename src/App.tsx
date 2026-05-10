import { useState } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import PlanTrip from "./pages/PlanTrip";
import CommunityDetail from "./pages/CommunityDetail";
import AIPlanner from "./pages/AIPlanner";
import About from "./pages/About";
import Destinations from "./pages/Destinations";
import DestinationDetail from "./pages/DestinationDetail";
import Campendium from "./pages/Campendium";
import Northeast from "./pages/Northeast";
import Guides from "./pages/Guides";
import GuideDetail from "./pages/GuideDetail";
import WriteGuide from "./pages/WriteGuide";
import Community from "./pages/Community";
import AuthPage from "./pages/AuthPage";
import ResetPassword from "./pages/ResetPassword";
import Profile from "./pages/Profile";
import UserProfile from "./pages/UserProfile";
import Messages from "./pages/Messages";
import VendorDashboard from "./pages/VendorDashboard";
import Reputation from "./pages/Reputation";
import { usePushSubscription } from "./hooks/usePushSubscription";
import SplashLoader from "./components/SplashLoader";

import NotFound from "./pages/NotFound";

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
          <Toaster />
          <Sonner />
          <BrowserRouter>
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
              
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </>
  );
};

export default App;
