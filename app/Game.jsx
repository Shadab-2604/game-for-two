"use client";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import {
  Map,
  Heart,
  Smile,
  Music2,
  Share2,
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Settings,
  RotateCw,
  RotateCcw,
  Smartphone,
  House,
  Images,
  PartyPopper,
  CloudMoon,
  Castle,
  Wind,
  Copy,
  Check,
  LogOut,
  Expand,
  Footprints,
} from "lucide-react";
import { api, upload } from "./client";
import { videoId, positionAt, playbackUpdate } from "../lib/video.mjs";
import {
  unlockAudio,
  playFireworksShow,
  playApprove,
  playRequest,
  playEmote,
  playTravel,
  playPhoto,
  playBalloon,
  playAction,
  playSeat,
  playSwing,
  playClick,
  setMuted,
  setMusicEnabled,
  setMusicPaused,
} from "./sound";
import { island } from "./island";
import {
  centers,
  siteOf,
  ignite,
  destinations as places,
  bridges,
  angleAt,
  travel,
  view,
  follow,
  wish,
} from "../lib/walk.mjs";
const icons = [
  House,
  Images,
  Music2,
  PartyPopper,
  CloudMoon,
  null,
  Heart,
  Wind,
  Castle,
];
const dances = ["Slow sway", "Twirl", "Waltz", "Dip"],
  speeds = ["Still", "Breeze", "Higher", "Sky high"],
  actions = ["Hug", "Bow", "Godi", "High five", "Kiss"],
  emotes = ["💖", "🥰", "😘", "😂", "🎉"];
const sample = {
  role: "host",
  world: {
    created: Date.now(),
    names: ["Aarav", "Meera"],
    gender: "male",
    photos: [],
    message: "Every new year, I’d still choose you.",
    place: 0,
    riding: false,
    flying: false,
    airborne: [false, false],
    inspect: false,
    jumps: [0, 0],
    zones: [0, 0],
    riders: [false, false],
    seats: [false, false],
    watching: false,
    frames: [null, null],
    position: [0, 0],
    positions: [
      [-0.5, 0],
      [0.5, 0],
    ],
    holdingHands: false,
    holdRequest: null,
    leaveRequest: null,
    dance: 0,
    speed: 1,
    emotes: [],
    photo: 0,
    song: "",
    finale: 0,
  },
};
export default function Game({ demo, initial, exit }) {
  const [state, set] = useState(demo ? sample : initial),
    [menu, open] = useState(""),
    [note, toast] = useState(""),
    [live, online] = useState(false),
    [clock, tick] = useState(Date.now()),
    [zoom, enlarge] = useState(false),
    [loading, load] = useState(true),
    [fail, failed] = useState(false);
  const [camera, setCamera] = useState(0);
  const cycleView = () => setCamera((n) => (n + 1) % 3);
  const [turn, setTurn] = useState(0);
  const [portrait, setPortrait] = useState(
    () => matchMedia("(orientation: portrait)").matches,
  );
  const rotation = portrait ? turn : 0;
  useEffect(() => {
    const query = matchMedia("(orientation: portrait)");
    const update = () => {
      // The scene resize handler releases active pointers. Keep keyboard input
      // that arrived between the viewport change and this media event.
      setPortrait(query.matches);
    };
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  function rotate(value) {
    scene.current?.stop();
    setTurn(value);
    open("");
  }
  const host = state.role === "host",
    w = state.world,
    p = w.place,
    canvas = useRef(null),
    scene = useRef(),
    ws = useRef(),
    timer = useRef(),
    offset = useRef(0),
    cb = useRef(),
    [hidden, hide] = useState(0);
  const link =
    typeof window === "undefined"
      ? ""
      : location.origin + "/#join=" + state.invite;
  function notice(s) {
    toast(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => toast(""), 3500);
  }
  function receive(s) {
    if (s.error) return notice(s.error);
    if (s.pong) return;
    if (!s.world) return exit(s);
    offset.current = s.now - Date.now();
    set((prev) => (prev.version > s.version ? prev : s));
  }
  async function send(op, n, extra = {}) {
    const d = { op, n, ...extra };
    if (demo) {
      const next = structuredClone(w),
        at = Date.now();
      if (["place", "flight", "ride", "seat", "walk"].includes(op)) {
        travel(next, 0, d);
        if (
          ["place", "flight", "ride", "seat"].includes(op) &&
          !next.holdingHands
        )
          travel(next, 1, d);
      } else if (op === "holdAsk") {
        next.holdingHands = true;
        follow(next);
      } else if (op === "leaveAsk") {
        next.holdingHands = false;
        next.positions[1][0] += 0.95;
      } else if (op === "photo") next.frames[0] = n < 0 ? null : n;
      else if (op === "speed") {
        next.phase = angleAt(w, at);
        next.speed = n;
        next.speedAt = at;
      } else if (op === "emote") next.emotes = [{ n, at }];
      else if (op === "action") next.action = { n, at };
      else if (op === "hearts") ignite(next, at);
      else if (op === "finale") next.finale = at;
      else if (op === "song") {
        if (!videoId(d.song)) return notice("Enter a YouTube video link");
        next.song = d.song;
        next.playback = null;
      } else if (op === "playback") {
        const pb = playbackUpdate(next, 0, d, at);
        if (pb) next.playback = pb;
      } else next[op] = n;
      Object.assign(next, view(next, 0));
      set({ ...state, world: next });
      return;
    }
    if (ws.current?.readyState === 1) ws.current.send(JSON.stringify(d));
    else
      try {
        receive(await api(d));
      } catch (e) {
        notice(e.message);
      }
  }
  cb.current = send;
  useEffect(() => {
    let active = true,
      retry,
      poll;
    const interval = setInterval(() => tick(Date.now() + offset.current), 250);
    function connect() {
      const socket = new WebSocket(
        (location.protocol === "https:" ? "wss://" : "ws://") +
          location.host +
          "/api/ws",
      );
      ws.current = socket;
      socket.onopen = () => {
        online(true);
        clearInterval(poll);
      };
      socket.onmessage = (e) => {
        if (active) receive(JSON.parse(e.data));
      };
      socket.onclose = () => {
        if (active) {
          online(false);
          retry = setTimeout(connect, 4000);
          clearInterval(poll);
          poll = setInterval(
            () =>
              api()
                .then((s) => active && receive(s))
                .catch(() => {}),
            1600,
          );
        }
      };
    }
    if (!demo) connect();
    if (!demo && initial.uploadError)
      notice("Some photos could not upload. Add them in Gallery.");
    const ping = setInterval(() => {
      if (ws.current?.readyState === 1) ws.current.send('{"op":"ping"}');
    }, 20000);
    try {
      scene.current = island(
        canvas.current,
        (...a) => cb.current(...a),
        host,
        w,
        () => Date.now() + offset.current,
      );
      load(false);
    } catch (e) {
      console.error(e);
      failed(true);
      load(false);
    }
    return () => {
      active = false;
      clearTimeout(retry);
      clearInterval(interval);
      clearInterval(ping);
      clearInterval(poll);
      ws.current?.close();
      scene.current?.dispose();
    };
  }, []);
  useLayoutEffect(() => {
    scene.current?.update(w);
  }, [w]);
  useEffect(() => {
    enlarge(false);
    open("");
  }, [p]);
  useEffect(() => {
    if (menu || zoom) scene.current?.stop();
  }, [menu, zoom]);
  async function manage(op) {
    try {
      const s = await api({ op });
      if (op === "reset") {
        receive(s);
        open("Invite");
      } else exit(s);
    } catch (e) {
      notice(e.message);
    }
  }
  async function add(e) {
    const files = [...e.target.files];
    try {
      for (const file of files) {
        notice("Uploading…");
        receive(await upload(file));
      }
      notice("Saved");
    } catch (e) {
      notice(e.message);
    }
  }
  const age = clock - w.finale,
    show = w.finale && age > 2700 && age < 20000 && hidden !== w.finale;
  useEffect(() => {
    if (!w.flying) setCamera(0);
  }, [w.flying]);
  useEffect(() => {
    if (
      w.flying &&
      w.hearts?.flightAt === w.flightAt &&
      Date.now() + offset.current - w.hearts.at < 3000
    )
      setCamera(1);
  }, [w.hearts?.at, w.flightAt, w.flying]);
  const canIgnite = host && (p === 6 || w.flying);
  const canLead = host || !w.holdingHands;
  const video = videoId(w.song);
  const synced = w.playback && w.playback.video === video ? w.playback : null;
  const [playing, play] = useState(null);
  const [soundOff, setSoundOff] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const movie = w.watching && video && playing === video;
  const iframeRef = useRef(null);
  const playerRef = useRef(null);
  const playerReady = useRef(false);
  const suppressSyncUntil = useRef(0);
  const lastSeq = useRef(0);
  const latestPlayback = useRef(synced);
  latestPlayback.current = synced;
  const prevSfx = useRef({
    finale: w.finale,
    hearts: w.hearts?.at,
    place: w.place,
    holding: w.holdingHands,
    holdReq: w.holdRequest?.at || 0,
    leaveReq: w.leaveRequest?.at || 0,
    action: w.action?.at || 0,
    flying: !!w.flying,
    photo: w.photo,
    inspect: !!w.inspect,
    watching: !!w.watching,
    riding: !!w.riding,
    speed: w.speed,
    emotes: (w.emotes || []).map((e) => e?.at || 0),
  });
  useEffect(() => {
    try {
      const savedSfx = localStorage.getItem("isle-sfx");
      const savedMusic = localStorage.getItem("isle-music");
      if (savedSfx === "0") {
        setSoundOff(true);
        setMuted(true);
      }
      if (savedMusic === "0") {
        setMusicOn(false);
        setMusicEnabled(false);
      }
    } catch {}
    const unlock = () => unlockAudio();
    const vis = () => setMusicPaused(document.hidden || movie || audioPlaying);
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      document.removeEventListener("visibilitychange", vis);
      setMusicPaused(true);
    };
  }, []);
  useEffect(() => {
    setMusicPaused(movie || audioPlaying);
  }, [movie, audioPlaying]);
  useEffect(() => {
    if (menu) playClick();
  }, [menu]);
  useEffect(() => {
    const prev = prevSfx.current;
    const nowMs = Date.now() + offset.current;
    if (w.finale && w.finale !== prev.finale && nowMs - w.finale < 6000)
      playFireworksShow(8);
    if (
      w.hearts?.at &&
      w.hearts.at !== prev.hearts &&
      nowMs - w.hearts.at < 6000
    )
      playFireworksShow(5);
    if (w.place !== prev.place) playTravel();
    if (w.holdingHands !== prev.holding) playApprove();
    if (
      (w.holdRequest?.at && w.holdRequest.at !== prev.holdReq) ||
      (w.leaveRequest?.at && w.leaveRequest.at !== prev.leaveReq)
    )
      playRequest();
    if (w.action?.at && w.action.at !== prev.action && nowMs - w.action.at < 4000)
      playAction(w.action.n);
    if (!!w.flying !== prev.flying) playBalloon();
    if (!!w.watching !== prev.watching || !!w.riding !== prev.riding)
      playSeat();
    if (w.speed !== prev.speed) playSwing();
    if ((w.inspect && !prev.inspect) || (w.inspect && w.photo !== prev.photo))
      playPhoto();
    (w.emotes || []).forEach((e, i) => {
      if (e?.at && e.at !== prev.emotes[i] && nowMs - e.at < 3500)
        playEmote();
    });
    prevSfx.current = {
      finale: w.finale,
      hearts: w.hearts?.at,
      place: w.place,
      holding: w.holdingHands,
      holdReq: w.holdRequest?.at || 0,
      leaveReq: w.leaveRequest?.at || 0,
      action: w.action?.at || 0,
      flying: !!w.flying,
      photo: w.photo,
      inspect: !!w.inspect,
      watching: !!w.watching,
      riding: !!w.riding,
      speed: w.speed,
      emotes: (w.emotes || []).map((e) => e?.at || 0),
    };
  }, [
    w.finale,
    w.hearts?.at,
    w.place,
    w.holdingHands,
    w.holdRequest?.at,
    w.leaveRequest?.at,
    w.action?.at,
    w.flying,
    w.photo,
    w.inspect,
    w.watching,
    w.riding,
    w.speed,
    w.emotes,
  ]);
  useEffect(() => {
    play(null);
    lastSeq.current = 0;
  }, [w.song, w.watching]);
  useEffect(() => {
    if (w.watching && video && synced?.playing) play(video);
  }, [w.watching, video, synced?.playing]);
  useEffect(() => {
    if (!movie || !iframeRef.current) return;
    let cancelled = false;
    playerReady.current = false;
    function initPlayer() {
      if (cancelled || !iframeRef.current || !window.YT?.Player) return;
      try {
        playerRef.current = new window.YT.Player(iframeRef.current, {
          events: {
            onReady(ev) {
              if (cancelled) return;
              playerReady.current = true;
              const pb = latestPlayback.current;
              if (pb) {
                lastSeq.current = pb.seq;
                suppressSyncUntil.current = Date.now() + 900;
                const target = positionAt(pb, Date.now() + offset.current);
                if (target > 0.5) ev.target.seekTo?.(target, true);
                if (pb.rate && ev.target.getPlaybackRate?.() !== pb.rate)
                  ev.target.setPlaybackRate?.(pb.rate);
                if (pb.playing) ev.target.playVideo?.();
                else ev.target.pauseVideo?.();
              }
            },
            onStateChange(ev) {
              if (cancelled || Date.now() < suppressSyncUntil.current) return;
              if (ev.data !== 1 && ev.data !== 2) return;
              const sec = ev.target.getCurrentTime?.() || 0;
              const rate = ev.target.getPlaybackRate?.() || 1;
              cb.current("playback", 0, {
                video,
                playing: ev.data === 1,
                seconds: sec,
                rate,
                at: Date.now() + offset.current,
              });
            },
            onPlaybackRateChange(ev) {
              if (cancelled || Date.now() < suppressSyncUntil.current) return;
              const sec = ev.target.getCurrentTime?.() || 0;
              const st = ev.target.getPlayerState?.();
              cb.current("playback", 0, {
                video,
                playing: st === 1,
                seconds: sec,
                rate: ev.data || 1,
                at: Date.now() + offset.current,
              });
            },
          },
        });
      } catch {}
    }
    if (window.YT?.Player) {
      initPlayer();
    } else {
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const s = document.createElement("script");
        s.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(s);
      }
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevReady?.();
        initPlayer();
      };
    }
    const seekWatch = setInterval(() => {
      const pInst = playerRef.current;
      const pb = latestPlayback.current;
      if (
        !playerReady.current ||
        !pInst?.getCurrentTime ||
        !pb ||
        Date.now() < suppressSyncUntil.current
      )
        return;
      const cur = pInst.getCurrentTime();
      const expected = positionAt(pb, Date.now() + offset.current);
      if (Math.abs(cur - expected) > 1.8) {
        const st = pInst.getPlayerState?.();
        cb.current("playback", 0, {
          video,
          playing: st === undefined ? pb.playing : st === 1,
          seconds: cur,
          rate: pInst.getPlaybackRate?.() || pb.rate || 1,
          at: Date.now() + offset.current,
        });
      }
    }, 500);
    return () => {
      cancelled = true;
      clearInterval(seekWatch);
      playerReady.current = false;
      try {
        playerRef.current?.destroy?.();
      } catch {}
      playerRef.current = null;
    };
  }, [movie, video]);
  useEffect(() => {
    if (!synced || !playerReady.current || !playerRef.current) return;
    if (synced.seq === lastSeq.current) return;
    lastSeq.current = synced.seq;
    const pInst = playerRef.current;
    const targetSec = positionAt(synced, Date.now() + offset.current);
    suppressSyncUntil.current = Date.now() + 900;
    try {
      const cur = pInst.getCurrentTime?.() || 0;
      if (Math.abs(cur - targetSec) > 1.2) pInst.seekTo?.(targetSec, true);
      if (synced.rate && pInst.getPlaybackRate?.() !== synced.rate)
        pInst.setPlaybackRate?.(synced.rate);
      if (synced.playing) pInst.playVideo?.();
      else pInst.pauseVideo?.();
    } catch {}
  }, [synced?.seq, synced?.playing, synced?.seconds, synced?.at, synced?.rate]);
  function controlVideo(nextPlaying, delta = 0) {
    const nowMs = Date.now() + offset.current;
    const pInst = playerRef.current;
    const baseSec =
      playerReady.current && pInst?.getCurrentTime
        ? pInst.getCurrentTime()
        : synced
          ? positionAt(synced, nowMs)
          : 0;
    const nextSec = Math.max(0, baseSec + delta);
    const rate =
      (playerReady.current && pInst?.getPlaybackRate?.()) || synced?.rate || 1;
    suppressSyncUntil.current = Date.now() + 900;
    if (playerReady.current && pInst) {
      try {
        if (delta !== 0) pInst.seekTo?.(nextSec, true);
        if (nextPlaying) pInst.playVideo?.();
        else pInst.pauseVideo?.();
      } catch {}
    }
    send("playback", 0, {
      video,
      playing: nextPlaying,
      seconds: nextSec,
      rate,
      at: nowMs,
    });
  }
  useEffect(() => {
    function key(e) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === "escape") {
        if (menu) open("");
        else if (zoom) enlarge(false);
        else if (show) hide(w.finale);
        else if (movie) play(null);
        else if (w.inspect) cb.current("photo", -1);
        else if (canLead && w.flying) cb.current("flight");
        else if (canLead && (w.riding || w.watching))
          cb.current(w.riding ? "ride" : "seat");
        return;
      }
      if (
        menu ||
        zoom ||
        show ||
        e.target.closest?.("input,textarea,select,[contenteditable]")
      )
        return;
      if (k === "m") open("Island map");
      if (k === "p") open("Open Theater");
      if (k === "h" && host)
        cb.current(
          w.holdingHands
            ? w.leaveRequest
              ? "leaveCancel"
              : "leaveAsk"
            : w.holdRequest
              ? "holdCancel"
              : "holdAsk",
        );
      if (k === "v" && w.flying) cycleView();
      if (k === "f" && canIgnite) cb.current("hearts");
      if (k === "f" && p === 4 && host) cb.current("finale");
      if (k === "e" && canLead) {
        if (p === 7) cb.current("flight");
        if (p === 4 || p === 2) cb.current(p === 4 ? "ride" : "seat");
        if (p === 5 || p === 1) cb.current("place", p === 5 ? 1 : 5);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [p, menu, zoom, show, w, host, canLead, movie]);
  const picker = (audio) => (
    <label className="drop">
      {audio
        ? "Add your own MP3 · Under 4 MB"
        : "Add photos · " + w.photos.length + " / 15"}
      <input
        type="file"
        accept={audio ? "audio/mpeg" : "image/*"}
        multiple={!audio}
        onChange={add}
      />
    </label>
  );
  return (
    <main
      data-turn={rotation}
      data-cinema={!!w.watching}
      data-view={w.flying ? ["near", "island", "wide"][camera] : "near"}
      className={
        "game " +
        (!w.flying &&
        !w.watching &&
        !w.riding &&
        !w.inspect &&
        (host || !w.holdingHands)
          ? "canWalk"
          : "")
      }
    >
      <div className="view" ref={canvas} />
      {!w.watching && !w.inspect && !show && (
        <div className="pcGuide">
          {canLead && !w.riding && !w.flying && (
            <span>
              <kbd>WASD</kbd> Walk
            </span>
          )}
          <span>
            <kbd>Q</kbd> <kbd>R</kbd> Turn
          </span>
          <span>
            <kbd>M</kbd> Map
          </span>
          {((p === 4 && host) || canIgnite) && (
            <span>
              <kbd>F</kbd> Fireworks
            </span>
          )}
        </div>
      )}
      {w.watching && (
        <div className="screen">
          {movie ? (
            <iframe
              ref={iframeRef}
              key={video}
              src={
                "https://www.youtube-nocookie.com/embed/" +
                video +
                "?enablejsapi=1&playsinline=1&autoplay=1&rel=0" +
                (typeof window !== "undefined"
                  ? "&origin=" + encodeURIComponent(location.origin)
                  : "")
              }
              title="Open Theater"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
            />
          ) : (
            <button
              className="poster"
              aria-label={video ? "Play video" : "Choose a video"}
              onClick={() => {
                if (!video) return open("Open Theater");
                canvas.current.parentElement.querySelector("audio")?.pause();
                play(video);
                send("playback", 0, {
                  video,
                  playing: true,
                  seconds: synced
                    ? positionAt(synced, Date.now() + offset.current)
                    : 0,
                  rate: synced?.rate || 1,
                  at: Date.now() + offset.current,
                });
              }}
            >
              <small>✦ &nbsp; OPEN THEATER &nbsp; ✦</small>
              <strong>Under the stars</strong>
              <span>{video ? "▶  Play video" : "Choose a video"}</span>
            </button>
          )}
        </div>
      )}
      <div className="joystick" aria-label="Walk" role="group">
        <i />
      </div>
      {loading && <div className="loading">Lighting the lanterns…</div>}
      {fail && (
        <div className="fallback">3D unavailable. Enable WebGL and reload.</div>
      )}
      <div className="hud">
        <button
          aria-label="Settings"
          className="pill round"
          onClick={() => open("Settings")}
        >
          <Settings />
        </button>
        <div className="names" title={w.names.join(" & ")}>
          <h2>
            {w.names[0]} <em>&</em> {w.names[1]}
          </h2>
          <small>
            {demo
              ? "Sample island"
              : (live ? "● Live" : "Connecting") +
                " · " +
                (host
                  ? state.joined
                    ? "Partner joined"
                    : "Creator"
                  : "Partner")}
          </small>
        </div>
        {demo ? (
          <button
            className="pill round"
            aria-label="Exit demo"
            onClick={() => exit()}
          >
            <X />
          </button>
        ) : host ? (
          <button
            aria-label="Invite"
            className="pill round"
            onClick={() => open("Invite")}
          >
            <Share2 />
          </button>
        ) : (
          <span />
        )}
      </div>
      {portrait && (
        <button
          className="pill round turnButton"
          aria-label={rotation ? "Return to portrait" : "Rotate to landscape"}
          onClick={() => rotate(rotation ? 0 : 1)}
        >
          {rotation ? <Smartphone /> : <RotateCw />}
        </button>
      )}
      <div className="location">{places[p] || "Gallery steps"}</div>
      {w.emotes.map((e, i) =>
        e && clock - e.at < 3200 ? (
          <div key={e.at + "-" + i} className={"emoji e" + i}>
            {emotes[e.n]}
            <small>{w.names[i]}</small>
          </div>
        ) : null,
      )}
      {show ? (
        <section className="wish" onClick={() => hide(w.finale)}>
          <div className="eyebrow">✦ &nbsp; AT MIDNIGHT &nbsp; ✦</div>
          <h1>
            Happy <em>New Year!</em>
          </h1>
          <p>{w.message || wish}</p>
          <button className="quiet">Back to the stars</button>
        </section>
      ) : null}
      {note && <div className="notice">{note}</div>}
      {!host && w.holdRequest && (
        <div className="holdPrompt" role="alert">
          <span>
            {w.names[0]} asks to hold hands. Join them and follow their lead?
          </span>
          <div className="holdActions">
            <button className="pill" onClick={() => send("holdAccept")}>
              <Heart /> Approve
            </button>
            <button className="pill quiet" onClick={() => send("holdDecline")}>
              Decline
            </button>
          </div>
        </div>
      )}
      {!host && w.leaveRequest && (
        <div className="holdPrompt" role="alert">
          <span>{w.names[0]} asks to leave hands</span>
          <div className="holdActions">
            <button className="pill" onClick={() => send("leaveAccept")}>
              Approve
            </button>
            <button className="pill quiet" onClick={() => send("leaveDecline")}>
              Stay holding
            </button>
          </div>
        </div>
      )}
      <section
        className={
          "controls" +
          (w.flying || w.riding || w.watching ? " seated" : "") +
          (show ? " celebrating" : "")
        }
      >
        {host &&
          (w.holdingHands ? (
            w.leaveRequest ? (
              <button className="pill lead" onClick={() => send("leaveCancel")}>
                <Heart /> Asking to leave hands · Cancel
              </button>
            ) : (
              <button className="pill lead" onClick={() => send("leaveAsk")}>
                <Heart /> Leave hands
              </button>
            )
          ) : w.holdRequest ? (
            <button className="pill lead" onClick={() => send("holdCancel")}>
              <Heart /> Asking to hold hands · Cancel
            </button>
          ) : (
            <button className="pill lead" onClick={() => send("holdAsk")}>
              <Heart /> Hold hands
            </button>
          ))}
        {p === 0 && (
          <button className="pill lead" onClick={() => open("Island map")}>
            <Footprints />
            {host
              ? "Explore island"
              : w.holdingHands
                ? "Holding hands with " + w.names[0]
                : "Walk freely"}
          </button>
        )}
        {(p === 1 || p === 5) && (host || !w.holdingHands) && (
          <button
            className="pill"
            onClick={() => send("place", p === 1 ? 5 : 1)}
          >
            {p === 1 ? "Exit gallery" : "Enter gallery"}
          </button>
        )}
        {p === 1 && (
          <div className="strip">
            {w.photos.length > 0 && (
              <button
                aria-label={w.inspect ? "Walk gallery" : "Inspect photo"}
                onClick={() =>
                  w.inspect ? send("photo", -1) : send("photo", w.photo)
                }
              >
                {w.inspect ? <Footprints /> : <Images />}
              </button>
            )}
            {w.photos.length > 0 ? (
              <>
                <button
                  aria-label="Previous photo"

                  onClick={() =>
                    send(
                      "photo",
                      (w.photo + w.photos.length - 1) % w.photos.length,
                    )
                  }
                >
                  <ChevronLeft />
                </button>
                <button onClick={() => enlarge(true)}>
                  <Expand /> {w.photo + 1} / {w.photos.length}
                </button>
                <button
                  aria-label="Next photo"

                  onClick={() => send("photo", (w.photo + 1) % w.photos.length)}
                >
                  <ChevronRight />
                </button>
              </>
            ) : (
              <button onClick={() => open("Gallery")}>
                {demo
                  ? "Sample gallery"
                  : host
                    ? "Hang your photos"
                    : "Waiting for photos"}
              </button>
            )}
            {host && !demo && w.photos.length > 0 && (
              <button aria-label="Add photos" onClick={() => open("Gallery")}>
                +
              </button>
            )}
          </div>
        )}
        {p === 2 && canLead && (
          <button className="pill lead" onClick={() => send("seat")}>
            <kbd aria-hidden="true">E</kbd>
            {w.watching ? "Stand up" : "Take a seat"}
          </button>
        )}
        {p === 2 && (
          <button className="pill" onClick={() => open("Open Theater")}>
            <Music2 />
            {video ? "Change video" : "Choose video"}
          </button>
        )}
        {movie && (
          <div className="strip">
            <button onClick={() => controlVideo(!(synced?.playing ?? true))}>
              {synced?.playing === false ? "Play" : "Pause"}
            </button>
            <button
              aria-label="Rewind 10 seconds"
              onClick={() => controlVideo(synced?.playing ?? true, -10)}
            >
              -10s
            </button>
            <button
              aria-label="Forward 10 seconds"
              onClick={() => controlVideo(synced?.playing ?? true, 10)}
            >
              +10s
            </button>
            <button
              onClick={() => {
                if (synced?.playing) controlVideo(false);
                play(null);
              }}
            >
              Stop video
            </button>
          </div>
        )}
        {p === 7 && canLead && (
          <button className="pill lead" onClick={() => send("flight")}>
            <kbd aria-hidden="true">E</kbd>
            {w.flying
              ? "Land balloon"
              : w.airborne[1] || w.airborne[0]
                ? "Join flight"
                : "Board balloon"}
          </button>
        )}
        {w.flying && (
          <button className="pill" onClick={cycleView}>
            <kbd aria-hidden="true">V</kbd>
            {["Island view", "Wide view", "Basket view"][camera]}
          </button>
        )}
        {canIgnite && (
          <button className="pill lead" onClick={() => send("hearts")}>
            <Sparkles />
            Heart fireworks
          </button>
        )}
        {p === 4 && (host || !w.holdingHands) && (
          <button className="pill" onClick={() => send("ride")}>
            <kbd aria-hidden="true">E</kbd>
            {w.riding ? "Get off" : "Board wheel"}
          </button>
        )}
        {p === 4 && host && (
          <button
            className="pill lead"
            disabled={!host}
            onClick={() => send("finale")}
          >
            <Sparkles /> Launch fireworks
          </button>
        )}
        {host && (p === 3 || p === 4) && (
          <div className="strip">
            {(p === 3 ? dances : speeds).map((x, i) => (
              <button
                key={x}
                disabled={!host}
                className={i === (p === 3 ? w.dance : w.speed) ? "active" : ""}
                onClick={() => send(p === 3 ? "dance" : "speed", i)}
              >
                {x}
              </button>
            ))}
          </div>
        )}
        <div className="dock">
          {[
            ["Island map", Map, "Map"],
            ["Emotes", Smile, "Emotes"],
            ["Together", Heart, "Together"],
            ["Open Theater", Music2, "Song"],
          ].map(([name, Icon, label]) => (
            <button key={name} onClick={() => open(name)}>
              <Icon />
              {label}
            </button>
          ))}
        </div>
      </section>
      {zoom && (
        <button className="overlay" onClick={() => enlarge(false)}>
          <img className="zoom" alt="Our memory" src={w.photos[w.photo]} />
          <X />
        </button>
      )}
      {w.audio && (
        <audio
          className={menu === "Open Theater" ? "player" : "stored"}
          controls
          loop
          src={w.audio}
          onPlay={() => setAudioPlaying(true)}
          onPause={() => setAudioPlaying(false)}
          onEnded={() => setAudioPlaying(false)}
        />
      )}
      {menu && (
        <div className="overlay" onClick={() => open("")}>
          <div
            role="dialog"
            aria-label={menu}
            className="panel"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close"
              aria-label="Close"
              onClick={() => open("")}
            >
              <X />
            </button>
            <h2>{menu}</h2>
            {menu === "Island map" && (
              <>
                <p>
                  {!host && w.holdingHands
                    ? "Your partner leads the way."
                    : "Walk the bridges or jump below."}
                </p>
                <p>
                  {w.names[host ? 1 : 0]} ·{" "}
                  {places[w.zones[host ? 1 : 0]] || "Gallery steps"}
                </p>
                <svg
                  className="isleMap"
                  viewBox="-36 -63 72 91"
                  role="img"
                  aria-label="Island paths and player locations"
                >
                  {bridges.map(([a, b]) => (
                    <line
                      key={a + "-" + b}
                      x1={centers[a][0]}
                      y1={centers[a][2]}
                      x2={centers[b][0]}
                      y2={centers[b][2]}
                      stroke="#d89585"
                      strokeWidth="1.6"
                    />
                  ))}
                  {centers.map(([x, , z], i) => (
                    <g key={i}>
                      <circle
                        cx={x}
                        cy={z}
                        r="9.55"
                        fill="#462948"
                        stroke={siteOf(p) === i ? "#ffcb93" : "#94698c"}
                        strokeWidth=".42"
                      />
                      <text
                        x={x}
                        y={z - (i === 2 ? 5 : 3)}
                        textAnchor="middle"
                        fill="#fff2d9"
                        fontSize="2.6"
                      >
                        {
                          [
                            "Entrance",
                            "Gallery",
                            <tspan key="theater">
                              Open
                              <tspan x={x} dy="2.8">
                                Theater
                              </tspan>
                            </tspan>,
                            "Dance",
                            "Jhula",
                            "Hearts",
                            "Balloon",
                            "Castle",
                          ][i]
                        }
                      </text>
                    </g>
                  ))}
                  {w.zones.map((n, i) => {
                    const [x, , z] = centers[siteOf(n)],
                      [dx, dz] = n === 1 ? [0, 0] : w.positions[i];
                    return (
                      <circle
                        key={i}
                        cx={x + dx + (i ? 0.8 : -0.8)}
                        cy={z + dz}
                        r="1.18"
                        stroke="#231333"
                        strokeWidth=".37"
                        fill={i === (host ? 0 : 1) ? "#ffacba" : "#8effea"}
                      />
                    );
                  })}
                </svg>
                <p className="legend">Pink · You &nbsp; Mint · Partner</p>
                <div className="destinations">
                  {places.map((title, i) => {
                    if (i === 5) return null;
                    const Icon = icons[i];
                    return (
                      <button
                        key={title}
                        disabled={!host && w.holdingHands}
                        className={"choice " + (i === p ? "selected" : "")}
                        onClick={() => {
                          send("place", i);
                          open("");
                        }}
                      >
                        <Icon />
                        {title}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            {(menu === "Together" || menu === "Emotes") && (
              <div className={menu === "Emotes" ? "reactions" : "choices"}>
                {(menu === "Emotes" ? emotes : actions).map((a, i) => (
                  <button
                    className="choice"
                    key={a}
                    onClick={() => {
                      send(menu === "Emotes" ? "emote" : "action", i);
                      open("");
                    }}
                  >
                    {a}
                  </button>
                ))}
              </div>
            )}
            {menu === "Invite" && (
              <>
                {state.joined ? (
                  <>
                    <p>Your partner has claimed their place.</p>
                    <button
                      className="choice"
                      onClick={() => {
                        if (
                          confirm(
                            "Disconnect your partner and replace their link?",
                          )
                        )
                          manage("reset");
                      }}
                    >
                      Replace invitation
                    </button>
                  </>
                ) : (
                  <>
                    <p>Send this private, single-use link to {w.names[1]}.</p>
                    <input
                      readOnly
                      value={link}
                      onFocus={(e) => e.target.select()}
                    />
                    <button
                      className="primary"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(link);
                          notice("Copied");
                        } catch {
                          notice("Select and copy the link above");
                        }
                      }}
                    >
                      <Copy />
                      Copy invite
                    </button>
                    {navigator.share && (
                      <button
                        className="choice"
                        onClick={() =>
                          navigator
                            .share({ title: "Midnight Isle", url: link })
                            .catch(() => {})
                        }
                      >
                        Share invitation
                      </button>
                    )}
                  </>
                )}
              </>
            )}
            {menu === "Settings" && (
              <>
                <fieldset className="directions">
                  <legend>Phone orientation</legend>
                  {[
                    [0, "Auto", Smartphone],
                    [-1, "Left", RotateCcw],
                    [1, "Right", RotateCw],
                  ].map(([n, label, Icon]) => (
                    <button
                      key={label}
                      aria-pressed={turn === n}
                      onClick={() => rotate(n)}
                    >
                      <Icon />
                      {label}
                    </button>
                  ))}
                </fieldset>
                <small>
                  {portrait
                    ? "Turn your phone sideways or choose Left or Right if rotation is locked."
                    : "Landscape detected. Left and Right apply when your screen is upright."}
                </small>
                <p>
                  Walk with the joystick, WASD or arrows. Drag or use Q and R to
                  turn. Double-click or press C to reset the camera. Press M for
                  the map, P for Open Theater and E to enter the gallery, take a
                  seat or board the wheel. Press E again to leave. The creator
                  can press H for hand requests and F for fireworks at Heart
                  Plaza, on the balloon or at the wheel. Press E to board or
                  land the balloon. Drag to look around in flight and press V to
                  change views.{" "}
                  {host
                    ? "You can also ask to hold hands so your partner walks with you."
                    : "You can walk freely or accept when your partner asks to hold hands."}
                </p>
                <button
                  className="choice"
                  onClick={() => {
                    const next = !musicOn;
                    setMusicOn(next);
                    setMusicEnabled(next);
                    try {
                      localStorage.setItem("isle-music", next ? "1" : "0");
                    } catch {}
                  }}
                >
                  Background music: {musicOn ? "On" : "Off"}
                </button>
                <button
                  className="choice"
                  onClick={() => {
                    const next = !soundOff;
                    setSoundOff(next);
                    setMuted(next);
                    try {
                      localStorage.setItem("isle-sfx", next ? "0" : "1");
                    } catch {}
                  }}
                >
                  Sound effects: {soundOff ? "Off" : "On"}
                </button>
                {demo ? (
                  <button className="choice" onClick={() => exit()}>
                    Exit demo
                  </button>
                ) : host ? (
                  <>
                    <button className="choice" onClick={() => manage("logout")}>
                      Sign out
                    </button>
                    <button
                      className="choice"
                      onClick={() => {
                        if (
                          confirm(
                            "Permanently remove this island and its photos?",
                          )
                        )
                          manage("close");
                      }}
                    >
                      Delete island
                    </button>
                  </>
                ) : (
                  <button
                    className="choice"
                    onClick={() => {
                      if (confirm("You will need a new invitation to return."))
                        manage("logout");
                    }}
                  >
                    Leave island
                  </button>
                )}
              </>
            )}
            {menu === "Gallery" &&
              (host && !demo ? (
                picker(false)
              ) : (
                <p>Personal photos appear here once the creator adds them.</p>
              ))}
            {menu === "Open Theater" && (
              <>
                {video && (
                  <p>
                    Video ready.{" "}
                    {w.watching
                      ? "Choose Play video on the screen."
                      : "Take a seat at Open Theater to watch."}
                  </p>
                )}
                {video && !w.watching && canLead && (
                  <button
                    className="choice"
                    onClick={() => {
                      send(p === 2 ? "seat" : "place", 2);
                      open("");
                    }}
                  >
                    {p === 2 ? "Take a seat" : "Go to theater"}
                  </button>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const song = e.target.elements.song.value.trim();
                    if (!videoId(song))
                      return notice("Enter a YouTube video link");
                    send("song", 0, { song });
                    if (w.watching) open("");
                  }}
                >
                  <label>
                    Shared YouTube video or movie link
                    <input
                      key={w.song}
                      type="url"
                      name="song"
                      required
                      defaultValue={w.song}
                      placeholder="https://youtu.be/…"
                    />
                  </label>
                  <button className="choice">Update for both</button>
                </form>
                {host && !demo && picker(true)}
                <small>
                  Each player presses play on their own device. If a video
                  blocks embedding, choose another link.
                </small>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
