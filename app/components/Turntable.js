"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { Flip } from "gsap/all";

gsap.registerPlugin(Flip);

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const records = [
  { id: "instant-crush", title: "Instant Crush", art: "instant", cover: "/media/contact/instant-crush.jpg", audio: "/media/audio/instant-crush.mp3" },
  { id: "avunu-nijam", title: "Avunu Nijam", art: "avunu", cover: "/media/contact/avunu-nijam.jpg", audio: "/media/audio/avunu-nijam.mp3" },
  { id: "the-way-i-am", title: "The Way I Am", art: "way", cover: "/media/contact/the-way-i-am.jpg", audio: "/media/audio/the-way-i-am.mp3" },
  { id: "in-the-end", title: "In the End", art: "end", cover: "/media/contact/in-the-end.jpg", audio: "/media/audio/in-the-end.mp3" }
];

// The interactive deck from the classic Contact section: load a record,
// drag the tonearm down to play, scratch the platter, turn the volume dial.
export default function Turntable({ className = "" }) {
  const [record, setRecord] = useState(null), [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(.72);
  const platterRef = useRef(null);
  const platterSlotRef = useRef(null);
  const discRefs = useRef([]);
  const sleeveRefs = useRef([]);
  const loadedRecordRef = useRef(null);
  const recordSwapLocked = useRef(false);
  const tonearmRef = useRef(null);
  const audioRef = useRef(null);
  const volumeRef = useRef(.72);
  const volumeDrag = useRef({ active: false, startX: 0, startY: 0, startVolume: .72 });
  const scratchDrag = useRef({ active: false, angle: 0, pointerAngle: 0, wasPlaying: false });
  const drag = useRef({ active: false, angle: -12, startX: 0, startAngle: -12 });
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const source = record === null ? null : records[record].audio;
    audio.dataset.playback = playing ? "playing" : "paused";
    gsap.killTweensOf(audio);
    if (source && audio.getAttribute("src") !== source) {
      audio.pause();
      audio.src = source;
      audio.load();
      audio.volume = 0;
    }
    if (playing && source) {
      if (audio.ended) audio.currentTime = 0;
      audio.play().then(() => {
        if (audio.dataset.playback === "playing") {
          gsap.to(audio, { volume: volumeRef.current, duration: .9, ease: "power1.out" });
        }
      }).catch(() => {});
    } else {
      if (audio.paused) {
        audio.volume = 0;
      } else {
        gsap.to(audio, {
          volume: 0,
          duration: .7,
          ease: "power1.inOut",
          onComplete: () => {
            if (audio.dataset.playback !== "playing") audio.pause();
          }
        });
      }
    }
  }, [record, playing]);
  useEffect(() => () => {
    const audio = audioRef.current;
    if (!audio) return;
    gsap.killTweensOf(audio);
    audio.pause();
  }, []);
  const setTurntableVolume = (value) => {
    const nextVolume = gsap.utils.clamp(0, 1, Number(value));
    volumeRef.current = nextVolume;
    setVolume(nextVolume);
    const audio = audioRef.current;
    if (!audio || !playing) return;
    gsap.killTweensOf(audio);
    gsap.to(audio, { volume: nextVolume, duration: .16, ease: "power1.out" });
  };
  const changeVolume = (event) => setTurntableVolume(event.currentTarget.value);
  const moveVolume = (event) => {
    if (!volumeDrag.current.active) return;
    const horizontal = event.clientX - volumeDrag.current.startX;
    const vertical = volumeDrag.current.startY - event.clientY;
    setTurntableVolume(volumeDrag.current.startVolume + (horizontal + vertical) / 180);
  };
  const releaseVolume = (event) => {
    if (!volumeDrag.current.active) return;
    volumeDrag.current.active = false;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };
  const getPointerAngle = (event, element) => {
    const rect = element.getBoundingClientRect();
    return Math.atan2(event.clientY - (rect.top + rect.height / 2), event.clientX - (rect.left + rect.width / 2)) * 180 / Math.PI;
  };
  const beginScratch = (event) => {
    if (event.button !== 0 || loadedRecordRef.current === null || recordSwapLocked.current) return;
    const disc = platterSlotRef.current?.querySelector(".contact-disc");
    if (!disc) return;
    event.preventDefault();
    const matrix = new DOMMatrixReadOnly(getComputedStyle(disc).transform);
    const visibleAngle = Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
    scratchDrag.current = {
      active: true,
      angle: visibleAngle,
      pointerAngle: getPointerAngle(event, event.currentTarget),
      wasPlaying: playing
    };
    disc.style.transform = `rotate(${visibleAngle}deg)`;
    event.currentTarget.classList.add("scratching");
    event.currentTarget.setPointerCapture(event.pointerId);

    const audio = audioRef.current;
    if (audio && !playing) {
      gsap.killTweensOf(audio);
      audio.volume = volumeRef.current * .72;
      audio.play().catch(() => {});
    }
  };
  const moveScratch = (event) => {
    if (!scratchDrag.current.active) return;
    const disc = platterSlotRef.current?.querySelector(".contact-disc");
    const audio = audioRef.current;
    if (!disc) return;
    event.preventDefault();
    const pointerAngle = getPointerAngle(event, event.currentTarget);
    let delta = pointerAngle - scratchDrag.current.pointerAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    scratchDrag.current.pointerAngle = pointerAngle;
    scratchDrag.current.angle += delta;
    disc.style.transform = `rotate(${scratchDrag.current.angle}deg)`;

    if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = gsap.utils.clamp(0, Math.max(0, audio.duration - .02), audio.currentTime + delta / 200);
    }
  };
  const releaseScratch = (event) => {
    if (!scratchDrag.current.active) return;
    const disc = platterSlotRef.current?.querySelector(".contact-disc");
    const audio = audioRef.current;
    scratchDrag.current.active = false;
    if (disc) {
      disc.style.setProperty("--spin-start", `${scratchDrag.current.angle}deg`);
      disc.style.removeProperty("transform");
    }
    event.currentTarget.classList.remove("scratching");
    event.currentTarget.releasePointerCapture?.(event.pointerId);

    if (audio && !scratchDrag.current.wasPlaying) {
      gsap.killTweensOf(audio);
      gsap.to(audio, {
        volume: 0,
        duration: .16,
        ease: "power1.out",
        onComplete: () => {
          if (audio.dataset.playback !== "playing") audio.pause();
        }
      });
    }
  };
  const loadRecord = (index) => {
    if (index === loadedRecordRef.current || recordSwapLocked.current) return;
    const incomingDisc = discRefs.current[index];
    const platterSlot = platterSlotRef.current;
    const previousIndex = loadedRecordRef.current;
    const outgoingDisc = previousIndex === null ? null : discRefs.current[previousIndex];
    const incomingCover = sleeveRefs.current[index]?.querySelector(".sleeve-cover");
    const outgoingCover = previousIndex === null ? null : sleeveRefs.current[previousIndex]?.querySelector(".sleeve-cover");
    if (!incomingDisc || !platterSlot) return;

    setPlaying(false);
    if (prefersReducedMotion()) {
      if (outgoingDisc) {
        sleeveRefs.current[previousIndex]?.appendChild(outgoingDisc);
        gsap.set(outgoingDisc, { zIndex: 0, clearProps: "transform" });
      }
      platterSlot.appendChild(incomingDisc);
      gsap.set(incomingDisc, { zIndex: 2, clearProps: "transform" });
      loadedRecordRef.current = index;
      setRecord(index);
      return;
    }

    recordSwapLocked.current = true;
    const movingDiscs = outgoingDisc ? [outgoingDisc, incomingDisc] : [incomingDisc];
    Flip.killFlipsOf(movingDiscs);
    gsap.killTweensOf(movingDiscs);

    if (outgoingDisc) {
      const outState = Flip.getState(outgoingDisc);
      sleeveRefs.current[previousIndex]?.appendChild(outgoingDisc);
      if (outgoingCover) gsap.set(outgoingCover, { zIndex: 11 });
      gsap.set(outgoingDisc, {
        xPercent: 110,
        rotation: 0,
        zIndex: 10
      });
      Flip.from(outState, {
        duration: 1.15,
        ease: "power1.inOut",
        scale: true,
        absolute: true,
        spin: 1,
        zIndex: 10,
        onComplete: () => {
          queueMicrotask(() => {
            gsap.fromTo(outgoingDisc, {
              x: 0,
              xPercent: 110,
              rotation: 0,
              zIndex: 10
            }, {
              x: 0,
              xPercent: 0,
              rotation: 360,
              delay: .14,
              duration: 1.3,
              ease: "sine.inOut",
              onComplete: () => {
                gsap.set(outgoingDisc, { clearProps: "transform,zIndex" });
                if (outgoingCover) gsap.set(outgoingCover, { clearProps: "zIndex" });
              }
            });
          });
        }
      });
    }

    loadedRecordRef.current = index;
    setRecord(index);
    if (incomingCover) gsap.set(incomingCover, { zIndex: 11 });
    gsap.to(incomingDisc, {
      xPercent: 110,
      rotation: 160,
      zIndex: 10,
      duration: .9,
      ease: "power2.inOut",
      onComplete: () => {
        if (incomingCover) gsap.set(incomingCover, { clearProps: "zIndex" });
        const inState = Flip.getState(incomingDisc);
        platterSlot.appendChild(incomingDisc);
        gsap.set(incomingDisc, { clearProps: "transform" });
        Flip.from(inState, {
          duration: 1.15,
          ease: "power1.inOut",
          scale: true,
          absolute: true,
          spin: -1,
          zIndex: 12,
          onComplete: () => {
            gsap.set(incomingDisc, { zIndex: 2, clearProps: "transform" });
            recordSwapLocked.current = false;
          }
        });
      }
    });
  };
  const moveTonearm = (event) => {
    if (!drag.current.active) return;
    const rect = platterRef.current.getBoundingClientRect();
    const travel = Math.max(rect.width * .42, 1);
    const delta = (drag.current.startX - event.clientX) / travel * 34;
    drag.current.angle = gsap.utils.clamp(-12, 22, drag.current.startAngle + delta);
    tonearmRef.current.style.transform = "rotate(" + drag.current.angle + "deg)";
  };
  const releaseTonearm = (event) => {
    if (!drag.current.active) return;
    drag.current.active = false;
    event.currentTarget.classList.remove("dragging");
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    const isDown = drag.current.angle > -5;
    drag.current.angle = isDown ? 22 : -12;
    setPlaying(isDown);
    if (prefersReducedMotion()) {
      tonearmRef.current.style.removeProperty("transform");
      return;
    }
    gsap.to(tonearmRef.current, {
      rotation: isDown ? 22 : -12,
      duration: .45,
      ease: "power2.out",
      onComplete: () => tonearmRef.current.style.removeProperty("transform")
    });
  };
  return (
      <div className={"turntable " + className}>
        <div className="deck">
          <audio ref={audioRef} preload="metadata" onEnded={() => setPlaying(false)} />
          <div
            className={"platter " + (playing ? "playing" : "")}
            ref={platterRef}
            onPointerDown={beginScratch}
            onPointerMove={moveScratch}
            onPointerUp={releaseScratch}
            onPointerCancel={releaseScratch}
            title="Drag the vinyl forward or backward to scratch"
          >
            <div className="platter-disc-slot" ref={platterSlotRef} />
          </div>
          <button
            ref={tonearmRef}
            className={"tonearm " + (playing ? "down" : "")}
            onPointerDown={(event) => {
              const matrix = new DOMMatrixReadOnly(getComputedStyle(event.currentTarget).transform);
              const currentAngle = Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
              gsap.killTweensOf(event.currentTarget);
              drag.current.active = true;
              drag.current.angle = currentAngle;
              drag.current.startAngle = currentAngle;
              drag.current.startX = event.clientX;
              event.currentTarget.style.transform = `rotate(${currentAngle}deg)`;
              event.currentTarget.classList.add("dragging");
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={moveTonearm}
            onPointerUp={releaseTonearm}
            onPointerCancel={releaseTonearm}
            onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setPlaying((v) => !v); }}
            aria-label={playing ? "Drag tonearm away to stop" : "Drag tonearm onto the record to play"}
          ><i /><b /></button>
          <label className="volume-control" title={`Volume ${Math.round(volume * 100)}%`}>
            <span className="volume-dial" style={{ "--volume-angle": `${-135 + volume * 270}deg` }} aria-hidden="true"><i /></span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={volume}
              onChange={changeVolume}
              onPointerDown={(event) => {
                event.preventDefault();
                volumeDrag.current = { active: true, startX: event.clientX, startY: event.clientY, startVolume: volumeRef.current };
                event.currentTarget.focus();
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={moveVolume}
              onPointerUp={releaseVolume}
              onPointerCancel={releaseVolume}
              aria-label="Turntable volume"
            />
            <b>VOL</b>
          </label>
          <div className="deck-brand">SH–01<br /><small>MANUAL DRIVE</small></div>
        </div>
        <div className="record-row">{records.map((r, i) => <button key={r.id} data-track-id={r.id} className={record === i ? "selected" : ""} onClick={() => loadRecord(i)} aria-label={`Load ${r.title}`}><span className="sleeve" ref={(node) => { sleeveRefs.current[i] = node; }}><span className="sleeve-cover" style={{ backgroundImage: `url("${r.cover}")` }} aria-hidden="true" /><span className={"contact-disc contact-disc-" + r.art} style={{ "--disc-art": `url("${r.cover}")` }} data-home={r.id} ref={(node) => { discRefs.current[i] = node; }} aria-hidden="true"><i /></span></span><b>{String(i + 1).padStart(2, "0")}</b><em>{r.title}</em></button>)}</div>
      </div>
  );
}
