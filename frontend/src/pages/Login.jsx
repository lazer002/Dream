import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../state/AuthContext.jsx";
import toast from "react-hot-toast";
import { loadGoogleScript } from "../utils/loader.js";
import { errorMessage } from "@/utils/session";
import { motion } from "framer-motion";
import { ArrowRight, ShieldCheck } from "lucide-react";
import AuthShell from "../components/auth/AuthShell.jsx";
import { AuthDivider, AuthError, AuthField, GoogleButton, rise } from "../components/auth/AuthParts.jsx";
import { SplitHeading } from "@/components/home/Reveal";

export default function Login() {
  const { login, loginWithGoogle, sendLoginCode, loginWithCode } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // "password" (default) or "code": sign in with a 6-digit code emailed to the customer.
  const [mode, setMode] = useState("password");
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");

  const googleBtnRef = useRef(null);
  const innerBtnRef = useRef(null);

  const from = location.state?.from || "/";

  const handleChange = (e) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));

    if (error) {
      setError("");
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setCodeSent(false);
    setCode("");
    setError("");
  };

  const handleCodeSubmit = async () => {
    const email = form.email.trim();

    try {
      setLoading(true);
      setError("");

      if (!codeSent) {
        await sendLoginCode(email);
        setCodeSent(true);
        toast.success("We emailed you a code");
        return;
      }

      const result = await loginWithCode(email, code.trim());
      const loggedInUser = result?.user ?? result;

      toast.success("Welcome back!");

      navigate(loggedInUser?.role === "admin" ? "/admin" : from, { replace: true });
    } catch (error) {
      const message = errorMessage(error, "Could not sign in with a code. Please try again.");

      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;

    if (mode === "code") {
      await handleCodeSubmit();
      return;
    }

    try {
      setLoading(true);
      setError("");

      const result = await login(
        form.email.trim(),
        form.password
      );
      const loggedInUser = result?.user ?? result;

      toast.success("Welcome back!");

      if (loggedInUser?.role === "admin") {
        navigate("/admin", {
          replace: true,
        });
      } else {
        navigate(from, {
          replace: true,
        });
      }
    } catch (error) {
      const message = errorMessage(
        error,
        error?.message || "Invalid email or password"
      );

      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async (res) => {
    if (!res?.credential || loading) return;

    try {
      setLoading(true);
      setError("");

      const result =
        await loginWithGoogle(res.credential);
      const loggedInUser = result?.user ?? result;

      toast.success("Logged in with Google");

      if (loggedInUser?.role === "admin") {
        navigate("/admin", {
          replace: true,
        });
      } else {
        navigate(from, {
          replace: true,
        });
      }
    } catch (error) {
      const message = errorMessage(
        error,
        "Google login failed"
      );

      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    const initGoogle = async () => {
      try {
        const loaded = await loadGoogleScript();

        if (
          !mounted ||
          !loaded ||
          !googleBtnRef.current ||
          !window.google?.accounts?.id
        ) {
          return;
        }

        window.google.accounts.id.initialize({
          client_id:
            import.meta.env.VITE_GOOGLE_CLIENT_ID,
          callback: handleGoogleLogin,
        });

        window.google.accounts.id.renderButton(
          googleBtnRef.current,
          {
            theme: "outline",
            size: "large",
            width: "100%",
            text: "signin_with",
            shape: "pill",
          }
        );

        const inner =
          googleBtnRef.current.querySelector(
            "div[role='button']"
          );

        if (inner) {
          innerBtnRef.current = inner;
          inner.style.width = "100%";
        }
      } catch (error) {
        console.error(
          "GOOGLE SCRIPT ERROR:",
          error
        );
      }
    };

    initGoogle();

    return () => {
      mounted = false;
      innerBtnRef.current = null;
    };
  }, []);

  const handleGoogleClick = () => {
    if (loading) return;

    innerBtnRef.current?.click();
  };

  return (
    <AuthShell
      eyebrow="Welcome back"
      headline={["Your style.", "Your account."]}
      blurb="Sign in to access your account, orders and saved preferences."
    >
      <motion.p {...rise(0)} className="ed-eyebrow mb-5 text-[var(--ed-orange)]">
        Account
      </motion.p>

      <SplitHeading
        as="h1"
        lines={["Sign in"]}
        className="ed-display text-[clamp(48px,6.5vw,96px)] text-[var(--ed-brown)]"
      />

      <motion.p {...rise(2)} className="ed-mono ed-muted mb-9 mt-4 text-[13px] leading-[1.7]">
        Enter your details to continue.
      </motion.p>

      <AuthError>{error}</AuthError>

      <form onSubmit={handleSubmit} className="space-y-5">
        <motion.div {...rise(3)}>
          <AuthField
            label="Email"
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="you@example.com"
            autoComplete="email"
            required
            disabled={loading || (mode === "code" && codeSent)}
          />
        </motion.div>

        {mode === "password" && (
          <motion.div {...rise(4)}>
            <AuthField
              label="Password"
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              disabled={loading}
            />
          </motion.div>
        )}

        {mode === "code" && codeSent && (
          <motion.div {...rise(4)}>
            <AuthField
              label="6-digit code"
              type="text"
              name="code"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                if (error) setError("");
              }}
              placeholder="123456"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              hint={`We sent a code to ${form.email.trim()}. It works for 10 minutes.`}
              required
              disabled={loading}
            />
          </motion.div>
        )}

        <motion.div {...rise(5)}>
          <button
            type="submit"
            disabled={loading}
            className="ed-btn group h-14 w-full"
          >
            {loading
              ? mode === "code" && !codeSent
                ? "Sending..."
                : "Signing in..."
              : mode === "code" && !codeSent
                ? "Email me a code"
                : "Sign In"}
            {!loading && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />}
          </button>
        </motion.div>

        <motion.div {...rise(5)} className="ed-mono flex flex-wrap items-center justify-between gap-3 text-[12px]">
          <button
            type="button"
            disabled={loading}
            onClick={() => switchMode(mode === "code" ? "password" : "code")}
            className="font-bold text-[var(--ed-brown)] underline decoration-[var(--ed-orange)] decoration-2 underline-offset-4 transition-colors hover:text-[var(--ed-orange)]"
          >
            {mode === "code" ? "Use my password instead" : "Forgot password? Email me a code"}
          </button>

          {mode === "code" && codeSent && (
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setCodeSent(false);
                setCode("");
                setError("");
              }}
              className="ed-muted underline underline-offset-4 transition-colors hover:text-[var(--ed-orange)]"
            >
              Use a different email
            </button>
          )}
        </motion.div>
      </form>

      <motion.div {...rise(6)}>
        <AuthDivider />

        <GoogleButton
          btnRef={googleBtnRef}
          onClick={handleGoogleClick}
          disabled={loading}
          label={loading ? "Signing in..." : "Continue with Google"}
        />

        <p className="ed-mono ed-muted mt-9 text-center text-[12px] leading-[1.7]">
          Don't have an account?
          <Link to="/register" className="ml-2 font-bold text-[var(--ed-brown)] underline decoration-[var(--ed-orange)] decoration-2 underline-offset-4 transition-colors hover:text-[var(--ed-orange)]">
            Create account
          </Link>
        </p>

        <div className="ed-eyebrow ed-muted mt-6 flex items-center justify-center gap-6">
          <Link to="/" className="transition hover:text-[var(--ed-orange)]">
            Back to store
          </Link>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            Secure sign in
          </span>
        </div>
      </motion.div>
    </AuthShell>
  );
}
