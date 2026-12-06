# Pulse Phase 2: the Graphite look

Status: approved mockups (canvas "Pulse Phase 2 — look directions", row B · Graphite), design for review.
Follows: `2026-12-05-strength-design.md` (Phase 1, shipped on `ios-helio`).

## 1. Intent

The owner wants Pulse to feel fresh and premium, in the spirit of modern health apps, without copying any of them.
Of three directions (Daylight, Graphite, Bloom) the owner picked **Graphite**: matte dark surfaces, one warm orange
accent, bold numbers, data first. The owner approved seven Graphite screens: Home, Muscle load, Gym day, Progress,
Exercise history, Strain with a gym day, and the Gym Coach setting.

Phase 2 also closes the one Phase 1 finding parked for it: gym days show on Home's My Day and on the Strain screen,
not only on Activities.

## 2. Goals, non-goals, anti-goals

Goals
- Every screen takes the Graphite look through the shared tokens, fonts and kit, not screen by screen.
- Home's top changes to the approved layout: a Recovery hero card, then Strain and Sleep side by side.
- The Training card, Muscle load, Gym day, Progress, Exercise and Gym Coach screens match their mockups.
- Gym Coach days appear in Home › My Day and in Strain › Activities, joined to the Helio workout as on Activities.

Non-goals
- No change to data, scoring, sync, the Store or any view-model value. A screen that needs a new view-model field
  says so; nothing is computed in a component.
- No new screens or features beyond the gym-day merge.
- Directions A (Daylight) and C (Bloom) are dropped.

Anti-goals (a failure even if it works)
- Anything that copies another app's screens, logo, name, icons or exact layout. The old reference-app glass look
  and its spec citations do not carry over as a target.
- A fabricated number to fill a card: honest states (`{ value, reason }`) stay exactly as they are.
- Colours that differ by hue alone: fresh, recovering and loaded also differ in lightness.

## 3. Constraints

- Expo SDK 57, React Native 0.86, NativeWind; tokens live in `global.css` (`:root` light, `.dark:root` dark) and are
  mirrored in `src/ui/palette.ts` (`LIGHT`, `DARK`, `BLACK`; `palette.test.ts` keeps them equal); `tailwind.config.js`
  reads the colour names from `global.css`. Fonts are loaded in `app/_layout.tsx` and mapped in `src/ui/fontClasses.ts`
  (`FACES`) and `tailwind.config.js` (`fontFamily`).
- All AGENTS.md rules hold (i18n for copy, honest states, only `src/data` touches SQLite, no native edits).
- iOS is the target device; Android must still build and look right.
- `docs/design/spec.md` is the design contract: it is rewritten to v3 (Graphite) first, then the code follows.

## 4. Approaches considered

1. **Token-first restyle (picked).** Change the palette, fonts and the glass material in the shared layer, so every
   screen moves at once; then fix the few layouts the mockups change (Home top, Training card) and add the gym merge.
   Smallest diff, consistent everywhere, easy to tune later.
2. Screen-by-screen rewrite to the mockups. Most faithful per screen, but touches every file, drifts between
   screens and risks breaking honest states.
3. A parallel "v2" kit beside the old one, switched by a flag. Reversible, but doubles the UI code for a one-owner app.

## 5. The design

### 5.1 Colour (dark, the default)

Approved mockup values become the dark tokens. The token names stay; their values change:

| Role | Token(s) | Value |
|---|---|---|
| Page ground | `background`, `background-top`, `background-mid` | `#121416` (flat: no gradient) |
| Card | `card`, `card-top`, `popover`, `popover-top` | `#1C1F22` |
| Hairline | `border` | `#2C3035` |
| Text | `foreground`, `card-foreground` | `#F2F2EF` |
| Secondary text | `foreground-secondary`, `muted-foreground` | `#A3A9AE` |
| Accent (primary action, selected tab, current bar) | new `accent-orange` (+ `on-accent` `#1A0E05`) | `#FF8A3D` |
| Strain | `strain` / `strain-text` | `#5AA9FF` |
| Sleep | `sleep` | `#B49CFF` |
| Recovery high / mid / low | `recovery-green` / `recovery-yellow` / `recovery-red` | `#4FD1A5` / `#F2C14E` / `#FF6B4A` |
| Muscle fresh / recovering / loaded | new `fresh` / `recovering` / `loaded` | `#5CC8D6` / `#F2C14E` / `#FF6B4A` |
| Dial and bar track | `dial-track` | `#2C3035` |

Every other dark token is re-derived to sit in this palette (same lightness role as today, Graphite hues), and every
text/background pair meets 4.5:1. The Phase 1 freshness colours (`optimal` / `warning` / `recovery-red`) move to the
new `fresh` / `recovering` / `loaded` tokens.

**Light theme:** kept, as "Graphite light": ground `#F3F4F5`, cards `#FFFFFF`, text `#121416`, the same orange accent
darkened to pass contrast as text (`#C2560F`), score colours darkened to pass on white. **AMOLED black:** kept: ground
`#000000`, cards `#0E1012`. **Default theme becomes dark** (Graphite is a dark design); system, light and black stay
in Settings.

### 5.2 Type

- Text: **Inter** 400/500/600/700 (`@expo-google-fonts/inter`), replacing Figtree.
- Numbers and headings that are numbers or short titles: **Space Grotesk** 500/600/700
  (`@expo-google-fonts/space-grotesk`), replacing Barlow as the `numeric` family.
- The type scale and the `font-sans` / `font-numeric` class API stay; only `FACES`, `fontFamily` and the loaded fonts
  change. Figtree and Barlow are removed from `package.json`.

### 5.3 Materials and shape

- **No glass.** The tab bar, the round action and every former glass surface become a solid `card` surface with a
  1 px `border` hairline and no blur, gradient fill or lit edge. `src/ui/Glass.tsx` keeps its name and props (callers
  don't change) and draws the solid surface; `expo-blur` is removed if nothing else uses it.
- Page backgrounds are flat (`background`); the Health hub's teal glow and the insight/banner/outlook gradients become
  flat tinted cards.
- Radii stay: cards 16, buttons and fields 12, chips full. Shadows on cards are removed (hairlines do the separation).
- Rings stay thin (8–10 px) with round caps; bars are 6 px with 3 px radius.

### 5.4 Layout changes

- **Home top (dials).** The three-dial row becomes the approved layout: a Recovery hero card (large ring, the band
  word "Good to go" / "Take it easier" / "Rest", and one line from the Recovery view model such as HRV and resting HR
  against normal), then Strain and Sleep as two half-width cards with a value and a 6 px bar. Every value keeps its
  honest state: a null value shows the reason exactly as the dial does today. The collapsing header's mini rings stay.
- **Training card** matches the mockup: title row with the verdict pill (orange for ready), one sentence, the three
  group chips with freshness dots, "See muscle load →".
- **Strength screens** (Muscle load, Gym day, Progress, Exercise, Gym Coach setting) match their mockups; they are
  mostly token-driven already, so changes are spacing, the stat grid on Gym day, the orange current-week bar and line
  on Progress/Exercise, and the "New best" pill in the accent.

### 5.5 Gym days on Home and Strain

`mergeGym` (src/queries/strength.ts) already joins a gym day to its longest Helio strength workout for Activities.
The same merge is applied to the activity lists of Home › My Day (`getHome`) and Strain (`getStrain`): a joined
workout row carries `gym` and its title becomes the gym title ("Push · 8 exercises · 5.6 t"); a gym day without a
Helio workout appears as a row with no time and no strain. Tapping a row with `gym` opens the Gym day. Strain's row
shows the line "From Gym Coach · see sets". Strain's numbers do not change (the Helio workout carries the strain).

### 5.6 Docs

- `docs/design/spec.md` → v3 "Graphite": this section's tokens, type, materials and the changed layouts; the
  reference-app citations are dropped.
- AGENTS.md UI rule: "The look is Graphite (docs/design/spec.md v3)" replaces "the look of the pulse PWA".

## 6. Left to the builder

- Exact values of the re-derived secondary tokens (charts, stages, stress, insight tints), within §5.1's palette and
  the contrast rule.
- Whether a few kit components need a variant to match a mockup (prefer props on existing kit parts).
- Order of the work, provided the spec doc changes before the code.

## 7. Done when

- `pnpm typecheck && pnpm lint && pnpm test` and both bundle checks pass; `palette.test.ts` and `fontClasses.test.ts`
  updated to the new values.
- Tests cover the gym merge on Home and Strain (joined row carries `gym`; gym-only day appears without time; strain
  totals unchanged).
- The owner checks on the phone: dark, light and black themes; Home top; Training card; one strength screen; Strain
  with a gym day.
