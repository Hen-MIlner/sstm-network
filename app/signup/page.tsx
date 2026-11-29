"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "../../src/lib/supabase";

export default function SignUpPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");

    if (password.length < 8) {
      setMessage("Your password needs at least 8 characters.");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        emailRedirectTo: window.location.origin + "/auth/callback",
        data: { invite_code: inviteCode.trim() },
      },
    });
    setLoading(false);

    if (error) {
      if (error.message.toLowerCase().includes("database error")) {
        setMessage("That invite code isn't valid, or it has already been used.");
      } else {
        setMessage(error.message);
      }
    } else {
      setMessage("Check your email and tap the link to confirm your account.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <div className="card">
        <h1 className="mb-4 text-2xl font-bold">Join SSTM Network</h1>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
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
            required
          />
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Sign up"}
          </button>
        </form>
        {message && <p className="mt-3 text-sm">{message}</p>}
        <p className="mt-4 text-sm text-muted">
          Already have an account? <Link href="/login">Log in</Link>
        </p>
      </div>
    </main>
  );
}
