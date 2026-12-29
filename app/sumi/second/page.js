"use client";

import "./sumi.css";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Lenis from "lenis";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Copy, List, Pause, Play, SpeakerHigh, SpeakerSlash, X } from "@phosphor-icons/react";
import * as sfx from "../../components/sfx";
import Brush from "./Brush";
import { createSound } from "./sound";
import { EMAIL, LINKEDIN, PHONE, art, before, chapters, photos, projects, reel } from "./content";

/*
  SUMI

  The second version: always moving, him still fully drawn. Kept as it was at /sumi/second. (The first, quieter version is at /sumi/first, and is what people get
  if they've asked for less motion.)

  The voyage again, on foot. Harsha is a hikyaku, the couriers who ran Japan's
  roads, with five red parcels and a lot of rain. It's a graphic novel in grey ink
  that you scroll through, and it breaks into anime when something happens. Only two
  things have colour: the parcels, and the work once it's been delivered.

  The words are here. ./direct.js runs the scenes, ./ink.js paints them.
*/

const RETURN = "sh-sumi-second-y", BACK = "sh-work-back";
const FONTS = "https://fonts.googleapis.com/css2?family=Yuji+Syuku&display=swap";
const KANA = "https://fonts.googleapis.com/css2?family=Reggae+One&text=" + encodeURIComponent("ザンッシーパキ") + "&display=swap";

function CopyEmail() {
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!copied) return; const timer = window.setTimeout(() => setCopied(false), 1800); return () => window.clearTimeout(timer); }, [copied]);
  return (
    <button type="button" className="sus-icon" onClick={() => navigator.clipboard?.writeText(EMAIL).then(() => setCopied(true)).catch(() => {})} aria-label={copied ? "Email copied" : "Copy email address"}>
      {copied ? <Check weight="bold" aria-hidden="true" /> : <Copy weight="bold" aria-hidden="true" />}
    </button>
  );
}

// A drawing: the picture itself, and where the paper canvas paints it.
function Drawing({ src, alt, className = "", plate = "panel", name, focus, cut, eager, children }) {
  return (
    <figure className={"sus-art " + className} data-plate={plate} data-art={src} data-name={name} data-focus={focus?.join(",")} data-cut={cut}>
      <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" style={focus && { objectPosition: focus.map((n) => n * 100 + "%").join(" ") }} />
      {children}
    </figure>
  );
}

function Chapter({ n }) {
  const c = chapters[n];
  return (
    <header className="sus-chapter">
      <div className="sus-stroke" data-plate="stroke" />
      <span className="sus-kanji" lang="ja" aria-hidden="true">{c.kanji}</span>
      <Brush>{c.title}</Brush>
      <p>{c.line}</p>
      <i className="sus-run" aria-hidden="true" style={{ visibility: "hidden" }} />
    </header>
  );
}

export default function Sumi() {
  const rootRef = useRef(null), inkRef = useRef(null), airRef = useRef(null), lenisRef = useRef(null), soundRef = useRef(null), walkRef = useRef(() => {});
  const [state, setState] = useState("loading");   // loading, ready, or flat: no WebGL, or asked for less motion
  const [here, setHere] = useState(0), [left, setLeft] = useState(projects.length), [clip, setClip] = useState(-1), [tone, setTone] = useState("000");
  const [walking, setWalking] = useState(false), [map, setMap] = useState(false), [Quiet, setQuiet] = useState(null);
  const heard = useSyncExternalStore(sfx.subscribe, sfx.isEnabled, () => true);

  useEffect(() => { if (state === "flat") import("../first/page").then((m) => setQuiet(() => m.default)); }, [state]);

  useEffect(() => {
    const root = rootRef.current, off = [];
    const listen = (target, name, fn, options) => { target.addEventListener(name, fn, options); off.push(() => target.removeEventListener(name, fn, options)); };
    let back = null; try { back = window.sessionStorage.getItem(RETURN); } catch {}
    let gone = false, raf = 0, film = null, lenis = null;
    // ?still shows the version without motion.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || new URLSearchParams(window.location.search).has("still")) { setState("flat"); return; }
    const sound = createSound(sfx.isEnabled, sfx.getLevel); soundRef.current = sound; off.push(sound.stop, sfx.subscribe(sound.refresh));
    ["pointerdown", "pointerup", "keydown"].forEach((name) => listen(window, name, sound.start));
    listen(document, "visibilitychange", sound.refresh);
    listen(root, "click", (e) => { if (e.target.closest("a,button")) sound.play("press"); });

    (async () => {
      const { createDirector } = await import("./direct"); if (gone) return;
      try { film = createDirector(root, { ink: inkRef.current, air: airRef.current, sound, onHere: setHere, onParcels: setLeft, onClip: setClip, onTone: setTone }); }
      catch (error) { console.error(error); if (!gone) setState("flat"); return; }
      film.resize();
      const since = performance.now(); while (!film.ready() && performance.now() - since < 9000) { await new Promise((r) => setTimeout(r, 60)); if (gone) return; }
      setState("ready"); film.warm();
      lenis = lenisRef.current = new Lenis({ lerp: .085, wheelMultiplier: .95 });
      if (back !== null) { window.scrollTo({ top: Number(back) * window.innerHeight, behavior: "instant" }); try { window.sessionStorage.removeItem(RETURN); } catch {} }
      else if (window.location.hash.length > 1) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
      let last = performance.now(), was = window.scrollY, v = 0, width = window.innerWidth;
      const tick = (now) => {
        raf = requestAnimationFrame(tick); if (!rootRef.current) return;
        const dt = Math.min(.06, (now - last) / 1000) || .016; last = now; lenis.raf(now);
        const y = window.scrollY; v += ((y - was) / dt - v) * .35; if (Math.abs(y - was) > window.innerHeight * 1.5) v = 0; was = y;
        film.frame(now / 1000, dt, v);
      };
      raf = requestAnimationFrame(tick);
      // Phones change height as their toolbar hides; only a new width is a new page.
      listen(window, "resize", () => { if (window.matchMedia("(pointer: coarse)").matches && window.innerWidth === width) return; width = window.innerWidth; film.resize(); });
      if (process.env.NODE_ENV !== "production") window.__sumi = { film, sound, lenis, to: (id, p = 0) => { const el = root.querySelector(`[data-pin="${id}"]`) || document.getElementById(id), r = el.getBoundingClientRect(); lenis.scrollTo(window.scrollY + r.top + p * (r.height - window.innerHeight), { immediate: true, force: true }); } };

      // "Walk for me": a steady stroll to the end, until someone takes over.
      walkRef.current = (on) => { setWalking(on); if (!on) return lenis.scrollTo(window.scrollY, { immediate: true }); const far = document.documentElement.scrollHeight - window.innerHeight - window.scrollY; lenis.scrollTo("bottom", { duration: Math.max(1, far / window.innerHeight * 3.1), easing: (t) => t, onComplete: () => setWalking(false) }); };
      const mine = () => setWalking(false);
      ["wheel", "touchmove"].forEach((name) => listen(window, name, mine, { passive: true }));
      listen(window, "keydown", (e) => { if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End"].includes(e.key)) { mine(); lenis.scrollTo(window.scrollY, { immediate: true }); } });
    })();
    return () => { gone = true; cancelAnimationFrame(raf); lenis?.destroy(); lenisRef.current = null; film?.dispose(); off.forEach((fn) => fn?.()); };
  }, []);

  const go = (id) => (event) => { event.preventDefault(); setMap(false); setWalking(false); const el = document.getElementById(id); if (lenisRef.current) lenisRef.current.scrollTo(el, { duration: 2.2, force: true }); else el.scrollIntoView(); window.history.replaceState(window.history.state, "", "#" + id); };
  const keep = () => { try { window.sessionStorage.setItem(RETURN, String(window.scrollY / window.innerHeight)); window.sessionStorage.setItem(BACK, "/sumi/second"); } catch {} };

  if (Quiet) return <Quiet />;
  return (
    <main className="sus" ref={rootRef} data-state={state} data-top={tone[0]} data-mid={tone[1]} data-low={tone[2]} data-map={map}>
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <link rel="stylesheet" href={KANA} precedence="default" />
      <canvas ref={inkRef} className="sus-ink" aria-hidden="true" />
      <canvas ref={airRef} className="sus-air" aria-hidden="true" />
      <p className="sus-load" role="status" aria-hidden={state !== "loading"}><svg viewBox="0 0 200 200" aria-hidden="true"><path d="M126 22C64 8 18 52 20 104c2 50 44 80 90 74 48-6 76-48 68-92-6-32-28-52-52-60" pathLength="1" /></svg><span>Grinding the ink</span></p>

      <div className="sus-top">
        <a href="#hello" className="sus-mark" onClick={go("hello")}>Sri Harsha</a>
        <span className="sus-parcels" role="img" aria-label={left + " of 5 parcels left to deliver"}>{projects.map((p, i) => <i key={p.slug} data-on={i < left} />)}</span>
        <button type="button" className="sus-icon" onClick={() => { sfx.setEnabled(!heard); }} aria-pressed={heard} aria-label="Sound">{heard ? <SpeakerHigh weight="fill" aria-hidden="true" /> : <SpeakerSlash weight="fill" aria-hidden="true" />}</button>
        <button type="button" className="sus-icon sus-map-open" onClick={() => setMap(!map)} aria-expanded={map} aria-controls="sus-map" aria-label="Chapters">{map ? <X weight="bold" aria-hidden="true" /> : <List weight="bold" aria-hidden="true" />}</button>
      </div>
      <nav className="sus-map" id="sus-map" aria-label="Chapters">
        {chapters.map((c, i) => <a key={c.id} href={"#" + c.id} onClick={go(c.id)} aria-current={i === here ? "true" : undefined}><span>{c.nav}</span><b lang="ja" aria-hidden="true">{c.kanji}<svg viewBox="0 0 48 48"><path d="M31 5C17 1 4 12 5 26c1 12 13 19 24 16 12-3 17-15 13-26C39 8 30 4 21 7" pathLength="1" /></svg></b></a>)}
      </nav>
      <button type="button" className="sus-walk" aria-pressed={walking} onClick={() => walkRef.current(!walking)}>{walking ? <Pause weight="fill" aria-hidden="true" /> : <Play weight="fill" aria-hidden="true" />} Walk for me</button>

      <section id="hello" data-chapter="" data-tone="1" data-pin="hello" className="sus-pin sus-hello" aria-label="Hello">
        <div className="sus-hold">
          <Drawing src={art("pass")} alt="Storm clouds over misty mountains and a far-off village, seen from a wooden bridge." plate="full" name="pass" className="sus-full" eager />
          <Brush as="p" className="sus-name">Sri Harsha</Brush>
          <div className="sus-lede"><h1><span className="sr-only">Sri Harsha. </span>Product designer who can’t resist a good change of scenery.</h1><p><ArrowDown weight="bold" aria-hidden="true" /> Scroll to walk, press anywhere for sound</p></div>
          <p className="sus-say sus-hello-say" data-on="false">Five parcels, one long road. It’s been raining since Tuesday.</p>
        </div>
      </section>

      <section id="intro" data-chapter="" data-tone="1" data-pin="scroll" className="sus-pin sus-scroll" aria-label="Intro">
        <div className="sus-hold">
          <i className="sus-hem is-top" aria-hidden="true" /><i className="sus-hem is-low" aria-hidden="true" />
          <div className="sus-emaki">
            <header className="sus-open-title"><span className="sus-kanji" lang="ja" aria-hidden="true">{chapters[1].kanji}</span><div><Brush>{chapters[1].title}</Brush><p>{chapters[1].line}</p></div></header>
            {before.map((b, i) => (
              <div className={"sus-leaf" + (i % 2 ? " is-flip" : "")} key={b.title}>
                <Drawing src={art(b.art)} alt={b.alt} cut={["0,16,-10,0", "14,0,0,-12", "0,10,0,14", "12,0,-8,0"][i]} />
                <div className="sus-text"><Brush as="h3">{b.title}</Brush><p data-words="" data-on="false">{b.body}</p></div>
              </div>
            ))}
          </div>
          <div className="sus-table is-left" aria-hidden="true"><img className="sus-rod" src={art("prop-roller")} alt="" /></div>
          <div className="sus-table is-right" aria-hidden="true"><img className="sus-rod" src={art("prop-roller")} alt="" /></div>
        </div>
      </section>

      <section id="reel" data-chapter="" data-tone="0" aria-label="Reel">
        <Chapter n={2} />
        <div className="sus-pin sus-reel" data-pin="reel">
          <div className="sus-hold">
            <figure className="sus-stage" data-plate="full" data-art={art("theatre")} data-name="stage">
              <img src={art("theatre")} alt="A paper theatre on a cart in a lantern-lit street. Children sit in front, Harsha stands beside it with wooden clappers." loading="lazy" />
              <div className="sus-hole">
                {reel.map((c, i) => (
                  <div className="sus-card" key={c.title} style={{ zIndex: reel.length - i, visibility: "hidden" }} data-n={c.src.length} data-tall={!!c.tall}>
                    {c.src.map((src) => <video key={src} src={src} muted loop playsInline preload="none" aria-label={c.title} />)}
                  </div>
                ))}
              </div>
            </figure>
            <div className="sus-caption" data-on="false"><h3>{reel[Math.max(0, clip)].title}</h3><p>Picture {Math.max(0, clip) + 1} of {reel.length}</p></div>
          </div>
        </div>
        {state === "flat" && <ul className="sus-prints">{reel.map((c) => <li key={c.title}><div>{c.src.map((src) => <video key={src} src={src} muted loop playsInline controls preload="metadata" aria-label={c.title} />)}</div><h3>{c.title}</h3></li>)}</ul>}
      </section>

      <section className="sus-pin sus-duel" data-tone="0" data-pin="duel" aria-label="The fight on the bridge">
        <div className="sus-hold">
          <Drawing src={art("cut-demon")} alt="A swordsman in a horned mask blocks a bridge in the rain, one hand held out." plate="shot" name="demon" className="is-wide" />
          <Drawing src={art("cut-eyes")} alt="Harsha’s eyes under the brim of his hat." plate="shot" name="eyes" focus={[.5, .62]} className="is-upper" />
          <Drawing src={art("cut-thumb")} alt="A thumb pushes a sword loose from its scabbard." plate="shot" name="thumb" focus={[.5, .45]} className="is-lower" />
          <Drawing src={art("cut-slash")} alt="Harsha swings, and the blade leaves a white arc." plate="shot" name="slash" focus={[.52, .5]} className="is-wide" />
          <Drawing src={art("cut-still")} alt="He lands with his back to the swordsman. Neither moves." plate="shot" name="still" className="is-wide" />
          <Drawing src={art("cut-mask")} alt="The mask splits in two. Behind it, one very surprised eye." plate="shot" name="mask" focus={[.55, .5]} className="is-wide" />
          <span className="sus-kana is-slash" data-kana="slash" data-on="false" lang="ja" aria-hidden="true">ザンッ</span>
          <span className="sus-kana is-still" data-kana="still" data-on="false" lang="ja" aria-hidden="true">シーン</span>
          <span className="sus-kana is-crack" data-kana="mask" data-on="false" lang="ja" aria-hidden="true">パキッ</span>
          <p className="sus-sub" data-sub=".035,.17" data-on="false">“Five parcels. Hand them over.”</p>
          <p className="sus-sub" data-sub=".27,.38" data-on="false">“Sorry. You’re not on the list.”</p>
          <p className="sus-sub" data-sub=".9,1.1" data-on="false">He let me through after that.</p>
        </div>
      </section>

      <section id="work" data-chapter="" data-tone="1" className="sus-work" aria-label="Work">
        <Chapter n={3} />
        <div className="sus-pin sus-five" data-pin="five">
          <div className="sus-hold">
            {projects.map((p, i) => (
              <article className={"sus-stop" + (i % 2 ? " is-flip" : "")} key={p.slug} data-open={p.open} style={{ visibility: "hidden" }}>
                <Drawing src={art(p.art)} alt={p.alt} focus={p.focus} plate="place" className="sus-full" />
                <div className="sus-stop-front">
                  <Link href={"/work/" + p.slug} onClick={keep} className="sus-thumb" tabIndex={-1} aria-hidden="true"><span className="sus-art sus-thumb-plate" data-plate="thumb" data-art={p.thumb}><img src={p.thumb} alt="" loading="lazy" /></span></Link>
                  <div className="sus-kake">
                    <div className="sus-kake-paper">
                      <p className="sus-where">{p.place}</p>
                      <Brush as="h3">{p.title}</Brush>
                      <p>{p.summary}</p>
                      <p className="sus-note">{p.note}</p>
                      <Link href={"/work/" + p.slug} className="sus-link" onClick={keep}>See the case study <ArrowRight weight="bold" aria-hidden="true" /><span className="sr-only">: {p.title}</span></Link>
                    </div>
                    <span className="sus-seal" data-on="false" lang="ja" aria-hidden="true">済</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
        <div className="sus-dawn">
          <Drawing src={art("place-dawn")} alt="The empty parcel frame leans on a milestone at dawn, the straw hat hung on top. Lights in the valley below." cut="0,14,0,-10" />
          <p className="sus-say" data-words="" data-on="false">That’s the lot. Five parcels, five projects, and the rain’s finally given up.</p>
        </div>
      </section>

      <section id="off-duty" data-chapter="" data-tone="1" className="sus-off" aria-label="Off-duty">
        <Chapter n={4} />
        <div className="sus-pin sus-ride" data-pin="ride">
          <div className="sus-hold">
            <Drawing src={art("ride")} alt="Harsha flat out on a scrambler along a wet coast road, a red scarf streaming behind." plate="full" name="ride" className="sus-road" />
            <div className="sus-track">{photos.map((ph) => <Drawing key={ph.src} src={art(ph.src)} alt={ph.alt} plate="photo" className="sus-photo"><span style={{ aspectRatio: ph.w + "/" + ph.h }} /></Drawing>)}</div>
            <div className="sus-roll"><Brush as="h3">Life outside work</Brush><p>Yes, it’s a motorbike. These are from my camera roll.</p></div>
          </div>
        </div>
        <div className="sus-pin sus-arms" data-pin="arms">
          <div className="sus-hold">
            <Drawing src={art("arms")} alt="Harsha rides away through giant cedars with both arms in the air." plate="full" name="arms" className="sus-full" />
            <Drawing src={art("photo-0")} alt="The real photo: Harsha standing by his motorbike on a forest road, both arms up." plate="full" name="real" className="sus-full" />
            <p className="sus-say sus-real" data-on="false">For the record, this really happened.</p>
          </div>
        </div>
      </section>

      <section id="contact" data-chapter="" data-tone="0" data-pin="moon" className="sus-pin sus-contact" aria-label="Contact">
        <div className="sus-hold">
          <Drawing src={art("moon")} alt="Harsha sits at the end of a pier under an enormous moon, his hat, umbrella and empty frame beside him." plate="full" name="moon" className="sus-full" />
          <div className="sus-end" data-on="false">
            <Brush>Talk to me before someone else hires me</Brush>
            <p>I’m not going anywhere. The view’s too good.</p>
            <div className="sus-mail"><a href={"mailto:" + EMAIL}>{EMAIL}</a><CopyEmail /></div>
            <ul>
              <li><a href={LINKEDIN} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight weight="bold" aria-hidden="true" /></a></li>
              <li><a href={"tel:" + PHONE.replace(/\s/g, "")}>{PHONE}</a></li>
              <li><a href="#hello" onClick={go("hello")}>Walk it again</a></li>
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}
