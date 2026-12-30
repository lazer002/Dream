"use client";

import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../state/AuthContext.jsx";
import toast from "react-hot-toast";
import { loadGoogleScript } from "../utils/loader.js";
import { errorMessage } from "@/utils/session";
import { motion } from "framer-motion";
import { ArrowRight, ShieldCheck } from "lucide-react";
import AuthShell from "../components/auth/AuthShell.jsx";
import { AuthDivider, AuthError, AuthField, GoogleButton, rise } from "../components/auth/AuthParts.jsx";
import { SplitHeading } from "@/components/home/Reveal";

export default function Signup() {
  const { register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const googleBtnRef = useRef(null);
  const innerBtnRef = useRef(null);

  const handleChange = (e) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));

    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Ignore double submits while the request is running.
    if (loading) return;

    try {
      setLoading(true);
      setError("");
      await register(
        form.name.trim(),
        form.email.trim(),
        form.password
      );

      toast.success("Account created successfully");
      navigate("/");
    } catch (error) {
      setError(errorMessage(error, "Signup failed"));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async (res) => {
    if (!res?.credential) return;

    try {
      setLoading(true);
      setError("");

      await loginWithGoogle(res.credential);

      toast.success("Signed up with Google");
      navigate("/");
    } catch (error) {
      setError(errorMessage(error, "Google signup failed"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initGoogle = async () => {
      const loaded = await loadGoogleScript();

      // Script blocked / not ready: keep the page working without Google.
      if (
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
          text: "signup_with",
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
    };

    initGoogle();
  }, []);

  const handleGoogleClick = () => {
    innerBtnRef.current?.click();
  };

  return (
    <AuthShell
      eyebrow="Join us"
      headline={["Start your", "story."]}
      blurb="Create your account and discover everything waiting for you."
    >
      <motion.p {...rise(0)} className="ed-eyebrow mb-5 text-[var(--ed-orange)]">
        Account
      </motion.p>

      <SplitHeading
        as="h1"
        lines={["Create", "account"]}
        className="ed-display text-[clamp(48px,6.5vw,96px)] text-[var(--ed-brown)]"
      />

      <motion.p {...rise(2)} className="ed-mono ed-muted mb-9 mt-4 text-[13px] leading-[1.7]">
        Join us and start shopping.
      </motion.p>

      <AuthError>{error}</AuthError>

      <form onSubmit={handleSubmit} className="space-y-5">
        <motion.div {...rise(3)}>
          <AuthField
            label="Name"
            type="text"
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Your name"
            autoComplete="name"
            required
          />
        </motion.div>

        <motion.div {...rise(4)}>
          <AuthField
            label="Email"
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </motion.div>

        <motion.div {...rise(5)}>
          <AuthField
            label="Password"
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder="Create a password"
            autoComplete="new-password"
            required
            minLength={8}
            hint="At least 8 characters"
          />
        </motion.div>

        <motion.div {...rise(6)}>
          <button
            type="submit"
            disabled={loading}
            className="ed-btn group h-14 w-full"
          >
            {loading ? "Creating..." : "Create Account"}
            {!loading && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />}
          </button>
        </motion.div>
      </form>

      <motion.div {...rise(7)}>
        <AuthDivider />

        <GoogleButton
          btnRef={googleBtnRef}
          onClick={handleGoogleClick}
          disabled={loading}
          label="Continue with Google"
        />

        <p className="ed-mono ed-muted mt-9 text-center text-[12px] leading-[1.7]">
          Already have an account?
          <Link to="/login" className="ml-2 font-bold text-[var(--ed-brown)] underline decoration-[var(--ed-orange)] decoration-2 underline-offset-4 transition-colors hover:text-[var(--ed-orange)]">
            Sign in
          </Link>
        </p>

        <div className="ed-eyebrow ed-muted mt-6 flex items-center justify-center gap-6">
          <Link to="/" className="transition hover:text-[var(--ed-orange)]">
            Back to store
          </Link>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            Secure sign up
          </span>
        </div>
      </motion.div>
    </AuthShell>
  );
}
