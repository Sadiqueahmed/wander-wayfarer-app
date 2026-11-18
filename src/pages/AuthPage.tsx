import { isNative, publicOrigin } from "@/lib/native/platform";
import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { 
  User, 
  Mail, 
  Lock, 
  Chrome,
  Facebook,
  Loader2
} from "lucide-react";
import BrandMark from "@/components/brand/BrandMark";
import { track } from "@/lib/telemetry/analytics";

// Validation schemas
const emailSchema = z.string().email("Please enter a valid email address").max(255);
const passwordSchema = z.string()
  .min(8, "Password must be at least 8 characters")
  .max(100)
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/, "Password must contain at least one special character");
const nameSchema = z.string().min(2, "Name must be at least 2 characters").max(100);

const AuthPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [errors, setErrors] = useState<{ email?: string; password?: string; name?: string; confirmPassword?: string }>({});
  
  const [loginForm, setLoginForm] = useState({
    email: "",
    password: ""
  });

  const [signupForm, setSignupForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: ""
  });

  // Redirect signed-in users (profile creation is handled by AuthProvider).
  useEffect(() => {
    if (authLoading || !isAuthenticated) return;
    const raw = searchParams.get('redirect');
    // Only allow same-origin relative paths to prevent open redirects.
    const target = raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';
    navigate(target, { replace: true });
  }, [authLoading, isAuthenticated, navigate, searchParams]);

  const validateLogin = () => {
    const newErrors: typeof errors = {};
    
    try {
      emailSchema.parse(loginForm.email);
    } catch (error) {
      if (error instanceof z.ZodError) newErrors.email = error.errors[0].message;
    }

    try {
      passwordSchema.parse(loginForm.password);
    } catch (error) {
      if (error instanceof z.ZodError) newErrors.password = error.errors[0].message;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateLogin()) return;

    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginForm.email.trim(),
        password: loginForm.password,
      });

      if (error) {
        toast({
          variant: "destructive",
          title: "Sign-in failed",
          description: error.message || "Invalid email or password. Please try again.",
        });
        return;
      }

      toast({
        title: "Welcome back!",
        description: "You're signed in.",
      });
      // Navigation handled by the auth redirect effect above.
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Sign-in failed",
        description: error.message || "An unexpected error occurred.",
      });
    } finally {
      setLoading(false);
    }
  };

  const validateSignup = () => {
    const newErrors: typeof errors = {};
    
    try {
      nameSchema.parse(signupForm.name);
    } catch (error) {
      if (error instanceof z.ZodError) newErrors.name = error.errors[0].message;
    }

    try {
      emailSchema.parse(signupForm.email);
    } catch (error) {
      if (error instanceof z.ZodError) newErrors.email = error.errors[0].message;
    }

    try {
      passwordSchema.parse(signupForm.password);
    } catch (error) {
      if (error instanceof z.ZodError) newErrors.password = error.errors[0].message;
    }

    if (signupForm.password !== signupForm.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateSignup()) return;

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: signupForm.email.trim(),
        password: signupForm.password,
        options: {
          emailRedirectTo: `${publicOrigin()}/`,
          data: {
            full_name: signupForm.name.trim(),
          }
        }
      });

      if (error) {
        toast({
          variant: "destructive",
          title: "Couldn't create your account",
          description: error.message || "Could not create account. Please try again.",
        });
        return;
      }

      track("signup");

      // Auto-create profile row if user was created successfully
      if (data.user) {
        const { error: profileError } = await supabase
          .from('profiles')
          .upsert({
            user_id: data.user.id,
            full_name: signupForm.name.trim(),
          }, { onConflict: 'user_id' });

        if (profileError) {
          console.warn('[Ridgeloom] Could not auto-create profile:', profileError.message);
        }
      }

      toast({
        title: "Account created",
        description: "Please check your email to confirm your account, then sign in here.",
      });
      
      // Clear the form and move to Sign in with the email filled in.
      setLoginForm({ email: signupForm.email.trim(), password: "" });
      setSignupForm({ name: "", email: "", password: "", confirmPassword: "" });
      setErrors({});
      setTab("login");
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Couldn't create your account",
        description: error.message || "Could not create account. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    try {
      const redirectPath = searchParams.get('redirect') || '/';
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${publicOrigin()}${redirectPath}`,
        }
      });

      if (error) throw error;
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Authentication failed",
        description: error.message || "Could not authenticate with Google.",
      });
    }
  };

  const handleFacebookAuth = async () => {
    try {
      const redirectPath = searchParams.get('redirect') || '/';
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'facebook',
        options: {
          redirectTo: `${publicOrigin()}${redirectPath}`,
        }
      });

      if (error) throw error;
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Authentication failed",
        description: error.message || "Could not authenticate with Facebook.",
      });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="relative overflow-hidden">
        {/* Aurora background */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute inset-0 bg-background opacity-60" />
          <div className="planner-hero-grain" />
        </div>

        <div className="container mx-auto px-4 py-16 sm:py-20 lg:py-24 relative z-10">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center max-w-6xl mx-auto">
            {/* Left — Editorial Branding */}
            <div className="hidden lg:flex flex-col space-y-8">
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="h-px w-12 bg-primary/50" />
                  <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">Northeast India</span>
                </div>
                <h1 className="text-4xl xl:text-5xl font-display font-bold tracking-tight text-foreground leading-[1.15]">
                  Eight states most people
                  <br />
                  never <em className="text-primary font-display italic">think</em> to visit.
                </h1>
                <p className="text-lg text-muted-foreground max-w-md leading-relaxed">
                  A riding companion for the Northeast: plan the route, find a homestay, check your permits, and ride with your group.
                </p>
              </div>

              {/* Feature highlights */}
              <div className="space-y-4">
                {[
                  { num: '01', title: 'Plan the ride', desc: 'Routes with hill-road riding times, fuel and stops, and stays along the way.' },
                  { num: '02', title: 'Know your permits', desc: 'Which permits your trip needs, with links to the official portals to apply.' },
                  { num: '03', title: 'Ride together', desc: 'Share your ride live, and send SOS to your group and riders nearby.' },
                ].map((feature) => (
                  <div key={feature.num} className="flex items-start gap-4 group">
                    <span className="text-xs font-mono font-semibold text-primary/60 mt-1 tabular-nums">{feature.num}</span>
                    <div>
                      <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">{feature.title}</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{feature.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right — Auth Card */}
            <div className="max-w-md mx-auto w-full lg:mx-0 lg:ml-auto">
              {/* Mobile logo */}
              <div className="text-center mb-8 lg:hidden">
                <div className="mb-4 flex items-center justify-center gap-2" aria-hidden="true">
                  <BrandMark className="h-10" />
                  <span className="font-brand text-[1.6rem] text-foreground">ridgeloom</span>
                </div>
                <h1 className="text-2xl font-bold font-display mb-2">Welcome back</h1>
                <p className="text-muted-foreground">
                  Sign in to save your trips, ride with your group and send SOS.
                </p>
              </div>

              {/* Desktop heading above card */}
              <div className="hidden lg:block mb-6">
                <h2 className="text-2xl font-bold font-display tracking-tight">Welcome back</h2>
                <p className="text-sm text-muted-foreground mt-1">Sign in to save your trips, ride with your group and send SOS.</p>
              </div>

              <Card className="premium-card shadow-lg">
                <CardContent className="p-6 sm:p-8">
                  <Tabs value={tab} onValueChange={(v) => setTab(v as "login" | "signup")} className="w-full">
                    <TabsList className="grid w-full grid-cols-2 mb-6 h-11 rounded-xl bg-muted/50 p-1">
                      <TabsTrigger value="login" className="rounded-lg data-[state=active]:shadow-md data-[state=active]:bg-background font-medium transition-all">Sign in</TabsTrigger>
                      <TabsTrigger value="signup" className="rounded-lg data-[state=active]:shadow-md data-[state=active]:bg-background font-medium transition-all">Create account</TabsTrigger>
                    </TabsList>

                    <TabsContent value="login" className="space-y-4">
                      <form onSubmit={handleLogin} className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="login-email" className="text-sm font-medium">Email</Label>
                          <div className="relative">
                            <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                              id="login-email"
                              type="email"
                              placeholder="you@example.com"
                              value={loginForm.email}
                              onChange={(e) => {
                                setLoginForm({...loginForm, email: e.target.value});
                                setErrors({...errors, email: undefined});
                              }}
                              className="pl-10 h-11 rounded-xl border-border/60 focus:border-primary/40 focus:ring-primary/20 transition-all"
                              disabled={loading}
                            />
                          </div>
                          {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="login-password" className="text-sm font-medium">Password</Label>
                          <div className="relative">
                            <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                              id="login-password"
                              type="password"
                              placeholder="Enter your password"
                              value={loginForm.password}
                              onChange={(e) => {
                                setLoginForm({...loginForm, password: e.target.value});
                                setErrors({...errors, password: undefined});
                              }}
                              className="pl-10 h-11 rounded-xl border-border/60 focus:border-primary/40 focus:ring-primary/20 transition-all"
                              disabled={loading}
                            />
                          </div>
                          {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
                        </div>

                        <Button type="submit" className="w-full h-11 rounded-xl btn-shimmer bg-gradient-to-r from-primary to-primary/90 hover:shadow-glow text-white border-0 font-medium transition-all" disabled={loading}>
                          {loading ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Signing in...
                            </>
                          ) : "Sign in"}
                        </Button>
                      </form>

                      {/* Google blocks sign-in inside app WebViews; the app needs deep links first. */}
                      {!isNative() && (
                        <>
                          <div className="relative">
                            <div className="absolute inset-0 flex items-center">
                              <Separator className="w-full" />
                            </div>
                            <div className="relative flex justify-center text-xs uppercase">
                              <span className="bg-card px-3 text-muted-foreground font-medium tracking-wider">
                                Or continue with
                              </span>
                            </div>
                          </div>
  
                          <div className="grid grid-cols-2 gap-3">
                            <Button
                              variant="outline"
                              onClick={handleGoogleAuth}
                              className="w-full h-11 rounded-xl hover:bg-muted/50 transition-all"
                            >
                              <Chrome className="h-4 w-4 mr-2" />
                              Google
                            </Button>
                            <Button
                              variant="outline"
                              onClick={handleFacebookAuth}
                              className="w-full h-11 rounded-xl hover:bg-muted/50 transition-all"
                            >
                              <Facebook className="h-4 w-4 mr-2" />
                              Facebook
                            </Button>
                          </div>
                        </>
                      )}
                    </TabsContent>

                    <TabsContent value="signup" className="space-y-4">
                      <form onSubmit={handleSignup} className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="signup-name" className="text-sm font-medium">Your name</Label>
                          <div className="relative">
                            <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                              id="signup-name"
                              type="text"
                              placeholder="e.g. Tenzin Dorjee"
                              value={signupForm.name}
                              onChange={(e) => {
                                setSignupForm({...signupForm, name: e.target.value});
                                setErrors({...errors, name: undefined});
                              }}
                              className="pl-10 h-11 rounded-xl border-border/60 focus:border-primary/40 focus:ring-primary/20 transition-all"
                              disabled={loading}
                            />
                          </div>
                          {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="signup-email" className="text-sm font-medium">Email</Label>
                          <div className="relative">
                            <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                              id="signup-email"
                              type="email"
                              placeholder="you@example.com"
                              value={signupForm.email}
                              onChange={(e) => {
                                setSignupForm({...signupForm, email: e.target.value});
                                setErrors({...errors, email: undefined});
                              }}
                              className="pl-10 h-11 rounded-xl border-border/60 focus:border-primary/40 focus:ring-primary/20 transition-all"
                              disabled={loading}
                            />
                          </div>
                          {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="signup-password" className="text-sm font-medium">Password</Label>
                          <div className="relative">
                            <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                              id="signup-password"
                              type="password"
                              placeholder="Min. 8 chars, upper+lower+digit+symbol"
                              value={signupForm.password}
                              onChange={(e) => {
                                setSignupForm({...signupForm, password: e.target.value});
                                setErrors({...errors, password: undefined});
                              }}
                              className="pl-10 h-11 rounded-xl border-border/60 focus:border-primary/40 focus:ring-primary/20 transition-all"
                              disabled={loading}
                            />
                          </div>
                          {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="signup-confirm" className="text-sm font-medium">Confirm password</Label>
                          <div className="relative">
                            <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                              id="signup-confirm"
                              type="password"
                              placeholder="Type it again"
                              value={signupForm.confirmPassword}
                              onChange={(e) => {
                                setSignupForm({...signupForm, confirmPassword: e.target.value});
                                setErrors({...errors, confirmPassword: undefined});
                              }}
                              className="pl-10 h-11 rounded-xl border-border/60 focus:border-primary/40 focus:ring-primary/20 transition-all"
                              disabled={loading}
                            />
                          </div>
                          {errors.confirmPassword && <p className="text-sm text-destructive">{errors.confirmPassword}</p>}
                        </div>

                        <Button type="submit" className="w-full h-11 rounded-xl btn-shimmer bg-gradient-to-r from-primary to-primary/90 hover:shadow-glow text-white border-0 font-medium transition-all" disabled={loading}>
                          {loading ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Creating account...
                            </>
                          ) : "Create account"}
                        </Button>
                      </form>

                      {/* Google blocks sign-in inside app WebViews; the app needs deep links first. */}
                      {!isNative() && (
                        <>
                          <div className="relative">
                            <div className="absolute inset-0 flex items-center">
                              <Separator className="w-full" />
                            </div>
                            <div className="relative flex justify-center text-xs uppercase">
                              <span className="bg-card px-3 text-muted-foreground font-medium tracking-wider">
                                Or continue with
                              </span>
                            </div>
                          </div>
  
                          <div className="grid grid-cols-2 gap-3">
                            <Button
                              variant="outline"
                              onClick={handleGoogleAuth}
                              className="w-full h-11 rounded-xl hover:bg-muted/50 transition-all"
                            >
                              <Chrome className="h-4 w-4 mr-2" />
                              Google
                            </Button>
                            <Button
                              variant="outline"
                              onClick={handleFacebookAuth}
                              className="w-full h-11 rounded-xl hover:bg-muted/50 transition-all"
                            >
                              <Facebook className="h-4 w-4 mr-2" />
                              Facebook
                            </Button>
                          </div>
                        </>
                      )}
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>

              <p className="text-center mt-6 text-xs text-muted-foreground">
                By continuing, you agree to our{" "}
                <Link to="/terms" className="underline underline-offset-2 hover:text-foreground">Terms</Link>,{" "}
                <Link to="/guidelines" className="underline underline-offset-2 hover:text-foreground">Community guidelines</Link>{" "}
                and{" "}
                <Link to="/privacy" className="underline underline-offset-2 hover:text-foreground">Privacy policy</Link>.
              </p>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default AuthPage;