---
name: Fresh Basket POS
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#3e4a3d'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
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
  tertiary: '#545c72'
  on-tertiary: '#ffffff'
  tertiary-container: '#6c748b'
  on-tertiary-container: '#fefcff'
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
  tertiary-fixed: '#dae2fd'
  tertiary-fixed-dim: '#bec6e0'
  on-tertiary-fixed: '#131b2e'
  on-tertiary-fixed-variant: '#3f465c'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
typography:
  display-bill:
    fontFamily: Plus Jakarta Sans
    fontSize: 2.25rem
    fontWeight: '700'
    lineHeight: 2.5rem
    letterSpacing: -0.02em
  display-bill-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.75rem
    fontWeight: '700'
    lineHeight: 2rem
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.5rem
    fontWeight: '700'
    lineHeight: 2rem
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.25rem
    fontWeight: '600'
    lineHeight: 1.75rem
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.125rem
    fontWeight: '600'
    lineHeight: 1.5rem
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 1rem
    fontWeight: '500'
    lineHeight: 1.5rem
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.875rem
    fontWeight: '400'
    lineHeight: 1.25rem
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.75rem
    fontWeight: '400'
    lineHeight: 1rem
  label-numeric:
    fontFamily: JetBrains Mono
    fontSize: 1rem
    fontWeight: '600'
    lineHeight: 1.25rem
  label-shortcut:
    fontFamily: JetBrains Mono
    fontSize: 0.6875rem
    fontWeight: '700'
    lineHeight: 0.875rem
    letterSpacing: 0.05em
  receipt-mono:
    fontFamily: JetBrains Mono
    fontSize: 0.8125rem
    fontWeight: '500'
    lineHeight: 1.125rem
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-compact: 0.5rem
  margin: 1.5rem
  margin-mobile: 0.75rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system powers a high-velocity grocery retail and quick-commerce checkout terminal tailored for dense retail environments. The experience bridges physical point-of-sale speed with instant-commerce clarity. The interface must inspire trust, rapid tactile feedback, and unwavering operational certainty under high-rush counter conditions.

### Design Movement: Tactile Utility & Ergonomic Modernism
The design philosophy merges physical hardware ergonomics with contemporary digital checkout mechanics:
- **High Visual Contrast:** Sharp, uncompromised readability on counter monitors, varied glare, and low-fidelity displays.
- **Micro-tactile Hardware Affordances:** Keys, tabs, and buttons feature subtle inset active states, clear physical key caps (e.g., `[F2] Search`, `[F8] Pay`), and explicit interactive borders.
- **Thermal Print Precision:** Receipt summaries and checkout slips adopt the structured, monospaced rhythm of an 80mm roll printer, grounding modern software in physical trade reliability.
- **Zero-Friction Ergonomics:** Target zones prioritize thumb-driven touchscreens and keyboard-first shortcut loops for cashiers handling hundreds of SKUs per hour.

## Colors

The palette balances the organic vitality of fresh farm produce with intense commercial utility and rapid visual cueing.

### Palette Architecture
- **Primary (`#16A34A` - Leaf Green):** Represents freshness, operational throughput, and primary positive actions (e.g., "Complete Sale", "Add Loose Item", item in-stock).
- **Secondary / Accent (`#F97316` - Energetic Orange):** High-urgency accent used for promotional item tags, discount chips, weight mismatch alerts, and urgent shortcut triggers (`[F8] Pay Now`).
- **Surface & Canvas:**
  - Canvas / Shell Background: `#F8FAF5` (Cool leafy tinted off-white reducing screen glare during 10-hour shifts).
  - Surface Containers: `#FFFFFF` (Crisp white cards, cart panels, and item tiles).
  - Subtle Borders: `#E2E8F0` (Structural definition between order summary and scan feed).
- **Text & Hierarchy:**
  - Primary Text: `#0F172A` (Deep Slate Slate/Charcoal for peak contrast and instant legibility).
  - Secondary / Muted Text: `#64748B` (SKU codes, tax slabs, category markers).
- **Functional Semantics:**
  - Danger / Void: `#DC2626` (Void transaction, remove item, error state).
  - Caution / Hold: `#EAB308` (Bill on hold, pending weigh-scale lock).
  - Currency Accent: Styled inline using primary `#0F172A` with tabular tabular figures.

## Typography

The typographic hierarchy accommodates high-tempo barcode scanning, weight calculations, and rapid total verification. 

- **Primary Typeface (Plus Jakarta Sans):** Selected for its friendly, rounded geometry, wide apertures, and exceptional legibility across dense product grids and customer-facing sub-displays.
- **Monospaced Technical Font (JetBrains Mono):** Governs keyboard accelerator tokens (`[F2]`, `[ESC]`), live weights (`1.425 kg`), thermal receipt print preview streams, and all numeric price layouts.
- **Tabular Figures Requirement:** All price displays, sub-totals, and weighing scale outputs MUST leverage `font-variant-numeric: tabular-nums` to eliminate jitter when real-time quantities increment or decrement.
- **Currency Presentation:** The Indian Rupee symbol (`₹`) is positioned tight to the value without space (`₹249.00`) to maximize scan comprehension speed.

## Layout & Spacing

The terminal layout balances quick catalog browsing with a persistent, unflinching register receipt panel.

### Screen Layout Model
- **Dual-Pane POS Terminal (Desktop / Tablet Landscape):** 
  - **Left / Center Stage (60-65% width):** Product grid, category pills, search bar, and loose vegetable scale input.
  - **Right Stage (35-40% width):** Sticky bill/cart panel, live calculation, customer loyalty identifier, and large checkout trigger bar.
- **Mobile Handheld (Store Inventory / Line Busting):** Reflows to single-column with a pinned bottom sheet displaying running cart count, live sum, and immediate swipe-to-pay action.
- **Structural Rhythm:** Governed by an 8pt base grid. Margins scale from `0.75rem` on line-busting mobile devices to `1.5rem` on static POS counter monitors.

## Elevation & Depth

Visual hierarchy uses clean surface separation and tactile physical affordances rather than deep blur effects.

- **Level 0 (Floor Canvas):** Flat tint `#F8FAF5`.
- **Level 1 (Card & Module Layer):** `#FFFFFF` surfaces enclosed by a 1px border (`#E2E8F0`) with a faint ambient shadow: `0 1px 3px rgba(15, 23, 42, 0.05)`.
- **Level 2 (Interactive Floating Actions / Dropdowns / Key Caps):** Raised cards, quick weigh-scale modals, and active cart rows carry a crisper shadow: `0 4px 6px -1px rgba(15, 23, 42, 0.08), 0 2px 4px -2px rgba(15, 23, 42, 0.04)`.
- **Level 3 (Hardware Shortcut Badges):** Embossed keyboard tags (`[F4]`, `[F8]`) use a distinct 1.5px base border (`#CBD5E1`) with a 1px downward box-shadow, giving cashiers an instinctive sense of physical push-buttons.

## Shapes

The design system employs a soft-modern, rounded geometry that softens high-pressure retail work while keeping cards structurally sound.

- **Standard Containers & Sheets:** `16px` (`rounded-2xl`) on surface cards, modals, and register side-sheets.
- **Buttons, Steppers, & Input Fields:** `8px` (`rounded-md` to `rounded-lg`) ensuring a confident, clickable target.
- **Keyboard Shortcut Tags & Unit Chips:** `6px` to maintain tight bounding boxes around monospaced text.
- **Quantity Pill Counters:** Fully rounded pill structure for rapid `+` / `-` touch manipulation.

## Components

### Buttons & Action Bars
- **Primary Checkout Button:** High-height (`56px`), `#16A34A` background with crisp white text (`Plus Jakarta Sans Bold 16px`). Displays live summary amount on the left and `[F8] Charge ₹...` on the right with a bold tactile press animation (`active:scale-[0.98]`).
- **Shortcut Key Caps (`Kbd`):** Inset badges placed on buttons and inputs using `JetBrains Mono`, light gray fill (`#F1F5F9`), charcoal text (`#0F172A`), and subtle lower border simulating a physical keyboard key.

### Cart Item Rows & Weight Scales
- **Cart Line Items:** Compact table rows with zebra micro-dividers. Displays SKU title, weight/rate breakdown (`₹40/kg × 1.25 kg = ₹50.00`), followed by inline quick-increment steppers.
- **Weigh-Scale Micro-Display:** Live fluctuating tare weight rendered in `JetBrains Mono` with an animated pulse indicator showing stable reading status.

### Quantity / Weight Counter
- Segmented pill container consisting of a `-` button, tabular numeric display, and `+` button with large 44x44px touch targets. Loose vegetables automatically launch a numerical keypad popover on tap.

### Category Chips & Fast Keys
- Horizontal scrolling pill ribbons for top categories (*Greens, Tubers, Dairy, Snacks, Daily Deals*). Unselected chips utilize `#FFFFFF` with `#E2E8F0` border; active chips trigger `#16A34A` fill with white text.

### Thermal Print Bill Preview
- A stylized paper ticket container with a zig-zag bottom edge, monospaced pricing summary, GST breakdown rows, total savings badge highlighted in `#F97316`, and barcode preview at the base.