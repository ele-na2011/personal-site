# personal site!!

this is an updated version of a website that's all about me!

## features
+ single-page layout with a Twilight palette (night, mauve, lilac, blush, coral)
+ custom css, self-hosted fonts, and a scroll-driven twilight sky
+ a transparent header/nav (desktop right pill, mobile bottom dock) that tracks the section you're reading
+ a three.js twilight helix ("the twilight score"): a static column of woven staff ribbons with cards that scroll drives an orbiting, climbing camera past (depth-faded front/back, per-section background tones, card editor overlay). the main staff ribbon follows the opening of Tchaikovsky's Violin Concerto in D major, Op. 35, mapped from `assets/score.json` (built from the scanned `assets/score.pdf`); the extra ribbons keep a procedural pattern, and a D-major (2 sharps) placeholder motif stands in when the score is missing. prefers-reduced-motion, missing WebGL or a failed library load keep the hand-coded SVG staff spiral fallback with the same cards in a single-column flow
+ a single looping background track (off by default) started from the existing sound toggle in the hero, with ~1s fades, pause on hidden tab, and a quiet note pulse while it plays; if the track file is missing the toggle still works and nothing errors
+ pointer-reactive helix notes (nearby notes lift outward, scale ~1.3x and glow coral/blush around the cursor with a soft light; touch lifts on tap/drag; reduced motion keeps the glow only), plus a custom desktop cursor (coral dot + lagging ring, morphs to a quarter note over the helix, expands with open/play/send/arrow labels, sticky-note corner over the message board; hidden on touch, reduced motion and forced colors)
+ a full-screen ASCII-art preloader once per session: a monospace canvas grid refits to the window (fewer columns, larger font on phones) and builds a dusk sky over snowy ridges ending in a spiral staff of notes rising, with twinkling stars and drifting notes; progress follows real loading, never dismisses before the scene is fully formed (~4.8s min), dissolves into the hero and is skipped by click/tap/any key (reduced motion gets the complete static frame; `?skipintro` skips it)
+ full-bleed, center-aligned About Me bridge between the hero and the helix, with a continuous scroll-linked wash from night to mauve/lilac and back
+ six content-driven project cards (from `js/content.js`) that expand into a reading overlay, plus one inspiration card per sub-section (reads, movies & shows, music)
+ full-bleed "leave me a message" section with guestbook notes, a message form and the resume link
+ mobile + accessibility pass: bottom-dock nav with an inspiration popover above the dock, safe-area insets (`viewport-fit=cover`, `100dvh` + `100vh` fallbacks), no horizontal scroll down to 320px, 44px+ touch targets, a full-screen scrollable card sheet with swipe-down/Esc close and exact scroll restore, single-column +-2 degree sticky-note board with large 16px+ inputs that scroll clear of the keyboard, `touch-action: pan-y` native swipe scrolling on the helix, phone render tier (DPR <= 2, fewer notes, main ribbon + one extra ribbon, lower segments, no blur, half preloader particles), visible focus, `aria-current`/`aria-expanded`, and reduced-motion paths throughout
+ optimized for different screens, with lazy-loaded WebP images (optional `srcset`/`sizes`) and a no-javascript fallback
+ previous pages (`about.html`, `projects.html`, `blog.html`, `inspo.html`) redirect to their section on the home page

## editing content

Projects and inspirations live in `js/content.js`. `js/cards.js` renders each
project as its own helix card (grouped under `projects` in the nav) and each
inspiration sub-section as its own card (`#inspo-<id>`, grouped under
`inspiration`); clicking any of them opens the reading overlay. Edit
`inspiration.sections` in `js/content.js`: each section has
`{ id, title, kicker?, lede?, entries: [{ title, note, image?, imageAlt?, href?, hrefLabel? }] }`.
Adding or removing a section automatically adds/removes its card and its entry
in the mobile inspiration popover.

The About Me copy lives directly in `index.html` (`#about`, currently the
"who am i" list inside the full-bleed wash). The Message section (`#contact`)
holds the guestbook, the resume link and the footer. Both are full-bleed flow
sections around the helix runway; only the project and inspiration cards are
projected onto the helix.

## future features
+ more graphics + actual project demos (they live on their own sites for now)

## preview locally

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000`, `http://localhost:8000/#about`, `http://localhost:8000/#projects`, `http://localhost:8000/#inspiration`, or `http://localhost:8000/#contact`. Individual project cards also have their own deep links (e.g. `#project-sidequest`).

The ASCII intro plays once per browser session. Add `?skipintro` to the URL to skip it for a visit, or click / press any key while it is on screen.

## structure

```
index.html              the single page (all sections + original copy)
css/theme.css           tokens, @font-face, base styles, twilight sky
css/site.css            layout, header/nav, full-bleed sections, entry cards, overlay, guestbook
css/spiral.css          sticky spiral stage + generated staff artwork styles
css/helix.css           3d helix canvas state + debug HUD styles
css/preloader.css       first-visit ASCII intro overlay
css/cursor.css          custom desktop cursor layer
js/cursor.js            custom desktop cursor states + easing
js/preloader.js         canvas ASCII twilight scene preloader, skip + reduced motion
js/content.js           projects + inspiration template data (edit copy here)
js/cards.js             renders the project/inspiration cards and reading overlay
js/main.js              nav, scroll progress, sky, deep links, spotlight
js/helix.js             three.js camera-driven helix, score ribbon, scroll mapping, fallback handling
js/audio.js             single looping background track wired to #soundToggle
js/spiral.js            generates the SVG spiral fallback
tools/build_score.py    renders assets/score.pdf pages + writes assets/score.json
assets/score.json       transcribed opening (clef, key, time, measures, notes/rests)
assets/score/           rendered page PNGs (page-01.png ... page-19.png)
debug/score.html        side-by-side preview of the source page and parsed notes
vendor/three/           vendored three.js 0.160.0 (MIT)
js/guestbook.js         Supabase guestbook load + post
assets/fonts/           self-hosted Cormorant Garamond + DM Sans woff2
assets/img/             og-image.png + optimized role/inspiration WebP images
favicon.svg / *.png     site icons
```

## helix tuning

The 3D score lives in `js/helix.js`. The helix (ribbon, notes and cards) is
static in world space; native page scroll moves the camera on an orbiting,
climbing path around the column. Tuning constants are at the top of the file:

| config | what it does |
| --- | --- |
| `RADIUS`, `CARD_PITCH`, `ANGLE_STEP` | column radius, vertical rise and orbit angle per card step |
| `HELIX_TILT_MULTIPLIER`, `CARD_OFFSET`, `FOCAL_ANGLE` | card roll (0 = level), outward offset from the ribbon, starting angle |
| `CAMERA_LOOK_AHEAD`, `IDLE_DRIFT_DEG`, `VISIBLE_RANGE` | camera pitch offset, idle orbit drift, readable card neighbourhood |
| `CONFIG.CARD_W`, `CARD_H`, card width fractions | card plaque size and front-card width on desktop / mobile |
| `MOBILE_PRESET`, `PRESET_BREAKPOINT` | phone framing (`RADIUS 5.6`, `CAMERA_DISTANCE 11`, `FOV 40`, `CARD_PITCH 2.2`, `ANGLE_STEP 15`, `cardWidthFrac 0.87`, `cardMaxWidth 600`) applied when viewport width < 900px, aspect < 0.85, or a coarse-pointer screen is short; re-evaluated on resize/orientation without remounting the canvas |
| `CONFIG.ribbonLoopsPerStep`, `padTurns`, `extraRibbons` | ribbon winding between cards, padding at both ends, woven side ribbons |
| `CONFIG.fov`, `maxDpr`, depth constants | camera framing, device-pixel-ratio cap, depth fade |
| `CONFIG.SCROLL_LENGTH_PER_CARD`, `stepMin`, `stepMax`, `DAMPING`, `SNAP_STRENGTH`, `SNAP_DELAY_MS` | scroll tuning: native per-card scroll distance, camera follow smoothing and optional gentle snap (disabled) |
| `CONFIG.canvasFadeVh`, `entryTwistDeg` | scroll span of the helix fade around About / Message and the camera twist easing into the first project card |

`TOTAL_HEIGHT`, `TOTAL_ORBIT_TURNS` and `TURNS` are derived from the number of
card elements (`#helixCards [data-card]`). Cards are rendered from
`js/content.js` by `js/cards.js` before `js/helix.js` boots. Add `?debug=1` to
show the camera path, helix curve and HUD; `?still=1` disables idle drift.

On compact/touch screens the helix never hijacks scrolling: touch listeners are
passive, `touch-action: pan-y` keeps native vertical swipes driving the camera,
magnetic snap waits until touch momentum ends, the front card is a tap-to-open
preview and the full-screen sheet owns its own scrolling. The render tier is
chosen from viewport size plus `hardwareConcurrency`/`deviceMemory` (and
`saveData`), caps DPR at 1.5-2, keeps the main score ribbon + at most one extra,
lowers geometry segments, disables depth blur, pauses off-screen or on a hidden
tab and drops to the low tier if it stays below ~40fps for two seconds.

The page scroll timeline runs hero -> full-bleed About (`#about`) -> helix
runway -> full-bleed Message (`#contact`). One damped scroll value drives the
section tone (CSS backdrop + WebGL clear/fog), the helix canvas fade, the card
opacity and the camera entry twist, so the hand-offs stay overlapping and
continuous. The full-bleed sections are ordinary flow sections, not pinned or
hijacked, so fallback and reduced motion keep the same order.
Three.js is vendored under `vendor/three/`; if WebGL is unavailable or
`prefers-reduced-motion` is on, the SVG spiral from `js/spiral.js` stays in
place and the page degrades to the single-column layout with the same cards.

## score + audio

### score

`assets/score.pdf` (the scanned solo violin part of Tchaikovsky's Violin
Concerto in D major, Op. 35) is the source. Rebuild the derived files with:

```powershell
python -m pip install pymupdf
python tools/build_score.py             # render pages -> assets/score/page-XX.png + assets/score.json
python tools/build_score.py --no-pages  # rewrite score.json only
python tools/build_score.py --placeholder  # force the clearly marked placeholder motif
```

The PDF is a scan (no text or vector layer), so the opening is a **manual
transcription** stored in `tools/build_score.py`: the 18-bar multi-rest plus
the first bars of the *Moderato assai* theme. Anything not fully verifiable
from the scan carries `"uncertain": true` (and `numberUncertain` on the
measure); nothing is auto-corrected. If `assets/score.pdf` is missing the tool
and the site fall back to a clearly marked placeholder D-major motif with two
sharps. `debug/score.html` shows page 1 beside the parsed staff preview and
the raw JSON.

### audio

The background track is configured in `js/content.js`:

```js
audio: {
  track: 'assets/audio/concertoindmajor.mp3',
  volume: 0.55,
  fadeMs: 1000,
}
```

Put the audio file at that path. `assets/audio/*` is gitignored (the track is
~29 MB) &mdash; host it with the site deploy or host it elsewhere and point
`audio.track` at the URL. Sound is off by default; if a visitor leaves it on,
playback resumes on their first click/tap/keypress on the next visit (never
autoplays). A missing file just leaves the toggle flipping state with no
console errors.

### hero flip, about scramble, floating notes

The hero split-flap name, the one-shot About scramble/decode, and the floating
music-note layers are configured in `js/content.js`:

```js
heroName: {
  first: 'Elena', second: 'Qifei', endOn: 'Elena',
  holdFirstMs: 2000, holdSecondMs: 2500,
  staggerMs: 75, flipMs: 500, replayOnHover: false,
},
aboutScramble: {
  enabled: true, durationMs: 1150, lineStaggerMs: 90, tickMs: 55,
  idleDelayMs: 160, charset: 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&@*+♪♫♩♭♯',
},
musicNotes: {
  enabled: true, count: 10, mobileCount: 5, speed: 1, soundSpeed: 1.35,
  opacityMin: 0.16, opacityMax: 0.38, sizeMin: 14, sizeMax: 28,
  colors: ['#C9B3C3', '#9A7A94', '#F7D5D0'],
},
```

The guestbook slideshow does not autoplay; `AUTOPLAY` and `AUTOPLAY_MS` live at
the top of `js/guestbook.js` if autoplay is ever wanted.

## guestbook setup

The contact section guestbook uses Supabase so messages persist for every visitor.

Run this in the Supabase SQL editor:

```sql
create table public.guestbook_messages (
  id bigint generated by default as identity primary key,
  name text not null check (char_length(name) between 1 and 60),
  message text not null check (char_length(message) between 1 and 280),
  created_at timestamptz not null default now()
);

alter table public.guestbook_messages enable row level security;

create policy "Anyone can read guestbook messages"
  on public.guestbook_messages for select
  to anon
  using (true);

create policy "Anyone can add guestbook messages"
  on public.guestbook_messages for insert
  to anon
  with check (true);
```

Then put the project URL and anon key in `SUPABASE_URL` and
`SUPABASE_ANON_KEY` at the top of `js/guestbook.js`. Use only the anon key in
this browser code; never expose a Supabase service-role key.

## update timeline
+ V1: original ship date (check stardance idr)
+ V1.0.2 09/08/2026 - updated some stuff

## credits
+ Tchaikovsky, Violin Concerto in D major, Op. 35 &mdash; score + soundtrack
+ google - for all the searches
