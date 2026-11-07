import { useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { motion } from "framer-motion";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "hsl(var(--background))" }}>
      <motion.div
        className="text-center px-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
      >
        <motion.div
          className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6"
          style={{
            background: "linear-gradient(135deg, hsla(38, 85%, 52%, 0.12), hsla(25, 80%, 48%, 0.08))",
          }}
          animate={{ rotate: [0, 15, -15, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        >
          <Compass className="h-10 w-10" style={{ color: "hsl(38, 75%, 48%)" }} />
        </motion.div>
        <h1
          className="text-6xl font-bold mb-3"
          style={{
            fontFamily: "'DM Serif Display', serif",
            background: "linear-gradient(135deg, hsl(35, 90%, 60%), hsl(20, 85%, 50%))",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          404
        </h1>
        <p className="text-xl mb-2 font-medium" style={{ color: "hsl(35, 25%, 25%)" }}>
          Trail not found
        </p>
        <p className="text-sm mb-8 max-w-sm mx-auto" style={{ color: "hsl(35, 15%, 55%)" }}>
          Looks like this path doesn't exist. Let's get you back on track.
        </p>
        <Button
          onClick={() => navigate("/")}
          className="h-11 px-6 rounded-xl font-semibold border-0"
          style={{
            background: "linear-gradient(135deg, hsl(30, 50%, 18%), hsl(25, 55%, 14%))",
            color: "hsl(var(--paper))",
            boxShadow: "0 4px 14px hsla(30, 50%, 18%, 0.25)",
          }}
        >
          Return to Home
        </Button>
      </motion.div>
    </div>
  );
};

export default NotFound;
