# personal site!!

this is an updated version of a website that's all about me!

## features
+ single-page layout with a Twilight palette (night, mauve, lilac, blush, coral)
+ custom css, self-hosted fonts, and a scroll-driven twilight sky
+ a sticky minimal nav that tracks the section you're reading
+ a three.js twilight helix ("the twilight score"): five staff lines coiled around a soft glowing column, notes and a treble clef that rotate and climb with scroll, depth-faded front/back, with an optional soft Web Audio tone (muted by default). prefers-reduced-motion, missing WebGL or a failed library load keep the hand-coded SVG staff spiral fallback
+ an ASCII-art intro preloader once per session that types line by line with a `[####------]` progress bar, waits for load/fonts, and fades into the hero (click, any key, or `?skipintro` skips it; reduced-motion gets a short static version)
+ light/dark mode toggle (dark by default, remembered in localStorage)
+ about section with a community-roles carousel
+ interactive project accordion and devlog notebook with reading dialog
+ guestbook notes and a message form
+ optimized for different screens, with lazy-loaded WebP images and a no-javascript fallback
+ previous pages (`about.html`, `projects.html`, `blog.html`, `inspo.html`) redirect to their section on the home page

## future features
+ more graphics + actual project demos (they live on their own sites for now)

## preview locally

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000`, `http://localhost:8000/#about`, `http://localhost:8000/#projects`, `http://localhost:8000/#devlog`, `http://localhost:8000/#inspiration`, or `http://localhost:8000/#contact`.

The ASCII intro plays once per browser session. Add `?skipintro` to the URL to skip it for a visit, or click / press any key while it is on screen.

## structure

```
index.html              the single page (all sections + original copy)
css/theme.css           tokens, @font-face, base styles, twilight sky
css/site.css            layout, header/nav, sections, carousel, notebook, guestbook
css/spiral.css          sticky spiral stage + generated staff artwork styles
css/helix.css           3d helix canvas state + mouse-follow spotlight
css/preloader.css       first-visit ASCII intro overlay
js/preloader.js         ASCII typing + progress bar intro, skip + reduced motion
js/main.js              nav, theme toggle, scroll progress, sky, roles carousel, spotlight
js/helix.js             three.js helix scene, scroll mapping, fallback handling
js/spiral.js            generates the SVG spiral fallback, sound toggle
vendor/three/           vendored three.js 0.160.0 (MIT)
vendor/gsap/            vendored GSAP + ScrollTrigger 3.15.1 (standard license)
js/projects.js          one-open-at-a-time project accordion
js/devlog.js            notebook pagination, cover, reading dialog
js/guestbook.js         Supabase guestbook load + post
assets/fonts/           self-hosted Cormorant Garamond + DM Sans woff2
assets/img/             og-image.png + optimized role/inspiration WebP images
favicon.svg / *.png     site icons
```

## helix tuning

The 3D score lives in `js/helix.js`; every visual and scroll constant is in the
`CONFIG` object at the top of that file. The tuning-relevant values:

| config | what it does |
| --- | --- |
| `radius`, `pitch`, `turns` | column radius, vertical rise per turn, and how many times the staff wraps the column |
| `staffLines`, `staffSpacing`, `tubeRadius` | the five-line staff geometry and line thickness |
| `notes` | note/clef list (`t` along the coil, `line` on the staff, `kind`, `size`) |
| `startRotation`, `rotationTurns`, `damping` | scroll-to-rotation mapping and follow smoothing |
| `fitWidth`, `fitHeight`, `fov` | camera framing so the coil fits any stage aspect ratio |
| `maxDpr` | device-pixel-ratio cap (2) |

Scroll mapping: scroll progress `0 → 1` across the whole page maps linearly to
`startRotation → startRotation + rotationTurns × 2π` rad around the Y axis
(1.5 extra turns by default) and moves the rotor vertically from the base of the
coil to its top. GSAP ScrollTrigger supplies the progress; a frame-rate
independent exponential ease (`damping`) smooths the follow, and rendering
stops once settled, off-screen (IntersectionObserver) or hidden. On hardware
WebGL the whole canvas is DPR-capped at 2. Three.js is ES-module imported and
GSAP/ScrollTrigger are loaded only after DOM ready, so none of them block the
preloader; `.helix-pending` holds the intro until the first WebGL frame draws.
Until then, or if WebGL is unavailable / `prefers-reduced-motion` is on, the SVG
spiral from `js/spiral.js` stays in place and the page degrades to the existing
single-column layout. Libraries are vendored under `vendor/` (see
`vendor/README.md` for versions and licenses).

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
+ google - for all the searches
