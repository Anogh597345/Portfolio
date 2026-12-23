# The Universe of Arunoday

A cinematic, scroll-driven 3D portfolio for Arunoday Banerjee, a Computer
Science engineer and AI / software developer based in Kolkata. The journey
moves from the multiverse to a Milky Way, a solar system of projects, Earth,
India and Kolkata, a skill galaxy, and a final identity and contact screen.

The 3D worlds are part of the story, not a backdrop: scrolling moves one
continuous camera through all eight stations.

## Journey

| # | Station | World | Content |
| --- | --- | --- | --- |
| 01 | Multiverse | Seamless 3D-noise accretion rift portals, drifting 3D nebula, seamless NASA deep-space loop and glowing bokeh orbs | Title and tagline |
| 02 | Milky Way | Volumetric spiral galaxy with gas filaments, dark dust lanes and dense star dust | About, degree and focus areas |
| 03 | Solar System | PBR Sun with corona, moons, backlit dust ring on RAYA and four clickable planets | Project index and dossiers |
| 04 | Earth | Earth with two cloud shells, golden India night lights, Rayleigh edge and flare constellation | Awards and credentials |
| 05 | India | Zoom to India with glowing route arcs | Kolkata → Chandigarh → Pune → Delhi-NCR |
| 06 | Kolkata | Close view of Kolkata with a beacon | Roots, languages, school, local time |
| 07 | Skill Galaxy | Seven selectable star-nursery clusters | AI/ML, backend, frontend, cloud, databases, hardware, languages |
| 08 | Homecoming | Dimmed Earth behind a dark vignette and the name | Identity, contact links, return to start |

All facts come from `src/content.ts`. RAYA is marked Active Development; its
dossier separates **Implemented** items from **In progress** items.

## Interactions

- The loader fills, then waits at an entry gate and never dismisses itself.
  **Enter the Universe** unlocks Web Audio, fades in the D-minor soundscape over
  2 seconds and launches a camera dive into the Multiverse. **Skip intro**
  enters quietly with sound off; the header sound button turns it on later.
- Lenis smooth scroll drives the damped camera; the header navigation, mobile
  dock and station rail move directly to any station.
- Project planets highlight on hover, fade in a label and open a dossier panel
  on click (or via the list rows). Award rows and constellation stars open an
  achievement panel; stars and skill clusters also highlight on hover. Arrow
  keys move between items and Escape closes a panel.
- The skill galaxy supports selection from the 3D clusters, the inline chips
  and the labelled buttons. Other projects expand in place.
- Ambient sound is generated in the browser with Web Audio. It includes a
  D-minor pad, sub-bass drone, arpeggio swells, reverb, scroll whooshes and sub
  drops. The header button mutes it and saves the choice.
- Narration: `public/audio/first-contact.mp3` (served at
  `/audio/first-contact.mp3`) is set as `VOICEOVER_AUDIO_URL` in
  `src/lib/audio.ts`. It auto-plays after **Enter the Universe**; the music
  ducks to 30% while it plays and returns when the track ends. Replace that
  file (or change the variable) to use another MP3.
- `prefers-reduced-motion` shortens transitions and loader expansion, and
  turns off the custom cursor and ambient 3D motion.
- If WebGL fails, an error boundary shows a CSS star field and the full
  written journey stays usable.
- Narrow screens keep the world above a bottom content sheet, with no
  horizontal overflow at 390 px.

## Stack

React 19, Vite 8, Tailwind CSS v4, Three.js, `@react-three/fiber`,
`@react-three/drei`, `@react-three/postprocessing` + `postprocessing`, Lenis,
Motion, Lucide and local Fontsource fonts (Syne for headings, Inter for body,
JetBrains Mono for metadata). The Worker uses Hono.

The 3D layer uses a half-float `EffectComposer` with 4× multisampling, ACES
filmic tone mapping, HDR bloom (threshold 0.85) and a light vignette on
desktop. Low-power and touch devices use a lighter pipeline: fewer shader
octaves, lower geometry detail, no video layer and no MSAA composer. Worlds
are drawn only inside their own scroll range, so they do not appear in other
stations.

All floating particles use `src/three/Orbs.tsx`: circular points with a
`smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5))` falloff, so there are no
square sprites. Planets and moons use PBR materials built from procedural
colour, normal and roughness maps. The Sun and Earth use custom shaders with
crisp terminators, atmospheric Fresnel rims and limb darkening.

The Multiverse station layers a caption-free seamless 12 s deep-space loop
(`public/video/deep-space-loop.webm`, 1.9 MB, with a 2.7 MB MP4 fallback) over
the canvas at low opacity with `mix-blend-mode: screen`. It is cut from the
public-domain NASA / STScI Cosmic Reef flyby with a crossfade so the loop has
no jump and no on-screen text. It is skipped on low-power or reduced-motion
devices.

The backdrop starfield and nebula drift, swirl and shift with pointer
parallax in the same direction as the hero portals. Each act uses the same
seamless 3D simplex fbm shader family (`src/three/glsl.ts`), dark filmic
grading with warm-gold and ice-blue accents, and circular bokeh particles.

## Where things live

- **Content**: `src/content.ts` holds profile text, projects, achievements,
  credentials, skills, education and contact links.
- **Styles**: `src/styles.css` holds the visual system, responsive rules,
  panels, loader, cursor and fallback.
- **App shell**: `src/App.tsx` handles boot state, station tracking, scroll
  locks, selected panels and sound. `src/components/` holds the loader,
  cursor, navigation, panels, scene error boundary and the eight station
  sections.
- **3D layer**: `src/three/Scene.tsx` loads the Canvas lazily. `poses.ts` holds
  the camera path for each station. Each world has its own file:
  `Multiverse.tsx`, `Galaxy.tsx`, `SolarSystem.tsx`, `EarthScene.tsx` and
  `SkillGalaxy.tsx`; `Backdrop.tsx`, `textures.ts` and `globeLines.ts` hold
  shared stars, procedural textures and Earth line geometry.
- **Assets**: `public/textures/earth-day.jpg` and `earth-night.jpg` are the only
  downloaded textures. `public/data/india.json` and `west-bengal.json` hold
  outline geometry. `public/audio/first-contact.mp3` holds the narration (the
  single copy; the project root duplicate was removed).
  `public/video/deep-space-loop.webm` and `deep-space-loop.mp4` hold the
  seamless NASA backdrop loop. Everything else in 3D is procedural.
- **Sound**: `src/lib/audio.ts` builds the procedural sound bed, the entry
  gate unlock and the narration ducking hook.
- **Worker**: `src/worker/index.ts` serves `/api/health` and passes every other
  request to the static assets binding.

## Develop

```sh
bun install
bun run dev        # http://127.0.0.1:5360
bun run typecheck
bun run build
```

The Cloudflare Vite plugin runs only for `vite build`, so local development
uses a plain Vite server. The build writes the client to `dist/client` and
the Worker to `dist/universe_of_arunoday/index.js`. `deploy.json` points at
both.

## Hosting

### Vercel (static `dist/client`)

`vercel.json` sets the build command to `bun run build` and the output folder
to `dist/client`. Import the repository in Vercel, or run `vercel` from the
project root, and the site deploys with no other settings. Long-lived cache
headers are set for hashed assets, audio and textures.

### Cloudflare Workers

`wrangler.jsonc` names the Worker `universe-of-arunoday` and binds static
assets as `ASSETS`. The only server route is:

| Route | Returns |
| --- | --- |
| `GET /api/health` | `{ "ok": true }` |

Unknown `/api/*` paths return a JSON 404. The portfolio has no forms, database
or server-side visitor data.
