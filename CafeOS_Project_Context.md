# CafeOS — Project Context & Architecture

> **Status:** Implementation in progress · See README.md for current features  
> **Type:** Multi-tenant cafe and restaurant management SaaS  
> **Goal:** A complete system connecting customers, kitchen staff, cashiers, restaurant managers, and the SaaS platform owner.

## 1. Product vision

CafeOS lets a cafe create a beautiful digital menu and manage the full dining workflow: **scan a table QR code → browse the menu → customize items → place an order → kitchen prepares it → serve → pay**.

The product should work end-to-end for **one cafe first**, but the architecture must support **multiple independent cafes/restaurants** from day one. Each restaurant owns its own menu, tables, employees, orders, inventory, and reports.

### Design direction

- **Customer experience:** Fast, mobile-first, appealing menu with food photography, categories, customization options, and live order status.
- **Staff experience:** Practical, responsive dashboards designed for busy kitchens and counters.
- **Marketing website:** Premium, Apple-inspired storytelling with smooth scroll transitions, polished typography, and selective 3D (e.g., floating coffee cup, ingredients assembling, animated product previews).
- **Important:** 3D belongs mainly on the landing page, **not** in the day-to-day ordering workflow.

## 2. Main applications / roles

| Area | Users | Key capabilities |
| --- | --- | --- |
| Customer web menu | Cafe customers (no account required for basic ordering) | Scan table QR, browse/search menu, customize items, cart, place order, track status, pay if enabled |
| Kitchen display system (KDS) | Chefs / kitchen staff | Incoming tickets, item modifiers, preparation status, ready notifications, prep-time tracking |
| Cashier / POS | Cashiers / waitstaff | Walk-in orders, table bills, discounts, payment capture, receipt, split payments (later) |
| Restaurant dashboard | Owner / manager | Manage menu, prices, availability, tables, QR codes, staff/roles, stock, orders, sales reports |
| SaaS admin | Platform operator | Onboard restaurants, subscription plans, billing, usage, account management |

## 3. High-level architecture

```mermaid
flowchart TB
    C[Customer Menu / QR Web App]
    K[Kitchen Display]
    P[Cashier / POS]
    R[Restaurant Admin]
    S[SaaS Admin]
    API[Backend API + Authentication + Permissions]
    RT[Realtime Events / WebSockets]
    DB[(PostgreSQL)]
    CACHE[(Redis: optional for cache / jobs)]
    PAY[Payment Integrations: later]

    C --> API
    K --> API
    P --> API
    R --> API
    S --> API
    API <--> DB
    API <--> RT
    RT --> C
    RT --> K
    RT --> P
    RT --> R
    API -.-> CACHE
    API -.-> PAY
```

**Suggested stack**

- **Frontend:** Next.js, TypeScript, Tailwind CSS, shadcn/ui.
- **Backend:** Start with Next.js route handlers/server actions; use a separate NestJS service later if operational needs warrant it.
- **Database:** PostgreSQL + Prisma ORM.
- **Real-time:** WebSockets or a managed real-time service for orders and status changes.
- **Caching/background jobs:** Redis only where useful, not a day-one requirement.
- **Authentication:** Staff accounts with role-based access; customers can order as guests.
- **Payments:** Begin with cash/manual payment recording; evaluate eSewa, Khalti, and other QR/payment integrations for supported regions later.
- **Landing-page animations:** GSAP / Motion; selective Three.js or React Three Fiber.

## 4. Example end-to-end customer flow

1. A customer sits at **Table 5** and scans its QR code.
2. CafeOS opens that restaurant's menu, with the table identity associated with the session.
3. The customer browses categories, selects **coffee + burger**, and chooses modifiers (e.g., size, extras, notes).
4. The customer reviews the total and places an order.
5. The backend validates menu availability and prices, saves the order, and publishes an event.
6. The **kitchen screen updates instantly** with the order ticket.
7. Kitchen staff change the status: `PLACED → ACCEPTED → PREPARING → READY`.
8. Waitstaff serve the food, and the order can be marked `SERVED`.
9. The cashier records payment and closes the bill; the customer sees the updated status.

> Payment and fulfillment are separate concerns. A bill can be paid before or after serving depending on restaurant policy. Do not treat order readiness as proof of payment.

## 5. Core domain models

- **Restaurant / Tenant:** Identity, slug, settings, subscription and locale.
- **User / Membership / Role:** Staff permissions scoped to a restaurant.
- **Table:** Number, location/section, active QR token.
- **MenuCategory / MenuItem:** Names, descriptions, images, prices, availability.
- **ModifierGroup / ModifierOption:** Sizes, add-ons, required and optional choices.
- **Order / OrderItem:** Table, customer session, items, notes, price snapshots, status timestamps.
- **Bill / Payment:** Subtotal, tax, service charge, discounts, amount due, payment method and reconciliation status.
- **InventoryItem / StockMovement:** Optional early; recipes and automatic deduction later.
- **Subscription / Usage:** SaaS plan, limits, billing state.
- **AuditEvent:** Important order, price, payment, and role changes.

## 6. Non-negotiable engineering principles

- **Tenant isolation:** Every tenant-owned record belongs to a restaurant. Never trust restaurant IDs from the client without authorization checks.
- **Role permissions:** Distinguish owner, manager, kitchen, and cashier privileges.
- **Correct prices:** Recalculate totals on the server and save line-item price snapshots so old orders remain accurate if the menu changes.
- **Reliable order creation:** Use idempotency to avoid duplicate orders from retries or repeated taps.
- **Realtime as enhancement:** Store all state durably first, then broadcast changes; reconnecting clients must recover current state.
- **Payment integrity:** Confirm payment with the provider/server, not merely a success screen in the browser.
- **Responsive and accessible:** Mobile-first menu, large touch targets for kitchen/cashier, fast loading and readable contrast.

## 7. Practical development sequence

### MVP — One real cafe, complete workflow

1. Restaurant setup + staff sign-in and roles.
2. Menu/categories/items/modifiers and item availability.
3. Table management + unique QR codes.
4. Customer menu, cart, and order placement.
5. Kitchen display + realtime status updates.
6. Cashier order/bill view + cash/manual payment recording.
7. Basic order history and daily sales overview.

### Next — SaaS readiness

- Restaurant self-onboarding, tenant subscription plans, and platform admin.
- Restaurant-branded menu URLs and design customization.
- Reports and operational insights.
- More reliable print/receipt workflows.
- Payment gateway integration (subject to provider support and approval).

### Later — Advanced restaurant operations

- Stock, ingredients, recipe-based deductions, low-stock alerts.
- Discounts, vouchers, split bills, refunds, and staff shifts.
- Multiple branches, advanced reporting, and integrations.
- Optional reservations, loyalty, and delivery workflows if demand warrants them.

## 8. Visual experience / landing page direction

A cinematic marketing site should **demonstrate the real product**, not just show generic 3D decoration:

1. **Hero:** Floating coffee cup or tray, expressive headline, clear CTA: *Create your cafe* / *Explore demo*.
2. **Scan:** A table QR card appears; phone opens a sample digital menu.
3. **Order:** Menu cards assemble into a cart; one tap triggers an order.
4. **Kitchen:** Smooth scroll transition into the kitchen ticket board; ticket appears live.
5. **Manage:** Admin screenshots reveal menu editing, live sales, and table management.
6. **Final CTA:** Pricing / launch your restaurant.

Keep the **application itself 2D, fast, and easy to operate**. Use 3D only where it reinforces the launch narrative.

## 9. Initial success criteria

A visitor should be able to scan a demo table QR, order something, see it appear on the kitchen display immediately, complete the preparation workflow, record payment, and see the sale in the cafe dashboard. The same system should support a second restaurant **without exposing any of the first restaurant's data**.

---

**Project state:** This is the product direction. The README documents the implemented workflows and deployment steps. Payment transfers and subscription collection remain external.
