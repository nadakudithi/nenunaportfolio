"use client";

import "./voyage.css";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Lenis from "lenis";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Copy, Pause, Play, SpeakerHigh, SpeakerLow, SpeakerSlash } from "@phosphor-icons/react";
import * as sfx from "../components/sfx";
import { buildSound, createSound } from "./engine/sound";
import { EMAIL, HOMELEN, after, launched, LINKEDIN, PHONE, cargo, delivered, projects, radio, radioFile, reel, ringOnly, seaOnly, scores, sectors } from "./content";

/*
  VOYAGE

  The portfolio as a flight, with a story at each of six stops: a launch, a
  shipyard, a ring of dead screens, five worlds to land on, a sea to fish in and
  a seat at the edge. Scrolling flies the ship between and through them; the
  wormholes, and climbing in and out, play themselves. The words are here, space itself is in ./engine.
*/

const RETURN = "sh-voyage-y", LOUDNESS = "sh-voyage-volume";
const FONT = "https://fonts.googleapis.com/css2?family=Unbounded:wght@500;800&display=swap";
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const CRUISE = .3;   // autopilot speed, and the most anyone can fly at, in stretches of route a second
const TOP = .36;
const FOLLOW = 1.1, GLIDE = 6, NEAR = .3;   // how keenly the ship follows the scroll; how long it coasts after a scene, in seconds; and how near the next one counts as in it
const GEAR = .42;    // screens of scroll to one stretch of route

/*
  The speaker: press it for sound on or off, point at it for how loud. With a
  finger there's no pointing, so a tap brings the slider out as well. All the way
  down is off, and pressing the speaker then puts it back to where it was.
*/
function SoundControl() {
  const on = useSyncExternalStore(sfx.subscribe, sfx.isEnabled, () => true), level = useSyncExternalStore(sfx.subscribe, sfx.getLevel, () => 1);
  const [open, setOpen] = useState(false);
  const box = useRef(null), timer = useRef(0), held = useRef(false), over = useRef(false), was = useRef(1);
  const show = () => { window.clearTimeout(timer.current); setOpen(true); };
  // Never in the middle of a drag, or while it's being worked from the keyboard.
  const hide = (wait) => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => { if (!held.current && !over.current && !box.current?.querySelector(":focus-visible")) setOpen(false); }, wait); };
  useEffect(() => {
    try { const kept = parseFloat(window.localStorage.getItem(LOUDNESS)); if (kept > 0) sfx.setLevel(kept); } catch {}
    const up = () => { if (held.current) { held.current = false; hide(1200); } }, away = (e) => { if (!box.current?.contains(e.target)) { over.current = false; hide(0); } };
    const names = [["pointerup", up], ["pointercancel", up], ["pointerdown", away]]; names.forEach(([n, fn]) => window.addEventListener(n, fn));
    return () => { names.forEach(([n, fn]) => window.removeEventListener(n, fn)); window.clearTimeout(timer.current); sfx.setLevel(1); };
  }, []);
  const to = (v) => {
    if (v > 0) { sfx.setLevel(v); if (!on) sfx.setEnabled(true); } else { sfx.setEnabled(false); sfx.setLevel(Math.max(.1, was.current)); }
    try { window.localStorage.setItem(LOUDNESS, String(sfx.getLevel())); } catch {}
  };
  const now = on ? level : 0, Icon = !on ? SpeakerSlash : level < .5 ? SpeakerLow : SpeakerHigh;
  return (
    <div className="vy-volume" ref={box} data-sfx="own" data-open={open}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") { over.current = true; show(); } }} onPointerLeave={() => { over.current = false; hide(260); }}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) show(); }} onBlur={() => hide(0)} onKeyDown={(e) => { if (e.key === "Escape") { window.clearTimeout(timer.current); setOpen(false); } }}>
      <button type="button" className="vy-icon" onClick={() => sfx.setEnabled(!on)} onPointerUp={(e) => { if (e.pointerType !== "mouse") { show(); hide(3500); } }} aria-pressed={on} aria-label="Sound">
        <Icon weight="fill" aria-hidden="true" />
      </button>
      <div className="vy-level">
        <input type="range" min="0" max="100" step="1" value={Math.round(now * 100)} style={{ "--v": now }} aria-label="Volume" aria-valuetext={Math.round(now * 100) + "%"}
          onPointerDown={() => { held.current = true; if (on) was.current = level; show(); }} onKeyDown={() => { if (on && level > .1) was.current = level; }} onChange={(e) => to(e.target.value / 100)} />
      </div>
    </div>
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
    <button type="button" className="vy-icon" data-sfx="own" onClick={copy} aria-label={copied ? "Email copied" : "Copy email address"}>
      {copied ? <Check weight="bold" aria-hidden="true" /> : <Copy weight="bold" aria-hidden="true" />}
    </button>
  );
}

function Beat({ beat, clip, keep, restart }) {
  if (beat.kind === "title") return (
    <>
      <h1><span className="sr-only">Sri Harsha. </span>Product designer who can’t resist a good change of scenery.</h1>
      <p className="vy-cue"><ArrowDown weight="bold" aria-hidden="true" /> Scroll to fly</p>
    </>
  );
  if (beat.kind === "reel") return (<><h2>{reel[clip].title}</h2><p>Motion reel, clip {clip + 1} of {reel.length}</p></>);
  if (beat.kind === "project") {
    const p = projects[beat.project];
    return (
      <>
        <h2>{p.title}</h2>
        <p>{p.summary}</p>
        <p className="vy-note">{p.note}</p>
        <Link href={"/work/" + p.slug} className="vy-link" onClick={keep}>See the case study <ArrowRight weight="bold" aria-hidden="true" /><span className="sr-only">: {p.title}</span></Link>
      </>
    );
  }
  if (beat.kind === "contact") return (
    <>
      <h2>Talk to me before someone else hires me.</h2>
      <p>I’m not going anywhere. The view’s too good.</p>
      <div className="vy-mail"><a href={"mailto:" + EMAIL}>{EMAIL}</a><CopyEmail /></div>
      <ul>
        <li><a href={LINKEDIN} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight weight="bold" aria-hidden="true" /></a></li>
        <li><a href={"tel:" + PHONE.replace(/\s/g, "")}>{PHONE}</a></li>
        <li><button type="button" onClick={restart}>Fly it again</button></li>
      </ul>
    </>
  );
  return (<><h2>{beat.title}</h2><p>{beat.body}</p></>);
}

export default function Voyage() {
  const canvasRef = useRef(null), rootRef = useRef(null), markRef = useRef(null), loadRef = useRef(null);
  const beatRefs = useRef({}), rideRefs = useRef([]);
  const go = useRef(() => {}), pilot = useRef(false), pinned = useRef(false), taskRef = useRef(null), radioRef = useRef(null), router = useRouter(), open = useRef(() => {});
  const [here, setHere] = useState(0);
  const [asked, setAsked] = useState(false);   // the page as first made, or as asked for in the address
  useEffect(() => setAsked(true), []);
  const stops = asked ? sectors : sectors.map((r) => r.first || r);
  const [clip, setClip] = useState(0);
  const [auto, setAuto] = useState(false);
  const [state, setState] = useState("loading");

  const setPilot = (on) => { pilot.current = on; setAuto(on); };

  useEffect(() => {
    let gone = false, raf = 0, ship = null, lenis = null;
    const off = [];
    const listen = (target, name, fn, options) => { target.addEventListener(name, fn, options); off.push(() => target.removeEventListener(name, fn, options)); };
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    off.push(sfx.installUiSounds(document, "[data-sfx='own']"));
    const sound = createSound(sfx.isEnabled, sfx.getLevel);
    ["pointerdown", "pointerup", "keydown"].forEach((name) => listen(window, name, sound.start));
    listen(document, "visibilitychange", () => { if (document.hidden) sound.hush(); });
    off.push(sound.stop);
    const breath = () => new Promise((r) => window.setTimeout(r, 16));
    const loaded = (k) => { if (loadRef.current) loadRef.current.style.transform = `scaleX(${k})`; };

    (async () => {
      const [{ createVoyage }, { TOTAL, createCourse, locate, place }] = await Promise.all([import("./engine/voyage"), import("./engine/course")]);
      // The name is made of stars, sampled from this face, so wait for it (briefly).
      await Promise.race([document.fonts.load('800 200px "Unbounded"', "SRI HARSHA"), new Promise((r) => window.setTimeout(r, 2500))]).catch(() => {});
      if (gone) return;
      try {
        ship = createVoyage(canvasRef.current, { calm, play: sound.play });
        const n = ship.count;
        for (let i = 0; i < n; i++) { ship.paint(i); loaded((i + 1) / (n * 2)); await breath(); if (gone) return; }
        for (let i = 0; i < n; i++) { ship.compile(i); loaded((n + i + 1) / (n * 2)); await breath(); if (gone) return; }
      } catch (error) {
        console.error(error);
        if (!gone) setState("flat");   // No WebGL: the words stand on their own.
        return;
      }
      const root = rootRef.current, page = document.documentElement;
      const unit = () => (canvasRef.current.clientHeight || window.innerHeight) * GEAR;
      let H = unit(), then = null, shown = null, pull = 0, heard = 0, touching = false, through = false, goal = null;   // goal: somewhere the map or autopilot is taking us
      const size = () => {
        const at = window.scrollY / H, was = H;
        H = unit();
        root.style.height = (TOTAL + 1 / GEAR) * H + "px";
        ship.resize();
        if (H !== was) scrollTo(at, true);
      };
      const scrollTo = (y, quick, seconds) => {
        const top = y * H;
        if (!lenis) return window.scrollTo(0, top);
        lenis.resize();
        lenis.scrollTo(top, quick ? { immediate: true, force: true } : { duration: seconds || clamp(Math.abs(window.scrollY - top) / H / TOP, 1.2, 20), easing: (u) => u * u * (3 - 2 * u) });
      };
      // Heavy, like something with mass.
      if (!calm) lenis = new Lenis({ lerp: .09, wheelMultiplier: 1.1 });
      size();
      /*
        Handed back the controls, still moving: the scroll carries on at that speed
        and takes its time running out, unless someone scrolls first. It won't run
        into the next scene by itself.
      */
      const coast = (y, v, glide) => {
        shown = y; pull = v; scrollTo(y + v / FOLLOW, true); if (!glide || !v || !lenis || pilot.current || touching) return;
        const way = Math.sign(v), next = course.next(y + way * 1e-4, way), gap = next ? Math.abs(next.y - y) : way > 0 ? TOTAL - y : y, room = gap < .5 && next ? gap + .04 : gap - NEAR - .05, far = Math.min(Math.abs(v) * GLIDE / 2, room) - Math.abs(v) / FOLLOW;
        // (Unless it's right there: then stopping short would be the odd thing to do.)
        if (far > .01) lenis.scrollTo((y + v / FOLLOW + way * far) * H, { duration: 2 * far / Math.abs(v), easing: (u) => 1 - (1 - u) ** 2 });
      };
      const course = createCourse({
        catches: ship.catches, takes: ship.takes, limit: (i, t) => Math.min(TOP, ship.limit(i, t)), calm, play: sound.play,
        // In a wormhole the page holds still; the ship's flying itself.
        onLock(on) { page.style.overflow = on ? "hidden" : ""; if (on) lenis?.stop(); else lenis?.start(); },
        onArrive(y, to, v) { page.style.overflow = ""; lenis?.start(); goal = null; coast(y, v, !then); heard = y; const next = then; then = null; next?.(to); },
        // A scene that played itself is over: carry on from where it left us.
        onSettle(y, v) { if (goal === null) coast(y, v, true); else { shown = y; pull = v; } heard = window.scrollY / H; },
        onOut(to, kind) { if (kind !== "back") talk("arrive", to, 1.7); }
      });
      off.push(() => { page.style.overflow = page.style.cursor = ""; });
      /*
        The radio. Each exchange is a list of lines with their lengths, run off
        the frame clock, so the words on screen keep time with the sound on or off.
      */
      let call = null;
      const talk = (set, i, wait = 0) => { const said = radio[set][i]; if (!said) return; sound.unsay(); call = { wait, line: -1, said, files: said.map((_, k) => radioFile(set, i, k)) }; sound.prime(call.files); };
      // One line of a scene that's cut to its own clock.
      const cue = (i, k) => { const [, who, words, sec] = radio.along[i][k]; sound.unsay(); call = { wait: 0, line: -1, said: [[who, words, sec]], files: [radioFile("along", i, k)] }; };
      const caption = (line) => { const el = radioRef.current; if (!el) return; if (line) { el.firstChild.textContent = { harsha: "Harsha", raider: "Raider" }[line[0]] || "Control"; el.lastChild.textContent = line[1]; } el.dataset.on = String(!!line); };
      const hangUp = () => { if (call) { call = null; sound.unsay(); caption(null); } };
      const listenIn = (dt) => {
        if (!call || (call.wait -= dt) > 0) return;
        const next = call.said[++call.line];
        if (!next) { call = null; return caption(null); }
        caption(next); sound.say(call.files[call.line]); call.wait = next[2] + .75;
      };
      // Control calls about five seconds of flying before the wormhole.
      const leaveAt = ship.catches.map((edge, i) => { let t = edge, sec = 0; const len = sectors[i].len; while (t > 0 && sec < 5) { t -= .002; const own = ship.takes[i].find(([a, b]) => t > a && t < b); sec += own ? .002 * own[2] / (own[1] - own[0]) : .002 * len / Math.min(TOP, ship.limit(i, t)); } return t; });
      let visit = -1, called = false, reeled = null, told = null, coda = null, reelLong = 0;
      off.push(hangUp);
      // Let the ship fly there at its own pace, with the scrollbar already waiting.
      const steerTo = (y) => { if (calm) return scrollTo(y, true); goal = y; scrollTo(y, true); heard = y; };
      // Where the map drops you: early enough to see the stop's story from its start.
      const park = (i) => place(i, [0, .15, sectors[2].park, after(.04), sectors[4].park, 1][i]);
      go.current = (i) => {
        if (course.state.riding) return;
        setPilot(false);
        hangUp();
        // Already here, with a scene playing that's in the way? Cut to the end of it.
        if (course.state.i === i && course.state.take && course.state.ahead && place(i, course.state.t) < park(i)) { course.skip(.6); goal = park(i); return scrollTo(goal, true); }
        if (course.state.i === i && shown !== null && Math.abs(shown - park(i)) < 3) { course.drop(); shown = place(i, course.state.t); return steerTo(park(i)); }
        // Going straight to the contact details shows them straight away.
        pinned.current = i === sectors.length - 1;
        then = (to) => { if (to) steerTo(park(to)); };
        course.go(i, pinned.current ? 1 : undefined);
      };
      if (process.env.NODE_ENV !== "production") window.__voyage = { ship, course, sound, buildSound, place, TOTAL, to: (i, t) => { course.drop(); scrollTo(place(i, t), true); shown = heard = place(i, t); pull = 0; Object.assign(course.state, { i, t, s: -1, flash: 0, dark: 0 }); }, go: go.current };

      let nowHere = -1, nowClip = -1, nowRide = -1, nowTask = "", last = performance.now(), cruise = null;
      const tick = (now) => {
        raf = requestAnimationFrame(tick);
        if (!markRef.current) return;   // Already leaving for another page.
        const ms = now - last; last = now;
        if (pilot.current && !course.state.riding && !course.state.take) {
          if (cruise === null) cruise = window.scrollY / H;
          cruise = Math.min(TOTAL, cruise + Math.min(ms, 60) / 1000 * CRUISE, (shown ?? cruise) + .4);
          scrollTo(cruise, true);
          if (cruise >= TOTAL) setPilot(false);
        } else cruise = null;
        lenis?.raf(now);
        ship.pace(ms);
        /*
          The ship has weight. It follows the scroll, but with its own top speed,
          so however hard the wheel's spun nothing on the way is a blur. If the
          scroll gets too far ahead it's held back. A real jump is still a jump.
        */
        const raw = clamp(window.scrollY / H, 0, TOTAL), dt = Math.min(ms, 60) / 1000;
        if (goal !== null && Math.abs(raw - goal) > .05) goal = null;
        if (shown === null || calm || (goal === null && Math.abs(raw - heard) > 4)) { shown = raw; pull = 0; }
        else if (!course.state.riding && !course.state.take) {
          const here_ = locate(shown), top = Math.min(ship.turning() ? TOP * .3 : TOP, ship.limit(here_.i, here_.t)), lead = clamp(top * 4, .35, 1.4);
          /*
            Coming up to a scene or a wormhole: ease to the speed it starts at, and
            keep that up right through the join. Close enough and still going, we're in.
          */
          const way = Math.sign(raw - shown), join = way ? course.next(shown, way) : null; let want = clamp((raw - shown) * FOLLOW, -top, top);
          if (join) { const gap = Math.abs(join.y - shown); let past = (raw - join.y) * way > 0; if (!past && !touching && goal === null && gap < (way > 0 ? NEAR : NEAR * .3) && pull * way > .03) { past = true; scrollTo(join.y + way * .04, true); } if (join.brake) want = clamp(want, -1 * Math.sqrt(join.v ** 2 + .24 * gap), Math.sqrt(join.v ** 2 + .24 * gap)); if (past) want = way * Math.max(Math.abs(want), Math.min(top, join.v)); through = past; } else through = false;
          pull += (want - pull) * (1 - Math.exp(-dt * 4));
          shown = Math.abs(raw - shown) < .0004 && !through ? raw : shown + pull * dt; if (shown === raw) goal = null;
          if (goal === null && !touching && Math.abs(raw - shown) > lead) scrollTo(shown + Math.sign(raw - shown) * lead, true);
        }
        heard = clamp(window.scrollY / H, 0, TOTAL);
        const at = course.step(shown, dt, pull);
        const lines = radio.along[at.i]; if (at.i !== visit) { visit = at.i; called = at.t > leaveAt[at.i]; if (lines?.length) sound.prime([...(scores[at.i] ? [scores[at.i].url] : []), ...lines.map((_, k) => radioFile("along", at.i, k))]); if (radio.leave[at.i]) sound.prime(radio.leave[at.i].map((_, k) => radioFile("leave", at.i, k))); if (radio.arrive[at.i + 1]) sound.prime(radio.arrive[at.i + 1].map((_, k) => radioFile("arrive", at.i + 1, k))); }
        if (!called && !at.riding && at.t >= leaveAt[at.i]) { called = true; if (ship.catches[at.i] < 1) talk("leave", at.i); }
        const { film = null, motor = null, throttle, off: cut, power, pan, near, blades, says = null } = ship.frame(at, now) || {};
        // The docking plays like a film: bars, subtitles, and a score that keeps time with the picture. Rewound, it's silent.
        const reel_ = at.take && at.ahead && lines?.length ? film : null;
        if (reel_ !== null) lines.forEach(([s], k) => { if ((reeled ?? -1) < s && reel_ >= s && reel_ < s + 1) cue(at.i, k); });
        // Or in a scene that goes at the scroll's own pace: only on the way there, not on the way back.
        if (says !== null && !at.riding && lines) lines.forEach(([s], k) => { if (told !== null && told < s && says >= s && says < s + 2) cue(at.i, k); }); told = at.riding ? null : says;
        if ((reel_ !== null) !== (reeled !== null)) root.dataset.film = String(reel_ !== null); 
        // Some music outlasts its scene: it plays itself out while we stay and look.
        // And some goes round and round for as long as the ride does.
        const music = scores[at.i], turn = !at.riding && !at.take && music?.loop && ship.groove(at.i, at.t) ? music.loop : null; coda = reel_ !== null ? reel_ : turn ? (coda === null || coda > turn[1] ? turn[0] : coda + dt >= turn[1] ? coda + dt - turn[1] + turn[0] : coda + dt) : coda !== null && music?.tail && !at.riding && !at.take && coda < reelLong + music.tail ? coda + dt : null; if (reel_ !== null) reelLong = reel_;
        reeled = reel_; sound.score(music?.url, coda, music?.loop, !!turn);
        listenIn(Math.min(ms, 250) / 1000);
        const riding = at.s >= 0, i = at.riding ? at.to : at.i;
        sound.set({ i: riding && at.s < .5 ? at.n : riding ? at.far : at.i, t: at.i ? at.t : launched(at.t * HOMELEN), s: Math.max(0, at.s), riding, throttle: throttle || 0, off: cut || 0, power, pan, near, wheel: !ringOnly, sea: seaOnly, motor, blades, film: coda !== null });
        if (i !== nowHere) { nowHere = i; setHere(i); }
        const ride = at.riding && !calm ? at.to : -1;
        if (ride !== nowRide) { nowRide = ride; rideRefs.current.forEach((el, n) => { if (el) el.dataset.on = String(n === ride); }); }
        if (at.i === 2) { const c = ship.clipAt(at.t); if (c !== nowClip) { nowClip = c; setClip(c); } }
        if (at.i !== sectors.length - 1 && !at.riding) pinned.current = false;
        sectors.forEach((q, n) => q.beats.forEach((b, k) => {
          const el = beatRefs.current[n + "-" + k], on = !at.riding && n === at.i && ((at.t >= b.at[0] && at.t < b.at[1]) || (b.kind === "contact" && pinned.current));
          if (el && el.dataset.on !== String(on)) el.dataset.on = String(on);
        }));
        // What we've brought to this planet, and what you can do once it's there.
        const job = at.i === 3 && !at.riding ? delivered(at.t) : null, task = job ? job.i + (job.done ? "b" : "a") : "";
        if (task !== nowTask && taskRef.current) { nowTask = task; const el = taskRef.current; el.dataset.on = String(!!job); if (job) el.textContent = job.done ? job.says || "Tap the planet to drop some more" : "Delivering " + cargo[job.i]; }
        // The marker on the map runs from stop to stop.
        markRef.current.style.setProperty("--at", (riding ? at.n + (at.far - at.n) * at.s : at.i) / (sectors.length - 1));
      };
      const hash = sectors.findIndex((r) => "#" + r.id === window.location.hash);
      let back = null;
      try { back = window.sessionStorage.getItem(RETURN); window.sessionStorage.removeItem(RETURN); } catch {}
      if (back !== null) scrollTo(Number(back), true);
      else if (hash > 0) scrollTo(park(hash), true);
      listen(window, "resize", size);
      const point = (e) => [e.clientX / window.innerWidth * 2 - 1, 1 - e.clientY / (H / GEAR) * 2];
      listen(window, "pointermove", (e) => { if (e.pointerType === "touch") return; ship.steer(...point(e)); page.style.cursor = course.state.i === 3 && !course.state.riding && ship.over(...point(e)) ? "pointer" : ""; }, { passive: true });
      listen(window, "touchstart", () => { touching = true; }, { passive: true }); ['touchend', 'touchcancel'].forEach((n) => listen(window, n, () => { touching = false; }, { passive: true }));
      // A tap on a planet, not a drag and not a button.
      let press = null;
      listen(window, "pointerdown", (e) => { press = e.button || e.target.closest?.("a,button") ? null : { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true });
      listen(window, "pointerup", (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 9 && performance.now() - press.t < 400) { const hit = ship.tap(...point(e)); if (hit?.open !== undefined) open.current(projects[hit.open].slug); } press = null; }, { passive: true });
      // Taking the controls switches the autopilot off.
      ["wheel", "touchmove"].forEach((name) => listen(window, name, (e) => { if (pilot.current && !course.state.riding && !e.target.closest?.(".vy-volume")) setPilot(false); }, { passive: true }));
      listen(window, "keydown", (e) => { if (pilot.current && !e.target.closest?.(".vy-volume") && ["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End"].includes(e.key)) setPilot(false); });
      raf = requestAnimationFrame(tick);
      setState("ready");
    })();

    return () => { gone = true; cancelAnimationFrame(raf); lenis?.destroy(); ship?.dispose(); off.forEach((fn) => fn?.()); };
  }, []);

  open.current = (slug) => { keep(); router.push("/work/" + slug); };
  const jump = (i) => (event) => { event.preventDefault(); go.current(i); };
  const keep = () => { try { window.sessionStorage.setItem(RETURN, String(window.scrollY / ((canvasRef.current.clientHeight || window.innerHeight) * GEAR))); } catch {} };

  return (
    <main className="vy" ref={rootRef} data-state={state} data-here={sectors[here].id}>
      <link rel="stylesheet" href={FONT} precedence="default" />
      <canvas ref={canvasRef} className="vy-canvas" aria-hidden="true" />
      <div className="vy-shade" aria-hidden="true" />

      <div className="vy-load" role="status" aria-hidden={state !== "loading"}>
        <p>Fuelling up</p>
        <span aria-hidden="true"><i ref={loadRef} /></span>
      </div>

      <header className="vy-top">
        <a href="#hello" className="vy-mark" onClick={jump(0)}>Sri Harsha</a>
        <nav aria-label="Galaxies" ref={markRef}>
          {stops.map((r, i) => <a key={r.id} href={"#" + r.id} onClick={jump(i)} aria-current={i === here ? "true" : undefined}><i aria-hidden="true" />{r.nav}</a>)}
        </nav>
        <SoundControl />
      </header>

      {stops.map((r, n) => (
        <section key={r.id} aria-label={r.nav + ": " + r.place}>
          {r.beats.map((beat, k) => (
            <div key={k} ref={(el) => { beatRefs.current[n + "-" + k] = el; }} className={"vy-beat is-" + (beat.kind || "line")} data-on={n === 0 && k === 0 ? "true" : "false"}>
              <Beat beat={beat} clip={clip} keep={keep} restart={jump(0)} />
            </div>
          ))}
        </section>
      ))}
      {stops.map((r, n) => (
        <p key={r.id} className="vy-ride" ref={(el) => { rideRefs.current[n] = el; }} data-on="false" aria-hidden="true">Next stop <b>{r.place}</b></p>
      ))}

      <p className="vy-radio" ref={radioRef} data-on="false" aria-hidden="true"><b /><span /></p>
      <p className="vy-task" ref={taskRef} data-on="false" aria-hidden="true" />

      <button type="button" className="vy-auto" data-sfx="own" aria-pressed={auto} onClick={() => setPilot(!auto)}>
        {auto ? <Pause weight="fill" aria-hidden="true" /> : <Play weight="fill" aria-hidden="true" />} Autopilot
      </button>
    </main>
  );
}
