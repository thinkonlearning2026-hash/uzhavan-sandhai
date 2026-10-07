---
name: Fresh Basket
colors:
  surface: '#f9f9ff'
  surface-dim: '#cfdaf2'
  surface-bright: '#f9f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f0f3ff'
  surface-container: '#e7eeff'
  surface-container-high: '#dee8ff'
  surface-container-highest: '#d8e3fb'
  on-surface: '#111c2d'
  on-surface-variant: '#3e4a3d'
  inverse-surface: '#263143'
  inverse-on-surface: '#ecf1ff'
  outline: '#6e7b6c'
  outline-variant: '#bdcaba'
  surface-tint: '#006e2d'
  primary: '#006b2c'
  on-primary: '#ffffff'
  primary-container: '#00873a'
  on-primary-container: '#f7fff2'
  inverse-primary: '#62df7d'
  secondary: '#9d4300'
  on-secondary: '#ffffff'
  secondary-container: '#fd761a'
  on-secondary-container: '#5c2400'
  tertiary: '#755800'
  on-tertiary: '#ffffff'
  tertiary-container: '#936f00'
  on-tertiary-container: '#fffbff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#7ffc97'
  primary-fixed-dim: '#62df7d'
  on-primary-fixed: '#002109'
  on-primary-fixed-variant: '#005320'
  secondary-fixed: '#ffdbca'
  secondary-fixed-dim: '#ffb690'
  on-secondary-fixed: '#341100'
  on-secondary-fixed-variant: '#783200'
  tertiary-fixed: '#ffdf9a'
  tertiary-fixed-dim: '#f7be1d'
  on-tertiary-fixed: '#251a00'
  on-tertiary-fixed-variant: '#5a4300'
  background: '#f9f9ff'
  on-background: '#111c2d'
  surface-variant: '#d8e3fb'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 36px
    fontWeight: '800'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 34px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 28px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 26px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 22px
  price-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '800'
    lineHeight: 22px
  price-strike:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 16px
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
  label-badge:
    fontFamily: Plus Jakarta Sans
    fontSize: 11px
    fontWeight: '700'
    lineHeight: 14px
    letterSpacing: 0.04em
  label-counter:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    fontWeight: '700'
    lineHeight: 18px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 0.75rem
  gutter-mobile: 0.5rem
  margin: 1rem
  margin-desktop: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1rem
  space-xl: 1.5rem
---

## Brand & Style

This design system delivers an energetic, hyper-convenient, and clean quick-commerce experience tailored for Indian metropolitan shoppers who value speed, farm-fresh produce, and absolute dependability. 

The aesthetic is Modern Tactile with subtle warm airiness. It combines ultra-crisp white surfaces, leafy botanic greens, and warm energetic carrot-orange accents that trigger appetite, action, and urgency. Visual elements feel immediate, physical, and responsive—relying on smooth pill badges, friendly rounded containers, clear typographic hierarchies, and micro-delights on counter increments. 

The target user interface evokes the sensory joy of picking crisp morning vegetables at a local sabzi mandi, elevated through the ultra-fast reliability of a modern ten-minute delivery app.

## Colors

The palette balances organic freshness with energetic retail urgency:

- **Primary Green (`#16A34A`) & Dark Forest (`#15803D`)**: Symbolizes farm produce, trust, and successful checkouts. Used for active navigation, key brand elements, verified badges, and in-stock confirmations.
- **Vibrant Carrot CTA (`#F97316`)**: Drives impulse, deals, flash discounts, and primary cart actions. Used intentionally for high-conversion interaction targets and discount slash pills.
- **Tertiary Sunshine (`#EAB308`)**: Powers high-velocity delivery guarantees, lightning indicators ("⚡ 10 MINS"), and critical alerts.
- **Canvas & Surfaces**: The background uses `#F8FAF5` (a gentle, tinted off-white that reduces glare outdoors) paired with `#FFFFFF` card surfaces for high contrast.
- **Text & Structure**: Deep Slate (`#1E293B`) guarantees accessible contrast for rupee pricing and inventory titles, supported by `#64748B` for weight descriptors and secondary counts. Border strokes utilize `#E2E8F0` with faint sage undertones.

## Typography

The typography leverages Plus Jakarta Sans across all display, body, and interface tags. Its contemporary geometric geometry, generous x-height, and open apertures ensure effortless readability when scanning product tiles under bright outdoor sunlight.

- **Numerics & Currency**: Prices always pair the Indian Rupee symbol (`₹`) with heavy tabular figures (`price-lg`) in `#1E293B`, accompanied by compact strikethrough MRP styling (`price-strike`) in `#64748B`.
- **Category & Card Headers**: Strict line-clamp limits (maximum 2 lines) prevent layout shifts on multi-lingual or descriptive Indian grocery titles (e.g., "Fresh Coriander / Kothmir").
- **Delivery Labels**: Badges utilize all-caps tracking with bold weights (`label-badge`) to maintain visibility on small mobile status pills.

## Layout & Spacing

The layout is built on a mobile-first 4-column layout on handheld devices, scaling to 6 columns on tablets and 12 columns on desktop web viewports. 

- **Mobile Viewport Grid**: Compact 8px (`0.5rem`) gutters maximize viewport real estate for double-column product grids on devices as narrow as 360px.
- **Vertical Rhythm**: Category scrollers and product carousels follow an 8-point spatial increment (`space-xs` through `space-xl`).
- **Sticky Zones**: Bottom navigation and sticky cart strips require a dedicated 72px clearing margin to accommodate native safe areas and floating interactive triggers.
- **Scroll Alignment**: Horizontal product rails utilize snap-alignment with 16px start-padding to keep browsing frictionless.

## Elevation & Depth

Visual hierarchy uses warm ambient lighting instead of harsh cold dropshadows:

- **Level 0 (Flat)**: Background plane (`#F8FAF5`) with no shadows.
- **Level 1 (Card Default)**: Product and category cards sit on `#FFFFFF` with a faint perimeter boundary: `border: 1px solid #E2E8F0` and `box-shadow: 0 2px 8px -2px rgba(30, 41, 59, 0.04)`.
- **Level 2 (Active & Floating Steppers)**: Quantifier buttons, floating category pills, and delivery banners: `box-shadow: 0 4px 14px -3px rgba(22, 163, 74, 0.12), 0 2px 6px -2px rgba(0, 0, 0, 0.04)`.
- **Level 3 (Checkout Bar & Drawers)**: Bottom checkout trays and bottom sheets: `box-shadow: 0 -8px 24px -4px rgba(30, 41, 59, 0.08)`.

## Shapes

The design system implements a `Rounded (Level 2)` shape profile with targeted pill attributes:

- **Product Cards & Category Containers**: Standardized on 16px (`rounded-lg` / 1rem) corner radiuses, giving fresh vegetables and dairy packs a soft, approachable framing.
- **Interactive Controls (Pills)**: "ADD" buttons, quantitative steppers, delivery time tags, and promotional vouchers employ a full pill radius (`9999px`) to invite thumb taps and convey swiftness.
- **Input Fields & Search**: Balanced at 12px corners for a structured, clean search experience.

## Components

### 1. Product Cards (16px Rounded)
- **Container**: Pure white (`#FFFFFF`), 1px `#E2E8F0` border, `1rem` corner radius, inner padding `space-md`.
- **Media Area**: 1:1 aspect ratio with subtle gray-green background pill (`#F1F5F0`) to make vegetable and fruit imagery pop.
- **Weight / Quantity Badge**: Muted gray text (`body-sm`) placed directly underneath the product title (e.g., "500 g", "1 pc (approx. 400-600g)").
- **Price Block**: Displays current price in `price-lg` bold, alongside crossed MRP in `price-strike`. If discounted, a mini green badge ("24% OFF") sits above the price.
- **CTA / Counter Area**: Bottom-right aligned. Defaults to a crisp pill "ADD" button; shifts into an active stepper upon selection.

### 2. Stepper Counter Interaction
- **Initial State**: White pill button with `#16A34A` border, bold `#16A34A` "ADD" label, and subtle plus icon.
- **Active State**: Solid `#16A34A` fill, pure white text. Contains minus (`-`), count display (`label-counter`), and plus (`+`). Height fixed at 36px, width expanding dynamically from 72px to 92px with fluid spring motion.

### 3. Delivery Speed Badge
- **Style**: High-contrast pill featuring lightning glyph ("⚡ 10 MINS").
- **Variants**: Bright Yellow background (`#FEF08A`) with `#854D0E` text for warning/busy hours; Soft Green background (`#DCFCE7`) with `#15803D` text for standard rapid fulfillment.

### 4. Search & Filter Bar
- **Search Input**: Full-width container with 12px corners, soft sage border, and magnifying lens icon. Contains animated rotating placeholder text ("Search 'coriander'", "Search 'Amul butter'").
- **Filter Chips**: Pill-shaped horizontal tags (`space-sm` vertical, `space-lg` horizontal padding). Inactive in `#FFFFFF` with `#E2E8F0` border; active state in deep forest green `#15803D` with white text.

### 5. Floating Bottom Cart Strip
- **Positioning**: Fixed above bottom navigation, safe-area padded.
- **Surface**: Solid `#15803D` with rounded-xl corners (16px), 12px internal padding.
- **Content**: Left side exhibits stacked mini thumbnail icons of items with total item count and bold price (`₹249`). Right side features a vibrant carrot orange CTA pill ("View Cart →") triggering immediate checkout slides.