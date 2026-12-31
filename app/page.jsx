"use client";
import { useEffect, useRef, useState } from "react";
import {
  Moon,
  Heart,
  ArrowRight,
  ArrowLeft,
  Stars,
  Images,
  Music2,
  LogIn,
  Play,
  Sparkles,
  Check,
  LoaderCircle,
  UserRound,
  LockKeyhole,
  Camera,
  Mail,
} from "lucide-react";
import dynamic from "next/dynamic";
const Game = dynamic(() => import("./Game"), {
  ssr: false,
  loading: () => <div className="loading">Lighting the lanterns…</div>,
});
import { api, upload } from "./client";
const initial = {
  name: "",
  partner: "",
  gender: "male",
  message: "",
  song: "",
  email: "",
  password: "",
};
export default function Page() {
  const [data, set] = useState(initial),
    [state, receive] = useState(null),
    [step, go] = useState(0),
    [busy, wait] = useState(""),
    [error, warn] = useState(""),
    [files, pick] = useState([]),
    [invite, claim] = useState(""),
    [demo, preview] = useState(false);
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    const link = location.hash.match(/^#join=([a-f0-9]{48})$/)?.[1];
    if (link) {
      claim(link);
      go(4);
    }
    api()
      .then((s) => {
        if (alive.current) receive(s);
      })
      .catch((e) => warn(e.message));
    return () => {
      alive.current = false;
    };
  }, []);
  const change = (n) => {
    warn("");
    go(n);
  };
  const field = (key, label, placeholder, props = {}) => (
    <label>
      {label}
      <input
        placeholder={placeholder}
        maxLength={24}
        required
        value={data[key]}
        onChange={(e) => set({ ...data, [key]: e.target.value })}
        {...props}
      />
    </label>
  );
  async function submit(e) {
    e.preventDefault();
    warn("");
    if (step === 0) return change(1);
    if (step === 2 && state?.role) return change(1);
    if (step === 1 && !state?.role) return change(2);
    wait("Just a moment…");
    try {
      if (step === 3 || step === 4) {
        const s = await api(
          step === 3
            ? { op: "login", email: data.email, password: data.password }
            : { op: "join", invite },
        );
        receive(s);
        history.replaceState(null, "", "/");
        change(0);
        return;
      }
      if (!state?.role)
        receive(
          await api({
            op: "register",
            email: data.email,
            password: data.password,
          }),
        );
      wait("Building your island…");
      const { name, partner, gender, message, song } = data;
      let s = await api({ op: "create", name, partner, gender, message, song });
      let uploadError = false;
      for (let [i, f] of files.entries()) {
        wait("Hanging photo " + (i + 1) + " of " + files.length);
        try {
          s = await upload(f);
        } catch (e) {
          uploadError = true;
          break;
        }
      }
      receive({ ...s, uploadError });
      set(initial);
      pick([]);
      change(0);
    } catch (e) {
      if (step === 2 && /YouTube|avatar/.test(e.message)) go(1);
      warn(e.message);
    } finally {
      wait("");
    }
  }
  if (demo || (state?.world && step !== 4))
    return (
      <Game
        demo={demo}
        initial={state}
        exit={(s) => {
          preview(false);
          if (!demo) receive(s);
          change(0);
        }}
      />
    );
  return (
    <main className="welcome">
      <div className="art" />
      <div className="stardust" />
      <header>
        <span className="brand">
          <Moon fill="currentColor" /> Midnight Isle
        </span>
        {step !== 4 && (
          <button
            className="ghost"
            onClick={async () => {
              if (state?.role) {
                await api({ op: "logout" });
                receive(null);
              }
              change(step === 3 || state?.role ? 0 : 3);
            }}
          >
            <LogIn />
            {state?.role
              ? "Sign out"
              : step === 3
                ? "Create account"
                : "Sign in"}
          </button>
        )}
      </header>
      <section className="card">
        <div className="eyebrow">
          <i />✦ &nbsp; DECEMBER 31 &nbsp; ✦<i />
        </div>
        <h1>
          {
            [
              <>
                Our <em>island</em>
              </>,
              <>
                Our <em>memories</em>
              </>,
              <>
                Save our <em>island</em>
              </>,
              <>
                Welcome <em>back</em>
              </>,
              <>
                An <em>invitation</em>
              </>,
            ][step]
          }
        </h1>
        <p>
          {
            [
              "A little New Year’s Eve escape for two.",
              "Fill the gallery and write your midnight wish.",
              "Create an account to keep your world private.",
              "Sign in to return to your island.",
              "Someone made a whole island just for you.",
            ][step]
          }
        </p>
        <form onSubmit={submit} key={step}>
          {step === 0 && (
            <>
              <div className="pair">
                {field("name", <>Your name</>, "Your nickname")}
                {field("partner", "Partner’s name", "Their nickname")}
                <Heart className="love" fill="currentColor" />
              </div>
              <label>Your gender</label>
              <div className="seg">
                {["Male", "Female", "Other"].map((g) => (
                  <button
                    type="button"
                    key={g}
                    aria-pressed={data.gender === g.toLowerCase()}
                    onClick={() => set({ ...data, gender: g.toLowerCase() })}
                  >
                    {g === "Male" ? "♂ " : g === "Female" ? "♀ " : "✧ "}
                    {g}
                  </button>
                ))}
              </div>
            </>
          )}
          {step === 1 && (
            <>
              <label>
                Midnight message (optional)
                <textarea
                  placeholder="Leave blank for a New Year love note"
                  value={data.message}
                  maxLength={240}
                  onChange={(e) => set({ ...data, message: e.target.value })}
                />
              </label>
              {field(
                "song",
                "Your YouTube link (optional)",
                "https://youtu.be/…",
                { required: false, type: "url", maxLength: 500 },
              )}
              <label className="drop">
                <Images />
                {files.length
                  ? files.length + " photos selected"
                  : "Choose up to 15 photos"}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    pick([...e.target.files].slice(0, 15));
                    warn(
                      e.target.files.length > 15
                        ? "Only the first 15 will be used."
                        : "",
                    );
                  }}
                />
              </label>
            </>
          )}
          {(step === 2 || step === 3) && (
            <>
              {field("email", "Email", "you@example.com", {
                type: "email",
                maxLength: 180,
                autoComplete: "email",
              })}
              {field("password", "Password", "At least 8 characters", {
                type: "password",
                minLength: 8,
                maxLength: 128,
                autoComplete: step === 2 ? "new-password" : "current-password",
              })}
            </>
          )}
          {step === 4 && (
            <small>
              Open on the device you’ll play on. This invitation has one spot.
            </small>
          )}
          {error && <small role="alert">{error}</small>}
          <button className="primary" disabled={!!busy}>
            {busy ||
              [
                "Continue",
                state?.role ? "Create island" : "Continue",
                "Create island",
                "Sign in",
                "Join the island",
              ][step]}{" "}
            {busy ? <LoaderCircle /> : <ArrowRight />}
          </button>
        </form>
        {step === 0 ? (
          <button className="quiet" onClick={() => preview(true)}>
            <Play fill="currentColor" /> Explore a sample island
          </button>
        ) : (
          <button
            className="quiet"
            disabled={!!busy}
            onClick={() => {
              if (step === 4) history.replaceState(null, "", "/");
              change(step >= 3 ? 0 : step - 1);
            }}
          >
            <ArrowLeft /> Back
          </button>
        )}
        {step < 3 && (
          <div className="steps">
            {[0, 1, 2].map((n) => (
              <b key={n} className={n === step ? "on" : ""} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
