"use client";

import "./sumi.css";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Lenis from "lenis";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Copy, Pause, Play, SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import * as sfx from "../../components/sfx";
import Brush from "./Brush";
import { createSound } from "./sound";
import { card } from "./road";
import { banners, memories, FRAMES } from "./world";
import { EMAIL, LINKEDIN, PHONE, before, chapters, photos, projects, reel } from "./content";

/*
  SUMI

  One line, on one very big sheet of paper. A brush draws it, he runs along it, and there
  isn't a cut from the first screen to the last: the rain floods the road, the wave drops
  him through the ink, he climbs out of the first client's dry well, the kitchen's steam is
  the cloud he floats down through, and the end of the stroke is a ramp. Then the camera
  lets go, and the road turns out to have been writing 己: "self".

  ./road.js is the road, ./world.js what's painted along it, ./canvas.js the paper and ink,
  ./courier.js him, and ./journey.js runs it all from how far you've scrolled. The words are
  here, each pinned to a spot on the painting (x, y; tx, ty on a tall screen).

  Earlier versions: /sumi/first (also what you get if you've asked for less motion),
  /sumi/second and /sumi/third.
*/

const RETURN = "sh-sumi-fourth-y", BACK = "sh-work-back";
const FONTS = "https://fonts.googleapis.com/css2?family=Yuji+Syuku&display=swap";
const LINE = "M4 8 H60 V32 H8 V58 H56 Q61 58 61 46";

function CopyEmail() {
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!copied) return; const timer = window.setTimeout(() => setCopied(false), 1800); return () => window.clearTimeout(timer); }, [copied]);
  return (
    <button type="button" className="su-icon" onClick={() => navigator.clipboard?.writeText(EMAIL).then(() => setCopied(true)).catch(() => {})} aria-label={copied ? "Email copied" : "Copy email address"}>
      {copied ? <Check weight="bold" aria-hidden="true" /> : <Copy weight="bold" aria-hidden="true" />}
    </button>
  );
}

// Something said at a spot on the painting. x, y is its top left, w how wide it is, all in the road's units.
function At({ x, y, w, tx, ty, tw, mid, high, row, from, plus, className = "", as: Tag = "div", children, ...rest }) {
  return <Tag className={"su-at " + className} data-x={x} data-y={y} data-w={w} data-tx={tx} data-ty={ty} data-tw={tw} data-mid={mid ? "" : undefined} data-high={high} data-row={row} data-from={from} data-plus={plus} data-on="false" style={{ visibility: "hidden" }} {...rest}>{children}</Tag>;
}

export default function Sumi() {
  const rootRef = useRef(null), canvasRef = useRef(null), lenisRef = useRef(null), filmRef = useRef(null), walkRef = useRef(() => {});
  const [state, setState] = useState("loading");   // loading, ready, or flat: no WebGL, or asked for less motion
  const [here, setHere] = useState(0), [left, setLeft] = useState(projects.length), [tone, setTone] = useState("00"), [end, setEnd] = useState(false);
  const [walking, setWalking] = useState(false), [map, setMap] = useState(false), [screens, setScreens] = useState(80), [Quiet, setQuiet] = useState(null);
  const heard = useSyncExternalStore(sfx.subscribe, sfx.isEnabled, () => true);

  useEffect(() => { if (state === "flat") import("../first/page").then((m) => setQuiet(() => m.default)); }, [state]);

  useEffect(() => {
    const root = rootRef.current, off = [];
    const listen = (target, name, fn, options) => { target.addEventListener(name, fn, options); off.push(() => target.removeEventListener(name, fn, options)); };
    let back = null; try { back = window.sessionStorage.getItem(RETURN); } catch {}
    let gone = false, raf = 0, film = null, lenis = null;
    // ?still shows the version without motion.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || new URLSearchParams(window.location.search).has("still")) { setState("flat"); return; }
    const sound = createSound(sfx.isEnabled, sfx.getLevel); off.push(sound.stop, sfx.subscribe(sound.refresh));
    ["pointerdown", "pointerup", "keydown"].forEach((name) => listen(window, name, sound.start));
    listen(document, "visibilitychange", sound.refresh);
    listen(root, "click", (e) => { if (e.target.closest("a,button")) sound.play("press"); });

    (async () => {
      const { createJourney } = await import("./journey"); if (gone) return;
      try { film = filmRef.current = createJourney(root, { canvas: canvasRef.current, sound, onHere: setHere, onParcels: setLeft, onTone: setTone, onEnd: setEnd }); await film.load(); }
      catch (error) { console.error(error); if (!gone) setState("flat"); return; }
      if (gone) return; setScreens(film.resize()); setState("ready");
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); if (gone) return;
      lenis = lenisRef.current = new Lenis({ lerp: .075, wheelMultiplier: 1 });
      const hash = window.location.hash.slice(1), to = back !== null ? Number(back) : hash ? film.spot(hash) : null;
      if (to) { film.skip(); window.scrollTo({ top: to * window.innerHeight, behavior: "instant" }); } try { window.sessionStorage.removeItem(RETURN); } catch {}
      let last = performance.now(), width = window.innerWidth;
      const tick = (now) => { raf = requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000) || .016; last = now; lenis.raf(now); film.frame(now / 1000, dt, window.scrollY / window.innerHeight); };
      raf = requestAnimationFrame(tick);
      // Phones change height as their toolbar hides; only a new width is a new page.
      listen(window, "resize", () => { if (window.matchMedia("(pointer: coarse)").matches && window.innerWidth === width) return; width = window.innerWidth; const s = film.s; setScreens(film.resize()); requestAnimationFrame(() => { lenis.resize(); if (window.scrollY > 4 && film.state.pullNow === 0) lenis.scrollTo(film.route.scroll(s) * window.innerHeight, { immediate: true, force: true }); }); });
      listen(window, "pointermove", (e) => film.point(e.clientX / window.innerWidth * 2 - 1, 1 - e.clientY / window.innerHeight * 2), { passive: true });
      // Tabbing to something takes you to where it is.
      listen(root, "focusin", (e) => { if (!e.target.matches(":focus-visible")) return; const y = film.near(e.target); if (y !== null && Math.abs(y - window.scrollY / window.innerHeight) > .6) lenis.scrollTo(y * window.innerHeight, { duration: 1.6, force: true }); });
      if (process.env.NODE_ENV !== "production") window.__sumi = { film, sound, lenis, go: (y) => lenis.scrollTo(y * window.innerHeight, { immediate: true, force: true }), s: (s) => lenis.scrollTo(film.route.scroll(s) * window.innerHeight, { immediate: true, force: true }) };

      // "Walk for me": a steady stroll to the end, until someone takes over.
      walkRef.current = (on) => { setWalking(on); if (!on) return lenis.scrollTo(window.scrollY, { immediate: true }); const far = document.documentElement.scrollHeight - window.innerHeight - window.scrollY; lenis.scrollTo("bottom", { duration: Math.max(1, far / window.innerHeight * 2.5), easing: (t) => t, onComplete: () => setWalking(false) }); };
      const mine = () => setWalking(false);
      ["wheel", "touchmove"].forEach((name) => listen(window, name, () => { mine(); setMap(false); }, { passive: true }));
      listen(window, "keydown", (e) => { if (e.key === "Escape") setMap(false); if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End"].includes(e.key)) { mine(); lenis.scrollTo(window.scrollY, { immediate: true }); } });
    })();
    return () => { gone = true; cancelAnimationFrame(raf); lenis?.destroy(); lenisRef.current = null; filmRef.current = null; film?.dispose(); off.forEach((fn) => fn?.()); };
  }, []);

  useEffect(() => { filmRef.current?.map(map); }, [map, state]);

  // Going somewhere: he really does run there, and the camera pulls back to keep up.
  const go = (id) => (event) => { event.preventDefault(); const film = filmRef.current; setMap(false); setWalking(false); if (!film) return; const to = film.spot(id) * window.innerHeight, far = Math.abs(to - window.scrollY) / window.innerHeight; lenisRef.current.scrollTo(to, { duration: Math.min(5.5, 1.4 + far * .07), easing: (t) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, force: true }); window.history.replaceState(window.history.state, "", "#" + id); };
  const keep = () => { try { window.sessionStorage.setItem(RETURN, String(window.scrollY / window.innerHeight)); window.sessionStorage.setItem(BACK, "/sumi/fourth"); } catch {} };

  if (Quiet) return <Quiet />;
  return (
    <main className="su" ref={rootRef} data-state={state} data-top={tone[0]} data-low={tone[1]} data-map={map} data-end-on={end} style={{ height: `calc(${(screens + 1).toFixed(2)} * var(--vh))` }}>
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <canvas ref={canvasRef} className="su-canvas" role="img" aria-label="One continuous ink painting. A courier in a straw hat, drawn as a shadow, travels along a single brush stroke through rain, water, towns, clouds and open road." />
      <p className="su-load" role="status" aria-hidden={state !== "loading"}><svg viewBox="0 0 200 200" aria-hidden="true"><path d="M126 22C64 8 18 52 20 104c2 50 44 80 90 74 48-6 76-48 68-92-6-32-28-52-52-60" pathLength="1" /></svg><span>Grinding the ink</span></p>

      <div className="su-top">
        <a href="#hello" className="su-mark" onClick={go("hello")}>Sri Harsha</a>
        <span className="su-parcels" role="img" aria-label={left + " of 5 parcels left to deliver"}>{projects.map((p, i) => <i key={p.slug} data-on={i < left} />)}</span>
        <nav className="su-nav" aria-label="Main">{[2, 3, 5].map((i) => <a key={i} href={"#" + chapters[i].id} onClick={go(chapters[i].id)} aria-current={i === here ? "true" : undefined}>{chapters[i].nav}</a>)}</nav>
        <button type="button" className="su-icon" onClick={() => { sfx.setEnabled(!heard); }} aria-pressed={heard} aria-label="Sound">{heard ? <SpeakerHigh weight="fill" aria-hidden="true" /> : <SpeakerSlash weight="fill" aria-hidden="true" />}</button>
      </div>
      <button type="button" className="su-walk" aria-pressed={walking} onClick={() => walkRef.current(!walking)}>{walking ? <Pause weight="fill" aria-hidden="true" /> : <Play weight="fill" aria-hidden="true" />} Walk for me</button>
      <button type="button" className="su-map-open" onClick={() => setMap(!map)} aria-expanded={map} aria-controls="su-map">
        <svg viewBox="0 0 66 66" aria-hidden="true"><path d={LINE} /><path d={LINE} data-trace="" pathLength="1" /></svg><span>{map ? "Close" : "Step back"}</span>
      </button>
      <nav className="su-map" id="su-map" aria-label="Places on the painting">
        {chapters.map((c, i) => <a key={c.id} href={"#" + c.id} onClick={go(c.id)} data-pin="" data-px={c.at[0]} data-py={c.at[1]} aria-current={i === here ? "true" : undefined}><b>{c.nav}</b></a>)}
      </nav>

      {/* 1. The top of the stroke */}
      <section id="hello" aria-label="Hello">
        <At x={-5.7} y={6.75} w={13.4} tx={2.85} ty={10.3} tw={8} className="su-hello"><Brush as="p" className="su-name">Sri Harsha</Brush></At>
        <At x={-5.6} y={4.15} w={7.2} tx={2.9} ty={6.15} tw={7.2} className="su-lede"><h1><span className="sr-only">Sri Harsha. </span>Product designer who can’t resist a good change of scenery.</h1><p><ArrowDown weight="bold" aria-hidden="true" /> Scroll to follow the line</p></At>
        <At x={14.2} y={6.2} w={5.6} tx={13.4} ty={9.6} tw={6.4} as="p" className="su-say">They say a career is a straight line.</At>
        <At x={24} y={5.2} w={5.2} tx={23.4} ty={9} tw={6} as="p" className="su-say">So I followed one.</At>
      </section>

      <section id="intro" aria-label="Before">
        {before.map((b, i) => <At key={b.title} x={memories[i] + 2.1} y={6.5} w={5} tx={memories[i] - 3.7} ty={-1.1} tw={7.5} className="su-text on-ink"><Brush as="h2">{b.title}</Brush><p>{b.body}</p><span className="sr-only">{b.alt}</span></At>)}
        <At x={116.6} y={6.9} w={5.6} tx={115} ty={9.4} tw={6.8} as="p" className="su-say">It was going well. Then it really started raining.</At>
      </section>

      {/* 2. Down through the ink */}
      <section id="reel" aria-label="Reel">
        <At x={152.6} y={-3.4} w={4.8} tx={157.2} ty={-3} tw={5} as="p" className="su-say is-pale">So much for the straight line.</At>
        <At x={152.4} y={-8.9} w={8} tx={157.1} ty={-8.4} tw={5.2} className="su-title is-pale"><Brush>The reel</Brush><p>Some things I’ve made move.</p></At>
        {reel.map((c, i) => { const { y, side } = card(i), tall = !!c.tall; return (
          <At key={c.title} x={161 + side * 4.85} y={y + 1.85} w={tall ? 4.6 : 5.8} tx={161 + side * 1.55} ty={y + 1.6} tw={tall ? 4 : 5.4} mid className="su-card" as="figure">
            <div data-n={c.src.length} data-tall={tall}>{c.src.map((src) => <video key={src} src={src} muted loop playsInline preload="none" aria-label={c.title} />)}</div>
            <figcaption>{c.title}</figcaption>
          </At>
        ); })}
      </section>

      {/* 3. Back along the middle, right to left */}
      <section id="work" aria-label="Work">
        <At x={143.4} y={-83.4} w={9.4} tx={145.2} ty={-79.2} tw={6.4} className="su-title is-pale"><Brush>Five deliveries</Brush><p>Grey towns, red parcels. The colour comes back once they’re opened.</p></At>
        {projects.map((p, i) => { const side = i % 2 ? 1 : -1, x = banners[i]; return (
          <article key={p.slug} aria-label={p.title}>
            <At x={x + side * 3.45} y={-78 + 7.32} w={5.5} tx={x} ty={-70} tw={7} high=".9" row="-78" mid className="su-look"><Link href={"/work/" + p.slug} onClick={keep} tabIndex={-1} aria-hidden="true"><i /></Link></At>
            <At x={x - side * 3.05} y={-78 + 7.42} w={5.5} tx={x} ty={-78.7} tw={8} mid className="su-kake-at">
              <div className="su-kake" data-kake="">
                <div className="su-kake-paper">
                  <p className="su-where">{p.place}</p>
                  <Brush as="h3">{p.title}</Brush>
                  <p>{p.summary}</p>
                  <p className="su-note">{p.note}</p>
                  <Link href={"/work/" + p.slug} className="su-link" onClick={keep}>See the case study <ArrowRight weight="bold" aria-hidden="true" /><span className="sr-only">: {p.title}</span></Link>
                </div>
                <span className="su-seal" data-on="false" lang="ja" aria-hidden="true">済</span>
              </div>
            </At>
          </article>
        ); })}
      </section>

      {/* 4. Down again, dry this time, and out along the bottom */}
      <section id="off-duty" aria-label="Off-duty">
        <At x={-14.6} y={-96} w={6.6} tx={-9.2} ty={-93.5} tw={4.2} as="p" className="su-say">That’s the lot. Five parcels, five projects, and the rain’s finally given up.</At>
        <At x={-14.4} y={-133} w={5.8} tx={-9.2} ty={-127} tw={4} as="p" className="su-say">Nothing left to carry.</At>
        <At x={6.3} y={-149.4} w={8.6} tx={4.6} ty={-157.1} tw={7.4} className="su-title is-pale"><Brush>Day off</Brush><p>The rain’s stopped. I brought the bike.</p></At>
        <At x={24} y={-157} w={0.1} tw={0.1} className="su-none"><ul className="sr-only">{photos.map((ph) => <li key={ph.src}>{ph.alt}</li>)}</ul></At>
        <At x={37.5} y={-156.55} w={9} tx={36} ty={-157.1} tw={7.6} as="p" className="su-say is-pale is-small">From my camera roll.</At>
        <At x={FRAMES.real - 3.4} y={-156.55} w={10} tx={FRAMES.real - 3.6} ty={-157.1} tw={7.6} as="p" className="su-say is-pale is-small">For the record, this really happened.</At>
        <At x={132.4} y={-149} w={6} tx={133} ty={-157.1} tw={7} as="p" className="su-say on-ink">One last stroke.</At>
      </section>

      {/* 5. And let go */}
      <section id="contact" aria-label="Contact" className="su-end" data-end="" data-on="false">
        <p className="su-self"><span lang="ja">己</span> It means self. Turns out the line was going somewhere.</p>
        <Brush>Talk to me before someone else hires me</Brush>
        <div className="su-mail"><a href={"mailto:" + EMAIL}>{EMAIL}</a><CopyEmail /></div>
        <ul>
          <li><a href={LINKEDIN} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight weight="bold" aria-hidden="true" /></a></li>
          <li><a href={"tel:" + PHONE.replace(/\s/g, "")}>{PHONE}</a></li>
          <li><a href="#hello" onClick={go("hello")}>Walk it again</a></li>
        </ul>
      </section>
    </main>
  );
}
