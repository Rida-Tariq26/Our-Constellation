/**
 * ──────────────────────────────────────────────────────────────────────────────
 * Our Constellation — Single Configuration File
 * Kindred Web Gifts
 *
 * To customize a new customer order:
 *   1. Edit `activeOrder` below (or change `mode` between "custom" and "sky").
 *   2. Set `showModePreviewToggle: false` so recipients only see their gift.
 *   3. Drop any memory photos into `/public/images/memories/` using lowercase,
 *      hyphenated filenames and reference them as `/images/memories/file.jpg`.
 *      Vercel is case-sensitive: filenames must match EXACTLY.
 *   4. Run `npm run build` (which also runs the asset-case check).
 *
 * All asset paths are relative to `/public`. No environment variables or API keys.
 * ──────────────────────────────────────────────────────────────────────────────
 */

export type ConstellationMode = 'custom' | 'sky';

export type PresetShapeName = 'heart' | 'infinity' | 'dipper' | 'crown';

export interface Point2D {
  /** Horizontal coordinate in normalized 0–1000 stage space. */
  x: number;
  /** Vertical coordinate in normalized 0–1000 stage space. */
  y: number;
}

export type ConstellationShape =
  | {
      preset: PresetShapeName;
      /** Connect the last star back to the first star on completion. */
      closeLoop?: boolean;
    }
  | {
      preset: 'custom';
      /** Explicit polyline coordinates (0–1000 space), one per memory. */
      points: Point2D[];
      closeLoop?: boolean;
    };

export interface MemoryItem {
  id: string;
  title: string;
  text: string;
  /** Optional short date or chapter label displayed softly above the title. */
  dateLabel?: string;
  /** Optional photo path relative to `/public`, e.g. `/images/memories/cafe-rain.jpg`. */
  photo?: string;
  /** Accessible description for the photo. Required whenever a photo is provided. */
  photoAlt?: string;
  /** Optional handwritten-style caption beneath the photo. */
  photoCaption?: string;
  /**
   * Mode 2 ("sky") only: attach this memory to a specific proper star name
   * (case-insensitive, e.g. "Vega", "Polaris", "Altair"). If omitted or below
   * the horizon at that date/time/location, the brightest unassigned visible
   * star is chosen automatically.
   */
  starName?: string;
  /**
   * Mode 1 ("custom") only: optional manual coordinate override (0–1000 space)
   * if you want to nudge a single star without replacing the whole preset.
   */
  position?: Point2D;
}

export interface SkySettings {
  /** Calendar date in ISO format: "YYYY-MM-DD". */
  date: string;
  /**
   * Optional 24-hour local time: "HH:MM" (e.g. "21:30").
   * When omitted, defaults to 21:00 (9:00 PM) local mean solar time at `longitude`.
   */
  time?: string;
  /**
   * Optional IANA time zone identifier (e.g. "Europe/Rome", "America/New_York").
   * When provided with `time`, wall-clock time is converted offline via the
   * browser's `Intl.DateTimeFormat` database (DST-aware).
   * When omitted, local mean solar time (`longitude / 15` hours from UTC) is used.
   */
  timeZone?: string;
  /** Latitude in decimal degrees (-90 south to +90 north). */
  latitude: number;
  /** Longitude in decimal degrees (-180 west to +180 east). */
  longitude: number;
  /** Human-readable place name shown in the chart caption. */
  placeLabel: string;
  /** Faintest star magnitude to plot on the dome (default 5.8, catalog max 6.0). */
  magLimit?: number;
  /** Render faint reference lines for real background constellations. */
  showConstellationLines?: boolean;
  /** Render the Moon and bright naked-eye planets when above the horizon. */
  showPlanetsAndMoon?: boolean;
  /** Whether the final connected path closes back to the first memory star. */
  closeLoop?: boolean;
}

export interface ThemeOverrides {
  skyTop?: string;
  skyMid?: string;
  skyBottom?: string;
  horizonGlow?: string;
  accentGold?: string;
  accentSoft?: string;
  starCore?: string;
  textPrimary?: string;
  textMuted?: string;
  cardBg?: string;
  cardBorder?: string;
}

export interface FutureAudioConfig {
  /**
   * Reserved for a future release (no audio plays in v1).
   * Example when enabled later: "/audio/lullaby.mp3"
   */
  src?: string;
  label?: string;
  loop?: boolean;
  volume?: number;
}

export interface AssetPaths {
  /** Bright-star catalog JSON relative to `/public` (lazy-loaded in sky mode). */
  starCatalog: string;
  /** Real constellation stick-figure lines relative to `/public`. */
  constellationLines: string;
  /** Reserved structure for adding optional background music later. */
  music?: FutureAudioConfig;
}

export interface ConstellationConfig {
  mode: ConstellationMode;
  /** Gift recipient's name shown on the intro screen and page title. */
  recipientName: string;
  /** Gift sender's name shown on the final message reveal. */
  senderName: string;
  /** Small quiet line above the recipient's name on the intro screen. */
  introEyebrow?: string;
  /** Brief, unhurried opening note on the intro screen. */
  introText: string;
  /** Primary intro button label (defaults to "Begin"). */
  beginLabel?: string;
  /** Heading for the completed constellation reveal. */
  finalTitle?: string;
  /** Closing letter revealed after the final star is connected. */
  finalMessage: string;
  /** Warm closing line right above the sender's name. */
  finalSignOff?: string;
  /** Short hint shown below the sky before the first star is tapped. */
  promptHint?: string;
  /** Ordered list of 8–12 memories (though 3–16 also work cleanly). */
  memories: MemoryItem[];
  /** Shape used in Mode 1 ("custom"). */
  shape: ConstellationShape;
  /** Astronomical settings used in Mode 2 ("sky"). */
  sky?: SkySettings;
  /** Optional palette overrides mapped directly to CSS custom properties. */
  theme?: ThemeOverrides;
  /** Asset paths relative to `/public` (must match exact filename casing). */
  assets: AssetPaths;
}

const DEFAULT_ASSETS: AssetPaths = {
  starCatalog: '/data/bright-stars.json',
  constellationLines: '/data/constellations.json',
  // Audio is intentionally inactive in this version; structure reserved for later.
  music: {
    src: undefined,
    label: 'Ambient sky music',
    loop: true,
    volume: 0.35,
  },
};

/**
 * ──────────────────────────────────────────────────────────────────────────────
 * Sample 1 — Mode: "custom" ("Connect the Stars")
 * Base product: 10 memories arranged in a hand-tuned heart constellation.
 * ──────────────────────────────────────────────────────────────────────────────
 */
export const customSampleConfig: ConstellationConfig = {
  mode: 'custom',
  recipientName: 'Maya',
  senderName: 'Julian',
  introEyebrow: 'A constellation kept for',
  introText:
    'Ten quiet moments we never planned to save—gathered here as stars. Follow the soft light, one memory at a time.',
  beginLabel: 'Begin',
  promptHint: 'Tap the glowing star to trace our first line',
  finalTitle: 'Every small light leads back to you',
  finalMessage:
    'People talk about the big milestones as if they are the whole map. When I look back at our year, it is the ordinary Tuesday lamps, the borrowed coats, and the way you pause to listen to the rain that really hold the shape of us. Thank you for making every ordinary night feel worth remembering.',
  finalSignOff: 'Always yours,',
  shape: {
    preset: 'heart',
    closeLoop: true,
  },
  memories: [
    {
      id: 'first-rain-cafe',
      dateLabel: 'January 19',
      title: 'Two coffees by the fogged glass',
      text: 'We only went inside to wait out a ten-minute drizzle and somehow closed the place down two hours later. The cups had gone lukewarm twice and neither of us noticed.',
      photo: '/images/memories/cafe-rain.jpg',
      photoAlt: 'Two ceramic coffee cups on a weathered wooden cafe table beside a rain-streaked window at twilight',
      photoCaption: 'Mercer Street corner table, just before closing.',
    },
    {
      id: 'paperback-note',
      dateLabel: 'February 8',
      title: 'The folded receipt bookmark',
      text: 'You lent me your battered paperback and forgot to pull out the grocery list you had scribbled poetry lines on the back of. I still keep it tucked inside the cover.',
    },
    {
      id: 'kitchen-flour',
      dateLabel: 'March 22',
      title: 'Late-night cardamom pancakes',
      text: 'We ran out of baking powder, improvised anyway, and spent half an hour laughing on the kitchen floor while the windows steamed up with butter and cinnamon.',
    },
    {
      id: 'coastal-train',
      dateLabel: 'May 4',
      title: 'The slow train past the sea',
      text: 'Neither of us spoke for almost twenty miles while dusk settled over the cliffs. Every tunnel lit up our reflections in the glass for a heartbeat before handing us back the water.',
      photo: '/images/memories/train-window.jpg',
      photoAlt: 'View out a train window at golden hour dusk passing coastal hills and a shimmering sea horizon',
      photoCaption: 'Seat 14A, headed north toward the coast.',
    },
    {
      id: 'borrowed-sweater',
      dateLabel: 'June 11',
      title: 'A sweater two sizes too wide',
      text: 'When the evening turned sharp along the river walk, you rolled up the sleeves of your knit jumper twice so it would fit me and insisted you ran warm anyway.',
    },
    {
      id: 'string-lights-table',
      dateLabel: 'July 27',
      title: 'Dinner under tangled bulbs',
      text: 'One half of the patio string lights flickered off right as we poured the lemonade. We lit a single brass candle instead and stayed out until the moths gave up.',
      photo: '/images/memories/string-lights.jpg',
      photoAlt: 'A wooden backyard table under glowing warm string lights with linen napkins and a tapered brass candle at night',
      photoCaption: 'The backyard table after everyone else went in.',
    },
    {
      id: 'sunday-crossword',
      dateLabel: 'August 30',
      title: 'Half a crossword in ink',
      text: 'You are fearless enough to do puzzles in pen; I hover with a pencil. Somewhere between 14-down and the second pot of tea we learned how nicely those balance.',
    },
    {
      id: 'power-outage',
      dateLabel: 'October 2',
      title: 'The storm that hushed the block',
      text: 'Every streetlight on the avenue blinked out at once. Without the usual hum of the city, we could finally hear the oaks swaying two gardens over.',
    },
    {
      id: 'lookout-bench',
      dateLabel: 'November 15',
      title: 'Lantern light over the water',
      text: 'We drove out past the bend with a thermos and a wool blanket just to watch the thin crescent sink. Cold hands, calm tide, nowhere else to be.',
      photo: '/images/memories/coastal-lookout.jpg',
      photoAlt: 'A wooden bench draped with a knit blanket and a glowing lantern overlooking dark indigo coastal water at night',
      photoCaption: 'The ridge bench just past eleven.',
    },
    {
      id: 'quiet-promise',
      dateLabel: 'Tonight',
      title: 'The light I keep coming home to',
      text: 'Every star on this page was just a moment where life felt unmistakably warm. Here is to all the blank sky waiting ahead of us.',
    },
  ],
  theme: {
    skyTop: '#0d1222',
    skyMid: '#161e34',
    skyBottom: '#26243a',
    horizonGlow: 'rgba(130, 88, 92, 0.22)',
    accentGold: '#e8c27a',
    accentSoft: '#e4a79d',
    starCore: '#fff8ea',
    textPrimary: '#f7f0e3',
    textMuted: '#bfb29d',
    cardBg: 'rgba(23, 28, 45, 0.94)',
    cardBorder: 'rgba(232, 194, 122, 0.28)',
  },
  assets: DEFAULT_ASSETS,
};

/**
 * ──────────────────────────────────────────────────────────────────────────────
 * Sample 2 — Mode: "sky" ("The Sky That Night")
 * Paid customization: real offline stereographic sky calculated for a specific
 * date, time, latitude, and longitude using `astronomy-engine` + 5,044 real
 * Hipparcos stars (lazy-loaded).
 * ──────────────────────────────────────────────────────────────────────────────
 */
export const skySampleConfig: ConstellationConfig = {
  mode: 'sky',
  recipientName: 'Claire',
  senderName: 'Noah',
  introEyebrow: 'The real night sky kept for',
  introText:
    'These are the exact stars suspended above the lake the night we met. Tap each bright point to trace what the sky saw.',
  beginLabel: 'Step outside',
  promptHint: 'Tap the pulsing star on the sky chart to begin',
  finalTitle: 'The sky held still for us that night',
  finalMessage:
    'I still think about how clear the air felt stepping off the ferry—you pointed straight up toward the Summer Triangle before we had even finished saying hello. Every time autumn comes back around and those same stars climb overhead, I am right back on the pier listening to the water slap the wooden pilings.',
  finalSignOff: 'With all my heart,',
  shape: {
    preset: 'dipper',
    closeLoop: false,
  },
  sky: {
    date: '2024-10-18',
    time: '21:30',
    timeZone: 'Europe/Rome',
    latitude: 45.9869,
    longitude: 9.2618,
    placeLabel: 'Lake Como, Italy',
    magLimit: 5.8,
    showConstellationLines: true,
    showPlanetsAndMoon: true,
    closeLoop: false,
  },
  memories: [
    {
      id: 'vega-arrival',
      dateLabel: '8:52 PM',
      title: 'The ferry bell across the water',
      text: 'The last boat pulled into Bellagio just as the blue faded out of the ridge. You stepped onto the dock holding a folded map upside down and smiling anyway.',
      starName: 'Vega',
      photo: '/images/memories/coastal-lookout.jpg',
      photoAlt: 'A quiet lantern-lit wooden bench overlooking dark indigo water under a soft night sky',
      photoCaption: 'Right where the northern ridge met the lake.',
    },
    {
      id: 'altair-espresso',
      dateLabel: '9:04 PM',
      title: 'Warm cups before the chill set in',
      text: 'The tiny bar behind the square had already stacked half its chairs. They made us two coffees anyway and left the corner window cracked open to the night air.',
      starName: 'Altair',
      photo: '/images/memories/cafe-rain.jpg',
      photoAlt: 'Two warm coffee cups on a dark wooden table beside a glowing evening window',
      photoCaption: 'Just off the piazza, nine-oh-four.',
    },
    {
      id: 'fomalhaut-south',
      dateLabel: '9:18 PM',
      title: 'The lone bright star over the south bay',
      text: 'Nothing else hung quite so low above the water reflection. It drew a trembling golden thread straight toward our shoes on the stone wall.',
      starName: 'Fomalhaut',
    },
    {
      id: 'diphda-harbor',
      dateLabel: '9:30 PM',
      title: 'String lights behind a low gate',
      text: 'We peeked past an iron arch into a quiet courtyard strung with gold bulbs and agreed that one day we would host dinners that went on just like that.',
      starName: 'Diphda',
      photo: '/images/memories/string-lights.jpg',
      photoAlt: 'Warm backyard table beneath golden string lights and a single tapered candle',
    },
    {
      id: 'hamal-walk',
      dateLabel: '9:46 PM',
      title: 'The long walk past the cypresses',
      text: 'Our shoes crunched softly on the gravel lane while the garden walls smelled faintly of wet cedar and late rosemary.',
      starName: 'Hamal',
    },
    {
      id: 'capella-east',
      dateLabel: '10:05 PM',
      title: 'The lantern you noticed first',
      text: 'Over the eastern treeline a low amber star shimmered like a faraway porch lamp. You asked if it was a plane, then laughed when it never moved an inch.',
      starName: 'Capella',
    },
    {
      id: 'polaris-promise',
      dateLabel: '10:22 PM',
      title: 'Finding north without trying',
      text: 'You showed me how to sight straight off the dipper rim to the steady point overhead. Every year since, this has been the compass I come back to.',
      starName: 'Polaris',
    },
    {
      id: 'alkaid-pier',
      dateLabel: '10:40 PM',
      title: 'Looking up at the end of the handle',
      text: 'Halfway down the stone steps we stopped talking at once as the handle of the dipper dipped low over the ridge and the whole harbor went still.',
      starName: 'Alkaid',
    },
  ],
  theme: {
    skyTop: '#0b1020',
    skyMid: '#131b31',
    skyBottom: '#232036',
    horizonGlow: 'rgba(138, 102, 82, 0.20)',
    accentGold: '#e9c57e',
    accentSoft: '#dfc0a4',
    starCore: '#fff9ed',
    textPrimary: '#f6efe2',
    textMuted: '#c0b29b',
    cardBg: 'rgba(20, 25, 42, 0.94)',
    cardBorder: 'rgba(233, 197, 126, 0.28)',
  },
  assets: DEFAULT_ASSETS,
};

/**
 * Toggle for the Kindred Web Gifts live demo.
 * Set this to `false` for a finished customer order so the recipient only sees
 * their own gift (and cannot flip between the two sample experiences).
 */
export const showModePreviewToggle = true;

/**
 * Active order configuration.
 * To switch a customer order to "The Sky That Night", swap `customSampleConfig`
 * for `skySampleConfig` (or change `mode: 'sky'` and fill in `sky`).
 */
export const constellationConfig: ConstellationConfig = customSampleConfig;

/** Both sample configs indexed by mode for the live demo preview switcher. */
export const sampleConfigs: Record<ConstellationMode, ConstellationConfig> = {
  custom: customSampleConfig,
  sky: skySampleConfig,
};
