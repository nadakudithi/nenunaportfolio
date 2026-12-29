"use client";

import "./studio.css";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { gsap } from "gsap";
import Lenis from "lenis";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Turntable, { records as RECORDS } from "../components/Turntable";
import MetallicButton from "@/components/ui/metallic-button";
import { ArrowRight, ArrowUp, ArrowUpRight, CaretRight, Check, Moon, StarFour, Sun } from "@phosphor-icons/react";
import { createGlitter } from "../components/Glitter";
import { createStageGL } from "../components/StageGL";
import { createNameSplash, createLensSplash } from "../components/NameSplash";
import { createDropLayer } from "../components/Drops";
import { createRopeRail } from "../components/RopeRail";
import * as sfx from "../components/sfx";

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

/*
  One stage, one camera, one record.

  Instead of stacked sections, the whole portfolio is a single pinned scene
  that a scroll-scrubbed timeline keeps transforming:

    hero     the chrome name over a vinyl "sun" sitting on the grid horizon
    intro    the name flies into the nav, the camera tilts up, the record rises
             and its label develops into the portrait, which opens full-bleed
    gallery  the portrait shrinks into the first frame of a film strip and the
             film forms round it and rolls onto a drum: the motion reel
    work     the film runs off and a crate rides in; scroll flips through it
    about    lights down, polaroids drop onto the floor
    contact  the party: the ball drops in with LET’S TALK orbiting it, lasers
             fire, the floor lights up; play a record and it all dances
*/

// Web-sized copies of the 7680px original (which /classic still uses).
// The intro, told at the four stops of the ball's trace round the portrait.
const STOPS = [
  { id: "credain", kicker: "01 · Credain", title: "The job", color: "#ff9a3d", lines: ["A year at Credain, designing treasury and settlement products.", "Where one unclear screen can change what someone does with their money."] },
  { id: "anudeep", kicker: "02 · Anudeep", title: "The mentor", color: "#22d3c5", lines: ["Then a fellowship under UX Anudeep.", "Question every screen. Every decision. And where it leads."] },
  { id: "shift", kicker: "03 · The shift", title: "The shift", color: "#ff4f9a", lines: ["So I stopped just designing things.", "I started building them. AI tools, real code, motion until it feels right."] },
  { id: "now", kicker: "04 · Now", title: "Now", color: "#ffc69e", lines: ["Now I'm making my own products.", "Some of them even ship."] }
];

// Session note: the chapter to open on when coming back from a case study.
const RETURN_KEY = "sh-return";
const PHOTO = "/media/intro/me-in-disco-landscape-3200.jpg";
const PHOTO_SMALL = "/media/intro/me-in-disco-landscape-1600.jpg";
const PHOTO_W = 3200;
const PHOTO_H = 1800;
// Where the face sits in the portrait (fractions of the image).
const FACE = { x: .5, y: .228, width: .115 };

const projects = [
  { id: "01", title: "Hydrate AI", summary: "Hydration changes every day. So does the system.", note: "Agentic AI concept project", sector: "Wellness · Mobile product", tone: "#ff4f9a", thumbnail: "/media/work/Work%20Discs/01-Water%20Habit%20Thumbnail-1024.jpg" },
  { id: "02", title: "Yield Enhancer", summary: "Turning idle cash into returns: an AI tool for finance teams.", note: "Client work", sector: "Fintech · Product strategy", tone: "#ff6a3d", thumbnail: "/media/work/Work%20Discs/02-YE%20Thumbnail-1024.jpg" },
  { id: "03", title: "FinFlex AI", summary: "What would a finance app look like if it was built for Gen-Z first?", note: "Concept project", sector: "Fintech · Product design", tone: "#bcbdbb", thumbnail: "/media/work/Work%20Discs/03-FinFlex%20Thumbnail-1024.jpg" },
  { id: "04", title: "ResortOps", summary: "Managing 80 buggies across a 500-acre resort. Giving teams clarity on what to act on first.", note: "Vibe coded concept project", sector: "Hospitality · Operations platform", tone: "#a24ee0", thumbnail: "/media/work/Work%20Discs/04-ResortOps%20Thumbnail-1024.jpg" },
  { id: "05", title: "BigBasket", summary: "Less thinking, faster shopping: reimagining BigBasket with combos and recipes.", note: "Concept project", sector: "E-commerce · Product design", tone: "#ff4f9a", thumbnail: "/media/work/Work%20Discs/05-BigBasket%20Thumbnail-1024.jpg" }
].map((project) => ({ ...project, slug: project.title.toLowerCase().replaceAll(" ", "-") }));

// A clip with collage: two or four clips playing together in one frame, side by
// side or in a 2 × 2 grid (portrait: each shown whole).
const reel = [
  { title: "Galaxy Feature Trial", collage: ["Adding%20Items%20Galaxy.mp4", "Color%20Changin%20Galaxy.mp4"] },
  { title: "Agentic Water Showcase", src: "Agentic%20Water%20Showcase.mp4" },
  { title: "AI Chat", src: "AI%20chat.mp4" },
  { title: "AI Voice", src: "AI%20Voice.mp4", portrait: true },
  { title: "Ticket Click", src: "Ticket%20Click.mp4" },
  { title: "Liquid Metal & Shine", collage: ["Apex%20Liq%20Met.mp4", "Insta%20%20Shine.mp4", "Valo%20Liq%20Met.mp4", "Youtube%20Shine.mp4"] },
  { title: "Light On", src: "Light%20on.mp4", portrait: true },
  { title: "Brain Dump & Calendar", collage: ["Brain%20Dump.mp4", "Calendar.mp4"], portrait: true },
  { title: "Card Change", src: "Card%20Change.mp4" },
  { title: "Goku Video", src: "Goku%20Vdieo.mp4" },
  { title: "Me Shouting", src: "Me%20Shouting.mp4" },
  { title: "Ongoing Cards", src: "Ongoing%20Cards.mp4", portrait: true },
  { title: "Payment Made", src: "Payment%20Made.mp4" },
  { title: "SpongeBob", src: "Spongebob.mp4" }
].map((clip) => {
  const at = (src) => "/media/gallery/Strip%20Content/" + src;
  return clip.collage ? { ...clip, collage: clip.collage.map(at) } : { ...clip, src: at(clip.src) };
});

const ABOUT = "/media/about/All%20my%20about/";
const polaroids = [
  { kind: "image", src: "WhatsApp%20Image%202026-09-16%20at%2011.00.42%20PM.jpeg" },
  { kind: "image", src: "WhatsApp%20Image%202026-09-16%20at%2011.00.43%20PM.jpeg" },
  { kind: "image", src: "WhatsApp%20Image%202026-09-16%20at%2011.00.44%20PM.jpeg" },
  { kind: "video", src: "WhatsApp%20Video%202026-09-16%20at%2011.01.17%20PM.mp4" },
  { kind: "image", src: "WhatsApp%20Image%202026-09-16%20at%2011.00.44%20PM%20(1).jpeg" },
  { kind: "image", src: "WhatsApp%20Image%202026-09-16%20at%2011.00.44%20PM%20(2).jpeg" },
  { kind: "image", src: "WhatsApp%20Image%202026-09-16%20at%2011.03.20%20PM.jpeg" },
  { kind: "video", src: "WhatsApp%20Video%202026-09-16%20at%2011.08.54%20PM.mp4" },
  { kind: "image", src: "WhatsApp%20Image%202026-09-16%20at%2011.06.00%20PM.jpeg" },
  { kind: "image", src: "626875a8-3743-4d98-a66d-de02584f0336.jpg" }
].map((item, index) => ({ ...item, id: String(index + 1).padStart(2, "0"), src: ABOUT + item.src }));

// Where each polaroid lands: centre x/y as fractions of the stage, and its tilt.
const scatterWide = [
  [.4, .41, -6], [.56, .36, 4], [.72, .42, -3], [.88, .37, 7],
  [.1, .76, 5], [.26, .72, -4], [.43, .78, 6], [.6, .73, -6], [.76, .79, 3], [.9, .72, -5]
];
const scatterNarrow = [
  [.3, .33, -6], [.72, .3, 5], [.28, .47, 4], [.7, .43, -5], [.32, .6, -3],
  [.7, .59, 6], [.28, .75, 5], [.72, .74, -4], [.33, .9, -6], [.7, .89, 4]
];

const chapters = [
  { id: "top", label: "Hello" },
  { id: "intro", label: "Intro" },
  { id: "gallery", label: "Reel" },
  { id: "work", label: "Work" },
  { id: "about", label: "Off-duty" },
  { id: "contact", label: "Contact" }
];

// "…can't resist a good change": the word is the hero's toy. On its own it
// decodes, letter by letter, into the other things he can't resist, each in
// its own colours, every few seconds while the hero is on screen. Hover and it
// races through them and calls a breaker in on the ocean behind; tap (or
// Enter) steps one on, with a wave.
const CHANGE_WORDS = [
  { word: "change", colors: ["#5ff6ff", "#ff4f9a"] },
  { word: "challenge", colors: ["#ff9a3d", "#ff4f9a"] },
  { word: "plot twist", colors: ["#b98cff", "#5ff6ff"] },
  { word: "rabbit hole", colors: ["#ff4f9a", "#ffd36b"] },
  { word: "redesign", colors: ["#3dffb2", "#5ff6ff"] },
  { word: "pivot", colors: ["#ffd36b", "#ff9a3d"] },
  { word: "wave", colors: ["#5ff6ff", "#e9fdff"] }
];
const GLYPHS = "#%*+=/|{}[]?!01$@~^";

function ChangeWord() {
  const buttonRef = useRef(null);
  const textRef = useRef(null);
  const sizerRef = useRef(null);
  const run = useRef({ hovered: false, index: 0, timers: [], raf: 0, word: "change", seen: true });
  const AUTO = 2600;   // ms between words on its own
  const FAST = 1250;   // …and while hovered
  const clear = () => {
    run.current.timers.forEach(window.clearTimeout);
    run.current.timers = [];
  };
  const later = (callback, delay) => run.current.timers.push(window.setTimeout(callback, delay));

  // Size the button to a word, so the full stop follows it snugly.
  const fit = (entry) => {
    const button = buttonRef.current;
    sizerRef.current.textContent = entry.word;
    button.style.setProperty("--w", sizerRef.current.getBoundingClientRect().width + "px");
    button.style.setProperty("--c1", entry.colors[0]);
    button.style.setProperty("--c2", entry.colors[1]);
  };

  const decodeTo = (entry, quiet = false) => {
    const r = run.current;
    const button = buttonRef.current;
    const text = textRef.current;
    if (!button || !text) return;
    cancelAnimationFrame(r.raf);
    const from = r.word;
    const to = entry.word;
    r.word = to;
    fit(entry);
    if (!quiet) sfx.play("glitch");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      text.textContent = to;
      return;
    }
    // Each letter scrambles, then lands, left to right with a little jitter.
    const length = Math.max(from.length, to.length);
    const lands = Array.from({ length }, (_, i) => 70 + i * 34 + Math.random() * 130);
    const start = performance.now();
    let swapped = -1;
    let glyphs = [];
    button.classList.remove("is-landed");
    button.classList.add("is-decoding");
    const frame = (now) => {
      const t = now - start;
      if (now - swapped > 45) {
        glyphs = Array.from({ length }, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]);
        swapped = now;
      }
      let html = "";
      let done = true;
      for (let i = 0; i < length; i++) {
        if (t >= lands[i]) html += to[i] || "";
        else {
          done = false;
          html += "<b>" + glyphs[i] + "</b>";
        }
      }
      text.innerHTML = html;
      if (!done) {
        r.raf = requestAnimationFrame(frame);
        return;
      }
      button.classList.remove("is-decoding");
      void button.offsetWidth;
      button.classList.add("is-landed");
    };
    r.raf = requestAnimationFrame(frame);
  };

  // Through the list and back round to "change".
  const step = (quiet) => {
    const r = run.current;
    r.index = (r.index + 1) % CHANGE_WORDS.length;
    decodeTo(CHANGE_WORDS[r.index], quiet);
  };
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The idle loop: a word every few seconds, silently, only while the hero is
  // in view and the tab is open (and not at all with reduced motion).
  const idle = () => {
    clear();
    later(function tick() {
      // (The stage is pinned, so the hero stays "in view" after it fades:
      // its own visibility says whether it's showing.)
      const shown = buttonRef.current && getComputedStyle(buttonRef.current).visibility !== "hidden";
      if (!run.current.hovered && run.current.seen && shown && !document.hidden && !reduced()) step(true);
      later(tick, AUTO);
    }, AUTO);
  };
  const surf = () => {
    if (fx.surf?.()) sfx.play("surf");
  };

  // Still really under the pointer? Scrolling away with the wheel fades the
  // hero out from under a pointer that hasn't moved, and then no
  // pointerleave ever comes: without this the fast cycle (and its sound) ran
  // on in every section after.
  const stillHovered = () => {
    const button = buttonRef.current;
    if (!button || document.hidden || !button.matches(":hover")) return false;
    const box = button.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return !!hit && button.contains(hit);
  };
  // The fast cycle while hovered, a word (and a blip) every FAST ms.
  const cycle = () => {
    if (!run.current.hovered) return;
    if (!stillHovered()) { leave(); return; }
    step();
    later(cycle, FAST);
  };
  const leave = () => {
    run.current.hovered = false;
    buttonRef.current?.classList.remove("is-live");
    // Carry on from here at the easy pace.
    idle();
  };
  const start = (event) => {
    if (event.pointerType === "touch" || run.current.hovered) return;
    run.current.hovered = true;
    buttonRef.current?.classList.add("is-live");
    clear();
    surf();
    step();
    later(cycle, FAST);
  };
  const stop = (event) => {
    if (event.pointerType === "touch" || !run.current.hovered) return;
    leave();
  };
  // Tap, click or Enter: one word on, and a wave.
  const click = () => {
    clear();
    step();
    surf();
    if (run.current.hovered) later(cycle, FAST);
    else idle();
  };

  useEffect(() => {
    const ready = () => { if (buttonRef.current) fit(CHANGE_WORDS[run.current.index]); };
    ready();
    document.fonts?.ready.then(ready);
    const watch = new IntersectionObserver(([entry]) => { run.current.seen = entry.isIntersecting; });
    if (buttonRef.current) watch.observe(buttonRef.current);
    idle();
    return () => {
      watch.disconnect();
      clear();
      cancelAnimationFrame(run.current.raf);
    };
  }, []);

  return (
    <button type="button" ref={buttonRef} onPointerEnter={start} onPointerLeave={stop} onClick={click} className="change" data-sfx="own">
      <span className="sr-only">change</span>
      <span className="change-text" ref={textRef} aria-hidden="true">change</span>
      <span className="change-wave" aria-hidden="true" />
      <span className="change-sizer" ref={sizerRef} aria-hidden="true" />
    </button>
  );
}

// Scroll-driven UI state lives outside React, so a chapter, clip or record
// change re-renders only the small pieces that show it, not the whole stage.
const uiStart = { chapter: "top", clip: -1, work: -1, shown: 0, live: false, tone: "" };
const ui = (() => {
  let state = uiStart;
  const listeners = new Set();
  return {
    get: () => state,
    set(patch) {
      const next = { ...state, ...patch };
      if (Object.keys(next).every((key) => next[key] === state[key])) return;
      state = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
})();
const useUi = (key) => useSyncExternalStore(ui.subscribe, () => ui.get()[key], () => uiStart[key]);

// ---- The chapter rail: a ball-chain from a mirror ball, a bead per chapter ---
// Three.js and simulated (see RopeRail.js), with a little one of the orange
// dancer on it. Scrolling up he climbs it (hands and legs), scrolling down he
// slides, and he stops to wave and call out each chapter he reaches. Left
// alone he dangles; with a record on he dances on it. Hover for the chapter
// names; click a bead and he goes there.
const railState = { target: 0, analyser: null, slideUntil: 0 };
const RAIL_SAYS = ["Hey!", "Who's this?", "Roll it!", "The work!", "Off duty!", "Let's talk!"];
// The page's progress → his place on the rope: on a chapter's knot when it
// starts, halfway down to the next one halfway through it.
const rungAt = (p, starts) => {
  const last = starts.length - 1;
  let k = last;
  while (k > 0 && p < starts[k]) k--;
  if (k === last) return 1;
  return (k + Math.min(1, Math.max(0, (p - starts[k]) / Math.max(.0001, starts[k + 1] - starts[k])))) / last;
};

function ChapterRail({ jump }) {
  const chapter = useUi("chapter");
  const live = useUi("live");
  const tone = useUi("tone");
  const navRef = useRef(null);
  const canvasRef = useRef(null);
  const sayRef = useRef(null);
  const links = useRef([]);
  // What the rope's loop reads each frame.
  const ctl = useRef({ live: false, tone: "", active: 0, waveUntil: 0, hover: false }).current;
  const active = Math.max(0, chapters.findIndex((item) => item.id === chapter));
  ctl.live = live;
  ctl.tone = tone;
  ctl.active = active;

  // A new chapter: he waves and calls it out (after a jump, only where he lands).
  const greeted = useRef(-1);
  useEffect(() => {
    const first = greeted.current < 0;
    greeted.current = active;
    const say = sayRef.current;
    if (first || !say) return;
    let off = 0;
    const greet = () => {
      ctl.waveUntil = performance.now() + 1700;
      say.firstChild.textContent = RAIL_SAYS[active];
      say.classList.remove("is-on");
      void say.offsetWidth;
      say.classList.add("is-on");
      off = window.setTimeout(() => say.classList.remove("is-on"), 1700);
    };
    const on = window.setTimeout(greet, Math.max(0, railState.slideUntil - performance.now()));
    return () => { window.clearTimeout(on); window.clearTimeout(off); };
  }, [active, ctl]);

  // The rope (three.js), made once the rail is on screen (it's hidden on phones).
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 760px)");
    let rail = null;
    const start = () => {
      if (rail || !wide.matches || !canvasRef.current) return;
      rail = createRopeRail({ canvas: canvasRef.current, zone: navRef.current, knots: links.current, say: sayRef.current, ctl, state: railState, count: chapters.length });
    };
    start();
    wide.addEventListener("change", start);
    return () => { wide.removeEventListener("change", start); rail?.dispose(); };
  }, [ctl]);

  return (
    <nav
      ref={navRef}
      className={"st-chapters" + (live ? " is-live" : "")}
      aria-label="Chapters"
      onPointerEnter={() => { ctl.hover = true; }}
      onPointerLeave={() => { ctl.hover = false; }}
    >
      <canvas className="st-rope-gl" ref={canvasRef} aria-hidden="true" />
      <div className="st-rope-zone" aria-hidden="true" />
      {chapters.map((item, index) => (
        <a
          key={item.id}
          ref={(el) => { links.current[index] = el; }}
          href={"#" + item.id}
          onClick={jump(item.id)}
          className={"st-knot" + (index === active ? " is-active" : "") + (index < active ? " is-passed" : "")}
          aria-current={index === active ? "true" : undefined}
          style={{ "--i": index }}
        >
          <span className="st-knot-name">{item.label}</span>
        </a>
      ))}
      <span className="st-mini-say" ref={sayRef} aria-hidden="true"><span /></span>
    </nav>
  );
}

function ReelHud() {
  const clip = useUi("clip");
  return (
    <div className={"st-reel-hud" + (clip >= 0 ? " is-visible" : "")} aria-hidden="true">
      <p className="st-kicker">Side A · Motion reel</p>
      <p className="st-reel-count"><b key={clip}>{String(Math.max(clip, 0)).padStart(2, "0")}</b><span>/ {reel.length}</span></p>
      <p className="st-reel-title" key={"t" + clip}>{clip > 0 ? reel[clip - 1].title : "Portrait"}</p>
      <span className="st-reel-bar"><i /></span>
    </div>
  );
}

function Crate() {
  const work = useUi("work");
  const project = projects[useUi("shown")];
  return (
    <div className="st-crate">
      <Link href={"/work/" + project.slug} className="st-work-hit" tabIndex={work >= 0 ? 0 : -1} aria-label={`${project.title} — open case study`} />
      {projects.map((item, index) => (
        <Link
          href={"/work/" + item.slug}
          key={item.slug}
          className={"st-sleeve" + (work === index ? " is-active" : "")}
          style={{ "--tone": item.tone }}
          aria-label={`${item.title} — open case study`}
        >
          <span className="st-sleeve-disc" aria-hidden="true"><i /></span>
          <span className="st-sleeve-cover"><img src={item.thumbnail} alt="" decoding="async" /></span>
          <span className="st-sleeve-no">{item.id}</span>
        </Link>
      ))}
    </div>
  );
}

function WorkCaption() {
  const work = useUi("work");
  const project = projects[useUi("shown")];
  return (
    <aside className={"st-caption" + (work >= 0 ? " is-visible" : "")} aria-live="polite">
      <p className="st-kicker">Track {project.id} · {project.sector}</p>
      <h3 key={project.slug}>{project.title}</h3>
      <p>{project.summary} <em>{project.note}</em></p>
      <Link href={"/work/" + project.slug} onClick={() => { try { sessionStorage.setItem(RETURN_KEY, "work"); } catch {} }}>Open case study <ArrowRight className="ph-i" aria-hidden="true" /></Link>
    </aside>
  );
}

const EMAIL = "nadakudithiharsha@gmail.com";
const PHONE = "+91 86391 80362";
// Word by word for the reveal; the last two stay together so "me." never strands.
const FINALE_WORDS = ["Talk", "to", "me", "before", "someone", "else", "hires me."];

// Hooks into the GL room for bits of UI outside Home's effect.
const fx = { music: null, burst: null, tone: null, surf: null, sky: null };

// Day (a sunset) or night (a moonrise) over the hero sea. Night by default;
// the choice is remembered. The GL scene changes over a few seconds, and the
// name's colours follow through CSS (data-sky on .studio).
const SKY_KEY = "sh-sky";
const skyListeners = new Set();
let skyNight = true;
if (typeof window !== "undefined") {
  try { skyNight = window.localStorage.getItem(SKY_KEY) !== "day"; } catch {}
}
const sky = {
  isNight: () => skyNight,
  subscribe: (listener) => { skyListeners.add(listener); return () => skyListeners.delete(listener); },
  set: (night) => {
    skyNight = night;
    try { window.localStorage.setItem(SKY_KEY, night ? "night" : "day"); } catch {}
    fx.sky?.(night);
    document.querySelector(".studio")?.setAttribute("data-sky", night ? "night" : "day");
    skyListeners.forEach((listener) => listener());
  }
};
const burstAt = (element, options) => {
  if (!fx.burst || !element) return;
  const box = element.getBoundingClientRect();
  fx.burst(box.left + box.width / 2, box.top + box.height / 2, { tone: fx.tone, ...options });
};

function CopyEmail() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);
  // The liquid-metal rim only runs while the contact chapter is on screen.
  const onContact = useUi("chapter") === "contact";
  const copy = (event) => {
    navigator.clipboard?.writeText(EMAIL).then(() => setCopied(true)).catch(() => {});
    sfx.play("copy");
    burstAt(event.currentTarget, { count: 90, power: .8 });
  };
  return (
    <MetallicButton
      className={"st-copy" + (copied ? " is-copied" : "")}
      label="Copy email address"
      onClick={copy}
      paused={!onContact}
      ariaLive="polite"
    >
      {copied ? <>Copied <Check className="ph-i" weight="bold" aria-hidden="true" /></> : "Copy"}
    </MetallicButton>
  );
}

// Sound on/off. Read on the client only, so the server render can't disagree.
function SoundToggle() {
  const on = useSyncExternalStore(sfx.subscribe, sfx.isEnabled, () => true);
  return (
    <button type="button" className={"st-sound" + (on ? " is-on" : "")} data-sfx="own" onClick={() => sfx.setEnabled(!on)} aria-pressed={on} aria-label={on ? "Turn sound off" : "Turn sound on"}>
      <span className="st-sound-bars" aria-hidden="true"><i /><i /><i /><i /></span>
      <span className="st-sound-label">{on ? "Sound on" : "Sound off"}</span>
    </button>
  );
}

// The hero's sun / moon switch. Read on the client only, so the server render
// can't disagree.
function SkyToggle() {
  const night = useSyncExternalStore(sky.subscribe, sky.isNight, () => true);
  return (
    <button
      type="button"
      className={"st-sky" + (night ? " is-night" : "")}
      role="switch"
      aria-checked={night}
      aria-label="Night sky"
      title={night ? "Watch the sun come up" : "Watch the moon rise"}
      data-sfx="own"
      onClick={() => { sky.set(!night); sfx.play(night ? "dawn" : "dusk"); }}
    >
      <span className="st-sky-thumb" aria-hidden="true" />
      <Sun className="st-sky-sun" weight={night ? "regular" : "fill"} aria-hidden="true" />
      <Moon className="st-sky-moon" weight={night ? "fill" : "regular"} aria-hidden="true" />
    </button>
  );
}

// Sri's local time, so nobody's surprised by a 2 a.m. reply. Filled in on the
// client only, so the server render can't disagree with it.
function LocalTime() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const format = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
    const tick = () => setTime(format.format(new Date()).toUpperCase());
    tick();
    const timer = window.setInterval(tick, 20000);
    return () => window.clearInterval(timer);
  }, []);
  return <span className="st-credits-time">{time ? time + " IST" : "IST"} · India</span>;
}

// A record's colour, made vivid (0), shifted round the wheel (1), or pale (2).
function songShade(hex, kind) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0;
  if (max !== min) {
    const d = max - min;
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  if (kind === 1) h += 34;
  return kind === 2 ? `hsl(${h.toFixed(0)} 90% 86%)` : `hsl(${h.toFixed(0)} 92% ${kind === 1 ? 60 : 68}%)`;
}

export default function Home() {
  const stageRef = useRef(null);
  const trackRef = useRef(null);
  const glRef = useRef(null);
  const api = useRef({ jump: () => {} });
  const wasPlaying = useRef(false);
  const glitterRef = useRef(null);
  // The deck's controls (for the dancer, who'll put a record on himself if
  // nobody does) and the bubble for what he shouts.
  const deckApi = useRef(null);
  const shoutRef = useRef(null);
  const onMusic = (music) => {
    fx.music?.(music);
    fx.tone = music.tone;
    railState.analyser = music.playing ? music.analyser : null;
    ui.set({ live: !!(music.playing && music.tone), tone: music.playing && music.tone ? music.tone : "" });
    // The contact copy's accents take the record's colours while it plays.
    const finale = stageRef.current?.querySelector(".st-finale");
    if (finale) {
      const on = music.playing && music.tone;
      ["--song-1", "--song-2", "--song-3"].forEach((name, i) => {
        if (on) finale.style.setProperty(name, songShade(music.tone, i));
        else finale.style.removeProperty(name);
      });
    }
    // A record starting throws glitter off the platter.
    if (music.playing && !wasPlaying.current) burstAt(stageRef.current?.querySelector(".st-finale .platter"), { count: 170, power: 1.15 });
    wasPlaying.current = music.playing;
  };
  const sparkle = (event) => burstAt(event.currentTarget, { count: 22, power: .45 });
  // Glitter off a record sleeve as the pointer reaches it.
  const recordSparkle = (event) => {
    const button = event.target.closest?.(".record-row button");
    if (!button || button.contains(event.relatedTarget)) return;
    burstAt(button.querySelector(".sleeve") || button, { count: 30, power: .6 });
  };
  useEffect(() => {
    const stage = stageRef.current;
    const track = trackRef.current;
    const q = gsap.utils.selector(stage);
    let ctx;
    let st;
    let tl;
    let built = { w: 0, h: 0 };
    let chapterNow = "";
    let workNow = -2;
    let clipNow = -2;
    let polaroidsPlaying = false;
    let firstBuild = true;
    // Set on cleanup: a build still waiting on fonts or the name image must not
    // run for a page that has gone (it would pin the stage a second time).
    let disposed = false;
    ui.set(uiStart);
    // Coming back to this page in the app (e.g. from a case study), ScrollTrigger
    // still remembers the scroll position from when the page was left, and its
    // first refresh would pin the stage that far down (a blank screen).
    ScrollTrigger.clearScrollMemory();

    const uninstallSounds = sfx.installUiSounds(document, "[data-sfx='own'], .st-copy");
    // The hero → intro journey: "maze" by default, ?intro=trace for the neon trace.
    const intro = new URLSearchParams(window.location.search).get("intro") === "trace" ? "trace" : "maze";
    // The name: digital chrome by default, ?name=classic for the original chrome.
    if (new URLSearchParams(window.location.search).get("name") === "classic") stage.querySelector(".st-name")?.classList.add("is-classic");
    // The name glitches now and then: a burst of torn slices and colour
    // ghosts, at random moments, sometimes twice in a row.
    let glitchTimer = 0;
    const nameInk = stage.querySelector(".st-name-ink");
    const glitch = () => {
      const visible = nameInk && !document.hidden && window.scrollY < window.innerHeight * 1.5;
      if (visible && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        nameInk.classList.remove("is-glitching");
        // Where the slices fall this time, and which way they jump.
        nameInk.style.setProperty("--g1", String(Math.round(8 + Math.random() * 25)));
        nameInk.style.setProperty("--g2", String(Math.round(38 + Math.random() * 20)));
        nameInk.style.setProperty("--g3", String(Math.round(62 + Math.random() * 22)));
        nameInk.style.setProperty("--gx", Math.random() < .5 ? "-1" : "1");
        void nameInk.offsetWidth;   // restart the animation
        nameInk.classList.add("is-glitching");
      }
      const twice = Math.random() < .3;
      glitchTimer = window.setTimeout(glitch, twice ? 480 + Math.random() * 300 : 2200 + Math.random() * 4300);
    };
    glitchTimer = window.setTimeout(glitch, 1800);
    // Every wave splashes over the lens as it runs in, and a giant now and
    // then crashes over the name too (see NameSplash.js).
    const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const drops = createDropLayer({ coarse: coarsePointer });
    const splash = createNameSplash(stage.querySelector(".st-name"), { coarse: coarsePointer, drops });
    const lens = createLensSplash({ coarse: coarsePointer, drops });
    const onSplash = (event) => {
      if (document.hidden || window.scrollY > window.innerHeight * .6) return;
      if (event.lens) lens.hit(event);
      else splash?.hit(event);
    };
    // Rain now and then (Shore.js): drops on the lens and the name, and
    // lightning lighting up the whole page for a moment.
    const flash = document.createElement("div");
    flash.className = "st-flash";
    flash.setAttribute("aria-hidden", "true");
    document.body.appendChild(flash);
    const onWeather = (event) => {
      if (document.hidden || window.scrollY > window.innerHeight * .6) return;
      if (event.type === "drizzle") {
        if (event.lens) lens.drizzle(event.lens);
        if (event.name) splash?.drizzle(event.name);
      } else if (event.type === "flash") {
        event.pulses.forEach(([delay, power]) => flash.animate(
          [{ opacity: 0 }, { opacity: Math.min(.3, power * .3), offset: .12 }, { opacity: 0 }],
          { duration: 420, delay: delay * 1000, easing: "ease-out" }
        ));
      }
    };
    const gl = glRef.current ? createStageGL(glRef.current, { intro, onSplash, onWeather, nameShape: () => splash?.outline(), deck: deckApi, shout: shoutRef.current }) : null;
    if (gl) stage.classList.add("has-gl");
    fx.music = gl ? gl.setMusic : null;
    fx.surf = gl ? gl.surf : null;
    // The remembered sky, straight away (no sunset on load).
    fx.sky = gl ? gl.setSky : null;
    gl?.setSky(sky.isNight(), true);
    const studio = stage.closest(".studio");
    if (studio) {
      studio.classList.add("sky-instant");
      studio.setAttribute("data-sky", sky.isNight() ? "night" : "day");
      requestAnimationFrame(() => requestAnimationFrame(() => studio.classList.remove("sky-instant")));
    }
    const glitter = glitterRef.current ? createGlitter(glitterRef.current) : null;
    fx.burst = glitter ? glitter.burst : null;
    // Older browsers without overflow:clip: undo any scroll of the clipped stage.
    const unscroll = () => { if (stage.scrollTop || stage.scrollLeft) stage.scrollTo(0, 0); };
    stage.addEventListener("scroll", unscroll);
    if (gl && process.env.NODE_ENV !== "production") window.__stageGL = gl;
    if (process.env.NODE_ENV !== "production") window.__splash = { name: splash, lens, drops };

    // Inertial scrolling; the native scroll position still drives everything.
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lenis = calm ? null : new Lenis({ lerp: .09, wheelMultiplier: .9 });
    const lenisTick = (time) => lenis?.raf(time * 1000);
    if (lenis) {
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(lenisTick);
      gsap.ticker.lagSmoothing(0);
    }
    const setScroll = (y) => {
      if (!lenis) return window.scrollTo(0, y);
      // Lenis clamps to the height it last measured, which may predate the pin.
      lenis.resize();
      lenis.scrollTo(y, { immediate: true, force: true });
    };
    let leanTick;
    // The ball drop plays in real time, not with the scroll (see build).
    let jumpingUntil = 0;
    let dropHold = 0;
    const releaseDrop = () => {
      window.clearTimeout(dropHold);
      dropHold = 0;
      lenis?.start();
    };
    let stopTick;

    const pointer = (event) => {
      stage.style.setProperty("--mx", event.clientX + "px");
      stage.style.setProperty("--my", event.clientY + "px");
      gl?.setPointer(event.clientX / window.innerWidth, event.clientY / window.innerHeight);
    };
    window.addEventListener("pointermove", pointer, { passive: true });
    // Clicking the orange guy where he peeks in: he takes the fall, and the
    // click goes no further (nor does the click event that follows).
    let pokedAt = 0;
    const poke = (event) => {
      if (!gl?.poke(event.clientX, event.clientY)) return;
      pokedAt = performance.now();
      event.preventDefault();
      event.stopPropagation();
    };
    const swallow = (event) => {
      if (performance.now() - pokedAt > 600) return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("pointerdown", poke, { capture: true });
    window.addEventListener("click", swallow, { capture: true });

    const offsetWithin = (element, ancestor) => {
      let left = 0;
      let node = element;
      while (node && node !== ancestor) {
        left += node.offsetLeft;
        node = node.offsetParent;
      }
      return left;
    };

    const setVideo = (video, play) => {
      if (!video) return;
      if (play && video.paused) {
        if (video.preload === "none") video.preload = "auto";
        video.play().catch(() => {});
      } else if (!play && !video.paused) {
        video.pause();
      }
    };

    const build = () => {
      const progress = st ? st.progress : 0;
      if (leanTick) gsap.ticker.remove(leanTick);
      if (stopTick) gsap.ticker.remove(stopTick);
      stopTick = null;
      ctx?.revert();
      const W = window.innerWidth;
      const H = window.innerHeight;
      built = { w: W, h: H };
      const narrow = W < 760;
      const vsNow = Math.min(H * .58, W * .82);
      gl?.layout({ W, H, vs: vsNow, narrow });

      ctx = gsap.context(() => {
        // ---- Sizes every chapter shares -------------------------------------
        const vs = Math.min(H * .58, W * .82);
        const fw = narrow ? W * .8 : Math.min(W * .46, H * .56 * 16 / 9);
        const fh = fw * 9 / 16;
        const sleeve = narrow ? Math.min(W * .6, H * .34) : Math.min(H * .44, W * .28);
        const pw = narrow ? W * .34 : Math.min(W * .15, H * .25);
        gsap.set(stage, {
          "--vs": vs + "px",
          "--fw": fw + "px",
          "--fh": fh + "px",
          "--fg": Math.max(12, fw * .035) + "px",
          "--band": Math.max(18, fh * .12) + "px",
          "--sleeve": sleeve + "px",
          "--pw": pw + "px"
        });

        const name = q(".st-name")[0];
        const nameSlot = document.querySelector(".st-nav-slot");
        const vinyl = q(".st-vinyl")[0];
        const floor = q(".st-floor")[0];
        const disco = q(".st-disco")[0];
        const rays = q(".st-rays")[0];
        const glow = q(".st-bg-glow")[0];
        const photo = q(".st-photo")[0];
        const photoImg = q(".st-photo img")[0];
        const shade = q(".st-photo-shade")[0];
        const me = q(".st-me")[0];
        const stopsLayer = q(".st-stops")[0];
        const stopCards = q(".st-stop");
        const conveyor = q(".st-conveyor")[0];
        const frames = q(".st-frame");
        const sleeves = q(".st-sleeve");
        const aboutLayer = q(".st-about")[0];
        const aboutHead = q(".st-about-head")[0];
        const cards = q(".st-polaroid");
        gsap.set(cards, { transformPerspective: 900 });
        const finale = q(".st-finale")[0];
        const finaleInner = q(".st-finale-inner")[0];
        const P = gl?.p;

        // Fit the finale (copy + turntable) inside one viewport.
        gsap.set(finaleInner, { scale: 1 });
        const finaleStyle = getComputedStyle(finale);
        const finaleRoom = H - (parseFloat(finaleStyle.paddingTop) || 0) - (parseFloat(finaleStyle.paddingBottom) || 0);
        const finaleFit = Math.min(1, finaleRoom / Math.max(1, finaleInner.offsetHeight));
        gsap.set(finaleInner, { scale: finaleFit, transformOrigin: "50% 50%" });

        // ---- Name → nav slot -------------------------------------------------
        const nameBox = name.getBoundingClientRect();
        const slotBox = nameSlot.getBoundingClientRect();
        const nameScale = slotBox.width / nameBox.width;
        const nameX = slotBox.left + slotBox.width / 2 - (nameBox.left + nameBox.width / 2);
        const nameY = slotBox.top + slotBox.height / 2 - (nameBox.top + nameBox.height / 2);

        // ---- Portrait geometry ----------------------------------------------
        const cover = Math.max(W / PHOTO_W, H / PHOTO_H);
        const iw = PHOTO_W * cover;
        const ih = PHOTO_H * cover;
        const faceX = (W - iw) / 2 + FACE.x * iw;
        const faceY = (H - ih) / 2 + FACE.y * ih;
        const labelR = vs * .18;
        const faceScale = (labelR * 2 * .8) / (FACE.width * iw);

        // ---- Conveyor geometry (film strip + crate on one belt) --------------
        const centre = (element) => offsetWithin(element, conveyor) + element.offsetWidth / 2;
        const origin = centre(frames[0]);
        const panTo = (element) => -(centre(element) - origin);
        const frameCentres = frames.map((frame) => centre(frame) - origin);
        const sleeveCentres = sleeves.map((element) => centre(element) - origin);
        gl?.setDeck({
          main: q(".st-finale .tt-main")[0],
          deck: q(".st-finale .deck")[0],
          tonearm: q(".st-finale .tonearm")[0],
          slot: q(".st-finale .platter-disc-slot")[0],
          volume: q(".st-finale .volume-control input")[0]
        });
        gl?.setRecords({ row: q(".st-finale .record-row")[0], tones: RECORDS.map((item) => item.tone) });
        gl?.setWork({ covers: sleeves.map((element) => element.querySelector(".st-sleeve-cover img")), tones: projects.map((item) => item.tone), S: sleeve * (narrow ? .74 : .8) });
        const frameStep = frameCentres.length > 1 ? frameCentres[1] - frameCentres[0] : fw;

        // The GL drum draws the strip; the DOM one stays for layout and fallback.
        gl?.setReel({
          items: frames.map((frame) => ({ el: frame.querySelector(".st-collage, video, img"), contain: frame.classList.contains("is-portrait") })),
          centres: frameCentres,
          captions: frames.map((frame) => frame.querySelector("figcaption").textContent),
          fw,
          fh,
          band: Math.max(18, fh * .12),
          left: -fw / 2 - W * .7,
          right: frameCentres[frameCentres.length - 1] + fw / 2 + W * .24,
          R: Math.max(W * .62, fw * 1.3)
        });

        // ---- Initial state ---------------------------------------------------
        gsap.set(conveyor, { yPercent: -50 });
        // With WebGL the ball traces a GL copy of the portrait and the DOM photo
        // only takes over, full screen, at the end of the journey.
        const journey = !!(P && gl?.journeyStops);
        // Shore: a digital ocean and palms stand behind the name instead of the record.
        const shore = !!(P && gl?.scenery === "shore");
        if (shore) {
          gsap.set(P, { sea: 1, floorA: 0, recA: 0 });
          gsap.set(vinyl, { autoAlpha: 0 });
        }
        if (journey) {
          gl.setJourney(photoImg);
          gsap.set(photo, { "--hw": W / 2 + "px", "--hh": H / 2 + "px", "--rr": "0px", autoAlpha: 0 });
          gsap.set(photoImg, { transformOrigin: "50% 50%", scale: 1, x: 0, y: 0 });
        } else {
          gsap.set(photo, { "--hw": "0px", "--hh": "0px", "--rr": "0px", autoAlpha: 1 });
          gsap.set(photoImg, { transformOrigin: `${faceX}px ${faceY}px`, scale: faceScale, x: W / 2 - faceX, y: H / 2 - faceY });
        }
        const scatter = narrow ? scatterNarrow : scatterWide;
        cards.forEach((card, index) => {
          const [x, y, r] = scatter[index];
          gsap.set(card, { left: x * W, top: y * H, xPercent: -50, yPercent: -50, rotation: r });
        });

        tl = gsap.timeline({ defaults: { ease: "power2.inOut", duration: 1 } });
        // The real-time ball drop, if this intro has one (see below).
        let drop = null;
        let dropAt = 0;
        let dropOn = false;
        releaseDrop();
        tl.addLabel("top", 0);

        // ---- 1. Hero → the record rises ------------------------------------
        const t1 = .3;
        tl.to(q(".st-hero-sub, .st-cue, .st-spark, .st-sky"), { autoAlpha: 0, y: -18, duration: .4, ease: "power2.in" }, t1)
          .to(q(".st-pointer-light"), { autoAlpha: 0, duration: .4 }, t1)
          .to(name, { x: nameX, y: nameY, scale: nameScale, duration: 1.05 }, t1)
          .fromTo(vinyl, { y: H * .07, scale: .78 }, { y: 0, scale: 1, duration: 1.1 }, t1 + .05)
          .to(floor, { y: H * .42, duration: 1.1 }, t1)
          .to(glow, { autoAlpha: 0, duration: .8 }, t1)
          .fromTo(disco, { y: -H * .4 }, { y: 0, duration: 1, ease: "power2.out" }, t1 + .25);
        // Maze: the hanging mirror ball itself drops into the groove.
        // Trace: the middle of the label swells into a chrome ball.
        const dropBall = journey && gl.journeyStyle === "maze";
        if (journey && !dropBall) {
          tl.fromTo(P, { jGrow: 0 }, { jGrow: 1, duration: .5, ease: "back.out(2.2)" }, t1 + .8);
        } else if (!journey) {
          tl.to(photo, { "--hw": labelR + "px", "--hh": labelR + "px", "--rr": labelR + "px", duration: .45, ease: "power2.out" }, t1 + .8);
        }
        if (P) {
          // The camera looks up: the floor falls away, the record comes forward.
          tl.to(P, { pointer: 0, duration: .4 }, t1)
            // Shore: tilt up only part way, so the horizon and palms stay below the ball.
            .to(P, shore ? { pitch: .2, glow: .8, duration: 1.2 } : { pitch: .62, glow: 0, duration: 1.2 }, t1)
            .to(P, { recDepth: 1, recY: 0, recScale: 1, recTilt: 0, parallax: 0, duration: 1.1 }, t1 + .05)
            .to(P, { discoY: 0, duration: 1, ease: "power2.out" }, t1 + .25)
            .to(P, { spots: .9, rays: .4, dust: .6, duration: 1 }, t1 + .35);
        }

        // ---- 2. Into the portrait -------------------------------------------
        const t2 = t1 + 1.45;
        // With the drop, the record flies past the camera quickly so the falling ball stays in view.
        const recOut = dropBall ? { duration: .35, ease: "power1.in" } : { duration: .8, ease: "power2.in" };
        const recAt = dropBall ? t2 : t2 + .15;
        tl.to(vinyl, { scale: 1.6, autoAlpha: 0, ...recOut }, recAt)
          .to(disco, { autoAlpha: 0, duration: .35 }, t2)
          .to(P || {}, { recScale: 1.6, recA: 0, ...recOut }, recAt)
          .to(P || {}, dropBall ? { rays: 0, spots: .25, dust: .15, duration: .25 } : { discoA: 0, rays: 0, spots: .25, dust: .15, duration: .4 }, t2);
        let tv;
        if (journey) {
          // The ball corkscrews off the record onto a dark copy of the portrait
          // and the camera gives chase. It traces the silhouette, pausing at
          // each light; back at the pendant it sinks in, a shockwave fills the
          // photo in, and the camera pulls back to frame it full screen.
          const [s1, s2, s3] = gl.journeyStops;
          let tj;
          if (dropBall) {
            // The stage's mirror ball is swapped for its twin, which falls off
            // its string, lands in the groove at the hem and bounces twice. The
            // camera swings down to watch it land, then closes in tight (jZoom).
            // It lets go once the record has flown clear.
            // The drop is not scrubbed: once the scroll reaches it, it plays in
            // real time (in seconds) so the fall and the bounces keep their
            // weight, and the page holds still for the moment it takes to land.
            // Scrolling back above it runs it backwards, up onto its string.
            const td = t2 + .3;
            dropAt = td;
            drop = gsap.timeline({ paused: true, defaults: { ease: "power2.inOut" } });
            // The shore breaks up into pixels as the ball falls.
            if (shore) drop.to(P, { sea: 0, glow: 0, duration: .7, ease: "power1.in" }, .15);
            drop.set(P, { discoA: 0, jGrow: 1 }, 0)
              .fromTo(P, { jBall: 0 }, { jBall: 1, duration: 1.8, ease: "none" }, 0)
              .fromTo(P, { jFollow: 0 }, { jFollow: 1, duration: 1.05 }, .2)
              .fromTo(P, { jPlane: 0 }, { jPlane: 1, duration: .6, ease: "none" }, .07)
              .fromTo(P, { jCamZ: 2 }, { jCamZ: 1, duration: .01 }, 1.3)
              .fromTo(P, { jZoom: 0 }, { jZoom: 1, duration: .85 }, 1.8)
              // The town rises out of the ground as the camera closes in.
              .fromTo(P, { jRise: 0 }, { jRise: 1, duration: 1.3, ease: "power1.out" }, 1.75);
            // The bloom settles with the scroll (the reveal later tweens it too,
            // and one owner keeps scrolling back and forth consistent).
            tl.to(P, { bloom: .5, duration: .4 }, td + .1);
            // Scroll room for it all the same, so what follows starts after.
            tj = td + 1.5;
          } else {
            tl.fromTo(P, { jBall: 0 }, { jBall: 1, duration: .9, ease: "power1.inOut" }, t2)
              .to(P, { bloom: .5, duration: .6 }, t2 + .2)
              .fromTo(P, { jFollow: 0 }, { jFollow: 1, duration: .9, ease: "power2.inOut" }, t2)
              .fromTo(P, { jPlane: 0 }, { jPlane: 1, duration: .5, ease: "none" }, t2 + .2)
              .fromTo(P, { jRise: 0 }, { jRise: 1, duration: .9, ease: "power1.out" }, t2 + .5)
              .fromTo(P, { jCamZ: 2 }, { jCamZ: 1, duration: .01 }, t2 + .95);
            tj = t2 + .9;
          }
          const leg = (to, duration) => {
            tl.to(P, { jTrace: to, duration, ease: "power1.inOut" }, tj);
            tj += duration;
          };
          // At each stop the camera swings round slowly and that part of the
          // intro appears beside the ball.
          const HOLD = 1;
          const stop = (index, swing) => {
            const card = stopCards[index];
            tl.to(P, { jOrbit: "+=" + swing, duration: HOLD, ease: "sine.inOut" }, tj)
              .fromTo(card, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: .25, ease: "power3.out" }, tj + .04)
              .fromTo(card.children, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: .25, stagger: .05, ease: "power2.out" }, tj + .08)
              .to(card, { autoAlpha: 0, y: -14, duration: .18, ease: "power2.in" }, tj + HOLD - .2);
            if (index === 0) tl.addLabel("intro", tj + .35);
            tj += HOLD;
          };
          leg(s1, .6); stop(0, .5);
          leg(s2, .8); stop(1, -.55);
          leg(s3, .8); stop(2, .5);
          leg(1, .55); stop(3, -.35);
          if (dropBall) {
            // The outline seals along the hem and the silhouette fills with light.
            tl.to(P, { jFill: 1, duration: 1, ease: "power1.inOut" }, tj);
            // Pull halfway back as it fills, so the whole figure is in view.
            // (Through jPull, not jFollow: the drop, which plays in real time,
            // owns jFollow and jPlane, and scroll tweens on the same values pick
            // up the wrong start values when the page builds: the camera
            // snapped out and back, and scrolling back up past the hand-off
            // left the scene hidden.)
            tl.to(P, { jPull: .5, duration: 1, ease: "power2.inOut" }, tj);
            tj += .95;
          }
          tl.to(P, { jSink: 1, duration: .3, ease: "power2.in" }, tj)
            .to(P, { jReveal: 1.3, duration: .75, ease: "power2.out" }, tj + .15)
            .to(P, { bloom: 1.5, duration: .15, ease: "power2.out" }, tj + .15)
            .to(P, { bloom: .4, duration: .5 }, tj + .35)
            .to(P, dropBall ? { jPull: 0, duration: .85, ease: "power2.inOut" } : { jFollow: 0, duration: .85, ease: "power2.inOut" }, tj + .2)
            .to(P, { jFull: 1, duration: .25 }, tj + .8);
          tv = tj + 1.1;
          // Hand-off: the DOM portrait fades in over its identical GL twin.
          tl.to(photo, { autoAlpha: 1, duration: .12, ease: "none" }, tv - .1)
            .set(P, dropBall ? { jHand: 1 } : { jPlane: 0, jGrow: 0 }, tv + .05);
        } else {
          // No WebGL: the label opens into the photo and the four parts of the
          // intro follow one another along the bottom.
          tl.to(photo, { "--hw": W / 2 + "px", "--hh": H / 2 + "px", "--rr": "0px", duration: 1.1 }, t2)
            .to(photoImg, { scale: 1, x: 0, y: 0, duration: 1.1 }, t2)
            .fromTo(shade, { autoAlpha: 0 }, { autoAlpha: 1, duration: .6 }, t2 + .55);
          tv = t2 + 1.1;
          tl.addLabel("intro", tv + .3);
          stopCards.forEach((card) => {
            tl.fromTo(card, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: .25, ease: "power3.out" }, tv)
              .to(card, { autoAlpha: 0, y: -14, duration: .18, ease: "power2.in" }, tv + .8);
            tv += 1;
          });
        }

        // Captions ride beside the ball, on the side away from the body, in the
        // colour the trace has there. Phones (and no WebGL) get them along the
        // bottom instead.
        const anchored = journey && !narrow;
        stopsLayer.classList.toggle("is-flat", !anchored);
        stopCards.forEach((card, index) => {
          card.style.translate = "";
          card.style.setProperty("--c", (journey && gl.journeyColors[index]) || STOPS[index].color);
        });
        if (anchored) {
          const ball = gl.journeyBall;
          const sizes = stopCards.map((card) => [card.offsetWidth, card.offsetHeight]);
          stopTick = () => {
            if (!ball.on) return;
            stopCards.forEach((card, index) => {
              const shown = card.style.visibility;
              if (!shown || shown === "hidden") return;
              const [w, h] = sizes[index];
              // Beside the stop's landmark in the town (on the far side from
              // the ball), or beside the ball until the landmark is up.
              const mark = ball.marks?.[index];
              const at = mark?.on ? mark : ball;
              const gap = (mark?.on ? mark.r : ball.r * 2.1) + Math.max(28, W * .022);
              let left = mark?.on ? mark.x < ball.x : ball.x < ball.body.x - 4;
              if (left && at.x - gap - w < 24) left = false;
              else if (!left && at.x + gap + w > W - 24 && at.x - gap - w >= 24) left = true;
              const x = gsap.utils.clamp(24, W - w - 24, left ? at.x - gap - w : at.x + gap);
              const y = gsap.utils.clamp(96, H - h - 40, at.y - h * (mark?.on ? .2 : .42));
              card.style.translate = `${x}px ${y}px`;
              card.classList.toggle("is-left", left);
            });
          };
          gsap.ticker.add(stopTick);
        }

        // ---- 3. Portrait shrinks into frame one; lights up ------------------
        // ---- "Yep, that's me!": a focus box snaps onto the face, with a tag ---------
        // Box round the face on the full-screen portrait; the tag sits beside it
        // (below it on phones).
        const faceW = FACE.width * iw * 1.25;
        const faceH = faceW * 1.3;
        if (me) {
          gsap.set(me, { left: faceX - faceW / 2, top: faceY - faceH * .52, width: faceW, height: faceH });
          me.classList.toggle("is-below", narrow);
          // Centring offsets live in GSAP so its x/y tweens keep them.
          gsap.set(me.querySelector(".st-me-tag"), narrow ? { xPercent: -50, yPercent: 0 } : { xPercent: 0, yPercent: -50 });
          const meBox = me.querySelector(".st-me-box");
          const meTag = me.querySelector(".st-me-tag");
          tl.set(me, { autoAlpha: 1 }, tv + .05)
            .fromTo(meBox, { autoAlpha: 0, scale: 1.35 }, { autoAlpha: 1, scale: 1, duration: .28, ease: "power3.out" }, tv + .05)
            .fromTo(meBox, { "--lock": 0 }, { "--lock": 1, duration: .12, ease: "none" }, tv + .3)
            .fromTo(meTag, { autoAlpha: 0, x: narrow ? 0 : -14, y: narrow ? -10 : 0 }, { autoAlpha: 1, x: 0, y: 0, duration: .3, ease: "power3.out" }, tv + .32)
            .fromTo(meTag.children, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: .25, stagger: .06, ease: "power2.out" }, tv + .36)
            .to(me, { autoAlpha: 0, duration: .2, ease: "power2.in" }, tv + 1.05);
        }

        const t3 = tv + 1.25;
        tl.to(shade, { autoAlpha: 0, duration: .5 }, t3)
          .set(photoImg, { transformOrigin: "50% 50%" }, t3)
          .to(photo, { "--hw": fw / 2 + "px", "--hh": fh / 2 + "px", "--rr": "4px", duration: 1 }, t3 + .15)
          .to(photoImg, { scale: fw / iw, duration: 1 }, t3 + .15)
          .to(floor, { autoAlpha: 0, duration: .5 }, t3)
          .to(conveyor, { autoAlpha: 1, duration: .25 }, t3 + .95)
          .set(photo, { autoAlpha: 0 }, t3 + 1.2);
        if (P) {
          // The camera settles back towards the floor; the film forms round the
          // portrait, then curls onto the drum.
          tl.to(P, { pitch: .1, floorH: .26, glow: .5, spots: .45, dust: .3, bloom: .4, tint: 1, duration: 1.2 }, t3 + .25)
            .to(P, { reelA: 1, duration: .25 }, t3 + .95)
            .to(P, { reelBend: 1, duration: .9 }, t3 + 1.2);
        }
        tl.addLabel("gallery", t3 + 1.75);

        // ---- 4. The belt: reel, then crate ----------------------------------
        let t = t3 + 1.6;
        const reelStart = t;
        const galleryEnd = panTo(frames[frames.length - 1]);
        const galleryDuration = (frames.length - 1) * .32;
        tl.to(conveyor, { x: galleryEnd, duration: galleryDuration, ease: "none" }, t);
        t += galleryDuration;
        // Ease out of the reel's constant speed so the belt doesn't jolt.
        const reelEnd = t;
        const speed = -galleryEnd / galleryDuration;
        // With WebGL the belt stops with the title at the left margin and the
        // crate to its right; small screens just centre the crate.
        const titleStop = W * .05 - (W / 2 - fw / 2) - offsetWithin(q(".st-crate-title")[0], conveyor);
        const crateStop = P && !narrow ? Math.max(panTo(sleeves[0]), Math.min(titleStop, W * .2 - sleeveCentres[0])) : panTo(sleeves[0]);
        const toCrate = galleryEnd - crateStop;
        const crateDuration = gsap.utils.clamp(.8, 2.4, 2 * toCrate / speed);
        tl.to(conveyor, { x: crateStop, duration: crateDuration, ease: "power2.out" }, t);
        // Side B: the film unrolls flat and runs off; the crate rides in behind
        // it and the first sleeve is pulled out.
        if (P) {
          tl.to(P, { reelBend: 0, duration: Math.min(1.1, crateDuration), ease: "power2.inOut" }, t)
            .to(P, { spots: .3, glow: .35, dust: .18, bloom: .55, tint: .85, floorH: .3, duration: .9 }, t + .1)
            .to(P, { reelA: 0, duration: .2 }, t + crateDuration - .2)
            .to(P, { workA: 1, duration: .35 }, t + crateDuration * .25)
            .to(P, { workF: 0, duration: .8, ease: "power2.out" }, t + crateDuration - .35);
        }
        t += crateDuration;
        tl.addLabel("work", t + .25);
        t += .5;
        for (let index = 1; index < sleeves.length; index++) {
          // With WebGL the crate stays put and you flip through it; without,
          // the belt carries each sleeve to the middle.
          if (P) tl.to(P, { workF: index, duration: .75 }, t);
          else tl.to(conveyor, { x: panTo(sleeves[index]), duration: .65 }, t);
          t += .75 + .45;
        }
        const workEnd = t;

        // ---- 5. Lights down, polaroids drop ---------------------------------
        const tA = t;
        tl.to(conveyor, { x: "-=" + W * .8, autoAlpha: 0, duration: .9, ease: "power2.in" }, tA)
          .to(P || {}, { workA: 0, duration: .6, ease: "power2.in" }, tA + .3)
          .to(P || {}, { bloom: .95, spots: 1, tint: 0, pitch: .62, floorH: .26, duration: .8 }, tA + .25)
          .fromTo(P || {}, { discoY: -.32, discoA: 0 }, { discoY: 0, discoA: 1, duration: .8, immediateRender: false }, tA + .45)
          .to(P || {}, { rays: .55, dust: .7, duration: .7 }, tA + .9)
          .fromTo(disco, { autoAlpha: 0, y: -H * .3 }, { autoAlpha: 1, y: 0, duration: .8, immediateRender: false }, tA + .45)
          .fromTo(rays, { autoAlpha: 0, scaleY: .1 }, { autoAlpha: .5, scaleY: 1, duration: .7, immediateRender: false }, tA + .9)
          .set(aboutLayer, { autoAlpha: 1 }, tA + .6)
          .fromTo(aboutHead, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: .6 }, tA + .7);
        // Each card waits above the screen from the start (immediateRender), so
        // none sit in their landing spot while the ones before them drop.
        cards.forEach((card, index) => {
          const tilt = scatter[index][2];
          tl.fromTo(card,
            { y: -H * 1.3 - (index % 3) * 60, rotation: tilt + (index % 2 ? 26 : -26), rotationX: 55 + (index % 3) * 12, rotationY: index % 2 ? -28 : 24 },
            { y: 0, rotation: tilt, rotationX: 0, rotationY: 0, duration: .85, ease: "power3.out", immediateRender: true },
            tA + .8 + index * .09);
        });
        const aboutLanded = tA + .8 + cards.length * .09 + .7;
        tl.addLabel("about", aboutLanded);

        // ---- 6. Camera tilts down to the turntable ---------------------------
        const tB = aboutLanded + 1;
        cards.forEach((card, index) => {
          tl.to(card, { y: H * 1.2, rotation: "+=" + (index % 2 ? 22 : -22), rotationX: -50, autoAlpha: 0, duration: .8, ease: "power2.in" }, tB + index * .04);
        });
        tl.to(aboutHead, { autoAlpha: 0, y: -30, duration: .5 }, tB)
          .to(floor, { y: 0, autoAlpha: 1, duration: 1.1 }, tB + .3)
          .to(glow, { autoAlpha: 1, duration: .8 }, tB + .4)
          .to(disco, { y: -H * .11, duration: .9 }, tB + .3)
          .to(P || {}, { pitch: .05, floorH: .16, glow: 1, floorA: 1, duration: 1.2 }, tB + .2)
          .to(P || {}, { discoY: 0, discoS: narrow ? 1.45 : 1.9, rays: 1, spots: .8, duration: 1.1, ease: "power2.inOut" }, tB + .2)
          // The party: floor lights, text ring round the ball, lasers.
          .to(P || {}, { party: 1, tiles: 1, bloom: 1.05, duration: .9, ease: "power2.out" }, tB + .75)
          .to(rays, { autoAlpha: .8, duration: .6 }, tB + .6)
          .fromTo(finale, { autoAlpha: 0 }, { autoAlpha: 1, duration: .35, ease: "none", immediateRender: false }, tB + .55)
          // Words rise out of their slots; the deck comes up off the floor.
          .fromTo(q(".st-word i"), { yPercent: 115 }, { yPercent: 0, duration: .6, stagger: .045, ease: "power3.out" }, tB + .6)
          .fromTo(q(".st-finale-in"), { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: .55, stagger: .06, ease: "power2.out" }, tB + .8)
          // With WebGL the 3D deck swings up out of the floor; the DOM deck is
          // its invisible hit layer. Without, the DOM deck rises itself.
          .add(P
            ? gsap.to(P, { deckA: 1, duration: 1.15, ease: "power3.out" })
            : gsap.fromTo(q(".st-finale .tt-main")[0], { autoAlpha: 0, y: H * .3, rotationX: 55, transformPerspective: 1400, transformOrigin: "50% 100%" }, { autoAlpha: 1, y: 0, rotationX: 0, duration: 1, ease: "power3.out" }), tB + .6)
          .fromTo(q(".st-finale .record-row button"), { autoAlpha: 0, y: 60, rotation: (index) => (index % 2 ? 14 : -14) }, { autoAlpha: 1, y: 0, rotation: 0, duration: .6, stagger: .07, ease: "back.out(1.6)" }, tB + .95)
          .to(P || {}, { encore: 1, duration: .6 }, tB + .8)
          .addLabel("contact", tB + 1.6)
          .to({}, { duration: .4 });

        const galleryStart = tl.labels.gallery - .7;
        const reelBar = q(".st-reel-bar i")[0];
        const frameVideos = frames.map((frame) => [...frame.querySelectorAll("video")]);
        const polaroidVideos = q(".st-polaroid video");

        // The chapter rail: where each chapter starts, so the little dancer
        // can be on its rung as it begins.
        const railStarts = chapters.map((item) => (tl.labels[item.id] ?? 0) / tl.duration());

        // ---- Things that follow the playhead ---------------------------------
        const sync = () => {
          const time = tl.time();
          const p = time / tl.duration();
          railState.target = rungAt(p, railStarts);

          // The drop: starts when the scroll reaches it, then runs on its own.
          if (drop) {
            if (time >= dropAt && !dropOn) {
              dropOn = true;
              // Arriving by a chapter jump, from a reload further down, or with
              // reduced motion: just be landed.
              const jumping = performance.now() < jumpingUntil;
              if (calm || jumping || time > dropAt + .6) drop.progress(1);
              else {
                drop.timeScale(1).play();
                // Hold the page still until it has landed and bounced.
                if (lenis) {
                  lenis.stop();
                  window.clearTimeout(dropHold);
                  dropHold = window.setTimeout(releaseDrop, 1750);
                }
              }
            } else if (time < dropAt && dropOn) {
              dropOn = false;
              releaseDrop();
              drop.timeScale(2.2).reverse();
            }
          }

          let current = "top";
          chapters.forEach((item) => {
            if (time >= tl.labels[item.id] - .45) current = item.id;
          });
          if (current !== chapterNow) {
            // Skipped on the first sync, which only reports where the page loaded.
            if (chapterNow) sfx.play(current === "contact" ? "party" : current === "about" ? "shutter" : "chapter");
            chapterNow = current;
            ui.set({ chapter: current });
            gl?.setChapter?.(current);
          }

          const beltX = gsap.getProperty(conveyor, "x");
          const beltLive = time > galleryStart && time < workEnd + .6;

          if (P) P.reelX = -beltX;
          frameVideos.forEach((videos, index) => {
            const offset = Math.abs(frameCentres[index] + beltX);
            videos.forEach((video) => {
              // Load a little ahead so frames turning into view aren't blank.
              if (beltLive && offset < frameStep * 2.6 && video.preload === "none") video.preload = "auto";
              setVideo(video, beltLive && offset < Math.max(W / 2 + fw / 2, frameStep * 1.3));
            });
          });

          // Now-playing readout.
          let nowPlaying = -1;
          if (time > tl.labels.gallery - .35 && time < reelEnd + .15) {
            let nearest = Infinity;
            frameCentres.forEach((position, index) => {
              const distance = Math.abs(position + beltX);
              if (distance < nearest) { nearest = distance; nowPlaying = index; }
            });
          }
          if (nowPlaying !== clipNow) {
            if (nowPlaying >= 0 && clipNow >= 0) sfx.play("frame");
            clipNow = nowPlaying;
            ui.set({ clip: nowPlaying });
          }
          if (reelBar) gsap.set(reelBar, { scaleX: gsap.utils.clamp(0, 1, (time - reelStart) / (reelEnd - reelStart)) });

          let work = -1;
          if (P) {
            // The GL crate rides the belt where the DOM crate would be.
            P.workX = sleeveCentres[0] + beltX;
            if (beltLive && time < tA + .3 && P.workF > -.45) work = Math.round(P.workF);
          } else if (beltLive && time > tl.labels.work - .6) {
            sleeveCentres.forEach((position, index) => {
              if (Math.abs(position + beltX) < sleeve * .55) work = index;
            });
          }
          if (work !== workNow) {
            if (work >= 0 && workNow >= 0) sfx.play("flip");
            workNow = work;
            ui.set(work >= 0 ? { work, shown: work } : { work });
          }

          const playPolaroids = time > tA + .6 && time < tB + .5;
          if (playPolaroids !== polaroidsPlaying) {
            polaroidsPlaying = playPolaroids;
            polaroidVideos.forEach((video) => setVideo(video, playPolaroids));
          }
        };
        tl.eventCallback("onUpdate", sync);

        // Scroll speed: the GL drum bends with it; without WebGL the DOM belt swings.
        const lean = { v: 0 };
        const leanTo = gsap.quickTo(lean, "v", { duration: .7, ease: "power3.out" });
        leanTick = () => {
          const time = tl.time();
          if (time < galleryStart || time > workEnd + 1) {
            if (lean.v !== 0) { lean.v = 0; gsap.set(conveyor, { rotationY: 0 }); }
            if (P) P.reelVel = 0;
            return;
          }
          leanTo(gsap.utils.clamp(-11, 11, st.getVelocity() / 260));
          // With WebGL the drum and crate react to speed themselves; leaning the
          // DOM belt would only squash the "Projects I’ve worked on" title riding on it.
          if (P) {
            P.reelVel = lean.v / 11;
            return;
          }
          gsap.set(conveyor, {
            rotationY: lean.v,
            transformPerspective: Math.max(W, 1100) * 1.3,
            transformOrigin: (fw / 2 - gsap.getProperty(conveyor, "x")) + "px 50%"
          });
        };
        gsap.ticker.add(leanTick);

        const unit = H * .95;
        st = ScrollTrigger.create({
          trigger: track,
          start: "top top",
          end: "+=" + tl.duration() * unit,
          pin: true,
          scrub: lenis ? .55 : .9,
          animation: tl
        });

        api.current.jump = (id) => {
          const label = tl.labels[id] ?? 0;
          const y = st.start + (label / tl.duration()) * (st.end - st.start);
          const distance = Math.abs(window.scrollY - y) / H;
          const duration = gsap.utils.clamp(.8, 2.6, distance * .12);
          jumpingUntil = performance.now() + duration * 1000 + 300;
          railState.slideUntil = jumpingUntil;
          releaseDrop();
          // A jump crosses many chapters: one whoosh, not a string of them.
          sfx.play("chapter");
          sfx.hush(duration * 1000 + 400);
          if (lenis) lenis.scrollTo(y, { duration, force: true, easing: (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
          else gsap.to(window, { scrollTo: { y, autoKill: false }, duration, ease: "power2.inOut" });
        };

        sync();
      }, stage);

      ScrollTrigger.refresh();
      // First build: open on the chapter the URL names (/#work from a case study).
      let goTo = progress;
      if (firstBuild) {
        firstBuild = false;
        // Back from a case study (its link or the browser's Back) lands on Work.
        let back = null;
        try { back = sessionStorage.getItem(RETURN_KEY); sessionStorage.removeItem(RETURN_KEY); } catch {}
        const label = tl.labels[back || window.location.hash.slice(1)];
        if (label) goTo = label / tl.duration();
      }
      if (goTo > 0) {
        setScroll(st.start + goTo * (st.end - st.start));
        tl.progress(goTo);
      }
      stage.classList.add("is-ready");
    };

    let resizeTimer;
    const resize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        const W = window.innerWidth;
        const H = window.innerHeight;
        // Ignore mobile toolbar wobble; rebuild for real size changes.
        if (W === built.w && Math.abs(H - built.h) < 120) return;
        build();
      }, 220);
    };

    let prewarmTimer;
    const ready = () => {
      if (disposed) return;
      build();
      // Decode the portrait before the record opens into it, and get the GL
      // stills onto the GPU while the hero is on screen.
      stage.querySelector(".st-photo img")?.decode?.().catch(() => {});
      prewarmTimer = window.setTimeout(() => gl?.prewarm(), 400);
    };
    const nameImage = stage.querySelector(".st-name img");
    const start = () => (document.fonts?.ready || Promise.resolve()).then(ready);
    if (nameImage && !nameImage.complete) nameImage.addEventListener("load", start, { once: true });
    else start();
    window.addEventListener("resize", resize);

    return () => {
      disposed = true;
      nameImage?.removeEventListener("load", start);
      window.clearTimeout(prewarmTimer);
      window.clearTimeout(glitchTimer);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("pointerdown", poke, { capture: true });
      window.removeEventListener("click", swallow, { capture: true });
      if (leanTick) gsap.ticker.remove(leanTick);
      if (stopTick) gsap.ticker.remove(stopTick);
      window.clearTimeout(dropHold);
      gsap.ticker.remove(lenisTick);
      lenis?.destroy();
      ctx?.revert();
      fx.music = null;
      fx.burst = null;
      fx.surf = null;
      splash?.dispose();
      lens.dispose();
      drops?.dispose();
      flash.remove();
      fx.sky = null;
      uninstallSounds();
      glitter?.dispose();
      stage.removeEventListener("scroll", unscroll);
      gl?.dispose();
      stage.classList.remove("has-gl");
    };
  }, []);

  const jump = (id) => (event) => {
    event.preventDefault();
    api.current.jump(id);
  };

  return (
    <main className="studio">
      <header className="st-nav">
        <a href="#top" className="st-nav-slot" onClick={jump("top")} aria-label="Sri Harsha — back to the start" />
        <div className="st-nav-end">
          <SoundToggle />
          <a href="#contact" className="st-nav-cta" onClick={jump("contact")}>Let’s talk <span aria-hidden="true"><ArrowRight className="ph-i" /></span></a>
        </div>
      </header>

      <ChapterRail jump={jump} />

      <div className="st-track" ref={trackRef}>
        <div className="st-stage" ref={stageRef}>
          <div className="st-bg" aria-hidden="true"><div className="st-bg-glow" /></div>
          <canvas className="st-gl" ref={glRef} aria-hidden="true" />
          <div className="st-pointer-light" aria-hidden="true" />

          <div className="st-rays" aria-hidden="true" />
          <div className="st-disco" aria-hidden="true"><i /></div>

          <div className="st-vinyl" aria-hidden="true">
            <div className="st-vinyl-disc">
              <div className="st-vinyl-label"><b>SRI HARSHA</b><small>SIDE A · 33⅓</small></div>
            </div>
          </div>

          <div className="st-floor" aria-hidden="true"><div className="st-floor-grid" /></div>

          <div className="st-photo">
            <img src={PHOTO} alt="Sri Harsha in a sequinned jacket and light-up visor" decoding="async" />
            <div className="st-photo-shade" aria-hidden="true" />
          </div>
          {/* Once the portrait is revealed: a focus box on the face, "Yep, that's me!". */}
          <div className="st-me" aria-hidden="true">
            <span className="st-me-box"><i /><i /><i /><i /></span>
            <span className="st-me-tag">
              <b>Yep, that&apos;s me!</b>
              <em>Sri Harsha · Product Designer</em>
            </span>
          </div>

          <section className="st-hero" id="top" aria-label="Hello">
            <h1 className="st-name">
              <span className="sr-only">Sri Harsha</span>
              <span className="st-name-ink">
                <img src="/media/hero/name-vectorized.svg" alt="" />
                <span className="st-name-fx" aria-hidden="true" />
                {/* Glitch layers: a cyan and a pink ghost, and a torn slice. */}
                <span className="st-name-ghost is-cyan" aria-hidden="true" />
                <span className="st-name-ghost is-pink" aria-hidden="true" />
                <span className="st-name-tear" aria-hidden="true"><img src="/media/hero/name-vectorized.svg" alt="" /></span>
              </span>
              <i className="st-spark" style={{ left: "18%", top: "-6%" }}><StarFour weight="fill" /></i>
              <i className="st-spark" style={{ right: "27%", top: "16%", animationDelay: ".8s" }}><StarFour weight="fill" /></i>
              <i className="st-spark" style={{ right: "4%", bottom: "4%", animationDelay: "1.6s" }}><StarFour weight="fill" /></i>
              <i className="st-spark" style={{ left: "5%", top: "40%", animationDelay: "1.1s", fontSize: 12 }}><StarFour weight="fill" /></i>
            </h1>
            <p className="st-hero-sub">Product Designer who can’t resist a good <ChangeWord />.</p>
            <p className="st-cue"><span>Scroll to drop the needle</span><i aria-hidden="true" /></p>
            <SkyToggle />
          </section>

          <section className="st-intro" id="intro" aria-label="Intro">
            <div className="sr-only">
              {STOPS.map((stop) => <p key={stop.id}>{stop.title}: {stop.lines.join(" ")}</p>)}
            </div>
            {/* The intro, one part at each stop of the ball's trace. */}
            <div className="st-stops" aria-hidden="true">
              {STOPS.map((stop) => (
                <div key={stop.id} className="st-stop" style={{ "--c": stop.color }}>
                  <p className="st-stop-no">{stop.kicker}</p>
                  <p className="st-stop-name">{stop.title}</p>
                  <p className="st-stop-line">{stop.lines.map((line) => <span key={line}>{line}</span>)}</p>
                </div>
              ))}
            </div>
          </section>

          <div className="st-conveyor" id="gallery">
            <div className="st-strip">
              <figure className="st-frame">
                <img src={PHOTO_SMALL} alt="" />
                <figcaption>SH–00 <CaretRight className="ph-i" weight="fill" aria-hidden="true" /> PORTRAIT</figcaption>
              </figure>
              {reel.map((clip, index) => (
                <figure className={"st-frame" + (clip.portrait ? " is-portrait" : "")} key={clip.title}>
                  {clip.collage ? (
                    <div className="st-collage" role="group" aria-label={clip.title}>
                      {clip.collage.map((src) => <video src={src} key={src} muted loop playsInline preload="none" />)}
                    </div>
                  ) : (
                    <video src={clip.src} muted loop playsInline preload="none" aria-label={clip.title} />
                  )}
                  <figcaption>SH–{String(index + 1).padStart(2, "0")} <CaretRight className="ph-i" weight="fill" aria-hidden="true" /> {clip.title.toUpperCase()}</figcaption>
                </figure>
              ))}
            </div>

            <div className="st-crate-title" id="work">
              <p className="st-kicker">Side B</p>
              <h2>Projects I’ve<br />worked on</h2>
              <p>Five records. Scroll to play each one.</p>
            </div>

            <Crate />
          </div>

          <ReelHud />

          <WorkCaption />

          <section className="st-about" id="about" aria-label="Off-duty">
            <div className="st-about-head">
              <p className="st-kicker">Side B · Bonus track</p>
              <h2>Life outside work.</h2>
            </div>
            {polaroids.map((item) => (
              <figure className="st-polaroid" key={item.id}>
                <div className="st-polaroid-media">
                  {item.kind === "video"
                    ? <video src={item.src} muted loop playsInline preload="none" aria-label={"Off-duty clip " + item.id} />
                    : <img src={item.src} alt={"Off-duty photo " + item.id} loading="lazy" />}
                </div>
                <figcaption>{item.id}</figcaption>
              </figure>
            ))}
          </section>

          <canvas className="st-glitter" ref={glitterRef} aria-hidden="true" />
          <div className="st-shout" ref={shoutRef} aria-hidden="true"><span /></div>

          <section className="st-finale" id="contact" aria-label="Contact">
            <div className="st-finale-inner">
              <div className="st-finale-copy">
                <p className="st-kicker st-finale-in">Side B · Last track</p>
                <h2 className="st-finale-title" aria-label="Talk to me before someone else hires me.">
                  {FINALE_WORDS.map((word, index) => (
                    <span className="st-word" key={index} aria-hidden="true"><i className={index === FINALE_WORDS.length - 1 ? "is-chrome" : undefined}>{word}</i></span>
                  ))}
                </h2>
                <p className="st-finale-lead st-finale-in">Let’s make something worth replaying.</p>
                <div className="st-mail st-finale-in">
                  <a className="st-mail-link" href={"mailto:" + EMAIL} onPointerEnter={sparkle}>{EMAIL}<span aria-hidden="true"><ArrowUpRight className="ph-i" /></span></a>
                  <CopyEmail />
                </div>
                <ol className="st-tracklist" aria-label="Other ways to reach me">
                  <li className="st-finale-in"><a onPointerEnter={sparkle} href="https://www.linkedin.com/in/sriharshanmrs" target="_blank" rel="noreferrer"><b>B1</b><span>LinkedIn</span><i aria-hidden="true" /><em>/in/sriharshanmrs <ArrowUpRight className="ph-i" aria-hidden="true" /></em></a></li>
                  <li className="st-finale-in"><a onPointerEnter={sparkle} href={"tel:" + PHONE.replace(/\s/g, "")}><b>B2</b><span>Call</span><i aria-hidden="true" /><em>{PHONE}</em></a></li>
                  <li className="st-finale-in"><a onPointerEnter={sparkle} href="#top" onClick={jump("top")}><b>B3</b><span>Play it again</span><i aria-hidden="true" /><em>Back to the top <ArrowUp className="ph-i" aria-hidden="true" /></em></a></li>
                </ol>
              </div>
              <div className="st-finale-deck" onPointerOver={recordSparkle}>
                <Turntable className="st-turntable" onMusic={onMusic} controlRef={deckApi} />
                <p className="st-deck-hint">Load a record and drop the needle. The room plays along.</p>
              </div>
            </div>
            <footer className="st-credits st-finale-in">
              <span>© {new Date().getFullYear()} Sri Harsha</span>
              <span className="st-credits-mid">Side B · End of record</span>
              <LocalTime />
            </footer>
          </section>
        </div>
      </div>
    </main>
  );
}
