"use client";

import "./daruma.css";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Lenis from "lenis";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Copy, Pause, Play, SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import * as sfx from "../components/sfx";
import { createSound } from "./sound";
import { LINES, SPOTS, T } from "./times";
import { EMAIL, LINKEDIN, PHONE, before, photo, photos, projects, reel } from "./content";

/*
  DARUMA

  A daruma is a Japanese wishing doll. You paint one eye when you make a wish and the other
  when it comes true. This one gets his first eye at the top of the page, is knocked, dropped,
  poured, batted, clawed and fired through the whole portfolio, and gets his second when
  somebody writes to Harsha. "Fall seven times, get up eight" is about him.

  ./times.js is the timetable, ./places.js where things are and how the machines move,
  ./course.js his path and the camera's, ./film.js runs it. ./doll.js is him; hall, gates,
  doors, jobs and night are the places; ./stage.js is light, air and lens.
*/

const RETURN = "sh-daruma-y", BACK = "sh-work-back", HERE = "/daruma";
const FONTS = "https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Kaku+Gothic+New:wght@500;700&display=swap";

function CopyEmail({ onWish }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!copied) return; const t = window.setTimeout(() => setCopied(false), 1800); return () => window.clearTimeout(t); }, [copied]);
  return <button type="button" className="dr-icon" onClick={() => { onWish(); navigator.clipboard?.writeText(EMAIL).then(() => setCopied(true)).catch(() => {}); }} aria-label={copied ? "Email copied" : "Copy email address"}>{copied ? <Check weight="bold" aria-hidden="true" /> : <Copy weight="bold" aria-hidden="true" />}</button>;
}

export default function Daruma() {
  const rootRef = useRef(null), canvasRef = useRef(null), lenisRef = useRef(null), filmRef = useRef(null), playRef = useRef(() => {}), sure = useRef(false);
  const [state, setState] = useState("loading"), [s, setS] = useState({ here: 0, falls: 0, ink: 0, end: false, drawn: false, won: false }), [moved, setMoved] = useState(false), [playing, setPlaying] = useState(false);
  const heard = useSyncExternalStore(sfx.subscribe, sfx.isEnabled, () => true);

  useEffect(() => {
    const root = rootRef.current, canvas = canvasRef.current, off = []; if (!root) return;
    const listen = (target, name, fn, options) => { target.addEventListener(name, fn, options); off.push(() => target.removeEventListener(name, fn, options)); };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || new URLSearchParams(window.location.search).has("still")) { setState("flat"); return; }
    let back = null, gone = false, raf = 0, film = null, lenis = null; try { back = window.sessionStorage.getItem(RETURN); } catch {}
    const sound = createSound(sfx.isEnabled, sfx.getLevel); off.push(sound.stop, sfx.subscribe(sound.refresh));
    ["pointerdown", "pointerup", "keydown"].forEach((name) => listen(window, name, sound.start)); listen(document, "visibilitychange", sound.refresh); listen(root, "click", (e) => { if (e.target.closest("a,button")) sound.play("press"); });
    (async () => {
      const { createFilm } = await import("./film"); if (gone) return;
      try { film = await createFilm(root, { canvas, sound, say: (k, x) => setS((o) => o[k] === x ? o : { ...o, [k]: x }) }); } catch (error) { console.error(error); if (!gone) setState("flat"); return; }
      if (gone) { film.dispose(); return; } filmRef.current = film; setState("ready"); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); if (gone) return;
      lenis = lenisRef.current = new Lenis({ lerp: .075, wheelMultiplier: .9 }); const y = () => window.scrollY / window.innerHeight, hash = window.location.hash.slice(1), to = back !== null ? Number(back) : hash in SPOTS ? SPOTS[hash] : null; if (to) window.scrollTo({ top: to * window.innerHeight, behavior: "instant" }); try { window.sessionStorage.removeItem(RETURN); } catch {}
      let last = performance.now(), width = window.innerWidth; const tick = (now) => { raf = requestAnimationFrame(tick); const dt = Math.max(.001, (now - last) / 1000); last = now; lenis.raf(now); film.frame(now / 1000, dt, y()); setMoved(y() > .12); }; raf = requestAnimationFrame(tick);
      listen(window, "resize", () => { if (window.matchMedia("(pointer: coarse)").matches && window.innerWidth === width) return; width = window.innerWidth; const at = film.v; film.resize(); requestAnimationFrame(() => { lenis.resize(); if (at > .1) lenis.scrollTo(at * window.innerHeight, { immediate: true, force: true }); }); });
      const at = (e) => [e.clientX / window.innerWidth * 2 - 1, 1 - e.clientY / window.innerHeight * 2]; listen(window, "pointermove", (e) => film.point(...at(e)), { passive: true }); listen(canvas, "pointerdown", (e) => { if (!e.button) film.press(...at(e)); }); ["pointerup", "pointercancel", "blur"].forEach((name) => listen(window, name, film.lift));
      listen(root, "focusin", (e) => { if (!e.target.matches(":focus-visible")) return; const spot = e.target.closest("[data-spot]"); if (spot && Math.abs(+spot.dataset.spot - film.v) > .4) lenis.scrollTo(+spot.dataset.spot * window.innerHeight, { duration: 1.6, force: true }); });
      if (process.env.NODE_ENV !== "production") window.__daruma = { film, sound, lenis, go: (v) => lenis.scrollTo(v * window.innerHeight, { immediate: true, force: true }) };
      playRef.current = (on) => { setPlaying(on); if (!on) return lenis.scrollTo(window.scrollY, { immediate: true }); const far = document.documentElement.scrollHeight - window.innerHeight - window.scrollY; lenis.scrollTo("bottom", { duration: Math.max(1, far / window.innerHeight * 2.3), easing: (t) => t, onComplete: () => setPlaying(false) }); };
      const mine = () => setPlaying(false); ["wheel", "touchmove"].forEach((name) => listen(window, name, mine, { passive: true })); listen(window, "keydown", (e) => { if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(e.key) && !e.target.closest?.("button")) { mine(); lenis.scrollTo(window.scrollY, { immediate: true }); } });
    })();
    return () => { gone = true; cancelAnimationFrame(raf); lenis?.destroy(); lenisRef.current = null; filmRef.current = null; film?.dispose(); off.forEach((fn) => fn?.()); };
  }, []);

  const flat = state === "flat", ink = s.here === 0 && !moved ? 0 : s.ink;
  const go = (id) => (event) => { if (flat) return; event.preventDefault(); setPlaying(false); if (!lenisRef.current) return; const to = SPOTS[id] * window.innerHeight, far = Math.abs(to - window.scrollY) / window.innerHeight; lenisRef.current.scrollTo(to, { duration: Math.min(5, 1.3 + far * .1), easing: (t) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, force: true }); window.history.replaceState(null, "", "#" + id); };
  const keep = () => { try { if (!flat) window.sessionStorage.setItem(RETURN, String(window.scrollY / window.innerHeight)); window.sessionStorage.setItem(BACK, HERE); } catch {} };
  const wish = (on, stay) => () => { if (stay) sure.current = true; filmRef.current?.wish(on || sure.current); };

  return (
    <main className="dr" ref={rootRef} data-state={state} data-ink={flat ? 0 : ink} data-end={s.end} style={flat ? undefined : { height: `calc(${T.total + 1} * var(--vh))` }}>
      <link rel="stylesheet" href={FONTS} precedence="default" />
      {!flat && <canvas ref={canvasRef} className="dr-canvas" data-hold={!s.drawn && !moved} role="img" aria-label="A red daruma, the Japanese wishing doll, falling through a world of giant toys. Press and hold at the start to paint his first eye." />}
      <p className="dr-load" role="status" aria-hidden={state !== "loading"}><i aria-hidden="true" /><span>Waking him up</span></p>

      <header className="dr-top">
        <a href="#hello" className="dr-mark" onClick={go("hello")} data-on={moved || flat}>Sri Harsha</a>
        {!flat && <span className="dr-falls" role="img" aria-label={`He has fallen ${s.falls} of 7 times`} data-on={s.falls > 0}>{Array.from({ length: 7 }, (_, i) => <i key={i} data-on={i < s.falls} />)}</span>}
        <nav aria-label="Main">{[["reel", "Reel", 2], ["work", "Work", 3], ["contact", "Contact", 5]].map(([id, name, n]) => <a key={id} href={"#" + id} onClick={go(id)} aria-current={!flat && s.here === n ? "true" : undefined}>{name}</a>)}</nav>
        {!flat && <button type="button" className="dr-icon" onClick={() => sfx.setEnabled(!heard)} aria-pressed={heard} aria-label="Sound">{heard ? <SpeakerHigh weight="fill" aria-hidden="true" /> : <SpeakerSlash weight="fill" aria-hidden="true" />}</button>}
      </header>
      {!flat && <button type="button" className="dr-play" aria-pressed={playing} onClick={() => playRef.current(!playing)}>{playing ? <Pause weight="fill" aria-hidden="true" /> : <Play weight="fill" aria-hidden="true" />} Play it for me</button>}

      <section id="hello" className="dr-hello" data-a="-1" data-b="1.15" data-on="true">
        <h1>Sri Harsha</h1>
        {flat && <img className="dr-him" src="/media/daruma/him.webp" alt="A red daruma doll with one eye painted, frowning" width="794" height="794" />}
        <p>Product designer who can’t resist a good change of scenery.</p>
        <p className="dr-wish">{s.drawn ? "One eye for the wish. He gets the other when somebody hires me." : "This is a daruma. You paint one eye when you make a wish, and the other when it comes true."}</p>
        {!flat && <p className="dr-hint">{s.drawn ? <><ArrowDown weight="bold" aria-hidden="true" /> Scroll. He can take it.</> : "Press and hold to paint his eye."}</p>}
      </section>

      <section id="intro" aria-label="Before">{before.map((b, i) => <article key={b.word} className="dr-step" data-a={i ? T.hits[i - 1] + .28 : T.tower} data-b={T.hits[i] + .03} data-on="false"><h2>{b.title}</h2><p>{b.body}</p></article>)}</section>

      {!flat && LINES.map(([a, b, text, up]) => <p key={text} className="dr-line" data-up={up} data-a={a} data-b={b} data-on="false"><span>{text}</span></p>)}

      <section id="reel" aria-label="Reel"><div className="dr-title" data-a={T.gates[1] - .55} data-b={T.doors[0] + .75} data-on="false"><h2>The reel</h2><p>Thirteen doors. Something moves on every one.</p></div>{flat ? <div className="dr-clips">{reel.map((r) => <video key={r.title} src={r.src[0]} controls muted playsInline preload="metadata" aria-label={r.title} />)}</div> : <ul className="sr-only">{reel.map((r) => <li key={r.title}>{r.title}</li>)}</ul>}</section>

      <section id="work" aria-label="Work">{projects.map((p, i) => (
        <article key={p.slug} className="dr-job" data-a={T.work[i][0] + .1} data-b={T.work[i][1] - (i === 3 ? .3 : .08)} data-spot={T.work[i][0] + .8} data-side={i % 2 ? "right" : "left"} data-on="false">
          {flat && <img src={p.thumb} alt="" width="1024" height="1024" loading="lazy" />}
          <h2>{p.title}</h2><p>{p.summary}</p><p className="dr-note">{p.note}</p>
          <Link href={"/work/" + p.slug} className="dr-link" onClick={keep}>See the case study <ArrowRight weight="bold" aria-hidden="true" /><span className="sr-only">: {p.title}</span></Link>
          {!flat && <p className="dr-aside">{p.toy}</p>}
        </article>))}</section>

      <section id="off-duty" aria-label="Off-duty"><div className="dr-title" data-a={T.night[0] + .05} data-b={T.night[0] + .95} data-on="false"><h2>After hours</h2><p>Places I’ve been, held up to the light.</p></div>{flat ? <div className="dr-clips">{photos.map((p) => <img key={p.src} src={photo(p)} alt={p.alt} width={p.w} height={p.h} loading="lazy" />)}</div> : <ul className="sr-only">{photos.map((p) => <li key={p.src}>{p.alt}</li>)}</ul>}</section>

      <section id="contact" aria-label="Contact" className="dr-end" data-on={s.end || flat} data-spot={T.total}>
        <h2>{s.won ? "There he goes. Both eyes." : "Fall seven times, get up eight"}</h2>
        <p>{s.won ? "That’s the wish sorted. I’ll reply before he falls over again." : "He’s back up, and still waiting on that second eye. Write to me and he gets it."}</p>
        <div className="dr-mail" onPointerEnter={wish(true)} onPointerLeave={wish(false)} onFocus={wish(true)} onBlur={wish(false)}><a href={"mailto:" + EMAIL} onClick={wish(true, true)}>{EMAIL}</a><CopyEmail onWish={wish(true, true)} /></div>
        <ul><li><a href={LINKEDIN} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight weight="bold" aria-hidden="true" /></a></li><li><a href={"tel:" + PHONE.replace(/\s/g, "")}>{PHONE}</a></li>{!flat && <li><a href="#hello" onClick={go("hello")}>Do that to him again</a></li>}</ul>
      </section>
    </main>
  );
}
