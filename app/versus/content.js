// The words, projects, clips and photos (carried over from the single-stage
// homepage), and which moment of each fight they belong to.

export const EMAIL = "nadakudithiharsha@gmail.com";
export const PHONE = "+91 86391 80362";
export const LINKEDIN = "https://www.linkedin.com/in/sriharshanmrs";
export const PORTRAIT = "/media/intro/me-in-disco-landscape-1600.jpg";

const disc = (name) => "/media/work/Work%20Discs/" + name + "-1024.jpg";
export const projects = [
  { title: "Hydrate AI", summary: "Hydration changes every day. So does the system.", note: "Agentic AI concept project", thumb: disc("01-Water%20Habit%20Thumbnail") },
  { title: "Yield Enhancer", summary: "Turning idle cash into returns: an AI tool for finance teams.", note: "Client work", thumb: disc("02-YE%20Thumbnail") },
  { title: "FinFlex AI", summary: "What would a finance app look like if it was built for Gen-Z first?", note: "Concept project", thumb: disc("03-FinFlex%20Thumbnail") },
  { title: "ResortOps", summary: "Managing 80 buggies across a 500-acre resort. Giving teams clarity on what to act on first.", note: "Vibe coded concept project", thumb: disc("04-ResortOps%20Thumbnail") },
  { title: "BigBasket", summary: "Less thinking, faster shopping: reimagining BigBasket with combos and recipes.", note: "Concept project", thumb: disc("05-BigBasket%20Thumbnail") }
].map((p) => ({ ...p, slug: p.title.toLowerCase().replaceAll(" ", "-") }));

const clip = (name) => "/media/gallery/Strip%20Content/" + encodeURIComponent(name) + ".mp4";
export const reel = [
  { title: "Galaxy feature trial", src: ["Adding Items Galaxy", "Color Changin Galaxy"] },
  { title: "Agentic water showcase", src: ["Agentic Water Showcase"] },
  { title: "AI chat", src: ["AI chat"] },
  { title: "Ticket click", src: ["Ticket Click"] },
  { title: "Liquid metal and shine", src: ["Apex Liq Met", "Insta  Shine", "Valo Liq Met", "Youtube Shine"] },
  { title: "AI voice, Light on", src: ["AI Voice", "Light on"], tall: true },
  { title: "Card change", src: ["Card Change"] },
  { title: "Brain dump, Calendar", src: ["Brain Dump", "Calendar"], tall: true },
  { title: "Goku", src: ["Goku Vdieo"] },
  { title: "Me, shouting", src: ["Me Shouting"] },
  { title: "Ongoing cards", src: ["Ongoing Cards", "Timer Running"], tall: true },
  { title: "Payment made", src: ["Payment Made"] },
  { title: "SpongeBob", src: ["Spongebob"] }
].map((c) => ({ ...c, src: c.src.map(clip) }));

const ABOUT = "/media/about/All%20my%20about/WhatsApp%20Image%202026-09-16%20at%20";
export const photos = [
  ABOUT + "11.00.42%20PM.jpeg", ABOUT + "11.00.43%20PM.jpeg", ABOUT + "11.00.44%20PM.jpeg", ABOUT + "11.00.44%20PM%20(1).jpeg",
  ABOUT + "11.00.44%20PM%20(2).jpeg", ABOUT + "11.03.20%20PM.jpeg", ABOUT + "11.06.00%20PM.jpeg",
  "/media/about/All%20my%20about/626875a8-3743-4d98-a66d-de02584f0336.jpg"
];

/*
  The six rounds. len is how long the fight is, in screens of scroll. beats are
  what's said during it: on from the first number to the second (of the round).
*/
export const rounds = [
  {
    id: "hello", nav: "Hello", rival: "The Blank", len: 5.4, bar: "#2b3cff",
    beats: [
      { at: [-1, .13], kind: "title" },
      { at: [.19, .42], side: "left", title: "Every project starts with nothing.", body: "An empty page, a blinking cursor, and it always swings first." },
      { at: [.46, .7], side: "left", title: "So I draw the first line.", body: "Usually a bad one. It still beats a blank page." }
    ]
  },
  {
    id: "intro", nav: "Intro", rival: "Deadline", len: 6.4, bar: "#c4231f",
    beats: [
      { at: [.13, .31], side: "left", title: "The job", body: "A year at Credain, designing treasury and settlement products. Where one unclear screen can change what someone does with their money." },
      { at: [.33, .5], side: "left", title: "The mentor", body: "Then a fellowship under UX Anudeep. Question every screen. Every decision. And where it leads." },
      { at: [.52, .68], side: "left", title: "The shift", body: "So I stopped just designing things. I started building them. AI tools, real code, motion until it feels right." },
      { at: [.7, .85], side: "left", title: "Now", body: "Now I'm making my own products. Some of them even ship." }
    ]
  },
  { id: "reel", nav: "Reel", rival: "Static", len: 7.6, bar: "#ff2e88", beats: [{ at: [.12, .84], side: "left", kind: "reel" }] },
  {
    id: "work", nav: "Work", rival: "Scope Creep", len: 8.4, bar: "#ff6a4d",
    beats: [
      { at: [.06, .155], side: "left", title: "It starts as one small ask.", body: "Then it grows. Every hit knocks a finished project out of it." },
      ...projects.map((project, i) => ({ at: [.18 + i * .13, .3 + i * .13], side: "left", kind: "project", project: i }))
    ]
  },
  {
    id: "off-duty", nav: "Off-duty", rival: "Burnout", len: 6.8, bar: "#ffb000",
    beats: [
      { at: [.08, .2], side: "left", title: "You can't punch your way out of this one.", body: "Work harder and it only burns brighter." },
      { at: [.24, .8], side: "left", title: "Life outside work.", body: "This is what puts it out." }
    ]
  },
  {
    id: "contact", nav: "Contact", rival: "The Impostor", len: 6.4, bar: "#ff2a1f",
    beats: [
      { at: [.1, .28], side: "left", title: "The last one knows all my moves.", body: "“You got lucky. They'll work it out.”" },
      { at: [.34, .5], side: "left", title: "Nobody wins this fight.", body: "So I stopped swinging." },
      { at: [.76, 2], kind: "contact" }
    ]
  }
];
