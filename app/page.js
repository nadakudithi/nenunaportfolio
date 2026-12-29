"use client";

import "./story/story.css";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Lenis from "lenis";
import { ArrowRight, List, SpeakerHigh, SpeakerSlash, X } from "@phosphor-icons/react";
import { createGame, SCREENS, STAGE_START } from "./story/game";
import * as chip from "./story/chip";

/*
  FIND HARSHA

  The portfolio as a run through old games. The orange guy is sent to find Sri
  Harsha; every stage is played on a different part of one huge portrait, and
  ends by showing which part it was. This page is the words and the controls:
  the world itself is in ./story.

  Stage 1 (the intro) is built. The other four are listed as on their way, and
  the finished site they'll replace is at /disco.
*/

const PHOTO = "/media/intro/me-in-disco-landscape-1600.jpg";

const TAPES = [
  { kicker: "01 · Credain", title: "The job", tone: "#ffb53d", lines: ["A year at Credain, designing treasury and settlement products.", "Where one unclear screen can change what someone does with their money."] },
  { kicker: "02 · Anudeep", title: "The mentor", tone: "#2fd6c4", lines: ["Then a fellowship under UX Anudeep.", "Question every screen. Every decision. And where it leads."] },
  { kicker: "03 · The shift", title: "The shift", tone: "#ff6fa5", lines: ["So I stopped just designing things.", "I started building them. AI tools, real code, motion until it feels right."] },
  { kicker: "04 · Now", title: "Now", tone: "#ff9a4a", lines: ["Now I'm making my own products.", "Some of them even ship."] }
];
const STAGES = [
  { name: "The intro", kind: "Platformer", ready: true },
  { name: "The reel", kind: "Run and gun" },
  { name: "The projects", kind: "Bike brawler" },
  { name: "Off duty", kind: "Top-down adventure" },
  { name: "The last boss", kind: "Rhythm battle" }
];
const WORLDS = ["Credain", "Anudeep", "The shift", "Now"];
const BITS = ["8-bit", "16-bit", "32-bit", "64-bit"];
const START = { phase: "title", stop: -1, world: 0, bits: 0, coins: 0, piece: false, moving: false, brief: false };

const useSound = () => useSyncExternalStore(chip.subscribe, chip.isEnabled, () => true);

// Text that types itself. All of it is there from the start (so it never
// reflows, and a screen reader gets it whole); only the ink arrives late.
function Typed({ lines, on, reduced }) {
  const [shown, setShown] = useState(0);
  const total = lines.join("").length;
  useEffect(() => {
    if (!on) { setShown(0); return; }
    if (reduced) { setShown(total); return; }
    let count = 0;
    const timer = window.setInterval(() => {
      count += 2;
      setShown(count);
      chip.play("type");
      if (count >= total) window.clearInterval(timer);
    }, 26);
    return () => window.clearInterval(timer);
  }, [on, total, reduced]);
  let before = 0;
  return lines.map((line) => {
    const cut = Math.max(0, Math.min(line.length, shown - before));
    before += line.length;
    return <p key={line}><span className="sr-only">{line}</span><span aria-hidden="true">{line.slice(0, cut)}<i>{line.slice(cut)}</i></span></p>;
  });
}

export default function Home() {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const lenisRef = useRef(null);
  const unitRef = useRef(800);
  const menuRef = useRef(null);
  const [state, setState] = useState(START);
  const [failed, setFailed] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [touch, setTouch] = useState(false);
  const [menu, setMenu] = useState(false);
  const sound = useSound();

  const goTo = useCallback((screens) => {
    chip.unlock();
    const top = screens * unitRef.current;
    if (lenisRef.current) lenisRef.current.scrollTo(top, { duration: 1.6 });
    else window.scrollTo({ top });
  }, []);

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    setReduced(calm);
    setTouch(coarse);
    let game;
    try {
      game = createGame({ canvas: canvasRef.current, photo: PHOTO, onState: setState, onSound: chip.play, reduced: calm, coarse });
    } catch (error) {
      console.error(error);
      setFailed(true);
      return;
    }
    gameRef.current = game;
    const root = document.documentElement;
    let width = 0;
    // Phones resize the window as their toolbar hides; only a new width counts.
    const measure = () => {
      if (coarse && window.innerWidth === width) return;
      width = window.innerWidth;
      unitRef.current = window.innerHeight;
      root.style.setProperty("--unit", window.innerHeight + "px");
    };
    measure();
    window.addEventListener("resize", measure);

    const lenis = calm ? null : new Lenis({ lerp: .11, smoothWheel: true, autoRaf: false });
    lenisRef.current = lenis;

    const held = { ArrowRight: 0, ArrowLeft: 0 };
    const typing = (target) => target.closest?.("a,button,input,textarea,[role='dialog']");
    const down = (event) => {
      chip.unlock();
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key in held) { held[event.key] = 1; event.preventDefault(); return; }
      if (typing(event.target)) return;
      if (event.key === " " || event.key === "ArrowUp" || event.key === "w") {
        event.preventDefault();
        if (window.scrollY < unitRef.current * .9) { chip.play("start"); goTo(STAGE_START + .02); } else game.jump();
      }
    };
    const up = (event) => { if (event.key in held) held[event.key] = 0; };
    const blur = () => { held.ArrowRight = held.ArrowLeft = 0; };
    const move = (event) => game.setPointer(event.clientX / window.innerWidth * 2 - 1, 1 - event.clientY / window.innerHeight * 2);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", chip.unlock, { passive: true });

    let raf = 0;
    let before = performance.now();
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(.05, (now - before) / 1000);
      before = now;
      lenis?.raf(now);
      const run = held.ArrowRight - held.ArrowLeft;
      if (run) window.scrollBy({ top: run * dt * unitRef.current * .85, behavior: "instant" });
      game.setScroll(window.scrollY / unitRef.current);
      game.frame(dt);
    };
    raf = requestAnimationFrame(loop);
    if (process.env.NODE_ENV !== "production") window.__story = game;

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", chip.unlock);
      lenis?.destroy();
      lenisRef.current = null;
      gameRef.current = null;
      game.dispose();
      chip.stop();
    };
  }, [goTo]);

  useEffect(() => { chip.setMood({ world: state.world, bits: state.bits, playing: state.phase !== "title" }); }, [state.world, state.bits, state.phase]);
  useEffect(() => { if (state.piece) chip.play("reveal"); }, [state.piece]);

  // The stage list is a real dialog: focus goes in, Escape and the backdrop close it.
  useEffect(() => {
    const dialog = menuRef.current;
    if (!dialog) return;
    if (menu && !dialog.open) { dialog.showModal(); lenisRef.current?.stop(); }
    if (!menu && dialog.open) dialog.close();
    if (!menu) lenisRef.current?.start();
  }, [menu]);

  const press = () => { chip.unlock(); chip.play("start"); goTo(STAGE_START + .02); };
  const { phase, stop, world, bits, coins, piece } = state;
  const playing = phase === "play";

  if (failed) return <Plain />;
  return (
    <main className={"fh is-" + phase} data-world={world} data-bits={bits}>
      <canvas ref={canvasRef} className="fh-canvas" aria-hidden="true" onClick={() => { chip.unlock(); if (phase === "title") press(); else gameRef.current?.jump(); }} />

      <header className="fh-hud">
        <div className="fh-score" aria-hidden={phase === "title"}><b>{String(coins * 100).padStart(5, "0")}</b><span>{playing ? "1-" + (world + 1) + " " + WORLDS[world] : "Stage 1"}</span></div>
        <div className="fh-pieces" role="img" aria-label={(piece ? 1 : 0) + " of 5 pieces found"}>{STAGES.map((stage, i) => <i key={stage.name} className={piece && i === 0 ? "is-found" : ""} />)}</div>
        <div className="fh-tools">
          <button type="button" onClick={() => chip.setEnabled(!sound)} aria-pressed={sound} aria-label={sound ? "Turn sound off" : "Turn sound on"}>{sound ? <SpeakerHigh weight="fill" /> : <SpeakerSlash weight="fill" />}</button>
          <button type="button" onClick={() => { chip.unlock(); chip.play("menu"); setMenu(true); }} aria-label="Stages"><List weight="bold" /></button>
        </div>
      </header>

      <section className="fh-title" inert={phase !== "title"}>
        <h1><span className="sr-only">Sri Harsha. </span>Product designer who can&rsquo;t resist a good change.</h1>
        <button type="button" className="fh-start" onClick={press}>Press start</button>
      </section>

      <p className={"fh-brief" + (state.brief ? " is-on" : "")} aria-hidden={!state.brief}>
        <b>Find Harsha</b>
        Someone needs a designer. He left four tapes in here. {touch ? "Swipe up to run, tap to jump." : "Scroll to run, press space to jump."}
      </p>

      {TAPES.map((tape, i) => (
        <article key={tape.title} className={"fh-tape" + (stop === i ? " is-on" : "")} style={{ "--tone": tape.tone }} aria-hidden={stop !== i}>
          <header><span className="fh-reel" /><span>{tape.kicker}</span></header>
          <h2>{tape.title}</h2>
          <Typed lines={tape.lines} on={stop === i} reduced={reduced} />
        </article>
      ))}

      <p className="fh-bits" key={bits} aria-hidden="true">{BITS[bits]}</p>

      <section className={"fh-end" + (phase === "end" ? " is-on" : "")} inert={phase !== "end"}>
        <h2>The eyes!</h2>
        <p>You just ran 200 blocks across them. One piece found, four to go.</p>
        <div>
          <button type="button" onClick={() => setMenu(true)}>Next stages</button>
          <button type="button" className="is-quiet" onClick={() => goTo(STAGE_START)}>Play it again</button>
        </div>
      </section>

      <dialog ref={menuRef} className="fh-menu" aria-label="Stages" onClose={() => setMenu(false)} onClick={(event) => { if (event.target === menuRef.current) setMenu(false); }}>
        <div>
          <header><h2>Pick a stage</h2><button type="button" onClick={() => setMenu(false)} aria-label="Close"><X weight="bold" /></button></header>
          <ol>
            {STAGES.map((stage, i) => (
              <li key={stage.name}>
                <button type="button" disabled={!stage.ready} onClick={() => { setMenu(false); chip.play("start"); goTo(STAGE_START); }}>
                  <b>{i + 1}</b><span>{stage.name}<small>{stage.kind}</small></span><em>{stage.ready ? "Play" : "Being built"}</em>
                </button>
              </li>
            ))}
          </ol>
          <Link href="/disco">Skip the game, see the work <ArrowRight weight="bold" /></Link>
        </div>
      </dialog>

      <div className="fh-track" style={{ "--screens": SCREENS + 1 }} />
    </main>
  );
}

// No WebGL: the same story, as a page.
function Plain() {
  return (
    <main className="fh-plain">
      <h1>Sri Harsha</h1>
      <p>Product designer who can&rsquo;t resist a good change.</p>
      {TAPES.map((tape) => <section key={tape.title}><h2>{tape.title}</h2>{tape.lines.map((line) => <p key={line}>{line}</p>)}</section>)}
      <Link href="/disco">See the work</Link>
    </main>
  );
}
