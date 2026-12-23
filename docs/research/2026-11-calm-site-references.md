# Calm, light reference sites for Leve's page

Research for [#34](https://github.com/martonpaulo/leve/issues/34), read on 2026-11-29 from each
site's own stylesheet (the values below are copied from the CSS the page served that day). The
goal: a page that feels light and quiet, like the app, adapted through the shared site library
(`site-source/site.json` and Leve's own layer, `site/styles/calm.css`, replaced on 2026-12-23 by `site/styles/site.css`, [#60](https://github.com/martonpaulo/leve/issues/60)).

## References

| Site | What it shows | What Leve took |
| :--- | :--- | :--- |
| [iA Writer](https://ia.net/writer) | A writing app whose page is almost all text on a near-white page (`--day-page: #f9f9f9`). The display headline is capped at `clamp(34.2px, 23.836px + 3.239vw, 57px)`, with headline weights of 500 and bold. | A capped headline size: `--text-3xl` now ends at 4.25rem (68 px), not 6.5rem. |
| [Oak](https://www.oakmeditation.com/) | A meditation app on a warm off-white page (`--background: #f7f5ef`). Its headline is large but set at `font-weight: 400`, so size alone carries it. | A lighter headline weight: `--weight-display` 600 instead of 700, and less negative tracking. |
| [Things](https://culturedcode.com/things/) | A to-do app on a white page (`background-color: #fff`), with a plain `h1` at `2em` and weight 700, and soft product imagery. | Few, soft shadows: `--shadow` and the button shadows now suggest a surface without lifting it. |

## Leve's own colors

- **App icon:** `Support/AppIcon.icon/icon.json`, fill `extended-srgb:0.54,0.84,0.86` (`#8ad6db`); since 2026-12-23, solid `#0b6f7a`.
- **Blocker background:** `Sources/Leve/Blocker/FullScreenOverlay.swift`, `OverlayBackdrop`: a radial
  glow of the calendar's color at 32%, then 8%, then clear.
- **Page background:** the icon's color at the blocker's 8% stop, over white: `#f6fcfc`
  (`site-source/site.json`, `theme.background.light`).
- **Accent:** `#0b6f7a` stays. Its hue (186°) is the icon's (184°) darkened for contrast: 5.67:1 on
  the new page background, and white text on it 5.88:1. Its hover, `#074b53`, is the same hue
  darker (9.46:1 on the page, 1.67:1 against the accent), so a hover is visible; the old hover,
  `#086a75`, differed from the accent by only 1.07:1.
- **Icon glow:** the hero icon's drop shadow takes the icon's own color instead of the library's blue.

## Calm review

| Element | Before | After | Why |
| :--- | :--- | :--- | :--- |
| Hero headline size | up to 6.5rem | up to 4.25rem | A shouting headline fights a calm product (iA Writer). |
| Section headline size | up to 4rem | up to 3rem | The same, one step down. |
| Headline weight, tracking and leading | 700, -0.03em, 1.08 | 600, -0.015em, 1.12 | Lighter type reads quieter (Oak). |
| Page background | neutral grey `#f5f5f7` | icon wash `#f6fcfc` | The app's own color, as asked. |
| Shadows | 0 24px 80px at 12%; buttons at 28% and feature tiles at 35% of the accent | 0 16px 48px at 6%; buttons and feature tiles at 16% | Soft surfaces (Things). |
| Scroll-in motion | 0.7 s, 2rem rise | 0.9 s, 1rem rise | Slower and shorter; other motion (the keycaps) keeps its timing, and Reduce Motion still removes it. |

Not changed: the copy (no line fought the tone), the card gradients (already soft, tinted by the
accent), and the layout.

## What was not established

- How each reference page looks in motion; only static CSS values were read.
- Values set by scripts at run time on these sites are not included.
