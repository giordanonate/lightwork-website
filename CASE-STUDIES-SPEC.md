# Case studies: build spec

Structural map for the case study section. Copy lives in the Figma file
(`Light Work` → page `Website`) and is already in the site build; this
document says where each piece goes, not what it says.

Figma source frames:

| Slug | Figma frame | Node |
|---|---|---|
| `metaplex` | Case Study — Machine Readable | `1532:2` |
| `liberate` | Case Study — Hand Off | `1532:66` |
| `magic-eden` | Case Study — World Building | `1532:130` |
| `the-mossy-kingdom` | Case Study — Six Months | `1532:194` |

Index frames: `Case Studies — Index` `1358:2`, `Case Studies — Stacked` `1541:2`.

House rules that apply to every string on these pages: no em dashes. Third
person (`light work`, `the studio`) everywhere except the about page. Lower
case body copy, title case only on the case study titles.

---

## 1. Routes

```
/case-studies                      index, four slides
/case-studies/metaplex
/case-studies/liberate
/case-studies/magic-eden
/case-studies/the-mossy-kingdom
```

Reference implementation of the index is `case-studies.html` in this folder.
It is a working page, not a mockup: real R2 media, real logos, the real
scrim. Match it rather than rebuilding from the Figma screenshot.

---

## 2. Data shape

One record per case study. Every field maps to a numbered text node in the
Figma template, listed so Claude Code can line them up against the frame.

```js
{
  slug:        "metaplex",
  index:       "01",                  // node 1, rendered "case study / 01"
  title:       "Machine Readable",    // node 2, Bright
  intro:       "...",                 // node 3, one paragraph
  hero: {
    poster:    "<r2>/Hero/Metaplex/Metaplex-Poster.jpg",
    video:     "<r2>/Hero/Metaplex/Metaplex-Hero-web.mp4",
    caption:   "..."                  // node 5
  },
  shipped:     ["...", "...", "...", "..."],   // nodes 8,10,12,14 (4 items)
  bestFor:     "...",                 // node 16
  tiles:       ["...", "...", "..."], // nodes 17,18,19, three supporting visuals
  // Figures are verified claims, not copy to improve on. Take all three
  // verbatim from the frame. Do not substitute, reword or recount them.
  figures: [                          // nodes 21-26, three pairs
    { value: "1.44M",    caption: "views across six launch films, feb–sep 2026" },
    { value: "23 pages", caption: "brand system, trained on by their team and agents" },
    { value: "2",        caption: "international conferences, 20,000 attendees" }
  ],
  next: { slug: "liberate", title: "hand off" }   // nodes 28, circular: 04 → 01
}
```

Node `7/9/11/13` are em dash separators in the Figma frame only. Do not ship
them as characters; they are a list marker. Use a real `<ul>`.

---

## 3. Case study page anatomy

Order top to bottom, matching the template frame:

1. **Back link** — `← all case studies`, mono 11px, to `/case-studies`
2. **Eyebrow** — `case study / NN`
3. **Title** — Bright, the display size used on the hero
4. **Intro** — one paragraph, max width ~720px
5. **Hero media** — full-bleed video, poster frame, click to play. Caption sits
   directly beneath in mono, muted.
6. **what shipped** — two column band. 240px label column at x=64, 1000px
   content column at x=376, 72px gap, 64px side padding, 140px top/bottom.
   Four list items.
7. **what happened** — the figures strip. Three value/caption pairs on one row,
   same two-column band geometry, 0 top padding so it reads as a continuation
   of the band above it.
8. **best for** — same band, one paragraph.
9. **Three tiles** — supporting visuals, equal thirds.
10. **next case study** — title plus `read →`, links circularly.

The figures strip is the part that answers the question the site currently
fails: these numbers must exist as HTML body text, never baked into an image.
An evaluator reading the page without rendering it has to be able to find
`1.44M`, `#1`, `48 pages`, `6 months`.

---

## 4. Index page: the four slides

Full working version in `case-studies.html`. The essentials:

- Each slide is an `<a>` at `height: 50vh; min-height: 360px`, full bleed.
- Stack order inside: poster `<img>` (z 0) → `<video>` (z 1) → scrim (z 2) →
  copy and rule (z 3).
- Video is `muted loop playsinline preload="none"` with the poster as its
  `poster` attribute. An `IntersectionObserver` at threshold 0.3 plays the
  slide in view and pauses the rest. Same behaviour as the homepage deck.
- Copy block sits at `left: 48px; bottom: 40px`: client logo, then title in
  Bright, then one sentence in mono at `max-width: 600px`.
- Bottom rule: client name only, mono 10px, `.2em` tracking, at 42% white.
  No counter and no header meta line. The index carries no chrome beyond the
  `light / work` lockup.

### Scrim

The homepage hero scrim is tuned for a full-height panel and clears at 62%.
At 50vh that leaves the copy sitting on bright frames, which is exactly what
goes wrong on the Liberate and Metaplex heroes. Use this instead:

```css
background-image: linear-gradient(to top,
  rgba(24,24,24,.95) 0%,
  rgba(24,24,24,.88) 20%,
  rgba(24,24,24,.6)  42%,
  rgba(24,24,24,.2)  66%,
  rgba(24,24,24,0)   88%);
```

### Client logos

Served from R2 as SVG. Liberate's file is black-filled, so every logo gets
`filter: brightness(0) invert(1)` to normalize to white. Set a fixed height
rather than a width: the viewBoxes carry different padding, so matching on
width makes Magic Eden read half-size next to Metaplex.

```
wordmarks (metaplex, liberate, magic-eden)   height: 20px
the mossy kingdom (stacked badge)            height: 42px
```

---

## 5. Assets

All on `https://pub-456f19304a5c430d8c184ecc68198a3c.r2.dev`.

| Slug | Poster | Video | Logo |
|---|---|---|---|
| metaplex | `/Hero/Metaplex/Metaplex-Poster.jpg` | `/Hero/Metaplex/Metaplex-Hero-web.mp4` | `/logos/metaplex.svg` |
| liberate | `/Hero/Liberate/Liberate-Poster.png` | `/Hero/Liberate/Liberate-Hero.mp4` | `/logos/liberate.svg` |
| magic-eden | `/Hero/Magic%20Eden/Hero-Poster.jpg` | `/Hero/Magic%20Eden/Magic-Eden-Runes-Launch-web.mp4` | `/logos/magic-eden.svg` |
| the-mossy-kingdom | `/Hero/Mossy-Kingdom/MK-Poster.png` | `/Hero/Mossy-Kingdom/MK-Hero.mp4` | `/logos/the-mossy-kingdom.svg` |

Note the `%20` in the Magic Eden paths. The bucket has no CORS headers, so
`fetch()` against these fails; `<img>` and `<video>` load fine. Anything that
needs the SVG markup itself has to read from `Website/Logos/` on disk.

Type: Bright (`/bright_ds_otf.otf`, already served) for titles, Roboto Mono
300/400/500 for everything else.

---

## 6. Still open

- Index intro line currently reads `eight projects, eight different proofs`
  (node `1358:31`). It should say four while only four case studies exist.
- Liberate's `300+` icon count is a conservative estimate. Exact counts come
  from the group labels in their Figma file.
- The Metaplex Breakpoint booth has no citable source yet.
- Mossy Kingdom's sprout character and Magic Eden's Emmy resemble each other
  closely enough to be worth resolving before both pages are public.

---

## 7. Done means

- All four routes render, and the index links to all four.
- Every figure is selectable text in the DOM.
- `curl -s <url> | grep -c '1.44M'` returns 1 or more for the Metaplex page.
  Same test for `#1`, `48 pages`, `6 months` on their pages.
- No em dash anywhere in the shipped copy.
- Slides hold up on a 360px viewport: side padding drops to 24px, slide
  height goes to 56vh.
