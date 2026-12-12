# Design System Master — Tour Janet

> **Direction**: Fresh Coastal Travel（方案 4 · 现代活力旅行风）  
> **Brand Positioning**: Personal private tour guide & travel journal in **Guangzhou** (`Tour Janet`)  
> **Stack**: Next.js 16 + React 19 + Tailwind CSS v4 + TypeScript + `lucide-react`  
> **Scope**: Public showcase site (`/`、`/tours`、`/tours/[id]`、`/blog`、`/blog/[id]`、`/reviews`、`/about`、`/contact`) **and** the `/admin` management studio (`/admin/login`、`/admin`、`/admin/tours`、`/admin/blog`、`/admin/carousels`、`/admin/reviews`、`/admin/contacts`、`/admin/settings`) now share this unified Fresh Coastal Travel design system (colors, typography, borders, shadows, and entrance/interaction animations).

---

## 1. Color Tokens (Fresh Coastal Light Palette)

| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Primary Canvas | `--background` | `#FFFFFF` | Clean, bright primary background |
| Alternate Section | `--surface-alt` | `#F2F8F7` | Soft seafoam-mist alternating bands |
| Card Surface | `--surface` | `#FFFFFF` | Airy cards, modals, info panels |
| Soft Tinted Surface | `--surface-strong` | `#EDF6F5` | Subtle chips, calendar background, soft callouts |
| Primary Ink | `--foreground` | `#0F172A` | Crisp slate headings and primary text (`>16:1`) |
| Secondary Ink | `--muted` | `#475569` | Descriptions, metadata, captions (`>7.5:1`) |
| Brand Teal | `--brand` | `#0D9488` | Brand mark, active nav, category accents, highlights |
| Brand Teal Dark | `--brand-hover` | `#0F766E` | Hover accents, badge text (`>5.4:1` on white) |
| Brand Soft Tint | `--brand-soft` | `#F0FDFA` | Active nav pill, open calendar cells, soft tags |
| Primary CTA Orange | `--cta` | `#EA580C` | Primary conversion CTAs (Explore / Book / Plan a Tour) |
| CTA Hover | `--cta-hover` | `#C2410C` | Hover & pressed state for primary CTAs |
| Warm Amber | `--accent` | `#F59E0B` | Review star ratings |
| Crisp Border | `--border` | `#E2ECEB` | Card borders, section hairlines, inputs |
| Strong Border | `--border-strong` | `#C6D8D6` | Hover borders, input borders |
| Destructive / Notice | `--danger` | `#DC2626` | Cancellation policy / minimum notice / form errors |
| Deep Coastal Dark | `--footer-bg` | `#0F2424` | Footer, closing CTA dark banner & `/admin` sidebar (`#0B1B1B -> #122D2D`) |

---

## 2. Typography (`next/font/google` Self-Hosted Variable Fonts)

| Role | Font Family | CSS Variable | Usage |
| :--- | :--- | :--- | :--- |
| **Display / Headings** | `Plus Jakarta Sans` (500–800) | `--font-display` | `h1`, `h2`, section titles, brand wordmark, card titles |
| **Body / UI** | `Inter` (400–700) | `--font-sans` | Body copy, navigation, buttons, forms, metadata, admin UI |

### Type Rules
- Root `html` stays strictly **`16px`** across all viewports.
- Modern tight display tracking (`-0.025em`) on `h1`–`h3` for crisp, contemporary travel energy.
- Body text `1rem` (`16px`), line-height `1.7`; long-form articles `1.04rem`, line-height `1.85`, measure `max-width: 72ch`.

---

## 3. Layout, Containers & Section Rhythm

- **Unified Public Container**: `max-w-7xl` (`1280px`) with `px-4 sm:px-6 lg:px-8`.
- **Homepage Rhythm**:
  1. **Hero**: Full-bleed photography + balanced dark-slate scrim for crisp readability, immediate render, vibrant `#EA580C` primary CTA + frosted secondary CTA.
  2. **Featured Tours**: Pure white `#FFFFFF` canvas with airy `#E2ECEB`-bordered cards.
  3. **Why Travel With Janet**: Soft misty `#F2F8F7` canvas with crisp white cards & `lucide-react` icons (`Compass`, `Route`, `HeartHandshake`).
  4. **Guest Reviews**: Pure white `#FFFFFF` canvas with crisp `#0D9488` accent bar cards.
  5. **Social Showcase**: Soft misty `#F2F8F7` canvas.
  6. **Closing Concierge CTA**: Deep coastal `#0F2424` editorial banner with vibrant `#EA580C` CTA.
  7. **Footer**: Deep `#0B1B1B` footer with subtle teal & orange radial glow.

---

## 4. Guardrails
- **Default Fallback City**: Unified on **Guangzhou**.
- **Progressive Reveal**: `.reveal` defaults to `opacity: 1` on SSR so content is never stuck invisible.
- **Dev Access**: `next.config.js` dynamically allows `localhost`, `127.0.0.1`, and local IPv4 addresses via `allowedDevOrigins`.
- **Icons**: `lucide-react` + inline SVG `SocialIcons.tsx` (zero Font Awesome CDN).
