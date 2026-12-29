"use client";

import { useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "@phosphor-icons/react";

export default function CaseStudy() {
  const { slug } = useParams();
  const router = useRouter();
  const title = slug.split("-").map((x) => x[0].toUpperCase() + x.slice(1)).join(" ");
  // Go back to whichever version of the portfolio opened this.
  const from = useRef("/disco#work");
  useEffect(() => { try { const back = sessionStorage.getItem("sh-work-back"); if (back) from.current = back; sessionStorage.removeItem("sh-work-back"); } catch {} }, []);
  const goBack = (event) => {
    event.preventDefault();
    const navigate = () => router.push(from.current);
    if (document.startViewTransition) document.startViewTransition(navigate);
    else navigate();
  };
  return (
    <main className="case dark">
      <a href="/disco#work" onClick={goBack} className="case-back"><ArrowLeft className="ph-i" aria-hidden="true" /> Back to work</a>
      <p className="eyebrow">Case study · In progress</p>
      <h1>{title}</h1>
      <div className="case-art"><span>Coming soon</span></div>
      <p className="case-note">The detailed case study is currently taking shape. The route and transition handoff are ready for the final Figma story.</p>
    </main>
  );
}
