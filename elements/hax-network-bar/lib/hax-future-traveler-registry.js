/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

/**
 * The Future Traveler era contract (haxtheweb/issues#3462): every era's
 * full record, for the places that explain the eras rather than draw them
 * (the soundboard, the art site's era pages, the eras gallery). The network
 * bar never loads this file; the drawings are in hax-future-traveler.js and
 * the sounds and goggles tint in haxcms-goggles-eras.js, all keyed by the
 * same ids.
 *
 * Rules every era passes:
 * 1. Pillar: it names the HAX pillar it stands on ("all" only for the
 *    world of tomorrow, today and the future).
 * 2. Leap: it names its leap in how people share ideas, from
 *    HAX_TRAVELER_LEAPS.
 * 3. Gathering: every cultural callback (music, screens, games) is
 *    something people gathered around.
 * 4. Five parts: helmet, wordmark, goggle band, lenses and bulb are always
 *    drawn, with the lens centers fixed.
 * 5. The tear between eras is shared; an era does not get its own.
 * 6. Sound is opt in, never autoplays, always captioned and licensed to
 *    ship (synthesized in haxcms-goggles-eras.js, so nothing to license).
 * 7. Motion stills for reduced motion, and nothing changes more than three
 *    times a second.
 * 8. Cheat code: one uppercase word in the developer commands that travels
 *    to the era and plays one short effect that ends by itself.
 * 9. Goggles: the era tints the goggles and voices the system's sounds;
 *    `goggles.spoken` are the names "Future, travel to ..." listens for.
 *
 * Status is "shipped" for eras drawn before the contract, "approved" for
 * eras the contract added. `kind` is "era" for a period of history and
 * "medium" for a dated technology style.
 */

/** the HAX pillars and their colors */
export const HAX_TRAVELER_PILLARS = {
  ubiquity: {
    label: "Ubiquity",
    color: "#2a7f86",
  },
  accessible: {
    label: "Accessible",
    color: "#1e407c",
  },
  efficient: {
    label: "Efficient",
    color: "#e98300",
  },
  extensible: {
    label: "Extensible",
    color: "#3ea39e",
  },
  open: {
    label: "Free and open",
    color: "#ffd100",
  },
  agnostic: {
    label: "Platform agnostic",
    color: "#009cde",
  },
  remixable: {
    label: "Remixable",
    color: "#bc204b",
  },
  sustainable: {
    label: "Sustainable",
    color: "#99cc00",
  },
};

/** each leap in how people share ideas: [id, name, what changed] */
export const HAX_TRAVELER_LEAPS = [
  ["record", "Record", "An idea is stored outside a head."],
  ["carry", "Carry", "An idea can leave the place it was made."],
  ["standardize", "Standardize", "Everyone agrees on a shared, simple form."],
  ["connect", "Connect", "Far places and people are joined."],
  ["preserve", "Preserve", "Knowledge is saved, translated and passed on."],
  ["copy", "Copy", "One original becomes many."],
  ["imagine", "Imagine", "The future is pictured before it can be built."],
  ["mechanize", "Mechanize", "Machines and standard parts do the heavy work."],
  ["broadcast", "Broadcast", "One source reaches everyone at once."],
  ["compute", "Compute", "Machines help us think."],
  ["express", "Express", "Everyone makes culture, not only receives it."],
  [
    "personalize",
    "Personalize",
    "The tools come home and belong to one person.",
  ],
  ["network", "Network", "Everyone can publish to everyone."],
  ["co-construct", "Co-construct", "We build knowledge and tools together."],
];

/** every era's record, oldest first */
export const HAX_TRAVELER_REGISTRY = {
  cave: {
    id: "cave",
    kind: "era",
    when: "c. 40,000 BCE",
    years: [-40000, -10000],
    label: "Cave walls",
    status: "approved",
    leap: "record",
    pillar: "sustainable",
    phrase: "The first idea that outlived its maker.",
    innovation: {
      then: "People painted what they knew on stone. For the first time, knowledge survived the person who held it.",
      now: "A HAX site is plain files that outlast any one tool, host or author.",
      sources: [],
    },
    threads: {
      tech: "Pigment on stone, the first storage that needed no living memory.",
      gathering: "The fire circle, where the day became a story everyone knew.",
      music: "Bone flutes and drums.",
      play: "Stories by firelight, with the wall as the first screen.",
    },
    traveler: {
      bulb: "Torch flame",
      motion: "The flame flickers.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#3a2a1e",
      ink: "#f0dfc2",
      accent: "#c2552d",
      glow: "#f2a33a",
    },
    medium: "Painted wall",
    poster: "",
    sound: {
      caption: "A fire crackles.",
    },
    cheat: {
      code: "FIRELIGHT",
      effect: "The page goes dark and a torch glow follows your pointer.",
    },
    goggles: {
      spoken: ["cave walls", "the caves"],
    },
    credits: [],
  },
  egypt: {
    id: "egypt",
    kind: "era",
    when: "c. 3000 BCE",
    years: [-3100, -30],
    label: "Egypt",
    status: "approved",
    leap: "carry",
    pillar: "agnostic",
    phrase: "Ideas that travel.",
    innovation: {
      then: "Papyrus made writing light enough to roll up and carry. Ideas could leave the wall and cross a kingdom.",
      now: "A HAX site is a folder you can pick up and move to any host, and it still works.",
      sources: [],
    },
    threads: {
      tech: "Papyrus scrolls and ink.",
      gathering: "Temple festivals and the scribe school.",
      music: "Harp and sistrum.",
      play: "Senet, a board game played across a table.",
    },
    traveler: {
      bulb: "Sun disc of Ra",
      motion: "The sun disc glows and dims.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#e8d5a3",
      ink: "#1a2b4a",
      accent: "#c8401f",
      glow: "#1f5fa8",
    },
    medium: "Scroll",
    poster: "",
    sound: {
      caption: "A scroll unrolls.",
    },
    cheat: {
      code: "PAPYRUS",
      effect: "The page rolls up and unrolls like a scroll.",
    },
    goggles: {
      spoken: ["Egypt", "ancient Egypt"],
    },
    credits: [],
  },
  phoenicia: {
    id: "phoenicia",
    kind: "era",
    when: "c. 1050 BCE",
    years: [-1500, -300],
    label: "Phoenicia",
    status: "approved",
    leap: "standardize",
    pillar: "accessible",
    phrase: "Letters anyone can learn.",
    innovation: {
      then: "Traders spread an alphabet of 22 signs, simple enough that reading was no longer only for scribes.",
      now: "HAX builds on web standards, so what you make can be read anywhere, by any person and any tool.",
      sources: [],
    },
    threads: {
      tech: "A 22-letter alphabet carried by trading ships.",
      gathering:
        "The harbor market, where strangers had to understand each other.",
      music: "Lyre and hand drum.",
      play: "Stories traded from port to port.",
    },
    traveler: {
      bulb: "Ship's lantern",
      motion: "Endless waves roll under him and he bobs on them.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#efe6d6",
      ink: "#2a1f3d",
      accent: "#6a2c70",
      glow: "#1e7fa3",
    },
    medium: "Trade ledger",
    poster: "",
    sound: {
      caption: "Waves against a hull.",
    },
    cheat: {
      code: "SETSAIL",
      effect:
        "Headings spell themselves out one letter at a time over rolling waves.",
    },
    goggles: {
      spoken: ["Phoenicia"],
    },
    credits: [],
  },
  rome: {
    id: "rome",
    kind: "era",
    when: "c. 100 CE",
    years: [-500, 476],
    label: "Rome",
    status: "approved",
    leap: "connect",
    pillar: "ubiquity",
    phrase: "All roads carry ideas.",
    innovation: {
      then: "Paved roads tied far places together, so messages, laws and people moved faster than ever before.",
      now: "One site reaches every device, host and network from the same source.",
      sources: [],
    },
    threads: {
      tech: "Roads, milestones and a courier post.",
      gathering: "The forum.",
      music: "Horns and lyres at public games.",
      play: "The amphitheater, a whole city watching together.",
    },
    traveler: {
      bulb: "Laurel-wreathed emblem",
      motion: "The laurel wreath rustles.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#f1ece4",
      ink: "#3b2a2a",
      accent: "#9b1c1c",
      glow: "#c9a227",
    },
    medium: "Milestone and wax tablet",
    poster: "",
    sound: {
      caption: "Wheels on stone.",
    },
    cheat: {
      code: "ALLROADS",
      effect: "Roads are drawn from this page to every page it links to.",
    },
    goggles: {
      spoken: ["Rome", "ancient Rome"],
    },
    credits: [],
  },
  scribes: {
    id: "scribes",
    kind: "era",
    when: "800 to 1100",
    years: [800, 1100],
    label: "Scholars and scribes",
    status: "approved",
    leap: "preserve",
    pillar: "open",
    phrase: "Save it, translate it, pass it on.",
    innovation: {
      then: "Scholars translated the world's knowledge, monks copied books by hand, and choirs learned to write sound down as notes.",
      now: "Open formats, locale files and a translator lens keep work readable across languages and generations.",
      sources: [],
    },
    threads: {
      tech: "Translation houses, hand-copied books, staff notation.",
      gathering: "The library, and a congregation singing together.",
      music: "Chant, and the first written notes.",
      play: "Illuminated pages, where the margins held the jokes.",
    },
    traveler: {
      bulb: "Candle",
      motion: "The quill writes and the candle flame leans.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#3f2d22",
      ink: "#f3e9cf",
      accent: "#d9ad3c",
      glow: "#b3261e",
    },
    medium: "Illuminated manuscript",
    poster: "",
    sound: {
      caption: "A quill scratches. A choir holds one note.",
    },
    cheat: {
      code: "SCRIPTORIUM",
      effect:
        "The first letter of every paragraph becomes an illuminated capital.",
    },
    goggles: {
      spoken: ["scribes", "the scriptorium", "the monks"],
    },
    credits: [],
  },
  press: {
    id: "press",
    kind: "era",
    when: "1040 to 1450",
    years: [1040, 1500],
    label: "Printing press",
    status: "approved",
    leap: "copy",
    pillar: "efficient",
    phrase: "Set it once, share it with everyone.",
    innovation: {
      then: "Movable type, first in China and Korea and then in Europe, turned one page into thousands of identical copies.",
      now: "Write once and publish everywhere: one source builds the site, its feeds and the copy agents read.",
      sources: [],
    },
    threads: {
      tech: "Movable type and the press.",
      gathering: "The print shop, and the square where pages were read aloud.",
      music: "Printed songbooks, so a town could sing the same tune.",
      play: "Broadsheets and almanacs passed hand to hand.",
    },
    traveler: {
      bulb: "Lantern",
      motion: "The red ink layer slips out of register and back.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#efe7d8",
      ink: "#1a1a1a",
      accent: "#b3261e",
      glow: "#7a5c2e",
    },
    medium: "Broadsheet",
    poster: "",
    sound: {
      caption: "The press clacks.",
    },
    cheat: {
      code: "MOVABLETYPE",
      effect:
        "Text is set letter by letter, with the red ink slightly out of register.",
    },
    goggles: {
      spoken: ["printing press", "the press"],
    },
    credits: [],
  },
  renaissance: {
    id: "renaissance",
    kind: "era",
    when: "1400s to 1600s",
    years: [1400, 1600],
    label: "Renaissance",
    status: "approved",
    leap: "imagine",
    pillar: "remixable",
    phrase: "Sketch it before it's possible.",
    innovation: {
      then: "Painters, philosophers and dreamers filled notebooks with machines that could not be built yet, and mixed art with science.",
      now: "Every page and element can be opened, changed and combined into something new.",
      sources: [],
    },
    threads: {
      tech: "Perspective drawing, the notebook, the workshop.",
      gathering:
        "The workshop, where apprentices learned by making beside a master.",
      music: "Lutes, and choirs singing in parts.",
      play: "Theater on a public stage.",
    },
    traveler: {
      bulb: "Candle and mirror",
      motion: "The flying-machine wings flap.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#e6d2a8",
      ink: "#5a3a22",
      accent: "#8a3b22",
      glow: "#2f5d62",
    },
    medium: "Sketchbook",
    poster: "",
    sound: {
      caption: "Red chalk on paper.",
    },
    cheat: {
      code: "FLYINGMACHINE",
      effect: "The page turns into a red-chalk sketch with construction lines.",
    },
    goggles: {
      spoken: ["Renaissance"],
    },
    credits: [],
  },
  steam: {
    id: "steam",
    kind: "era",
    when: "1880s",
    years: [1880, 1899],
    label: "1880s steam age",
    status: "shipped",
    leap: "mechanize",
    pillar: "extensible",
    phrase: "Build it from parts.",
    innovation: {
      then: "Factories learned to build from standard, interchangeable parts, and steam presses put a newspaper in every hand.",
      now: "Web components are small standard parts that snap together into anything.",
      sources: [],
    },
    threads: {
      tech: "Steam power, standard parts, the rotary press.",
      gathering: "The reading room and the public lecture hall.",
      music: "Brass bands and parlor pianos.",
      play: "The penny newspaper and the magic lantern show.",
    },
    traveler: {
      bulb: "Smokestack",
      motion: "Smoke puffs from the stack and the knurled goggle rims turn.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#d9c39a",
      ink: "#3d2b1f",
      accent: "#b8862f",
      glow: "#8a6a3a",
    },
    medium: "Book",
    poster: "hax_1880s_poster",
    sound: {
      caption: "Gears tick. Steam hisses.",
    },
    cheat: {
      code: "FULLSTEAM",
      effect: "Buttons puff smoke when pressed and the goggle rims turn.",
    },
    goggles: {
      spoken: ["1880s", "steam age"],
    },
    credits: [],
  },
  nouveau: {
    id: "nouveau",
    kind: "era",
    when: "1900s",
    years: [1900, 1914],
    label: "1900s modern marvel",
    status: "shipped",
    leap: "connect",
    pillar: "ubiquity",
    phrase: "Ideas at the speed of a wire.",
    innovation: {
      then: "The telegraph and telephone carried a message, then a voice, across a continent in an instant.",
      now: "A change you publish is live for everyone at once.",
      sources: [],
    },
    threads: {
      tech: "Telegraph, telephone, electric light.",
      gathering: "The world's fair.",
      music: "Ragtime, and the first records.",
      play: "The nickelodeon.",
    },
    traveler: {
      bulb: "Carbon-filament bulb",
      motion: "The filament glows and the gold curves sway.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#f3ecd6",
      ink: "#2f6f6a",
      accent: "#c9a94e",
      glow: "#6b6a2f",
    },
    medium: "Illustrated magazine",
    poster: "hax_1900s_poster",
    sound: {
      caption: "A telegraph key taps.",
    },
    cheat: {
      code: "DOTDASH",
      effect:
        "Toasts arrive as telegraph taps and Eureka! bulbs light across the page.",
    },
    goggles: {
      spoken: ["1900s", "modern marvel"],
    },
    credits: [],
  },
  deco: {
    id: "deco",
    kind: "era",
    when: "1920s",
    years: [1920, 1929],
    label: "1920s roaring twenties",
    status: "shipped",
    leap: "broadcast",
    pillar: "accessible",
    phrase: "One voice, every living room.",
    innovation: {
      then: "Radio and cinema brought the same music, news and stories to people who could never have traveled to hear them.",
      now: "The same content reaches every person, however they read, hear or navigate.",
      sources: [],
    },
    threads: {
      tech: "Radio broadcast and talking pictures.",
      gathering: "The family around the radio, the town at the picture palace.",
      music: "Jazz on the air.",
      play: "The movie palace.",
    },
    traveler: {
      bulb: "Marquee bulb",
      motion: "The gold sunburst fans out.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#101010",
      ink: "#d4af37",
      accent: "#d4af37",
      glow: "#f3e3a1",
    },
    medium: "Film reel",
    poster: "hax_1920s_poster",
    sound: {
      caption: "A radio dial sweeps through static.",
    },
    cheat: {
      code: "ONAIR",
      effect:
        "A radio dial sweeps and the page title is announced like a broadcast.",
    },
    goggles: {
      spoken: ["1920s", "roaring twenties"],
    },
    credits: [],
  },
  wartime: {
    id: "wartime",
    kind: "era",
    when: "1940s",
    years: [1939, 1945],
    label: "1940s home front",
    status: "shipped",
    leap: "compute",
    pillar: "sustainable",
    phrase: "We saw the worst of us and chose to rebuild together.",
    innovation: {
      then: "A global threat demanded cooperation on a scale never tried. Codebreakers built the first computers, and afterward nations chose rebuilding and reconciliation.",
      now: "A platform built by cooperation and meant to last, owned by the people who make it.",
      sources: [],
    },
    threads: {
      tech: "Codebreaking machines, radar, the first computers.",
      gathering: "The home front, neighbors pooling what they had.",
      music: "Big band swing on the radio.",
      play: "Newsreels and radio dramas.",
    },
    traveler: {
      bulb: "Gold star",
      motion: "The star gleams and the chin strap sways.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#efe3c4",
      ink: "#2c3018",
      accent: "#4b5320",
      glow: "#1f2f55",
    },
    medium: "Radio broadcast",
    poster: "",
    sound: {
      caption: "A code machine clicks.",
    },
    cheat: {
      code: "CODEBREAKER",
      effect: "Text scrambles into cipher, then decodes itself.",
    },
    goggles: {
      spoken: ["1940s", "home front"],
    },
    credits: [],
  },
  tomorrow: {
    id: "tomorrow",
    kind: "era",
    when: "1960s",
    years: [1960, 1969],
    label: "1960s world of tomorrow",
    status: "shipped",
    leap: "broadcast",
    pillar: "all",
    phrase: "The whole world watched at once.",
    innovation: {
      then: "Television and satellites let hundreds of millions watch one event live, and room-sized computers helped take people to the moon.",
      now: "The future needs every pillar, so this era is drawn in each pillar's color.",
      sources: [],
    },
    threads: {
      tech: "Satellites, television, mainframes.",
      gathering: "The whole street in front of one TV.",
      music: "Electric guitars and the British invasion sound.",
      play: "Saturday morning cartoons on a console TV.",
    },
    traveler: {
      bulb: "Globe lamp",
      motion: "The orbit ring tilts.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#f3e6c4",
      ink: "#1a2a44",
      accent: "#2a7f86",
      glow: "#e8742c",
    },
    medium: "TV broadcast",
    poster: "hax_tomorrow_all_poster",
    sound: {
      caption: "A countdown beeps.",
    },
    cheat: {
      code: "LIFTOFF",
      effect:
        "A three, two, one countdown, then the pillar colors pass in order.",
    },
    goggles: {
      spoken: ["1960s", "world of tomorrow"],
    },
    credits: [],
  },
  rainbow: {
    id: "rainbow",
    kind: "era",
    when: "1970s",
    years: [1970, 1979],
    label: "1970s rainbow",
    status: "shipped",
    leap: "express",
    pillar: "remixable",
    phrase: "Everybody on the floor.",
    innovation: {
      then: "Funk and disco were built by layering and reworking each other's grooves, and the first home video games moved play into the living room.",
      now: "Remixing is how culture gets made, so everything in HAX can be remixed.",
      sources: [],
    },
    threads: {
      tech: "Synthesizers, cassette tapes, the first home game consoles.",
      gathering: "The dance floor and the roller rink.",
      music: "Funk and disco.",
      play: "Wood-grain consoles and a joystick shared by turns.",
    },
    traveler: {
      bulb: "Arcade joystick knob",
      motion: "The red joystick knob rocks side to side.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#6b3a1e",
      ink: "#f6e7c1",
      accent: "#e8742c",
      glow: "#f2b632",
    },
    medium: "Cassette",
    poster: "hax_1970s_poster",
    sound: {
      caption: "Four notes of funk bass.",
    },
    cheat: {
      code: "DISCO",
      effect:
        "A mirror-ball glow drifts across the page to four notes of bass.",
    },
    goggles: {
      spoken: ["1970s", "disco"],
    },
    credits: [],
  },
  stripes: {
    id: "stripes",
    kind: "era",
    when: "1980s",
    years: [1980, 1989],
    label: "1980s home computer",
    status: "shipped",
    leap: "personalize",
    pillar: "open",
    phrase: "Built in a garage.",
    innovation: {
      then: "Hobbyists built computers on workbenches and in garages, swapped designs at club meetings, and put a machine in the home.",
      now: "The tools are yours to open up, learn from and rebuild. With the right tools you can build anything.",
      sources: [],
    },
    threads: {
      tech: "The personal computer and the floppy disk.",
      gathering:
        "The computer club, and the family around the one home computer.",
      music: "Rock, hair metal, R&B and the first music videos.",
      play: "The console TV with a game system wired in and two controllers.",
    },
    traveler: {
      bulb: "Workbench lamp",
      motion: "The whole mark flips from white on black to black on white.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#262626",
      ink: "#ffffff",
      accent: "#ffffff",
      glow: "#7fd1ff",
    },
    medium: "VHS tape",
    poster: "hax_1980s_poster",
    sound: {
      caption: "A disk drive chatters.",
    },
    cheat: {
      code: "GARAGE",
      effect:
        "The page boots line by line like a home computer loading from disk.",
    },
    goggles: {
      spoken: ["1980s", "home computer"],
    },
    credits: [],
  },
  neon: {
    id: "neon",
    kind: "era",
    when: "1980s",
    years: [1980, 1989],
    label: "1980s cyberpunk",
    status: "shipped",
    leap: "imagine",
    pillar: "ubiquity",
    phrase: "We imagined the network before we built it.",
    innovation: {
      then: "Writers and filmmakers pictured a world of connected screens years before most people were online, and arcades glowed on every main street.",
      now: "That imagined network is real. HAX exists so everyone can build on it.",
      sources: [],
    },
    threads: {
      tech: "Arcade cabinets, neon, early networks.",
      gathering:
        "The arcade: quarters lined up on the cabinet and a crowd behind the best player.",
      music: "Synth pop and new wave.",
      play: "Arcade cabinets.",
    },
    traveler: {
      bulb: "Neon tube",
      motion: "The neon tubes hum.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#14081f",
      ink: "#ff4fb0",
      accent: "#2fe6ff",
      glow: "#ffe14a",
    },
    medium: "Arcade marquee",
    poster: "hax_1980s_cyberpunk_poster",
    sound: {
      caption: "A neon transformer buzzes.",
    },
    cheat: {
      code: "INSERTCOIN",
      effect:
        "An arcade attract screen: neon outlines and a press-start prompt.",
    },
    goggles: {
      spoken: ["cyberpunk", "80s neon"],
    },
    credits: [],
  },
  handheld: {
    id: "handheld",
    kind: "medium",
    when: "1989",
    years: [1989, 1995],
    label: "Handheld, four greens",
    status: "shipped",
    leap: "carry",
    pillar: "agnostic",
    phrase: "Take it with you. Link up with a friend.",
    innovation: {
      then: "Games left the living room and fit in a pocket, and a cable between two handhelds let friends trade and play face to face.",
      now: "The same site works on whatever you carry.",
      sources: [],
    },
    threads: {
      tech: "Pocket screens, batteries, the link cable.",
      gathering: "Two kids, one cable, the back seat of a car.",
      music: "Chiptune.",
      play: "Handheld games traded by link cable.",
    },
    traveler: {
      bulb: "Pixel bulb",
      motion: "His pixel eyes blink and the bulb flips on and off.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#9bbc0f",
      ink: "#0f380f",
      accent: "#306230",
      glow: "#8bac0f",
    },
    medium: "Cartridge",
    poster: "hax_gameboy_poster",
    sound: {
      caption: "A two-note power-on chime.",
    },
    cheat: {
      code: "LINKCABLE",
      effect: "The page shrinks to a four-green handheld screen.",
    },
    goggles: {
      spoken: ["handheld"],
    },
    credits: [],
  },
  genx: {
    id: "genx",
    kind: "era",
    when: "1991 to 1999",
    years: [1991, 1999],
    label: "1990s Gen X",
    status: "shipped",
    leap: "express",
    pillar: "remixable",
    phrase: "Some things are worth saving.",
    innovation: {
      then: "A generation asked what the point of it all was, loudly. Old certainties were smashed, and the release showed what still mattered: things worth saving, defending, building and growing.",
      now: "Break it apart, keep what matters, rebuild it better. That is a remix, and it is how HAX was built.",
      sources: [],
    },
    threads: {
      tech: "Four-track recorders, photocopied zines, the CD.",
      gathering: "The basement show and the mosh pit.",
      music: "Grunge, rap and nu-metal.",
      play: "Music television and the skate video.",
    },
    traveler: {
      bulb: "Bare bulb on a cord",
      motion: "He shatters like broken glass, then snaps back together.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#2a2a28",
      ink: "#e9e4d8",
      accent: "#d22630",
      glow: "#8a9a4a",
    },
    medium: "CD and zine",
    poster: "",
    sound: {
      caption: "One distorted chord, then quiet.",
    },
    cheat: {
      code: "REBUILD",
      effect: "The page cracks like glass, then snaps back together.",
    },
    goggles: {
      spoken: ["1990s", "Gen X"],
    },
    credits: [],
  },
  web: {
    id: "web",
    kind: "era",
    when: "1990s",
    years: [1993, 1999],
    label: "1990s early web",
    status: "shipped",
    leap: "network",
    pillar: "open",
    phrase: "Everyone gets a page.",
    innovation: {
      then: "The web gave anyone with a modem a page of their own and a way to link it to everyone else's.",
      now: "Your site is HTML you own, on standards nobody can take away.",
      sources: [],
    },
    threads: {
      tech: "HTML, the hyperlink, the dial-up modem.",
      gathering: "Web rings and guestbooks.",
      music: "MIDI files on home pages.",
      play: "Home pages with hit counters.",
    },
    traveler: {
      bulb: "Ribbed starburst",
      motion: "The starburst pulses.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#c0c0c0",
      ink: "#1b1b8f",
      accent: "#ff3b7f",
      glow: "#ffff66",
    },
    medium: "Home page",
    poster: "hax_1990s_poster",
    sound: {
      caption: "A modem handshake.",
    },
    cheat: {
      code: "GEOCITIES",
      effect: "Already ships. The early-web page treatment.",
    },
    goggles: {
      spoken: ["early web", "GeoCities"],
    },
    credits: [],
  },
  polygon: {
    id: "polygon",
    kind: "medium",
    when: "1996",
    years: [1995, 2001],
    label: "32-bit polygons",
    status: "shipped",
    leap: "connect",
    pillar: "extensible",
    phrase: "Four controllers, one couch.",
    innovation: {
      then: "Consoles shipped with four controller ports so a whole room could play together on one screen.",
      now: "There is always another port. Add an element, a theme or a plugin and everyone gets to play.",
      sources: [],
    },
    threads: {
      tech: "3D polygons, longer controller cords, bigger screens.",
      gathering: "The den: four friends and one TV.",
      music: "CD soundtracks.",
      play: "Four-player split screen.",
    },
    traveler: {
      bulb: "Faceted bulb",
      motion: "He floats up and down.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#1c1c28",
      ink: "#ef5b82",
      accent: "#1aa7a0",
      glow: "#ffe14a",
    },
    medium: "Game disc",
    poster: "hax_ps_poster",
    sound: {
      caption: "A console boot chord.",
    },
    cheat: {
      code: "FOURPLAYER",
      effect: "The screen splits into four quadrants, one per player.",
    },
    goggles: {
      spoken: ["32-bit", "polygons"],
    },
    credits: [],
  },
  terminal: {
    id: "terminal",
    kind: "medium",
    when: "1999",
    years: [1999, 1999],
    label: "1999 terminal",
    status: "shipped",
    leap: "imagine",
    pillar: "open",
    phrase: "See the code behind the world.",
    innovation: {
      then: "As the decade closed, films and philosophy asked what was real, and a generation learned the world they used was made of code they could read.",
      now: "View source is a right. The goggles' x-ray lens shows the code under any part of HAX.",
      sources: [],
    },
    threads: {
      tech: "The command line and open source software.",
      gathering: "The user group meeting and the install fest.",
      music: "Electronica.",
      play: "Philosophy at the multiplex.",
    },
    traveler: {
      bulb: "Phosphor glow",
      motion: "The cursor blinks.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#06140a",
      ink: "#33ff66",
      accent: "#33ff66",
      glow: "#0f7a34",
    },
    medium: "Terminal session",
    poster: "hax_hacker_poster",
    sound: {
      caption: "Keys clack, then one beep.",
    },
    cheat: {
      code: "DARKWEB",
      effect: "Already ships. Green code rain.",
    },
    goggles: {
      spoken: ["terminal", "1999"],
    },
    credits: [],
  },
  flash: {
    id: "flash",
    kind: "era",
    when: "2000s",
    years: [2000, 2009],
    label: "2000s web cartoon",
    status: "shipped",
    leap: "personalize",
    pillar: "efficient",
    phrase: "One person, one cartoon, the whole internet.",
    innovation: {
      then: "One person with one tool could draw, animate and publish a cartoon that millions watched and quoted to each other.",
      now: "One person with HAX can ship what used to take a team.",
      sources: [],
    },
    threads: {
      tech: "Browser animation tools and broadband.",
      gathering:
        "The computer lab, everyone crowded around one screen for the new episode.",
      music: "Homemade theme songs.",
      play: "Web cartoons and their running jokes.",
    },
    traveler: {
      bulb: "Cartoon bulb",
      motion: "His eyes roll around.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#ffffff",
      ink: "#111111",
      accent: "#e5352b",
      glow: "#2f9bd8",
    },
    medium: "Web cartoon",
    poster: "",
    sound: {
      caption: "A cartoon boing.",
    },
    cheat: {
      code: "PRELOADER",
      effect: "A cartoon loading bar fills before the page pops in.",
    },
    goggles: {
      spoken: ["2000s", "web cartoon"],
    },
    credits: [],
  },
  now: {
    id: "now",
    kind: "era",
    when: "Now",
    years: [2026, 2026],
    label: "Today",
    status: "shipped",
    leap: "network",
    pillar: "all",
    phrase: "Dream it, remix it, have it, share it.",
    innovation: {
      then: "Everything the Traveler carried forward is in one pack.",
      now: "Author, remix and publish without needing to understand the web.",
      sources: [],
    },
    threads: {
      tech: "Web components, static publishing, agents that help.",
      gathering: "HAX Lab: students, staff and alumni building together.",
      music: "Whatever you bring.",
      play: "The arcade on Learn HAX.",
    },
    traveler: {
      bulb: "Eureka!",
      motion:
        "He remixes in chunks, one block of the grid at a time, then snaps back with Eureka! lit.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#f4f6f8",
      ink: "#1d5e3c",
      accent: "#bc204b",
      glow: "#2fd3e0",
    },
    medium: "HAXsite",
    poster: "",
    sound: {
      caption: "A soft chime.",
    },
    cheat: {
      code: "REMIX",
      effect: "The logo remixes block by block through every era.",
    },
    goggles: {
      spoken: ["today", "now"],
    },
    credits: [],
  },
  future: {
    id: "future",
    kind: "era",
    when: "Next",
    years: [2027, null],
    label: "The future we build",
    status: "approved",
    leap: "co-construct",
    pillar: "all",
    phrase: "We will build a better tomorrow.",
    innovation: {
      then: "Not written yet.",
      now: "A bright, vibrant, accessible, open, fun and remixable future where we co-construct knowledge and technologies to enhance the human condition.",
      sources: [],
    },
    threads: {
      tech: "Flying cars, rockets and clean, limitless energy. Whatever we build next, together.",
      gathering: "Everyone.",
      music: "Not written yet.",
      play: "Not written yet.",
    },
    traveler: {
      bulb: "Eureka!, lit",
      motion:
        "Today's Traveler tilts up and drifts forward through the stars, trailing his colors.",
      reducedMotion: "still",
    },
    palette: {
      bg: "#0b1030",
      ink: "#e8f0ff",
      accent: "#ffd21f",
      glow: "#2fd3e0",
    },
    medium: "Yours to choose",
    poster: "",
    sound: {
      caption: "A soft rising whoosh.",
    },
    cheat: {
      code: "WARPSPEED",
      effect: "Stars drift past and the page eases forward.",
    },
    goggles: {
      spoken: ["the future", "future"],
    },
    credits: [],
  },
};
