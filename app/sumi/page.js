"use client";

import "./flight.css";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Lenis from "lenis";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Copy, Pause, Play, SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import * as sfx from "../components/sfx";
import Brush from "./Brush";
import { createSound } from "./sound";
import { HOLD, LINES, RESULT, SCORE, SPOTS, T as OLD, real } from "./times";
import { EMAIL, LINKEDIN, PHONE, before, chapters, notes, photos, projects, reel } from "./content";

const T = { ...OLD, sea: real(OLD.sea), coil: real(OLD.coil), stops: OLD.stops.map(real), bike: OLD.bike.map(real), total: real(OLD.total) };

/*
  SUMI

  You draw a line. It opens an eye, tears itself off the page and takes him with it: through
  the peaks, through four paper walls, under a wave and down the middle of its own coils, up
  into a storm to make five deliveries, down the throat of a deadline, out over the clouds
  where he rides his bike down its back, and in the end it lies down as a word. 己: "self".

  ./flight.js is the track, ./times.js the timetable, ./beast.js the dragon, ./rider.js him,
  ./world.js what they fly through (with ./wave.js, ./deadline.js and ./fire.js), ./stage.js the ink, and ./film.js directs. The shapes are
  baked by scripts/sumi-dragon.mjs.

  Earlier versions: /sumi/first (also what you get if you've asked for less motion),
  /sumi/second, /sumi/third, /sumi/fourth and /sumi/fifth.
*/

const RETURN = "sh-sumi-dragon-y", BACK = "sh-work-back", HERE = "/sumi";
const FONTS = "https://fonts.googleapis.com/css2?family=Yuji+Syuku&display=swap";

function CopyEmail() {
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!copied) return; const timer = window.setTimeout(() => setCopied(false), 1800); return () => window.clearTimeout(timer); }, [copied]);
  return (
    <button type="button" className="fl-icon" onClick={() => navigator.clipboard?.writeText(EMAIL).then(() => setCopied(true)).catch(() => {})} aria-label={copied ? "Email copied" : "Copy email address"}>
      {copied ? <Check weight="bold" aria-hidden="true" /> : <Copy weight="bold" aria-hidden="true" />}
    </button>
  );
}

export default function Sumi() {
  const rootRef = useRef(null), canvasRef = useRef(null), lenisRef = useRef(null), filmRef = useRef(null), playRef = useRef(() => {});
  const [state, setState] = useState("loading"), [build, setBuild] = useState(0);   // loading, ready, or flat: no WebGL, or asked for less motion
  const [here, setHere] = useState(0), [left, setLeft] = useState(5), [night, setNight] = useState("0"), [end, setEnd] = useState(false), [drawn, setDrawn] = useState(false), [moved, setMoved] = useState(false), [playing, setPlaying] = useState(false), [Quiet, setQuiet] = useState(null), [burnt, setBurnt] = useState(0);
  const heard = useSyncExternalStore(sfx.subscribe, sfx.isEnabled, () => true);

  useEffect(() => { if (state === "flat") import("./first/page").then((m) => setQuiet(() => m.default)); }, [state]);

  useEffect(() => {
    const root = rootRef.current, canvas = canvasRef.current, off = []; if (!root) return;
    const listen = (target, name, fn, options) => { target.addEventListener(name, fn, options); off.push(() => target.removeEventListener(name, fn, options)); };
    let back = null, gone = false, raf = 0, film = null, lenis = null; try { back = window.sessionStorage.getItem(RETURN); } catch {}
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || new URLSearchParams(window.location.search).has("still")) { setState("flat"); return; }
    const sound = createSound(sfx.isEnabled, sfx.getLevel); off.push(sound.stop, sfx.subscribe(sound.refresh));
    ["pointerdown", "pointerup", "keydown"].forEach((name) => listen(window, name, sound.start)); listen(document, "visibilitychange", sound.refresh);
    listen(root, "click", (e) => { if (e.target.closest("a,button")) sound.play("press"); });

    (async () => {
      const { createFilm } = await import("./film"); if (gone) return;
      try { film = await createFilm(root, { canvas, sound, onHere: setHere, onLeft: setLeft, onTone: setNight, onDrawn: setDrawn, onEnd: setEnd, onBurnt: setBurnt }); } catch (error) { console.error(error); if (!gone) setState("flat"); return; }
      if (gone) { film.dispose(); return; } filmRef.current = film; setState("ready");
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); if (gone) return;
      lenis = lenisRef.current = new Lenis({ lerp: .07, wheelMultiplier: .9 }); const screens = () => window.scrollY / window.innerHeight;
      const hash = window.location.hash.slice(1), to = back !== null ? Number(back) : hash in SPOTS ? SPOTS[hash] : null;
      if (to) { film.skip(); window.scrollTo({ top: to * window.innerHeight, behavior: "instant" }); } else if (screens() > .3) film.skip(); try { window.sessionStorage.removeItem(RETURN); } catch {}
      let last = performance.now(), width = window.innerWidth; const born = last;
      const tick = (now) => { raf = requestAnimationFrame(tick); const dt = (now - last) / 1000 || .016; last = now; lenis.raf(now); const y = screens(); film.frame(now / 1000, Math.max(.001, dt), y); if (now - born > 5200) film.own(); setMoved(y > .12); };
      raf = requestAnimationFrame(tick);
      listen(window, "resize", () => { if (window.matchMedia("(pointer: coarse)").matches && window.innerWidth === width) return; width = window.innerWidth; const y = film.v; if (film.resize()) { try { window.sessionStorage.setItem(RETURN, String(y)); } catch {} setState("loading"); setBuild((b) => b + 1); return; } requestAnimationFrame(() => { lenis.resize(); if (y > .1) lenis.scrollTo(y * window.innerHeight, { immediate: true, force: true }); }); });

      // Your hand: it draws, it stirs, and now and then it annoys the dragon.
      let px = 0, py = 0; const at = (e) => [e.clientX / window.innerWidth * 2 - 1, 1 - e.clientY / window.innerHeight * 2];
      listen(window, "pointermove", (e) => { const [x, y] = at(e); film.point(x, y, (x - px) * .5, (y - py) * .5); px = x; py = y; }, { passive: true });
      listen(canvas, "pointerdown", (e) => { if (e.button) return; const [x, y] = at(e); px = x; py = y; if (film.press(x, y)) { lenis.stop(); try { canvas.setPointerCapture(e.pointerId); } catch {} } });
      const up = () => { film.lift(); lenis.start(); }; ["pointerup", "pointercancel"].forEach((name) => listen(window, name, up));
      listen(canvas, "touchmove", (e) => { if (film.v < .06 && !film.line.done) e.preventDefault(); }, { passive: false });

      listen(root, "focusin", (e) => { if (!e.target.matches(":focus-visible")) return; const spot = e.target.closest("[data-spot]"); if (spot && Math.abs(+spot.dataset.spot - film.v) > .4) lenis.scrollTo(+spot.dataset.spot * window.innerHeight, { duration: 1.6, force: true }); });
      if (process.env.NODE_ENV !== "production") window.__sumi = { film, sound, lenis, go: (y) => { film.skip(); lenis.scrollTo(y * window.innerHeight, { immediate: true, force: true }); } };

      playRef.current = (on) => { setPlaying(on); film.auto = on; if (!on) return lenis.scrollTo(window.scrollY, { immediate: true }); film.own(); const far = document.documentElement.scrollHeight - window.innerHeight - window.scrollY; lenis.scrollTo("bottom", { duration: Math.max(1, far / window.innerHeight * 2.1), easing: (t) => t, onComplete: () => { film.auto = false; setPlaying(false); } }); };
      const mine = () => { film.auto = false; setPlaying(false); }; ["wheel", "touchmove"].forEach((name) => listen(window, name, mine, { passive: true }));
      listen(window, "keydown", (e) => { if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(e.key) && !e.target.closest?.("button")) { mine(); lenis.scrollTo(window.scrollY, { immediate: true }); } });
    })();
    return () => { gone = true; cancelAnimationFrame(raf); lenis?.destroy(); lenisRef.current = null; filmRef.current = null; film?.dispose(); off.forEach((fn) => fn?.()); };
  }, [build]);

  const go = (id) => (event) => { event.preventDefault(); const film = filmRef.current; setPlaying(false); if (!film) return; film.own(); const to = SPOTS[id] * window.innerHeight, far = Math.abs(to - window.scrollY) / window.innerHeight; lenisRef.current.scrollTo(to, { duration: Math.min(5, 1.4 + far * .09), easing: (t) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, force: true }); window.history.replaceState(null, "", "#" + id); };
  const keep = () => { try { window.sessionStorage.setItem(RETURN, String(window.scrollY / window.innerHeight)); window.sessionStorage.setItem(BACK, HERE); } catch {} };

  if (Quiet) return <Quiet />;
  return (
    <main className="fl" ref={rootRef} data-state={state} data-night={night} data-end-on={end} style={{ height: `calc(${T.total + 1} * var(--vh))` }}>
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <canvas key={build} ref={canvasRef} className="fl-canvas" data-pen={!drawn && !moved} role="img" aria-label="An ink painting you fly through. A line drawn on paper becomes a dragon, and a courier in a straw hat rides it. Press and hold, and it breathes fire." />
      <p className="fl-load" role="status" aria-hidden={state !== "loading"}><svg viewBox="0 0 200 200" aria-hidden="true"><path d="M126 22C64 8 18 52 20 104c2 50 44 80 90 74 48-6 76-48 68-92-6-32-28-52-52-60" pathLength="1" /></svg><span>Grinding the ink</span></p>

      <div className="fl-top">
        <a href="#hello" className="fl-mark" onClick={go("hello")} data-on={moved}>Sri Harsha</a>
        <span className="fl-parcels" role="img" aria-label={left + " of 5 parcels left to deliver"} data-on={here === 3}>{projects.map((p, i) => <i key={p.slug} data-on={i < left} />)}</span>
        <nav className="fl-nav" aria-label="Main">{[2, 3, 5].map((i) => <a key={i} href={"#" + chapters[i].id} onClick={go(chapters[i].id)} aria-current={i === here ? "true" : undefined}>{chapters[i].nav}</a>)}</nav>
        <button type="button" className="fl-icon" onClick={() => { sfx.setEnabled(!heard); }} aria-pressed={heard} aria-label="Sound">{heard ? <SpeakerHigh weight="fill" aria-hidden="true" /> : <SpeakerSlash weight="fill" aria-hidden="true" />}</button>
      </div>
      <button type="button" className="fl-play" aria-pressed={playing} onClick={() => playRef.current(!playing)}>{playing ? <Pause weight="fill" aria-hidden="true" /> : <Play weight="fill" aria-hidden="true" />} Fly for me</button>
      <p className="fl-hint" data-on={state === "ready" && !moved}>{drawn ? <><ArrowDown weight="bold" aria-hidden="true" /> It’s alive. Scroll, and hold on.</> : "Draw a line. Any line."}</p>

      <section id="hello" aria-label="Hello"><h1 className="sr-only">Sri Harsha. Product designer who can’t resist a good change of scenery.</h1></section>
      {LINES.map(([a, b, text]) => <p key={text} className="fl-line" data-a={a} data-b={b} data-on="false"><span>{text}</span></p>)}

      {HOLD.map(([a, b]) => <p key={a} className="fl-line is-small" data-a={a} data-b={b} data-on="false"><span>Press and hold to breathe fire.</span></p>)}
      <p className="fl-score" data-a={SCORE[0]} data-b={SCORE[1]} data-on="false"><b>{burnt}</b> of {notes.length} comments resolved</p>
      <p className="fl-line" data-a={RESULT[0]} data-b={RESULT[1]} data-on="false"><span>{burnt === notes.length ? "All comments resolved. For now." : burnt ? `${burnt} resolved. The other ${notes.length - burnt} can wait.` : "Nothing resolved. He left anyway."}</span></p>

      <section id="intro" aria-label="Before" className="sr-only">{before.map((b) => <article key={b.title}><h2>{b.title}</h2><p>{b.body}</p><p>{b.alt}</p></article>)}</section>

      <section id="reel" aria-label="Reel">
        <div className="fl-title" data-a={T.sea + .3} data-b={T.coil + 1.5} data-on="false"><Brush>The reel</Brush><p>Some things I’ve made move.</p></div>
        <ul className="sr-only">{reel.map((r) => <li key={r.title}>{r.title}</li>)}</ul>
      </section>

      <section id="work" aria-label="Work">
        {projects.map((p, i) => (
          <article key={p.slug} className="fl-job" data-a={T.stops[i] + .06} data-b={T.stops[i] + T.hold + .16} data-spot={T.stops[i] + .9} data-side={i % 2 ? "right" : "left"} data-on="false" aria-label={p.title}>
            <p className="fl-where">{p.place}</p>
            <Brush as="h2">{p.title}</Brush>
            <p>{p.summary}</p>
            <p className="fl-note">{p.note}</p>
            <Link href={"/work/" + p.slug} className="fl-link" onClick={keep}>See the case study <ArrowRight weight="bold" aria-hidden="true" /><span className="sr-only">: {p.title}</span></Link>
          </article>
        ))}
      </section>

      <section id="off-duty" aria-label="Off-duty">
        <div className="fl-title is-low" data-a={T.bike[0] - .1} data-b={T.bike[0] + 1.7} data-on="false"><Brush>Day off</Brush><p>So I brought the bike.</p></div>
        <p className="fl-line is-small" data-a={T.bike[0] + 2.1} data-b={T.bike[1] - .3} data-on="false"><span>From my camera roll.</span></p>
        <ul className="sr-only">{photos.map((ph) => <li key={ph.src}>{ph.alt}</li>)}</ul>
      </section>

      <section id="contact" aria-label="Contact" className="fl-end" data-on={end} data-spot={T.total}>
        <p className="fl-self"><span lang="ja">己</span> It means self. Turns out the line knew where it was going.</p>
        <Brush>Talk to me before someone else hires me</Brush>
        <div className="fl-mail"><a href={"mailto:" + EMAIL}>{EMAIL}</a><CopyEmail /></div>
        <ul>
          <li><a href={LINKEDIN} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight weight="bold" aria-hidden="true" /></a></li>
          <li><a href={"tel:" + PHONE.replace(/\s/g, "")}>{PHONE}</a></li>
          <li><a href="#hello" onClick={go("hello")}>Draw another</a></li>
        </ul>
      </section>
    </main>
  );
}
