"use client";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
const API = "/api";
export default function AdminLoginPage() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [code, setCode] = useState(""); const [challenge, setChallenge] = useState(false);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${API}/auth/me`, { credentials: "include" })
      .then(response => {
        if (response.ok) router.replace("/admin");
        else if (active) setCheckingSession(false);
      })
      .catch(() => { if (active) setCheckingSession(false); });
    return () => { active = false; };
  }, [router]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const endpoint = challenge ? "/auth/mfa/verify" : "/auth/login";
      const body = challenge ? { code } : { email, password };
      const r = await fetch(`${API}${endpoint}`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error || "Unable to sign in");
      if (!challenge && d.mfaRequired) { setChallenge(true); setPassword(""); return; }
      router.replace("/admin");
    } catch (x) { setError(x instanceof Error ? x.message : "Unable to sign in"); }
    finally { setBusy(false); }
  }
  if (checkingSession) return <main className="login-wrap"><section className="login-card" aria-live="polite"><a className="brand" href="/">SAUMYA KAPOOR</a><h1>Checking administrator session</h1><p className="muted">Please wait…</p></section></main>;

  return <main className="login-wrap"><form className="login-card" onSubmit={submit}><a className="brand" href="/">SAUMYA KAPOOR</a><div className="eyebrow" style={{ marginTop: 32 }}>Secure administration</div><h1>{challenge ? "Verify your identity" : "Admin sign in"}</h1><p className="muted">{challenge ? "Enter the six-digit code from your authenticator app, or use one recovery code." : "Use your administrator account to access the control centre."}</p>{!challenge ? <><label>Email address</label><input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /><label>Password</label><input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></> : <><label>Authenticator or recovery code</label><input autoComplete="one-time-code" inputMode="numeric" autoFocus required value={code} onChange={e => setCode(e.target.value)} /></>}{error && <p className="login-error" role="alert">{error}</p>}<button className="btn login-submit" disabled={busy}>{busy ? "Please wait…" : challenge ? "Verify and sign in" : "Continue"}</button>{challenge && <button type="button" className="btn btn-secondary login-submit" onClick={() => { setChallenge(false); setCode(""); setError(""); }}>Back to sign in</button>}<p className="login-note">Administrator access only. Sessions use HTTP-only cookies.</p></form></main>;
}
