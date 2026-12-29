// The words, projects, clips and photos (from the single-stage homepage), and
// where on the route each one comes up.

export const EMAIL = "nadakudithiharsha@gmail.com";
export const PHONE = "+91 86391 80362";
export const LINKEDIN = "https://www.linkedin.com/in/sriharshanmrs";

export const projects = [
  { title: "Hydrate AI", summary: "Hydration changes every day. So does the system.", note: "Agentic AI concept project" },
  { title: "Yield Enhancer", summary: "Turning idle cash into returns: an AI tool for finance teams.", note: "Client work" },
  { title: "FinFlex AI", summary: "What would a finance app look like if it was built for Gen-Z first?", note: "Concept project" },
  { title: "ResortOps", summary: "Managing 80 buggies across a 500-acre resort. Giving teams clarity on what to act on first.", note: "Vibe coded concept project" },
  { title: "BigBasket", summary: "Less thinking, faster shopping: reimagining BigBasket with combos and recipes.", note: "Concept project" }
].map((p, i) => ({ ...p, thumb: "/media/work/Work%20Discs/" + ["01-Water%20Habit", "02-YE", "03-FinFlex", "04-ResortOps", "05-BigBasket"][i] + "%20Thumbnail-1024.jpg", slug: p.title.toLowerCase().replaceAll(" ", "-") }));

const clip = (name) => "/media/gallery/Strip%20Content/" + encodeURIComponent(name) + ".mp4";
export const reel = [
  { title: "Galaxy feature trial", src: ["Adding Items Galaxy", "Color Changin Galaxy"] },
  { title: "Agentic water showcase", src: ["Agentic Water Showcase"] },
  { title: "AI chat", src: ["AI chat"] },
  { title: "AI voice, Light on", src: ["AI Voice", "Light on"], tall: true },
  { title: "Ticket click", src: ["Ticket Click"] },
  { title: "Liquid metal and shine", src: ["Apex Liq Met", "Insta  Shine", "Valo Liq Met", "Youtube Shine"] },
  { title: "Brain dump, Calendar", src: ["Brain Dump", "Calendar"], tall: true },
  { title: "Card change", src: ["Card Change"] },
  { title: "Goku video", src: ["Goku Vdieo"] },
  { title: "Me, shouting", src: ["Me Shouting"] },
  { title: "Ongoing cards, Timer", src: ["Ongoing Cards", "Timer Running"], tall: true },
  { title: "Payment made", src: ["Payment Made"] },
  { title: "SpongeBob", src: ["Spongebob"] }
].map((c) => ({ ...c, src: c.src.map(clip) }));

const ABOUT = "/media/about/All%20my%20about/WhatsApp%20Image%202026-09-16%20at%20";
export const photos = [
  ABOUT + "11.00.42%20PM.jpeg", ABOUT + "11.00.43%20PM.jpeg", ABOUT + "11.00.44%20PM.jpeg", ABOUT + "11.00.44%20PM%20(1).jpeg",
  ABOUT + "11.00.44%20PM%20(2).jpeg", ABOUT + "11.03.20%20PM.jpeg", ABOUT + "11.06.00%20PM.jpeg",
  "/media/about/All%20my%20about/626875a8-3743-4d98-a66d-de02584f0336.jpg"
];

// The older version of the reel, flown past a ring of loose screens, is still here: /voyage?reel=ring
export const ringOnly = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("reel") === "ring";
// And the older day off, fishing for photographs: /voyage?off=sea
export const seaOnly = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("off") === "sea";
// Work as it was first told, five small worlds that each want one thing: /voyage?work=worlds
export const worldsOnly = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("work") === "worlds";
// And the one after that, a giant asleep out in the rocks: /voyage?work=giant
export const giantOnly = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("work") === "giant";
const cityOnly = !worldsOnly && !giantOnly;
// The shipyard on one pad, before it was a production line: /voyage?intro=bay
export const bayOnly = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("intro") === "bay";
// The raid at the start of Work, all sixty-two seconds of it, where it used to be: /voyage?raid=work (the two older tellings of Work still have it there too)
export const fightLater = !cityOnly || (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("raid") === "work");
const NEVER = [9, 9];
// A quiet morning, with the raiders only turning up once he's away: /voyage?raid=chase
export const chaseOnly = !fightLater && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("raid") === "chase";

// Taking off under fire, the first way it was fought: he stands his ground and bats their shots away. /voyage?fight=parry
export const parryOnly = !fightLater && !chaseOnly && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("fight") === "parry";

// len is in stretches of route (GEAR in page.js turns them into scroll). Beats show from the first number to the second
// (how far through the galaxy we are, 0…1), in step with the scenes in engine/stories.js.
/*
  The first stop is the morning the station's attacked (engine/siege.js): siege is
  where its film sits, a and b being where the usual camera lets go and takes over.
  launched turns how far along we are into what the plain launch would call it, for
  what the two share. In stretches of route, all of it.

  With ?raid=chase the fight (engine/raid.js) comes after take-off. keep is which seconds of
  it we see: it was filmed at sixty-two, and these are the best thirty-eight.
  from, a, b and to are where it is on the route: the usual camera has it up to a
  and again from b. PORT is how much the rest of the first stop is squeezed to make room.
*/
export const HOMELEN = fightLater ? 15 : chaseOnly ? 18.2 : 10.4, PORT = 15 / HOMELEN;
export const siege = { from: 3.7 / HOMELEN, a: 4.1 / HOMELEN, b: 4.25 / HOMELEN, to: 4.85 / HOMELEN };
const LAUNCH = [[0, 0], [3.7, .247], [4.1, .265], [4.25, .64], [4.55, .72], [4.85, .8], [10.4, 1]];
export const launched = (n) => { if (fightLater || chaseOnly) return n / 15; let i = 0; while (i < LAUNCH.length - 2 && n >= LAUNCH[i + 1][0]) i++; const [a, b] = LAUNCH[i], [c, d] = LAUNCH[i + 1]; return b + (d - b) * Math.min(1, Math.max(0, (n - a) / (c - a))); };
// Work's route runs EXTRA stretches before its story starts: the old fight, or just time to get through the clouds.
export const EXTRA = fightLater ? 4.6 : 1, LONG = EXTRA + (cityOnly ? 22.9 : 27), after = (t) => (EXTRA + (LONG - EXTRA) * t) / LONG;
export const raid = fightLater ? { from: 1.3 / LONG, a: 2.7 / LONG, b: 2.9 / LONG, to: 4.3 / LONG, keep: [[0, 62]] } : { from: 13.35 / 18.2, a: 14.25 / 18.2, b: 14.35 / 18.2, to: 15.25 / 18.2, keep: [[2.1, 8.5], [12.1, 14.5], [15.2, 21.8], [24, 25.4], [26.9, 28.9], [29.7, 31.5], [34.65, 36.2], [37.2, 38.3], [40.15, 44.6], [47.2, 50.9], [53.6, 60]] };
const stop = (i, u) => after(.012 + (i + u) * .1866);
// The other tellings (engine/blackout.js, engine/colossus.js): when each project's being seen to, and when it works, in stretches of route after the fight.
export const acts = cityOnly ? [[3.3, 6.2, 4.3], [6.55, 9.25, 7.45], [9.6, 12.3, 10.5], [13.2, 16.5, 14.95], [17.9, 20.55, 19]] : [[2.95, 6.5, 4.62], [7.95, 10.5, 8.6], [11.75, 14.3, 12.15], [15.75, 18.3, 16.5], [19.45, 21.9, 20.3]];
const past = (r) => (EXTRA + r) / LONG, mended = cityOnly ? ["Water: running", "Meter: paid", "Paint: still wet", "Traffic: moving", "Dinner: served"] : ["Left arm: working", "Heart: running", "Paint: still wet", "Eyes: open", "Lunch: served"];
export const cargo = ["one drop of water", "one gold coin", "one paint bomb", "one beacon", "one full basket"];
export const delivered = (t) => { if (!worldsOnly) { const r = t * LONG - EXTRA, i = acts.findIndex(([a, b]) => r > a && r < b); return i < 0 ? null : { i, done: r > acts[i][2], says: mended[i] }; } const x = ((t * LONG - EXTRA) / (LONG - EXTRA) - .012) / .1866, i = Math.min(4, Math.max(0, Math.floor(x))), u = x - i; return u < .13 || u > .95 ? null : { i, done: u > .6 }; };
const road = { id: "off-duty", nav: "Off-duty", place: "The Long Road", len: 16, park: .133, beats: [{ at: [.05, .136], title: "Life outside work.", body: "Day off. I brought the bike." }, { at: [.205, .31], title: "Scroll is the throttle.", body: "The billboards are from my camera roll." }] };
// The page is made before anyone's asked for the sea, so it starts out with the road's words (first) and swaps them.
const sea = { id: "off-duty", nav: "Off-duty", place: "The Slow Sea", len: 12, park: .195, beats: [{ at: [.1, .33], title: "Life outside work.", body: "Engines off for a bit. Let’s see what’s biting." }], first: road };
const blackout = { id: "work", nav: "Work", place: "The City That Went Dark", len: LONG, beats: [...projects.map((p, i) => ({ at: [past(acts[i][0]), past(acts[i][1])], kind: "project", project: i })), { at: [past(.35), past(1.55)], title: "Somebody forgot the bill.", body: "Ten million people down there and not one light on. I’ve got five parcels. That should do it." }, { at: [past(20.8), past(22.1)], title: "And we’re back on.", body: "Five deliveries, five projects, and a city that owes me dinner." }] };
const sleeper = { id: "work", nav: "Work", place: "The Sleeping Giant", len: LONG, beats: [...projects.map((p, i) => ({ at: [past(acts[i][0]), past(acts[i][1])], kind: "project", project: i })), { at: [past(.75), past(2.35)], title: "So that’s who ordered.", body: "Asleep for ages, one hand out, five parts missing. I’ve got all five." }, { at: [past(23.95), past(25.1)], title: "Good as new.", body: "Five parts, five projects. He’d like to say thank you." }], first: blackout };
const worlds = { id: "work", nav: "Work", place: "Five Small Worlds", len: LONG, beats: projects.map((p, i) => ({ at: [stop(i, .15), stop(i, .95)], kind: "project", project: i })), first: blackout };
const port = (come, wing) => ({ id: "hello", nav: "Hello", place: "Home port", len: HOMELEN, beats: [{ at: [-1, .05 * PORT], kind: "title" }, { at: [.19 * PORT, .31 * PORT], title: "That’s me.", body: "Sri Harsha. Same jacket, just add a helmet. I’ll do the flying, you do the scrolling." }, { at: come.map((t) => t * PORT), title: "Come and see what I’ve been making.", body: "Five wormholes, five deliveries, one designer at the controls." }, ...(wing ? [{ at: [15.45 / HOMELEN, 17 / HOMELEN], title: "Could’ve gone worse.", body: "One scorched wing, five parcels still on board. There’s a repair dock one jump from here." }] : [])] });
const h = (a, b) => [a / 10.4, b / 10.4], lost = { id: "hello", nav: "Hello", place: "Home port", len: 10.4, beats: [{ at: [-1, .75 / 10.4], kind: "title" }, { at: h(2.5, 3.68), title: "That’s me.", body: "Sri Harsha, product designer. It’s usually quieter than this." }, { at: h(4.95, 5.7), title: "Come and see what I’ve been making.", body: "Five wormholes, five deliveries, one designer at the controls. We’re leaving a bit early." }, { at: h(7.95, 9.3), title: "He can keep the place.", body: "One scorched wing, five parcels still on board. There’s a repair dock one jump from here." }] };
export const sectors = [
  fightLater ? { ...port([.845, .935]), first: lost } : chaseOnly ? { ...port([.79, .872], true), first: lost } : lost,
  {
    id: "intro", nav: "Intro", place: "The Shipyard", len: bayOnly ? 16 : 7.2,
    beats: [
      { at: bayOnly ? [.15, .315] : [.15, .325], title: "The job", body: "A year at Credain, designing treasury and settlement products. Where one unclear screen can change what someone does with their money." },
      { at: bayOnly ? [.335, .51] : [.345, .52], title: "The mentor", body: "Then a fellowship under UX Anudeep. Question every screen. Every decision. And where it leads." },
      { at: bayOnly ? [.53, .7] : [.54, .705], title: "The shift", body: "So I stopped just designing things. I started building them. AI tools, real code, motion until it feels right." },
      { at: bayOnly ? [.715, .89] : [.725, .895], title: "Now", body: "Now I’m making my own products. Some of them even ship." }
    ]
  },
  {
    id: "reel", nav: "Reel", place: "The Quiet Ring", len: ringOnly ? 15 : 10.5, park: ringOnly ? .12 : .07,
    beats: [
      { at: ringOnly ? NEVER : [.035, .1], title: "Nobody’s home.", body: "Everyone left, and nobody stopped it spinning. There are thirteen screens in there, all of them dead." },
      { at: ringOnly ? [.105, .885] : [.3, .812], kind: "reel" },
      { at: ringOnly ? NEVER : [.893, .945], title: "Back on air.", body: "Thirteen clips, one lap. That counts as my cardio." }
    ]
  },
  worldsOnly ? worlds : giantOnly ? sleeper : blackout,
  seaOnly ? sea : road,
  { id: "contact", nav: "Contact", place: "The Edge", len: 9, beats: [{ at: [.9299, 2], kind: "contact" }] }
];

/*
  The radio: a few words before each wormhole, and a few on the other side.
  [who, words, seconds]. The recordings are public/media/voyage/radio/
  leave-0-a.mp3 and so on (stop, then a or b); swap in your own voice under the
  same names and only the seconds here need to change. The radio sound is added
  as they play.
*/
const giantLines = [
  [104.5, "control", "Harsha, that’s not a rock.", 2.13],
  [111.5, "harsha", "No. I think that’s our customer.", 1.47],
  [175, "harsha", "Insert coin. Of course.", 2.05],
  [268.5, "harsha", "Morning.", .5],
  [304.5, "control", "Is it smiling?", .86],
  [309, "harsha", "That’s five stars, that is.", 1.85],
  [342, "control", "Harsha, what’s it doing?", 1.42],
  [348, "harsha", "Helping. I think.", 1.64]
];
const cityLines = [
  [117.5, "control", "Not one light. Is anybody even down there?", 2.86],
  [126, "harsha", "Let’s start with the plumbing.", 1.27],
  [152, "control", "It’s got a coin slot. A whole city, on a meter.", 3.16],
  [172, "harsha", "Lucky I brought change.", 1.25],
  [206, "control", "Was that the paint?", 0.88],
  [209.5, "harsha", "It was a very grey neighbourhood.", 1.46],
  [250, "control", "Traffic’s moving! All eighty of them!", 2.18],
  [293, "control", "Can you smell that?", 1.07],
  [297, "harsha", "That’s dinner.", 0.61],
  [311, "control", "Now I see it.", 0.9]
];
export const radio = {
  leave: [
    fightLater ? [["control", "Harsha, port control. You're clear for the jump.", 3.03], ["harsha", "Copy that. See you on the other side.", 2.19]] : [["control", "The shipyard’s one jump away. They’re expecting you.", 3.15], ["harsha", "Tell them to bring a welder.", 1.21]],
    [["control", "All systems green. The quiet ring is next.", 2.73], ["harsha", "Copy. Let's go see what's broken.", 2.02]],
    [["control", "Loud and clear out here now. Nice work.", 2.5], ["harsha", "Any time. On to the next one.", 1.84]],
    [["control", "That's every delivery done. Take a break, pilot.", 3.12], ["harsha", "Don't have to tell me twice.", 1.27]],
    [["control", "One last jump. It's a long way out.", 2.42], ["harsha", "That's the idea. Let's go.", 1.65]]
  ],
  // Said on the way, each at its own second of the docking (engine/docking.js). Files are along-2-a, b, c…
  along: {
    2: ringOnly ? [] : [
      [.6, "control", "Harsha, that thing’s doing forty-four turns a minute.", 2.67],
      [5.5, "control", "It’s not possible.", 1.18],
      [8.5, "harsha", "No. It’s necessary.", 1.81],
      [14.8, "control", "Spin matched. Hold it there.", 2.07],
      [22.5, "control", "Contact. You’re locked on!", 1.92],
      [25, "harsha", "Easy now. Slowing it down.", 1.9]
    ],
    /*
      The first stop: on the film's own clock (engine/siege.js), and either side of it in
      tenths of a stretch of route from the hundred. The last word is the file, when it isn't
      the next one along. With ?raid=chase it's the raid's clock (engine/raid.js).
    */
    0: fightLater ? [] : !chaseOnly ? [
      [.9, "control", "They’re in the hangar! Harsha, get to your ship!", 2.64, "siege-b"],
      ...(parryOnly ? [[4.9, "harsha", "Not without the parcels.", 1.23, "siege-c"], [14.7, "raider", "Five parcels. Hand them over.", 3.3, "along-3-e"], [18.6, "harsha", "Sorry. You’re not on the list.", 2.22, "along-3-f"]]
        : [[4.05, "harsha", "Not without the parcels.", 1.23, "siege-c"], [10.15, "harsha", "Next.", .6, "siege-o"], [11.1, "raider", "Five parcels. Hand them over.", 3.3, "along-3-e"]]),
      [25.95, "raider", "You can’t win this.", .83, "siege-h"],
      [27.3, "harsha", "Don’t need to.", .74, "siege-i"],
      [33, "control", "Harsha, that’s fuel! The whole deck’s going to go!", 2.97, "siege-j"],
      [37.3, "harsha", "Already leaving.", .78, "siege-k"],
      [41.6, "raider", "Wait. Wait!", 1.36, "siege-l"],
      [108.5, "control", "All hands, we’re under attack. This is not a drill.", 3.18, "siege-a"],
      [149, "control", "Two on your tail, Harsha.", 1.57, "siege-f"],
      [154.6, "harsha", "Make that two and a hole in the wing.", 1.85, "siege-g"],
      [171, "control", "Harsha. Was that the hangar?", 2.09, "siege-m"],
      [176.4, "harsha", "It was like that when I left.", 1.36, "siege-n"]
    ] : [
      [.5, "control", "Harsha, you’ve got company! Right behind you!", 2.95],
      [4.5, "harsha", "They’re after the deliveries.", 1.3],
      [12.6, "control", "That’s their carrier. Get out of there!", 2.06],
      [14.9, "harsha", "Bit late for that.", .78],
      [20.8, "raider", "Five parcels. Hand them over.", 3.3],
      [30.5, "harsha", "Sorry. You’re not on the list.", 2.22],
      [33, "control", "Harsha! Is the cargo alright?", 2.2],
      [35.5, "harsha", "The parcels are. The ship, not so much.", 2.99]
    ],
    3: [
      ...(fightLater ? [
        [2.1, "control", "Harsha, you’ve got company! Right behind you!", 2.95],
        [9.6, "harsha", "They’re after the deliveries.", 1.3],
        [19.1, "control", "That’s their carrier. Get out of there!", 2.06],
        [22.1, "harsha", "Bit late for that.", .78],
        [35.3, "raider", "Five parcels. Hand them over.", 3.3],
        [50.5, "harsha", "Sorry. You’re not on the list.", 2.22],
        [57.7, "control", "Harsha! Is the cargo alright?", 2.2],
        [60.2, "harsha", "Not a scratch.", .92]
      ] : []),
      // Then in tenths of a stretch of route from the hundred (engine/blackout.js, or engine/colossus.js).
      ...(worldsOnly ? [] : giantOnly ? giantLines : cityLines)
    ],
    // Off duty, before he sets off and at the end of the road (engine/longroad.js).
    4: seaOnly ? [] : [
      [9.8, "control", "That road isn’t on any of my maps.", 2.0],
      [14.2, "harsha", "Good.", .4],
      [63.2, "control", "Harsha, the road’s out ahead!", 1.56],
      [65.9, "harsha", "I know.", .5],
      [90.4, "control", "Pilot, that was a speed camera.", 2.01],
      [93.4, "harsha", "I know. Good light, though.", 2.04]
    ],
    // And out at the edge, once he's sat down (engine/edge.js).
    5: [
      [29.6, "control", "You’ve gone quiet, pilot. Everything alright?", 3.2],
      [33.6, "harsha", "Yeah. Just enjoying the view.", 2.3]
    ]
  },
  arrive: [
    null,
    fightLater ? [["control", "Welcome to the shipyard. Dock three is yours.", 2.61], ["harsha", "Thanks. Coming in slow.", 1.74]] : [["control", "Dock three, Harsha. You’re trailing smoke.", 3.03], ["harsha", "It’s only the one wing.", 1.07]],
    [["control", "We're getting nothing but static out here.", 1.85], ["harsha", "Thirteen dead screens. I can fix that.", 2.44]],
    worldsOnly ? [["control", "Five planets ahead. Each one's missing something.", 2.93], ["harsha", "Good thing I packed.", 0.83]] : cityOnly ? [["control", "There should be a city down there. I’m not seeing one.", 3.06], ["harsha", "It’s there. It’s just not switched on.", 2.24]] : [["control", "There’s nothing on the map out here. Just rocks.", 2.95], ["harsha", "Then who ordered five parcels?", 1.56]],
    seaOnly ? [["control", "Pilot, is that a fishing rod?", 1.63], ["harsha", "It's research.", 0.66]] : [["control", "Pilot, why is there a motorbike under your ship?", 2.51], ["harsha", "It's my day off.", 0.92]],
    [["control", "You're at the edge. There's nobody else out here.", 2.72], ["harsha", "Good. I'll get the best seat.", 1.86]]
  ]
};
// The fishing trip's two lines keep a and b; the road's are c and d. The same goes for the five worlds, the giant and the city, and for coming and going with a hole in the wing. The fight's are filed under Work, wherever it is.
const shift = (set, i, k) => (set === "arrive" ? ((i === 4 && !seaOnly) || (i === 3 && giantOnly) || (i === 1 && !fightLater) ? 2 : i === 3 && cityOnly ? 4 : 0) : set === "leave" ? (i === 0 && !fightLater ? 2 : 0) : i === 3 && cityOnly ? (!fightLater ? 16 : k > 7 ? 8 : 0) : 0);
export const radioFile = (set, i, k) => (set === "along" && radio.along[i][k][4]) ? "/media/voyage/radio/" + radio.along[i][k][4] + ".mp3" : "/media/voyage/radio/" + set + "-" + (set === "along" && i === 0 && k < 7 ? 3 : i) + "-" + "abcdefghijklmnopqrstuvwxyz"[k + shift(set, i, k)] + ".mp3";
// The music each of those scenes is cut to, and how long it goes on once the scene's over. loop: the part that goes round while you ride.
// (road.mp3, beside it, is the older, faster one for the ride, cut to the same marks.)
export const scores = { 2: { url: "/media/voyage/docking-slow.mp3", tail: 11 }, ...(fightLater ? { 3: { url: "/media/voyage/raid.mp3", tail: 6 } } : { 0: { url: chaseOnly ? "/media/voyage/raid-short.mp3" : parryOnly ? "/media/voyage/siege-out.mp3" : "/media/voyage/siege-band.mp3", tail: 9 } }), 4: { url: "/media/voyage/road-calm.mp3", tail: 9, loop: [20, 60] }, 5: { url: "/media/voyage/edge.mp3", tail: 30 } };
