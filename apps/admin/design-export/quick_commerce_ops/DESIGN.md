---
name: Quick-Commerce Ops
colors:
  surface: '#faf8ff'
  surface-dim: '#d2d9f4'
  surface-bright: '#faf8ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f3ff'
  surface-container: '#eaedff'
  surface-container-high: '#e2e7ff'
  surface-container-highest: '#dae2fd'
  on-surface: '#131b2e'
  on-surface-variant: '#3e4a3d'
  inverse-surface: '#283044'
  inverse-on-surface: '#eef0ff'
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
  tertiary: '#bb0112'
  on-tertiary: '#ffffff'
  tertiary-container: '#e02928'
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
  tertiary-fixed: '#ffdad6'
  tertiary-fixed-dim: '#ffb4ab'
  on-tertiary-fixed: '#410002'
  on-tertiary-fixed-variant: '#93000b'
  background: '#faf8ff'
  on-background: '#131b2e'
  surface-variant: '#dae2fd'
typography:
  headline-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 2rem
    fontWeight: '700'
    lineHeight: 2.5rem
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.5rem
    fontWeight: '700'
    lineHeight: 2rem
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.5rem
    fontWeight: '700'
    lineHeight: 2rem
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.25rem
    fontWeight: '600'
    lineHeight: 1.75rem
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.125rem
    fontWeight: '600'
    lineHeight: 1.5rem
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 1rem
    fontWeight: '400'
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
  label-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.875rem
    fontWeight: '600'
    lineHeight: 1.25rem
    letterSpacing: 0.01em
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.75rem
    fontWeight: '600'
    lineHeight: 1rem
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.6875rem
    fontWeight: '600'
    lineHeight: 0.875rem
    letterSpacing: 0.04em
  numeric-metric:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.75rem
    fontWeight: '800'
    lineHeight: 2rem
    letterSpacing: -0.03em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-desktop: 1.5rem
  margin: 1rem
  margin-desktop: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1.25rem
  space-xl: 2rem
---

## Brand & Style

This design system is engineered for dark-store managers, dispatch operators, and inventory controllers working in hyper-local, sub-15-minute grocery fulfillment. The operational reality demands split-second decision-making, high visual ergonomics under harsh store lighting, and zero friction during peak load surges.

The design movement blends **Tactile Modernism** with **High-Density Information Architecture**:
- **Operational Speed & Precision**: Dense, legible data grids paired with high-contrast status cues allow floor pickers and desk dispatchers to evaluate queue health at a glance.
- **Freshness & Dynamism**: A vivid botanical green base communicates fresh farm produce, balanced by an electric saffron-orange that commands immediate action for SLA bottlenecks, surge alerts, and critical order pick times.
- **Ergonomic Tactility**: Soft canvas tones prevent eye fatigue during 10-hour shifts, while crisp, elevated surfaces clearly delineate active workflows, batch queues, and SKU reconciliations.

## Colors

The palette balances organic freshness with strict dispatch urgency.

### Primary Palette
- **Primary Base (`#16A34A`)**: Used for confirmation states, completed SLA indicators, primary action triggers, and brand accents.
- **Primary Container (`#DCFCE7`)**: Used for background fills on success metrics, live delivery pills, and fresh produce status blocks.
- **Primary Text (`#14532D`)**: High-contrast text on soft green fills.

### Operational Accent & Urgency
- **Secondary Accent (`#F97316`)**: Reserved for countdown timers (< 5 mins pick time), rush orders, unassigned delivery partner alerts, and stock threshold warnings.
- **Secondary Container (`#FFEDD5`)**: Background for pending-action queues, "Packed - Awaiting Rider" chips, and shelf restock alerts.
- **Tertiary / Critical SLA (`#DC2626`)**: Strictly enforces SLA breach indicators, order cancellations, temperature alerts in cold storage, and payment failures.
- **Warning Amber (`#D97706` / Container `#FEF3C7`)**: Buffer states (e.g., rider delayed 2-4 minutes).

### Surfaces & Neutrals
- **Canvas / Background (`#F8FAF5`)**: A soft, pale-sage tinted off-white that eliminates screen glare compared to harsh `#FFFFFF`.
- **Card / Surface (`#FFFFFF`)**: Pure white reserved for modular cards, data tables, and slide-over sidebars to achieve crisp visual separation.
- **Neutral Deep Slate (`#0F172A`)**: Primary text for maximum legibility in variable store lighting.
- **Neutral Muted (`#64748B`)**: Secondary metadata, timestamps, and secondary SKU descriptions.
- **Subtle Border (`#E2E8F0`)**: Low-contrast boundaries between high-density operational components.

## Typography

The type scale uses **Plus Jakarta Sans** for its geometric clarity, generous x-height, and open counters, which ensure instantaneous readability across tablet terminals and handheld scanners.

### Operational Formatting Rules
- **Lakhs and Crores Numbering**: All rupee metrics must adhere strictly to the Indian numbering system (`₹1,42,850.00` instead of `₹142,850.00`).
- **Tabular Figures**: Data grids, stock tallies, and pick-timer countdowns use monospaced tabular figures (`font-variant-numeric: tabular-nums`) to prevent horizontal jitter during rapid real-time updates.
- **Bilingual Subtexting**: To support field operators, UI headers and primary button actions include small, low-contrast regional micro-copy beneath or adjacent to the English label (e.g., `Order Packed / पैक हो गया` or `In Transit / रवानगी में`) rendered in `label-sm` with 70% opacity.

## Layout & Spacing

The dashboard operates on a strict **8pt / 4pt grid system** optimized for high-throughput information display.

### Layout Philosophy & Screen Adaptation
- **Desktop (Fulfillment Commander, 1280px+)**: 12-column layout. Left navigation rail (fixed 72px collapsed / 240px expanded). The main stage houses a 3-tier view: Real-Time SLA Heatmap, 4-column live order pipeline (Order Placed > Picking > Packed > Dispatched), and a contextual slide-over drawer (420px) for SKU verification.
- **Tablet (Store Floor Station, 768px - 1024px)**: 8-column layout. Top-pinned queue count bar. High-touch order cards stacked in two columns with oversized touch targets (minimum 44px height).
- **Mobile (Handheld Picking Gun / PWA, < 768px)**: Single column with edge-to-edge modular cards, fixed bottom action bar (`space-md` internal padding) for instant thumb reachability.

## Elevation & Depth

To avoid visual fatigue while retaining clear hierarchy among dozens of on-screen orders, depth is achieved through **tonal separation coupled with soft ambient green-tinted shadows**.

- **Level 0 (Floor Canvas)**: Background `#F8FAF5`. Flat, unshadowed.
- **Level 1 (Card & Content Blocks)**: Surface `#FFFFFF`, 1px solid `#E2E8F0`. Shadow: `0 2px 8px -2px rgba(22, 163, 74, 0.04), 0 1px 4px -1px rgba(15, 23, 42, 0.06)`. This subtle green-gray ambient diffusion lifts cards softly off the canvas.
- **Level 2 (Active Batch & Hover States)**: `0 8px 16px -4px rgba(22, 163, 74, 0.08), 0 4px 6px -2px rgba(15, 23, 42, 0.04)`. Applied to selected order batches and hovered action triggers.
- **Level 3 (Modal / Expedite Alert Sheets)**: Surface `#FFFFFF`. Shadow: `0 20px 25px -5px rgba(15, 23, 42, 0.12), 0 8px 10px -6px rgba(15, 23, 42, 0.08)`. Used for stock-out resolution overlays and rider reassignment panels.

## Shapes

The design system standardizes on a **16px (`rounded-2xl` / Level 2)** exterior curvature for structural containers, balanced by tighter radii for micro-components to preserve high data density.

- **Primary Cards & Containers**: `16px` (`rounded-2xl`). Softens visual weight and produces an approachable, modern commerce interface.
- **Buttons, Form Inputs & Dropdowns**: `8px` to `10px`. Ensures clear, functional affordance without consuming excessive vertical space.
- **Status Pills, SLA Timers & Batch Chips**: Fully pill-shaped (`9999px`) for immediate peripheral recognition among dense tabular data.

## Components

### 1. Order Status Chips (Pills)
Pill-shaped badges with icon prefix, bold status text, and elapsed timer:
- **Live / Received**: Background `#EFF6FF`, Text `#1D4ED8`, Border `#BFDBFE`.
- **Picking**: Background `#FEF3C7`, Text `#B45309`, Border `#FDE68A`.
- **Packed**: Background `#FFEDD5`, Text `#C2410C`, Border `#FED7AA`.
- **Out for Delivery**: Background `#DCFCE7`, Text `#15803D`, Border `#BBF7D0`.
- **SLA Late Warning**: Pulsing animation, Background `#FEE2E2`, Text `#B91C1C`, Border `#FECACA`.

### 2. Buttons
- **Primary (Fulfill / Dispatch)**: Background `#16A34A`, Text `#FFFFFF`, font weight 600, `rounded-lg` (8px). Subtle scale-down effect (`0.98`) on active press. Includes bilingual sub-cue (`label-sm`).
- **Urgent Action (Reassign Rider / Stock Override)**: Background `#F97316`, Text `#FFFFFF`.
- **Ghost / Neutral**: Outline 1px `#E2E8F0`, Text `#0F172A`, hover background `#F1F5F9`.

### 3. Metric & KPI Display Cards
- Crisp white `#FFFFFF` surface, `16px` radius.
- Pinned top right: comparative trend chip (`+12.4% vs last hr` in green/red).
- Main figure displayed in `numeric-metric` using Indian formatting (`₹4,82,320` or `1,280 Bags`).
- Bottom bilingual status caption: `Gross Volume / कुल बिक्री`.

### 4. Input Fields & Barcode Scanners
- Background `#FFFFFF`, Border 1px `#CBD5E1`, focused state `#16A34A` with a 3px outer glow in `#DCFCE7`.
- Embedded right-hand accessory for quick-scan triggers (barcode icon with shortcut key badge `[F2]`).

### 5. Checklists & Multi-Item Toggles
- Custom square checkboxes with `6px` radius.
- Inactive: `#E2E8F0` border, active: `#16A34A` solid fill with white checkmark.
- Checked rows trigger an automatic strike-through and 60% opacity reduction on item metadata to clearly distinguish completed picks.