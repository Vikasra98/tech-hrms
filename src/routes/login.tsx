import { useState, useEffect, useRef } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, Loader2, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import gsap from "gsap";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  // If already logged in, redirect to dashboard
  useEffect(() => {
    if (user) {
      navigate({ to: "/dashboard" });
    }
  }, [user, navigate]);

  // GSAP entrance effect for banner elements
  useEffect(() => {
    if (!containerRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(".gsap-reveal", {
        opacity: 0,
        y: 20,
        duration: 0.8,
        stagger: 0.1,
        ease: "power2.out",
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  const handleLogin = async (loginEmail: string, loginPass: string) => {
    if (!loginEmail || !loginPass) {
      toast.error("Please enter both email and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      await login(loginEmail, loginPass);
      toast.success("Successfully signed in!");
      navigate({ to: "/dashboard" });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to sign in. Check your credentials.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div ref={containerRef} className="flex min-h-screen w-full bg-slate-50">
      {/* Left Branding Panel (Desktop) */}
      <div className="relative hidden w-1/2 flex-col justify-between login-mesh-bg p-12 text-white lg:flex overflow-hidden">
        {/* Decorative blur glows */}
        <div className="absolute -top-24 -left-24 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-indigo-500/25 blur-3xl pointer-events-none" />

        <div className="z-10 gsap-reveal">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white border border-white/20 p-1.5 shadow-xl shadow-blue-900/40 backdrop-blur-sm">
              <img
                src="/logo-icon.png"
                alt="Tech Refresh Solution Logo"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <span className="font-serif text-2xl font-bold tracking-wider text-white">
                TECH REFRESH
              </span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="h-px w-3 bg-amber-500/80" />
                <span className="block text-[10px] font-bold tracking-[0.25em] text-amber-400 uppercase">
                  Solution
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="z-10 max-w-lg space-y-6">
          <div className="gsap-reveal inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-semibold text-blue-200 backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-blue-400" />
            <span>Enterprise Multi-Vendor Platform</span>
          </div>

          <h1 className="gsap-reveal text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl leading-tight">
            Next-Gen Workforce &amp; Payroll Management
          </h1>

          <p className="gsap-reveal text-sm leading-relaxed text-slate-300/90 font-normal">
            A unified multi-vendor HRMS platform engineered for end-to-end transparency, statutory compliance, real-time attendance verification, and automated payroll operations.
          </p>

          <div className="gsap-reveal grid grid-cols-2 gap-3.5 pt-2">
            <div className="rounded-xl bg-white/5 p-4 border border-white/10 backdrop-blur-sm transition-transform hover:scale-[1.02]">
              <div className="flex items-center gap-2 text-white font-semibold text-xs">
                <span className="flex h-2 w-2 rounded-full bg-blue-400" />
                Multi-Vendor Hierarchy
              </div>
              <p className="mt-1 text-[11px] text-slate-300 leading-relaxed">
                Strict data isolation across external vendor entities and deployed workforce.
              </p>
            </div>
            <div className="rounded-xl bg-white/5 p-4 border border-white/10 backdrop-blur-sm transition-transform hover:scale-[1.02]">
              <div className="flex items-center gap-2 text-white font-semibold text-xs">
                <span className="flex h-2 w-2 rounded-full bg-emerald-400" />
                Role-Based Workflows
              </div>
              <p className="mt-1 text-[11px] text-slate-300 leading-relaxed">
                Dedicated dashboards for Superadmin, HR, Accountant, and Employees.
              </p>
            </div>
          </div>
        </div>

        <div className="z-10 gsap-reveal text-xs text-slate-400 flex items-center justify-between border-t border-white/10 pt-4">
          <span>&copy; {new Date().getFullYear()} Tech Refresh Solution.</span>
          <span className="inline-flex items-center gap-1.5 text-blue-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
            System Live &amp; Operational
          </span>
        </div>
      </div>

      {/* Right Login Form Panel */}
      <div className="flex w-full items-center justify-center p-6 sm:p-12 lg:w-1/2 mesh-gradient-bg">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="w-full max-w-md space-y-6"
        >
          {/* Mobile Header */}
          <div className="text-center lg:hidden">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white border border-slate-200 p-2 shadow-lg shadow-slate-900/10">
              <img
                src="/logo-icon.png"
                alt="Tech Refresh Solution"
                className="h-full w-full object-contain"
              />
            </div>
            <h2 className="mt-3 font-serif text-2xl font-bold tracking-wider text-slate-900">
              TECH REFRESH
            </h2>
            <p className="text-[11px] font-semibold tracking-widest text-amber-700 uppercase">
              Solution
            </p>
          </div>

          <div className="hidden lg:block space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Welcome Back</h2>
            <p className="text-xs text-slate-500">
              Sign in with your enterprise credentials to access your dashboard.
            </p>
          </div>

          {/* Regular Login Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleLogin(email, password);
            }}
            className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-semibold text-slate-700">
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="name@techrefresh.demo"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isSubmitting}
                className="h-10 rounded-xl text-sm border-slate-200 focus-visible:ring-blue-600"
                required
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-xs font-semibold text-slate-700">
                  Password
                </Label>
                <button
                  type="button"
                  onClick={() =>
                    toast.info("Please contact your administrator to reset your password.")
                  }
                  className="text-xs text-blue-600 hover:text-blue-700 hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isSubmitting}
                  className="h-10 rounded-xl pr-10 text-sm border-slate-200 focus-visible:ring-blue-600"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-1">
              <Checkbox
                id="remember"
                checked={rememberMe}
                onCheckedChange={(checked) => setRememberMe(Boolean(checked))}
                className="rounded-md border-slate-300 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
              />
              <Label htmlFor="remember" className="text-xs text-slate-600 cursor-pointer font-normal">
                Remember this device for 30 days
              </Label>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-10 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 font-semibold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 transition-all cursor-pointer"
            >
              {isSubmitting ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing In...</span>
                </div>
              ) : (
                <span>Sign In to Dashboard</span>
              )}
            </Button>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
