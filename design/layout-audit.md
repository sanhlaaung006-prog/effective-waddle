# TutorTwin Prism audit

Date: 2026-12-08  
Scope: direct browser inspection of the production build at 1440px desktop, 834px tablet and 390px mobile sizes, plus focused 320–760px orbital-navigation geometry checks. The audit covers the shipped interface and interactions; it is not a review of implementation notes.

## Outcome

The green command-centre treatment has been replaced by **Prism**, a flat pink-led, multicolor workspace. Card and Revision are no longer product surfaces: their pages, navigation entries, route declarations, active state and feature styles are removed. The adaptive `revision` policy mode remains internal to smart review, so removing the extra screen did not remove spaced retrieval from learning.

The mobile navigation defect is fixed. The central orb now remains under the pointer while held, and the destination arc opens above the persistent tab bar instead of landing on its labels. Selection is calculated from the rendered target positions, so the lifted geometry and the sweep gesture agree.

## What was checked

The home, subject catalogue, learning path, focused lesson, quiz, mistakes, exam, analytics, characters, Content Lab, library, settings and tutor routes were inspected at desktop, tablet and mobile sizes. Legacy `/cards` and `/revision` URLs safely resolve through the application catch-all without being linked or shown.

The interaction pass covered pointer hold, touch hold, release-to-navigate, sweep targeting, tap-to-open, keyboard menu operation, command-palette navigation, theme persistence, quiz completion, generated practice, lesson stages, mistake retry, exam submission, library persistence, tutor history, character assets, settings export/reset and offline reloads.

Public reference patterns used for comparison were Linear's calm hierarchy, Notion's predictable sidebar geometry, Duolingo's explicit next step and Raycast's compact command surface. Authenticated production versions of those products were not used; the comparison is about interaction structure, not visual copying.

## Orbital navigation correction

The previous press response translated the orb toward the pointer, which could place its surface over adjacent navigation. That pull transform is gone. The orb now stays anchored, with only a small pressed-scale response.

A second overlap remained in the original arc: at common phone widths, endpoint destinations landed on the mobile tab bar. The destination arc is now lifted by 48px, with its status hint above the arc. Pointer selection uses the actual rendered destination centres rather than an assumed circle around the orb.

| Check at 320, 360, 390, 580 and 760px | Result |
|---|---:|
| Orb-centre movement between rest and held | < 0.75px |
| Destination/tab-link intersections | 0 |
| Destination/hint intersections | 0 |
| Circular destination intersections | 0 |
| Destinations outside the viewport | 0 |
| Direct sweep to every rendered destination | Correct target selected |
| Touch-hold orb movement | None |
| Keyboard open, arrows, Escape and focus return | Pass |

## Prism visual system

- Dark uses violet-charcoal surfaces with pink as the action colour; light uses soft white and deeper equivalents for contrast.
- Pink, purple, blue, cyan, yellow and orange distinguish tools, subjects, progress and companions. Green remains a semantic success colour, not the product identity.
- Surfaces are flat with crisp borders and restrained shadows. There are no decorative gradient declarations in source or production CSS.
- The labelled desktop sidebar, compact top bar, mobile tab bar and orbital More control share one information architecture.
- Inter Variable and JetBrains Mono Variable are self-hosted, so the theme also works offline.
- Motion remains purposeful: route transitions, staged content, tactile controls, lesson-stage movement and character feedback. Reduced-motion preferences are respected.

## Resulting measurements

| Check | Result |
|---|---:|
| Automated tests | 95 passing across 20 files |
| TypeScript and production build | Passing |
| Routes at desktop, tablet and mobile | 16 current routes plus 2 legacy URLs |
| Horizontal overflow defects | 0 |
| JavaScript/page errors in route audit | 0 |
| Computed gradient surfaces | 0 |
| Unlabelled visible controls in accessibility scan | 0 |
| Contrast failures in sampled dark/light routes | 0 |
| Touch targets below 24px | 0 |
| Desktop home scroll height | 1,943px |
| Mobile home scroll height | 3,019px |
| Production CSS | 203.71KB, 37.96KB gzip |

The feature pass also verified that quiz answers update evidence and mistake state, generated sets remain independently verified, exports contain valid JSON, library records survive reloads, offline tutor history persists, lesson completion returns to the path, and settings reset really clears local data. A production service worker controlled the page with the v8 cache; home, Content Lab and previously unvisited deep routes rendered offline, and obsolete cache generations were cleaned on activation.

## Candid rating: 8.5 / 10

| Dimension | Score | Reason |
|---|---:|---|
| Visual hierarchy | 8.7 | One primary next action leads; secondary tools and evidence are quieter. |
| Navigation | 8.8 | Desktop grouping and mobile tabs are conventional; the held-orb overlap is resolved and the radial menu remains an optional accelerator. |
| Colour and identity | 8.7 | Prism is recognisably colourful without gradients or sacrificing semantic colour. Pink is used consistently enough to lead rather than decorate everything equally. |
| Density and rhythm | 8.1 | The home hierarchy is much tighter, though Settings, Analytics and Content Lab remain long on a phone. |
| Consistency | 7.9 | The visible system is coherent, but legacy foundational CSS and overrides are still too large and make maintenance harder than the UI suggests. |
| Responsiveness | 8.6 | No route overflow at the audited sizes; touch targets and mobile controls are usable, with only minor long-page fatigue. |
| Motion and feedback | 8.6 | Route, lesson, answer and menu motion is coherent and reduced-motion aware. |
| Learning focus | 9.0 | The adaptive path, short interactive lessons, independent checks and explainable practice are stronger than the surrounding visual refinements. |
| Accessibility | 8.3 | Labels, keyboard paths, focus treatment and sampled contrast are sound; a full screen-reader and real-device assistive-technology pass is still outstanding. |
| Deployment readiness | 8.5 | Tests, production build, feature flows, manifest, icons, service worker and offline routes pass in Chromium. Cross-browser and physical-device coverage remain limited. |

This is now a credible, cohesive product rather than a set of visual prototypes. It is not a 9+ yet: the CSS layers should be consolidated, long mobile pages need progressive disclosure, and offline precaching, cross-browser behaviour and real assistive-technology use need broader validation. Those are refinement and verification tasks, not hidden blockers in the tested flows.
