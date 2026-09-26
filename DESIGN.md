# Design — Colors, Typography, Theme

These are the actual tokens pulled from the existing frontend's
`src/index.css` and component files — not a new design invented for this
document. The point is documenting what already exists so it stays
consistent as more pages get wired to real data, not redesigning it.

## Typography
| Use | Font | Weight range |
|---|---|---|
| Body text | Inter | 400-800 |
| Headings (h1-h6) | Plus Jakarta Sans | 800 (defined in base styles) |

Both loaded via Google Fonts in `index.css`. Line height for body copy is
1.6; headings use 1.15.

## Color palette (as actually used, by frequency in the existing CSS)

### Primary
| Color | Hex | Usage |
|---|---|---|
| Indigo (primary brand) | `#4f46e5` | Logo mark, primary buttons/links, focus accents — most-used color in the UI |
| Indigo (hover/active) | `#4338ca` | Darker state for primary elements |

### Neutrals (text & backgrounds)
| Color | Hex | Usage |
|---|---|---|
| White | `#ffffff` | Base background |
| Slate 900 | `#0f172a` | Primary body text |
| Slate 800 | `#1e293b` | Secondary dark text |
| Slate 700 | `#334155` | Tertiary text |
| Slate 600 | `#475569` | Muted text |
| Slate 500 | `#64748b` | Secondary/muted text, nav links |
| Slate 400 | `#94a3b8` | Placeholder/disabled text |
| Slate 200 | `#e2e8f0` | Borders, dividers |
| Slate 100 | `#f1f5f9` | Light section backgrounds |
| Slate 50 | `#f8fafc` | Subtle background tint |
| Border light | `#eef2f7` | Navbar border, card borders |

### Accent (light indigo backgrounds)
| Color | Hex | Usage |
|---|---|---|
| Indigo 50-ish | `#e0e7ff`, `#eef2ff`, `#e1e7ff`, `#f5f6ff` | Badge/tag backgrounds, subtle highlight panels |
| Indigo 200-ish | `#c7d2fe` | Badge borders |

### Status (used via Tailwind utility classes, not custom hex)
| Status | Classes |
|---|---|
| Success / positive (e.g. "offer" status) | `text-green-600`, `bg-green-50` (custom hex `#10b981` also appears once) |
| Info / neutral (e.g. "applied" status) | `text-blue-600`, `bg-blue-50`, `border-blue-200` |
| Slate/neutral badges | `bg-slate-50`, `bg-slate-100`, `border-slate-200` |

**Open item, flag when Phase 5 wires `Application.status` to the UI**:
the existing components don't yet show a clear color mapping for every
status value in the schema (`applied / in review / rejected / offer`).
Decide and document the missing two (`in review`, `rejected`) here when
that phase touches status badges — don't invent colors ad hoc in JSX.

## Component visual patterns already established
- **Cards**: white background, `border-slate-200`, rounded corners,
  subtle shadow — consistent across `JobCard.jsx` and `StatCard.jsx`.
- **Navbar**: sticky, translucent white (`rgba(255,255,255,0.94)`) with
  backdrop blur, bottom border in `#eef2f7`.
- **Logo mark**: indigo (`#4f46e5`) square with rounded corners, white
  text, subtle drop shadow tinted indigo.
- **Primary buttons**: indigo background, white text.
- **Links/nav items**: slate-500 default, indigo on hover.

## Rule for future phases
Phase 5 (UI integration) and any later polish phase should reuse these
tokens and patterns, not introduce new colors or fonts. If a genuinely
new UI element is needed (e.g. a new status badge color), add it to this
document in the same phase that introduces it — this file should always
reflect what's actually in the codebase, the same discipline as
`TECHNICAL_DESIGN.md`'s scoring section.
