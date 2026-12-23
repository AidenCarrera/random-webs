"use client";

import { KeyRound } from "lucide-react";
import { type SubmitEvent, useState, useSyncExternalStore } from "react";

const PASSWORD = "olo";
const UNLOCK_STORAGE_KEY = "developer-gate-unlocked";

const subscribeToNothing = () => () => {};
const getServerSavedUnlock = () => null;
function readSavedUnlock() {
  try {
    return window.localStorage.getItem(UNLOCK_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

/** Shows its children once the password has been entered in this browser. */
export function DeveloperGate({ children }: { children: React.ReactNode }) {
  const [value, setValue] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [failed, setFailed] = useState(false);
  // null until the browser has been asked, so the server renders nothing.
  const savedUnlock = useSyncExternalStore(
    subscribeToNothing,
    readSavedUnlock,
    getServerSavedUnlock,
  );

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (value !== PASSWORD) {
      setFailed(true);
      return;
    }

    try {
      window.localStorage.setItem(UNLOCK_STORAGE_KEY, "true");
    } catch {
      // Storage is unavailable, so the unlock lasts for this visit only.
    }
    setUnlocked(true);
  };

  if (savedUnlock === null) return null;
  if (unlocked || savedUnlock) return children;

  return (
    <main className="relative flex min-h-screen items-center overflow-hidden bg-[#050506] px-6 py-12 text-slate-100 sm:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_26rem_at_50%_40%,rgba(34,211,238,0.08),transparent_70%)]"
      />
      <div className="relative mx-auto w-full max-w-md rounded-4xl border border-white/10 bg-white/4 p-8 shadow-[0_24px_80px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-sm">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-cyan-200">
          <KeyRound aria-hidden="true" className="h-5 w-5" />
        </div>
        <h1 className="text-2xl font-black uppercase tracking-[0.12em] text-white sm:text-3xl">
          Enter Password
        </h1>

        <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
          <input
            type="password"
            aria-label="Password"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            aria-invalid={failed || undefined}
            aria-describedby={failed ? "developer-gate-error" : undefined}
            className="w-full rounded-2xl border border-white/10 bg-black/50 px-4 py-3.5 font-mono tracking-[0.2em] text-white outline-none transition-[border-color,box-shadow] duration-200 placeholder:font-sans placeholder:tracking-normal placeholder:text-white/30 focus:border-cyan-300/50 focus:shadow-[0_0_0_4px_rgba(103,232,249,0.12)] aria-[invalid=true]:border-rose-400/50"
            placeholder="Password"
            autoComplete="off"
          />
          {failed && (
            <p
              id="developer-gate-error"
              role="alert"
              className="text-sm text-rose-300"
            >
              Incorrect password.
            </p>
          )}
          <button
            type="submit"
            className="w-full rounded-full border border-white/10 bg-white px-5 py-3.5 text-sm font-black uppercase tracking-[0.24em] text-black transition-[transform,background-color] duration-200 hover:bg-cyan-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white active:scale-[0.98]"
          >
            Unlock
          </button>
        </form>
      </div>
    </main>
  );
}
