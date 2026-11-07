import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Globe, Loader2, Lock } from "lucide-react";
import { z } from "zod";

const passwordSchema = z.string().min(6, "Password must be at least 6 characters").max(100);

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const ResetPassword = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [errors, setErrors] = useState<{ password?: string; confirmPassword?: string }>({});

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") {
        setReady(true);
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const nextErrors: typeof errors = {};
    try {
      passwordSchema.parse(password);
    } catch (error) {
      if (error instanceof z.ZodError) nextErrors.password = error.errors[0].message;
    }

    if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      toast({
        title: "Password updated",
        description: "You can now sign in with your new password.",
      });
      navigate("/auth");
    } catch (error: unknown) {
      toast({
        variant: "destructive",
        title: "Update failed",
        description: getErrorMessage(error, "Could not update your password."),
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
      <Header />
      <div className="container mx-auto px-4 py-16">
        <motion.div
          className="mx-auto max-w-md"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
        >
          <div className="mb-8 text-center">
            <div className="mb-4 flex items-center justify-center space-x-2">
              <Globe className="h-8 w-8" style={{ color: "hsl(var(--primary))" }} />
              <span
                className="text-2xl font-bold"
                style={{
                  fontFamily: "'DM Serif Display', serif",
                  background: "linear-gradient(135deg, hsl(var(--brand)), hsl(var(--brand)))",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                TripWeave
              </span>
            </div>
            <h1
              className="mb-2 text-2xl font-bold"
              style={{ fontFamily: "'DM Serif Display', serif", color: "hsl(var(--foreground))" }}
            >
              Reset Password
            </h1>
            <p style={{ color: "hsl(var(--muted-foreground))" }}>Choose a new password for your account</p>
          </div>

          <Card
            className="border-0 overflow-hidden"
            style={{
              background: "hsl(var(--card))",
              boxShadow: "0 1px 3px hsl(var(--espresso) / 0.08), 0 8px 32px hsl(var(--espresso) / 0.06)",
              borderRadius: "1rem",
            }}
          >
            <CardContent className="p-7">
              {!ready ? (
                <div className="space-y-4 text-center">
                  <p className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Open this page from the password reset link in your email.
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => navigate("/auth")}
                    className="w-full rounded-xl"
                    style={{ borderColor: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}
                  >
                    Back to login
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="space-y-2">
                    <Label
                      htmlFor="new-password"
                      className="text-sm font-semibold"
                      style={{ color: "hsl(var(--foreground))" }}
                    >
                      New password
                    </Label>
                    <div className="relative">
                      <Lock
                        className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                        style={{ color: "hsl(var(--muted-foreground))" }}
                      />
                      <Input
                        id="new-password"
                        type="password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setErrors((current) => ({ ...current, password: undefined }));
                        }}
                        className="pl-10 h-11 rounded-xl border-0"
                        style={{ background: "hsl(var(--card))", color: "hsl(var(--foreground))" }}
                        disabled={loading}
                      />
                    </div>
                    {errors.password && (
                      <p className="text-sm" style={{ color: "hsl(0, 72%, 51%)" }}>{errors.password}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="confirm-new-password"
                      className="text-sm font-semibold"
                      style={{ color: "hsl(var(--foreground))" }}
                    >
                      Confirm password
                    </Label>
                    <div className="relative">
                      <Lock
                        className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                        style={{ color: "hsl(var(--muted-foreground))" }}
                      />
                      <Input
                        id="confirm-new-password"
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          setErrors((current) => ({ ...current, confirmPassword: undefined }));
                        }}
                        className="pl-10 h-11 rounded-xl border-0"
                        style={{ background: "hsl(var(--card))", color: "hsl(var(--foreground))" }}
                        disabled={loading}
                      />
                    </div>
                    {errors.confirmPassword && (
                      <p className="text-sm" style={{ color: "hsl(0, 72%, 51%)" }}>{errors.confirmPassword}</p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-11 rounded-xl font-semibold border-0"
                    style={{
                      background: "linear-gradient(135deg, hsl(var(--espresso)), hsl(var(--espresso)))",
                      color: "hsl(var(--paper))",
                      boxShadow: "0 4px 14px hsl(var(--espresso) / 0.25)",
                    }}
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Updating...
                      </>
                    ) : "Update password"}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
      <Footer />
    </div>
  );
};

export default ResetPassword;