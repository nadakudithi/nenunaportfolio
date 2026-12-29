"use client";

import "./versus.css";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Lenis from "lenis";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Copy, SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import * as sfx from "../components/sfx";
import { EMAIL, LINKEDIN, PHONE, projects, reel, rounds } from "./content";

/*
  VERSUS

  The portfolio as six fights. Sri Harsha, in the visor and sequins from his
  portrait, takes on the things a designer really fights: the blank page, the
  deadline, static, scope creep, burnout and the impostor. The scroll throws
  the punches, and each finishing blow is what opens the next scene.

  The words are here; the fights are in ./engine.
*/

const RETURN = "sh-versus-y";
const FONT = "https://fonts.googleapis.com/css2?family=Dela+Gothic+One&display=swap";
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

function SoundToggle() {
  const on = useSyncExternalStore(sfx.subscribe, sfx.isEnabled, () => true);
  return (
    <button type="button" className="vs-icon" data-sfx="own" onClick={() => sfx.setEnabled(!on)} aria-pressed={on} aria-label="Sound">
      {on ? <SpeakerHigh weight="fill" aria-hidden="true" /> : <SpeakerSlash weight="fill" aria-hidden="true" />}
    </button>
  );
}

function CopyEmail() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const copy = () => navigator.clipboard?.writeText(EMAIL).then(() => { setCopied(true); sfx.play("copy"); }).catch(() => {});
  return (
    <button type="button" className="vs-icon" data-sfx="own" onClick={copy} aria-label={copied ? "Email copied" : "Copy email address"}>
      {copied ? <Check weight="bold" aria-hidden="true" /> : <Copy weight="bold" aria-hidden="true" />}
    </button>
  );
}

function Beat({ beat, clip, keep, restart }) {
  if (beat.kind === "title") return (
    <>
      <h1><span className="sr-only">Sri Harsha. </span>Product designer who can’t resist a good fight.</h1>
      <p className="vs-cue"><ArrowDown weight="bold" aria-hidden="true" /> Scroll to throw the first punch</p>
    </>
  );
  if (beat.kind === "reel") return (
    <>
      <h2>{reel[clip].title}</h2>
      <p>Motion reel, clip {clip + 1} of {reel.length}</p>
    </>
  );
  if (beat.kind === "project") {
    const p = projects[beat.project];
    return (
      <>
        <h2>{p.title}</h2>
        <p>{p.summary}</p>
        <p className="vs-note">{p.note}</p>
        <Link href={"/work/" + p.slug} className="vs-link" onClick={keep}>Open case study <ArrowRight weight="bold" aria-hidden="true" /></Link>
      </>
    );
  }
  if (beat.kind === "contact") return (
    <>
      <h2>Talk to me before someone else hires me.</h2>
      <p>He was never the enemy. He just wanted the work to be good.</p>
      <div className="vs-mail"><a href={"mailto:" + EMAIL}>{EMAIL}</a><CopyEmail /></div>
      <ul>
        <li><a href={LINKEDIN} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight weight="bold" aria-hidden="true" /></a></li>
        <li><a href={"tel:" + PHONE.replace(/\s/g, "")}>{PHONE}</a></li>
        <li><button type="button" onClick={restart}>Rematch</button></li>
      </ul>
    </>
  );
  return (<><h2>{beat.title}</h2><p>{beat.body}</p></>);
}

export default function Versus() {
  const canvasRef = useRef(null);
  const rootRef = useRef(null);
  const beatRefs = useRef({});
  const mine = useRef(null);
  const theirs = useRef(null);
  const go = useRef(() => {});
  const [round, setRound] = useState(0);
  const [clip, setClip] = useState(0);
  const [state, setState] = useState("loading");

  useEffect(() => {
    let gone = false, raf = 0, stage = null, lenis = null;
    const off = [];
    const listen = (target, name, fn, options) => { target.addEventListener(name, fn, options); off.push(() => target.removeEventListener(name, fn, options)); };
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    off.push(sfx.installUiSounds(document, "[data-sfx='own']"));

    (async () => {
      const engine = await import("./engine/stage");
      // The name in the first scene is drawn with this face, so wait for it (briefly).
      await Promise.race([document.fonts.load('200px "Dela Gothic One"', "SRI HARSHA!"), new Promise((r) => window.setTimeout(r, 2500))]).catch(() => {});
      if (gone) return;
      const { createStage, starts, TOTAL, OVERLAP, roundAt } = engine;
      try {
        stage = createStage(canvasRef.current, { calm, onBlow: (hit) => { sfx.play("thud"); if (hit.size > 1.2) sfx.play("whump"); } });
      } catch {
        setState("flat");   // No WebGL: the words stand on their own.
        return;
      }
      stage.warm();
      const root = rootRef.current;
      // The canvas is as tall as the largest viewport, so a phone's sliding
      // address bar doesn't count as a resize.
      const unit = () => canvasRef.current.clientHeight || window.innerHeight;
      let H = unit();
      const size = () => {
        const at = window.scrollY / H, was = H;
        H = unit();
        root.style.height = (TOTAL + 1) * H + "px";
        stage.resize();
        // Stay on the same moment of the fight.
        if (H !== was) { lenis?.resize(); if (lenis) lenis.scrollTo(at * H, { immediate: true, force: true }); else window.scrollTo(0, at * H); }
      };
      size();
      if (!calm) lenis = new Lenis({ lerp: .085, wheelMultiplier: .85 });
      const scrollTo = (y, quick) => {
        const top = y * H;
        if (lenis) { lenis.resize(); lenis.scrollTo(top, quick ? { immediate: true, force: true } : { duration: clamp(Math.abs(window.scrollY - top) / H * .13, 1, 3.4) }); }
        else window.scrollTo(0, top);
      };
      // Land a little way in, once the cut into that round is done.
      go.current = (i) => scrollTo(i === 0 ? 0 : i === starts.length - 1 ? TOTAL : starts[i] + OVERLAP + .05);
      if (process.env.NODE_ENV !== "production") window.__versus = { stage, starts, TOTAL, to: (i, t) => scrollTo(starts[i] + t * rounds[i].len, true) };

      let nowRound = -1, nowClip = -1, last = performance.now();
      const tick = (now) => {
        raf = requestAnimationFrame(tick);
        lenis?.raf(now);
        stage.pace(now - last); last = now;
        const y = clamp(window.scrollY / H, 0, TOTAL);
        stage.frame(y, now);
        const i = roundAt(y);
        if (i !== nowRound) { if (nowRound >= 0) sfx.play("chapter"); nowRound = i; setRound(i); }
        if (i === 2) { const c = stage.clipAt(y); if (c !== nowClip) { nowClip = c; setClip(c); } }
        rounds.forEach((r, n) => {
          const t = (y - starts[n]) / r.len;
          r.beats.forEach((b, k) => {
            const el = beatRefs.current[n + "-" + k];
            const on = t >= b.at[0] && t < b.at[1];
            if (el && el.dataset.on !== String(on)) el.dataset.on = String(on);
          });
        });
        const t = clamp((y - starts[i]) / rounds[i].len);
        const final = i === starts.length - 1;
        const hurt = final ? (t < .7 ? 1 - .8 * clamp(t / .57) : .2 + .8 * clamp((t - .7) / .08)) : 1 - .45 * clamp(t / .8) * Math.min(1, .5 + i * .1);
        mine.current.style.transform = `scaleX(${hurt})`;
        theirs.current.style.transform = `scaleX(${final ? hurt : clamp(1 - t / .86)})`;
        root.dataset.end = String(final && t > .74);
      };
      const hash = rounds.findIndex((r) => "#" + r.id === window.location.hash);
      let back = null;
      try { back = window.sessionStorage.getItem(RETURN); window.sessionStorage.removeItem(RETURN); } catch {}
      if (back !== null) scrollTo(Number(back), true);
      else if (hash > 0) scrollTo(starts[hash] + (hash === starts.length - 1 ? rounds[hash].len : OVERLAP + .05), true);
      listen(window, "resize", size);
      listen(window, "pointermove", (e) => stage.setPointer(e.clientX / window.innerWidth * 2 - 1, 1 - e.clientY / H * 2), { passive: true });
      raf = requestAnimationFrame(tick);
      setState("ready");
    })();

    return () => { gone = true; cancelAnimationFrame(raf); lenis?.destroy(); stage?.dispose(); off.forEach((fn) => fn?.()); };
  }, []);

  const jump = (i) => (event) => { event.preventDefault(); go.current(i); };
  const keep = () => { try { window.sessionStorage.setItem(RETURN, String(window.scrollY / (canvasRef.current.clientHeight || window.innerHeight))); } catch {} };

  return (
    <main className="vs" ref={rootRef} data-state={state} data-round={rounds[round].id} style={{ "--bar": rounds[round].bar }}>
      <link rel="stylesheet" href={FONT} precedence="default" />
      <canvas ref={canvasRef} className="vs-canvas" aria-hidden="true" />

      <header className="vs-top">
        <a href="#hello" className="vs-mark" onClick={jump(0)}>Sri Harsha</a>
        <nav aria-label="Rounds">
          {rounds.map((r, i) => <a key={r.id} href={"#" + r.id} onClick={jump(i)} aria-current={i === round ? "true" : undefined}>{r.nav}</a>)}
        </nav>
        <SoundToggle />
      </header>

      <div className="vs-bars" aria-hidden="true">
        <div className="vs-bar"><b>Harsha</b><span><i ref={mine} /></span></div>
        <strong>VS</strong>
        <div className="vs-bar is-rival"><b key={round}>{rounds[round].rival}</b><span><i ref={theirs} /></span></div>
      </div>

      {rounds.map((r, n) => (
        <section key={r.id} aria-label={r.nav + ": Harsha versus " + r.rival}>
          {r.beats.map((beat, k) => (
            <div key={k} ref={(el) => { beatRefs.current[n + "-" + k] = el; }} className={"vs-beat is-" + (beat.kind || "line")} data-on={n === 0 && k === 0 ? "true" : "false"}>
              <Beat beat={beat} clip={clip} keep={keep} restart={jump(0)} />
            </div>
          ))}
        </section>
      ))}
    </main>
  );
}
