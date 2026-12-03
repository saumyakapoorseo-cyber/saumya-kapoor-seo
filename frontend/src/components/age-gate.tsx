"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const STORAGE_KEY = "saumya-kapoor-age-confirmed";

export function AgeGate() {
  const pathname = usePathname();
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    try {
      setConfirmed(window.localStorage.getItem(STORAGE_KEY) === "yes");
    } catch {
      // Keep showing the age gate when browser storage is unavailable.
    }
  }, []);

  useEffect(() => {
    if (pathname.startsWith("/admin") || confirmed) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [pathname, confirmed]);

  if (pathname.startsWith("/admin") || confirmed) return null;

  function confirmAge() {
    try {
      window.localStorage.setItem(STORAGE_KEY, "yes");
    } catch {
      // The current visit can still continue if browser storage is unavailable.
    }
    setConfirmed(true);
  }

  return <div className="age-gate-backdrop" role="presentation">
    <section className="age-gate" role="dialog" aria-modal="true" aria-labelledby="age-gate-title" aria-describedby="age-gate-copy">
      <p className="eyebrow">Age confirmation</p>
      <h2 id="age-gate-title">Are you 18 or older?</h2>
      <p id="age-gate-copy">This website is intended for adults. Please confirm your age to continue.</p>
      <button className="btn age-gate-confirm" type="button" onClick={confirmAge}>I am 18+</button>
    </section>
  </div>;
}
