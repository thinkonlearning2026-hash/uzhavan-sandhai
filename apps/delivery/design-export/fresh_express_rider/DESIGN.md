---
name: Fresh Express Rider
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
  tertiary: '#b61722'
  on-tertiary: '#ffffff'
  tertiary-container: '#da3437'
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
  tertiary-fixed: '#ffdad7'
  tertiary-fixed-dim: '#ffb3ad'
  on-tertiary-fixed: '#410004'
  on-tertiary-fixed-variant: '#930013'
  background: '#faf8ff'
  on-background: '#131b2e'
  surface-variant: '#dae2fd'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 36px
    fontWeight: '800'
    lineHeight: 44px
    letterSpacing: -0.03em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 28px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '700'
    lineHeight: 24px
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '500'
    lineHeight: 24px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
  label-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '700'
    lineHeight: 20px
    letterSpacing: 0.02em
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '700'
    lineHeight: 16px
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 10px
    fontWeight: '800'
    lineHeight: 14px
    letterSpacing: 0.06em
  metric-huge:
    fontFamily: Plus Jakarta Sans
    fontSize: 40px
    fontWeight: '800'
    lineHeight: 48px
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
  margin: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system targets quick-commerce delivery partners operating dynamic shifts outdoors. The visual tone balances rapid operational clarity with optimistic freshness. 

The aesthetic is Modern High-Contrast Utility:
- **Sunlight Readability:** Deep charcoal typography against pure white cards and a light organic tinted canvas ensures instant glancing comprehension under glaring outdoor conditions.
- **Physical Usability:** Generous tap targets (56px minimum for primary flows) accommodate riders wearing gloves, mounted phones on vibrations, and rapid one-handed thumb interaction.
- **Urgent Actionability:** High-energy green establishes baseline trust, verified statuses, and operational continuity, while high-octane orange isolates dynamic urgencies like time-capped order offers and instant cashouts.

## Colors

- **Primary (`#16A34A`):** Fresh Leaf Green. Applied to steady-state operational flows, "You are Online" status pills, store pickups, confirmed milestones, and active navigational paths.
- **Secondary (`#F97316`):** Kinetic Orange. Reserved for time-critical decision drivers: "Accept Order" action blocks, surge pay badges, countdown timers, and payout notifications.
- **Tertiary / Danger (`#EF4444`):** Soft Warning Red. Dictates destructive or refusal workflows: "Reject Delivery", emergency SOS, battery alerts, and delivery issue escalations.
- **Neutral Surface & Canvas:** Backgrounds rely on `#F8FAF5` (a calm, tinted organic off-white) to reduce eye fatigue, contrasted by `#FFFFFF` elevated cards.
- **High-Contrast Text:** `#0F172A` ensures AAA-compliant text density across all outdoor lighting environments. Muted auxiliary labels use `#475569`.

## Typography

The type system prioritizes geometric clarity, open apertures, and robust numerals to guarantee legibility at arm's length on handlebar mounts.

- **Numerals & Currency:** Display Indian Rupee values (`₹`) using `font-weight: 800` to make earnings figures immediately discernable at a glance.
- **Hierarchy Rules:** Running text stays compact (`14px`–`16px`) to limit screen real estate consumption, reserving oversized metrics (`28px`–`40px`) exclusively for critical operational triggers: distances, payout values, and order numbers.

## Layout & Spacing

A strict mobile-first fluid layout calibrated for single-hand viewport reaches:

- **Vertical Rhythm:** A base 8pt spacing unit enforces structural consistency. Padding uses `space-md` (16px) inside cards and containers.
- **Safety Boundaries:** Outer canvas margins (`margin: 1rem`) guard against screen bezel interference. Floating action areas adhere to a minimum 16px clearance from the native home indicator.
- **Action Zone:** Place primary execution triggers (swipe bars, accept buttons) within the bottom 35% of the viewport to keep them within the thumb reach zone.

## Elevation & Depth

Visual separation relies on clean surface layering paired with daylight-stable, soft-diffused drop shadows:

- **Base Layer (Level 0):** Background surface `#F8FAF5`, flat and non-reflective.
- **Card Tier (Level 1):** `#FFFFFF` surfaces featuring `box-shadow: 0 4px 16px -2px rgba(15, 23, 42, 0.06)`. Delivers crisp boundary definition without requiring heavy structural borders.
- **Active Floats & Overlays (Level 2):** Route trays, incoming order modals, and quick navigation bars feature `box-shadow: 0 10px 25px -4px rgba(15, 23, 42, 0.12)`.
- **Urgent Callouts:** Floating order acceptance sheets utilize a subtle top-edge color glow tint (`rgba(249, 115, 22, 0.25)`) to draw instant focus.

## Shapes

The design system employs friendly, modern rounding to balance durability with approachable aesthetics:

- **Standard Cards & Sheets:** Fixed at `16px` (`rounded-2xl` equivalent) for safe separation between grouped data and screen edges.
- **Action Triggers & Status Pills:** Buttons, chips, and toggles adopt full capsule contours (`rounded-full`) to clearly signal tap readiness.
- **Metric Badges:** Micro tags (e.g., "Surge +₹30", "Cold Bag Needed") use `8px` corner radius.

## Components

### Buttons
- **Primary Operational Button:** Full width, 56px height, `rounded-full`, vibrant orange (`#F97316`) background with white bold typography (`16px`). Used for order acceptance and payout sweeps.
- **Secondary Workflow Button:** 52px height, Leaf Green (`#16A34A`) background, or white surface with 2px primary border for non-blocking secondary actions (e.g., "Call Customer", "Navigate").
- **Swipe-to-Confirm Mechanism:** Horizontal slider (58px height) requiring intentional slide-to-complete interactions for high-stakes steps ("Confirm Pickup", "Order Delivered") to prevent accidental pocket taps.

### Order Metric Cards
- White `#FFFFFF` base, 16px radius, with nested padding of 16px.
- Left edge features a 4px vertical indicator: Green for pickup hubs, Deep Charcoal for dropoff locations.
- Large currency indicators (`metric-huge` or `headline-md`) anchored at the top right.

### Duty Status Toggle
- Positioned centrally in the top header.
- High-visibility pill switch: Green `#16A34A` background when "ONLINE", Deep Charcoal `#334155` when "OFFLINE", with haptic feedback and clear dot status indicator.

### Delivery Route Step Indicators
- Connected node layout: A solid green circle (store) tethered by a dashed vertical line to an orange target pin (customer home).
- Each node features address text in `headline-sm`, accompanied by sub-metrics (distance in km, estimated arrival minutes).

### Bottom Navigation Bar
- Fixed 64px height bar floating over a white background with a top shadow.
- Three persistent zones: **Orders** (active radar/tasks), **Earnings** (daily wallet & incentives), **Profile** (duty metrics & vehicle status).
- Selected items use `#16A34A` with a micro indicator dot; inactive items utilize `#64748B`.