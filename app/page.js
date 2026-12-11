"use client";

import "./studio.css";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import Lenis from "lenis";
import { ScrollToPlugin, ScrollTrigger } from "gsap/all";
import Turntable from "./components/Turntable";
import { createStageGL } from "./components/StageGL";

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
    contact  the camera tilts back down to the floor and the turntable
*/

const PHOTO = "/media/intro/me-in-disco-landscape.png";
const PHOTO_W = 7680;
const PHOTO_H = 4320;
// Where the face sits in the portrait (fractions of the image).
const FACE = { x: .5, y: .228, width: .115 };

const projects = [
  { id: "01", title: "Hydrate AI", summary: "Hydration changes every day. So does the system.", note: "Agentic AI concept project", sector: "Wellness · Mobile product", tone: "#6e7fe0", thumbnail: "/media/work/Work%20Discs/01-Water%20Habit%20Thumbnail.png" },
  { id: "02", title: "Yield Enhancer", summary: "Turning idle cash into returns: an AI tool for finance teams.", note: "Client work", sector: "Fintech · Product strategy", tone: "#b33b4e", thumbnail: "/media/work/Work%20Discs/02-YE%20Thumbnail.png" },
  { id: "03", title: "FinFlex AI", summary: "What would a finance app look like if it was built for Gen-Z first?", note: "Concept project", sector: "Fintech · Product design", tone: "#bcbdbb", thumbnail: "/media/work/Work%20Discs/03-FinFlex%20Thumbnail.png" },
  { id: "04", title: "ResortOps", summary: "Managing 80 buggies across a 500-acre resort. Giving teams clarity on what to act on first.", note: "Vibe coded concept project", sector: "Hospitality · Operations platform", tone: "#8b6fe0", thumbnail: "/media/work/Work%20Discs/04-ResortOps%20Thumbnail.png" },
  { id: "05", title: "BigBasket", summary: "Less thinking, faster shopping: reimagining BigBasket with combos and recipes.", note: "Concept project", sector: "E-commerce · Product design", tone: "#6e7fe0", thumbnail: "/media/work/Work%20Discs/05-BigBasket%20Thumbnail.png" }
].map((project) => ({ ...project, slug: project.title.toLowerCase().replaceAll(" ", "-") }));

const reel = [
  { title: "Adding Items Galaxy", src: "Adding%20Items%20Galaxy.mp4" },
  { title: "Agentic Water Showcase", src: "Agentic%20Water%20Showcase.mp4" },
  { title: "AI Chat", src: "AI%20chat.mp4" },
  { title: "AI Voice", src: "AI%20Voice.mp4", portrait: true },
  { title: "Ticket Click", src: "Ticket%20Click.mp4" },
  { title: "Apex Liquid Metal", src: "Apex%20Liq%20Met.mp4" },
  { title: "Light On", src: "Light%20on.mp4", portrait: true },
  { title: "Brain Dump", src: "Brain%20Dump.mp4", portrait: true },
  { title: "Calendar", src: "Calendar.mp4", portrait: true },
  { title: "Card Change", src: "Card%20Change.mp4" },
  { title: "Color Changing Galaxy", src: "Color%20Changin%20Galaxy.mp4" },
  { title: "Goku Video", src: "Goku%20Vdieo.mp4" },
  { title: "Instagram Shine", src: "Insta%20%20Shine.mp4" },
  { title: "Me Shouting", src: "Me%20Shouting.mp4" },
  { title: "Ongoing Cards", src: "Ongoing%20Cards.mp4", portrait: true },
  { title: "Payment Made", src: "Payment%20Made.mp4" },
  { title: "SpongeBob", src: "Spongebob.mp4" },
  { title: "Timer Running", src: "Timer%20Running.mp4", portrait: true },
  { title: "Valorant Liquid Metal", src: "Valo%20Liq%20Met.mp4" },
  { title: "YouTube Shine", src: "Youtube%20Shine.mp4" }
].map((clip) => ({ ...clip, src: "/media/gallery/Strip%20Content/" + clip.src }));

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

function ChangeWord() {
  const [word, setWord] = useState("change");
  const [glitching, setGlitching] = useState(false);
  const run = useRef({ hovered: false, index: 0, timers: [] });
  const clear = () => {
    run.current.timers.forEach(window.clearTimeout);
    run.current.timers = [];
  };
  const later = (callback, delay) => run.current.timers.push(window.setTimeout(callback, delay));
  const start = () => {
    if (run.current.hovered) return;
    run.current.hovered = true;
    const words = ["interaction", "design", "change"];
    const cycle = () => {
      if (!run.current.hovered) return;
      const next = words[run.current.index];
      run.current.index = (run.current.index + 1) % words.length;
      setGlitching(true);
      later(() => setWord(next), 140);
      later(() => setGlitching(false), 470);
      later(cycle, 620);
    };
    cycle();
  };
  const stop = () => {
    run.current.hovered = false;
    run.current.index = 0;
    clear();
    setGlitching(false);
    later(() => setWord("change"), 70);
  };
  useEffect(() => clear, []);
  return (
    <button type="button" onPointerEnter={start} onPointerLeave={stop} onFocus={start} onBlur={stop} className={"change" + (glitching ? " active" : "")}>
      <span data-text={word}>{word}</span>
    </button>
  );
}

export default function Home() {
  const stageRef = useRef(null);
  const trackRef = useRef(null);
  const glRef = useRef(null);
  const api = useRef({ jump: () => {} });
  const [chapter, setChapter] = useState("top");
  const [activeWork, setActiveWork] = useState(-1);
  const [shownWork, setShownWork] = useState(0);
  const [clip, setClip] = useState(-1);

  useEffect(() => {
    if (activeWork >= 0) setShownWork(activeWork);
  }, [activeWork]);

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

    const gl = glRef.current ? createStageGL(glRef.current) : null;
    if (gl) stage.classList.add("has-gl");
    if (gl && process.env.NODE_ENV !== "production") window.__stageGL = gl;

    // Inertial scrolling; the native scroll position still drives everything.
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lenis = calm ? null : new Lenis({ lerp: .09, wheelMultiplier: .9 });
    const lenisTick = (time) => lenis?.raf(time * 1000);
    if (lenis) {
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(lenisTick);
      gsap.ticker.lagSmoothing(0);
    }
    const setScroll = (y) => (lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : window.scrollTo(0, y));
    let leanTick;

    const pointer = (event) => {
      stage.style.setProperty("--mx", event.clientX + "px");
      stage.style.setProperty("--my", event.clientY + "px");
      gl?.setPointer(event.clientX / window.innerWidth, event.clientY / window.innerHeight);
    };
    window.addEventListener("pointermove", pointer, { passive: true });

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
        const introLines = q(".st-intro > *");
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
        const finaleTop = parseFloat(getComputedStyle(finale).paddingTop) || 0;
        const finaleFit = Math.min(1, (H - finaleTop - 20) / Math.max(1, finaleInner.offsetHeight));
        gsap.set(finaleInner, { scale: finaleFit, transformOrigin: "50% 0%" });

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
        gl?.setWork({ covers: sleeves.map((element) => element.querySelector(".st-sleeve-cover img")), tones: projects.map((item) => item.tone), S: sleeve * (narrow ? .74 : .8) });
        const frameStep = frameCentres.length > 1 ? frameCentres[1] - frameCentres[0] : fw;

        // The GL drum draws the strip; the DOM one stays for layout and fallback.
        gl?.setReel({
          items: frames.map((frame) => ({ el: frame.querySelector("video, img"), contain: frame.classList.contains("is-portrait") })),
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
        gsap.set(photo, { "--hw": "0px", "--hh": "0px", "--rr": "0px", autoAlpha: 1 });
        gsap.set(photoImg, { transformOrigin: `${faceX}px ${faceY}px`, scale: faceScale, x: W / 2 - faceX, y: H / 2 - faceY });
        const scatter = narrow ? scatterNarrow : scatterWide;
        cards.forEach((card, index) => {
          const [x, y, r] = scatter[index];
          gsap.set(card, { left: x * W, top: y * H, xPercent: -50, yPercent: -50, rotation: r });
        });

        tl = gsap.timeline({ defaults: { ease: "power2.inOut", duration: 1 } });
        tl.addLabel("top", 0);

        // ---- 1. Hero → the record rises ------------------------------------
        const t1 = .3;
        tl.to(q(".st-hero-sub, .st-cue, .st-spark"), { autoAlpha: 0, y: -18, duration: .4, ease: "power2.in" }, t1)
          .to(q(".st-pointer-light"), { autoAlpha: 0, duration: .4 }, t1)
          .to(name, { x: nameX, y: nameY, scale: nameScale, duration: 1.05 }, t1)
          .fromTo(vinyl, { y: H * .07, scale: .78 }, { y: 0, scale: 1, duration: 1.1 }, t1 + .05)
          .to(floor, { y: H * .42, duration: 1.1 }, t1)
          .to(glow, { autoAlpha: 0, duration: .8 }, t1)
          .fromTo(disco, { y: -H * .4 }, { y: 0, duration: 1, ease: "power2.out" }, t1 + .25)
          .to(photo, { "--hw": labelR + "px", "--hh": labelR + "px", "--rr": labelR + "px", duration: .45, ease: "power2.out" }, t1 + .8);
        if (P) {
          // The camera looks up: the floor falls away, the record comes forward.
          tl.to(P, { pointer: 0, duration: .4 }, t1)
            .to(P, { pitch: .62, glow: 0, duration: 1.2 }, t1)
            .to(P, { recDepth: 1, recY: 0, recScale: 1, recTilt: 0, parallax: 0, duration: 1.1 }, t1 + .05)
            .to(P, { discoY: 0, duration: 1, ease: "power2.out" }, t1 + .25)
            .to(P, { spots: .9, rays: .4, dust: .6, duration: 1 }, t1 + .35);
        }

        // ---- 2. Label opens into the portrait -------------------------------
        const t2 = t1 + 1.45;
        tl.to(photo, { "--hw": W / 2 + "px", "--hh": H / 2 + "px", "--rr": "0px", duration: 1.1 }, t2)
          .to(photoImg, { scale: 1, x: 0, y: 0, duration: 1.1 }, t2)
          .to(vinyl, { scale: 1.6, autoAlpha: 0, duration: .8, ease: "power2.in" }, t2 + .15)
          .to(disco, { autoAlpha: 0, duration: .35 }, t2)
          .fromTo(shade, { autoAlpha: 0 }, { autoAlpha: 1, duration: .6 }, t2 + .55)
          .to(P || {}, { recScale: 1.6, recA: 0, duration: .8, ease: "power2.in" }, t2 + .15)
          .to(P || {}, { discoA: 0, rays: 0, spots: .25, dust: .15, duration: .4 }, t2)
          .fromTo(introLines, { autoAlpha: 0, y: 34 }, { autoAlpha: 1, y: 0, duration: .55, stagger: .1, ease: "power3.out" }, t2 + .7)
          .addLabel("intro", t2 + 1.3);

        // ---- 3. Portrait shrinks into frame one; lights up ------------------
        const t3 = t2 + 2.05;
        tl.to(introLines, { autoAlpha: 0, y: -22, duration: .4, stagger: .04, ease: "power2.in" }, t3)
          .to(shade, { autoAlpha: 0, duration: .5 }, t3)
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
          .fromTo(aboutHead, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: .6, immediateRender: false }, tA + .7);
        cards.forEach((card, index) => {
          const tilt = scatter[index][2];
          tl.fromTo(card,
            { y: -H * 1.1 - (index % 3) * 60, rotation: tilt + (index % 2 ? 26 : -26), rotationX: 55 + (index % 3) * 12, rotationY: index % 2 ? -28 : 24 },
            { y: 0, rotation: tilt, rotationX: 0, rotationY: 0, duration: .85, ease: "power3.out", immediateRender: false },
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
          .to(P || {}, { discoY: -.11, rays: .85, spots: .7, duration: .9 }, tB + .3)
          .to(rays, { autoAlpha: .8, duration: .6 }, tB + .6)
          .fromTo(finale, { autoAlpha: 0, y: H * .12 }, { autoAlpha: 1, y: 0, duration: 1, ease: "power3.out", immediateRender: false }, tB + .6)
          .addLabel("contact", tB + 1.6)
          .to({}, { duration: .4 });

        const galleryStart = tl.labels.gallery - .7;
        const reelBar = q(".st-reel-bar i")[0];

        // ---- Things that follow the playhead ---------------------------------
        const sync = () => {
          const time = tl.time();

          let current = "top";
          chapters.forEach((item) => {
            if (time >= tl.labels[item.id] - .45) current = item.id;
          });
          if (current !== chapterNow) {
            chapterNow = current;
            setChapter(current);
          }

          const beltX = gsap.getProperty(conveyor, "x");
          const beltLive = time > galleryStart && time < workEnd + .6;

          if (P) P.reelX = -beltX;
          frames.forEach((frame, index) => {
            const offset = Math.abs(frameCentres[index] + beltX);
            const video = frame.querySelector("video");
            // Load a little ahead so frames turning into view aren't blank.
            if (video && beltLive && offset < frameStep * 2.6 && video.preload === "none") video.preload = "auto";
            setVideo(video, beltLive && offset < Math.max(W / 2 + fw / 2, frameStep * 1.3));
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
            clipNow = nowPlaying;
            setClip(nowPlaying);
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
            workNow = work;
            setActiveWork(work);
          }

          const playPolaroids = time > tA + .6 && time < tB + .5;
          if (playPolaroids !== polaroidsPlaying) {
            polaroidsPlaying = playPolaroids;
            q(".st-polaroid video").forEach((video) => setVideo(video, playPolaroids));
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
          // DOM belt would only squash the "Selected work" title riding on it.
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
          if (lenis) lenis.scrollTo(y, { duration, force: true, easing: (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
          else gsap.to(window, { scrollTo: { y, autoKill: false }, duration, ease: "power2.inOut" });
        };

        sync();
      }, stage);

      ScrollTrigger.refresh();
      if (progress > 0) {
        setScroll(st.start + progress * (st.end - st.start));
        tl.progress(progress);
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

    const ready = () => build();
    const nameImage = stage.querySelector(".st-name img");
    const start = () => (document.fonts?.ready || Promise.resolve()).then(ready);
    if (nameImage && !nameImage.complete) nameImage.addEventListener("load", start, { once: true });
    else start();
    window.addEventListener("resize", resize);

    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", pointer);
      if (leanTick) gsap.ticker.remove(leanTick);
      gsap.ticker.remove(lenisTick);
      lenis?.destroy();
      ctx?.revert();
      gl?.dispose();
      stage.classList.remove("has-gl");
    };
  }, []);

  const jump = (id) => (event) => {
    event.preventDefault();
    api.current.jump(id);
  };
  const project = projects[shownWork];

  return (
    <main className="studio">
      <header className="st-nav">
        <a href="#top" className="st-nav-slot" onClick={jump("top")} aria-label="Sri Harsha — back to the start" />
        <span className="st-nav-chapter" aria-live="polite">
          <b>{String(chapters.findIndex((item) => item.id === chapter) + 1).padStart(2, "0")}</b>
          {chapters.find((item) => item.id === chapter)?.label}
        </span>
        <a href="#contact" className="st-nav-cta" onClick={jump("contact")}>Let’s talk <span aria-hidden="true">→</span></a>
      </header>

      <nav className="st-chapters" aria-label="Chapters">
        {chapters.map((item) => (
          <a key={item.id} href={"#" + item.id} onClick={jump(item.id)} className={chapter === item.id ? "is-active" : ""}>
            <span>{item.label}</span><i aria-hidden="true" />
          </a>
        ))}
      </nav>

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
            <img src={PHOTO} alt="Sri Harsha in a sequinned jacket and light-up visor" />
            <div className="st-photo-shade" aria-hidden="true" />
          </div>

          <section className="st-hero" id="top" aria-label="Hello">
            <h1 className="st-name">
              <span className="sr-only">Sri Harsha</span>
              <span className="st-name-ink"><img src="/media/hero/name-vectorized.svg" alt="" /></span>
              <i className="st-spark" style={{ left: "18%", top: "-6%" }}>✦</i>
              <i className="st-spark" style={{ right: "27%", top: "16%", animationDelay: ".8s" }}>✦</i>
              <i className="st-spark" style={{ right: "4%", bottom: "4%", animationDelay: "1.6s" }}>✦</i>
              <i className="st-spark" style={{ left: "5%", top: "40%", animationDelay: "1.1s", fontSize: 12 }}>✦</i>
            </h1>
            <p className="st-hero-sub">Product Designer who can’t resist a good <ChangeWord />.</p>
            <p className="st-cue"><span>Scroll to drop the needle</span><i aria-hidden="true" /></p>
          </section>

          <section className="st-intro" id="intro" aria-label="Intro">
            <p className="st-kicker">Side A · Intro</p>
            <p>A year at Credain, designing treasury and settlement products, flows where people are constantly deciding what to do with their money, and one unclear moment changes that decision. I focused on clarity: predictable systems, obvious next steps, less second-guessing.</p>
            <p>Right now, I&apos;m mentored by UX Anudeep on AI product design and systems thinking, and on my own, chasing motion and interaction design, the details that make a screen feel alive.</p>
          </section>

          <div className="st-conveyor" id="gallery">
            <div className="st-strip">
              <figure className="st-frame">
                <img src={PHOTO} alt="" />
                <figcaption>SH–00 ▸ PORTRAIT</figcaption>
              </figure>
              {reel.map((clip, index) => (
                <figure className={"st-frame" + (clip.portrait ? " is-portrait" : "")} key={clip.src}>
                  <video src={clip.src} muted loop playsInline preload="none" aria-label={clip.title} />
                  <figcaption>SH–{String(index + 1).padStart(2, "0")} ▸ {clip.title.toUpperCase()}</figcaption>
                </figure>
              ))}
            </div>

            <div className="st-crate-title" id="work">
              <p className="st-kicker">Side B</p>
              <h2>Selected<br />work</h2>
              <p>Five records. Scroll to play each one.</p>
            </div>

            <div className="st-crate">
              <Link href={"/work/" + project.slug} className="st-work-hit" tabIndex={activeWork >= 0 ? 0 : -1} aria-label={`${project.title} — open case study`} />
              {projects.map((item, index) => (
                <Link
                  href={"/work/" + item.slug}
                  key={item.slug}
                  className={"st-sleeve" + (activeWork === index ? " is-active" : "")}
                  style={{ "--tone": item.tone }}
                  aria-label={`${item.title} — open case study`}
                >
                  <span className="st-sleeve-disc" aria-hidden="true"><i /></span>
                  <span className="st-sleeve-cover"><img src={item.thumbnail} alt="" /></span>
                  <span className="st-sleeve-no">{item.id}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className={"st-reel-hud" + (clip >= 0 ? " is-visible" : "")} aria-hidden="true">
            <p className="st-kicker">Side A · Motion reel</p>
            <p className="st-reel-count"><b key={clip}>{String(Math.max(clip, 0)).padStart(2, "0")}</b><span>/ {reel.length}</span></p>
            <p className="st-reel-title" key={"t" + clip}>{clip > 0 ? reel[clip - 1].title : "Portrait"}</p>
            <span className="st-reel-bar"><i /></span>
          </div>

          <aside className={"st-caption" + (activeWork >= 0 ? " is-visible" : "")} aria-live="polite">
            <p className="st-kicker">Track {project.id} · {project.sector}</p>
            <h3 key={project.slug}>{project.title}</h3>
            <p>{project.summary} <em>{project.note}</em></p>
            <Link href={"/work/" + project.slug}>Open case study <span aria-hidden="true">→</span></Link>
          </aside>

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

          <section className="st-finale" id="contact" aria-label="Contact">
            <div className="st-finale-inner">
              <div className="st-finale-copy">
                <p className="st-kicker">Let’s make something worth replaying.</p>
                <h2>Talk to me before<br />someone else hires me.</h2>
                <div className="st-links">
                  <a href="mailto:nadakudithiharsha@gmail.com">nadakudithiharsha@gmail.com</a>
                  <a href="tel:+91863918062">+91 863918062</a>
                  <a href="https://www.linkedin.com/in/sriharshanmrs" target="_blank" rel="noreferrer">LinkedIn</a>
                  <a href="#top" onClick={jump("top")}>Play it again ↑</a>
                </div>
              </div>
              <Turntable className="st-turntable" />
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
