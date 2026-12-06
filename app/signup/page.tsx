
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { createClient } from "../../src/lib/supabase";

// Confirmation links return to whichever site the student signed up on
// (production, a Vercel preview, or localhost). Supabase only honours
// addresses on its Redirect URLs allow-list and otherwise falls back to
// the Site URL, so an unlisted address cannot be abused.
function getRedirectUrl() {
  return `${window.location.origin}/auth/callback`;
}

// Turns raw Supabase error text into short messages that do not leak
// internal details.
function friendlyAuthError(error: { message: string; status?: number }) {
  const text = error.message.toLowerCase();

  if (error.status === 429 || text.includes("rate limit")) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }
  if (text.includes("password")) {
    return "Please choose a stronger password (at least 8 characters).";
  }
  return "We couldn't complete that. Please check your details and try again.";
}

export default function SignUpPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;

    const timer = setTimeout(() => {
      setResendCooldown((current) => Math.max(0, current - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [resendCooldown]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    const cleanEmail = email.trim().toLowerCase();

    if (password.length < 8) {
      setMessage("Your password needs at least 8 characters.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: getRedirectUrl(),
          data: {
            invite_code: inviteCode.trim(),
          },
        },
      });

      if (error) {
        if (error.message.toLowerCase().includes("database error")) {
          setMessage(
            "That invite code isn't valid, or it has already been used."
          );
        } else {
          setMessage(friendlyAuthError(error));
        }
      } else {
        setConfirmationEmail(cleanEmail);
        setResendCooldown(30);
      }
    } catch {
      setMessage("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!confirmationEmail || resendCooldown > 0 || resending) return;

    setResending(true);
    setMessage("");

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.resend({
        type: "signup",
        email: confirmationEmail,
        options: {
          emailRedirectTo: getRedirectUrl(),
        },
      });

      if (error) {
        setMessage(friendlyAuthError(error));
      } else {
        setMessage("A new confirmation email has been sent.");
        setResendCooldown(30);
      }
    } catch {
      setMessage("Unable to resend the email. Please try again.");
    } finally {
      setResending(false);
    }
  }

  if (confirmationEmail) {
    return (
      <main className="mx-auto w-full max-w-md px-4 py-10">
        <div className="card text-center">
          <h1 className="mb-4 text-2xl font-bold">
            Check your email
          </h1>

          <p className="mb-3 text-sm">
            We've sent a confirmation email to:
          </p>

          <p className="mb-4 font-semibold break-all">
            {confirmationEmail}
          </p>

          <p className="mb-5 text-sm text-muted">
            Open the email and click the confirmation link to
            activate your STM Network account.
          </p>

          <button
            className="btn btn-primary w-full"
            onClick={handleResend}
            disabled={resending || resendCooldown > 0}
          >
            {resending
              ? "Sending..."
              : resendCooldown > 0
                ? `Resend available in ${resendCooldown}s`
                : "Resend confirmation email"}
          </button>

          {message && (
            <p className="mt-3 text-sm" role="status">
              {message}
            </p>
          )}

          <p className="mt-5 text-sm text-muted">
            Already confirmed?{" "}
            <Link href="/login">Log in</Link>
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <div className="card">
        <h1 className="mb-4 text-2xl font-bold">
          Join STM Network
        </h1>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-3"
        >
          <input
            className="input"
            type="text"
            placeholder="Invite code"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            required
          />

          <input
            className="input"
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <input
            className="input"
            type="password"
            placeholder="Password (8+ characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />

          <button
            className="btn btn-primary"
            type="submit"
            disabled={loading}
          >
            {loading ? "Creating account..." : "Sign up"}
          </button>
        </form>

        {message && (
          <p className="mt-3 text-sm" role="status">
            {message}
          </p>
        )}

        <p className="mt-4 text-sm text-muted">
          Already have an account?{" "}
          <Link href="/login">Log in</Link>
        </p>
      </div>
    </main>
  );
}
