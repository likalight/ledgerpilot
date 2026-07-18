# LedgerPilot PRD v2 — MVP → Production (V1)

**Product:** LedgerPilot — AI-native finance back office for Singapore SMEs
**Scope:** Everything between the current deployed MVP and a product you can charge real businesses for
**Baseline:** MVP built 2026-07-18 — Next.js 16 + Prisma 6 + Prisma Postgres, deployed at https://ledgerpilot-rho.vercel.app, repo at `~/ledgerpilot`
**Date:** July 2026

---

## 0. How to use this PRD

This is written for a Claude Code session working in the existing repo. Each workstream lists **why**, **what to build**, **files it touches**, and **acceptance criteria**. Workstreams are ordered by dependency: 1–4 are foundations (do first, in order), 5–10 can be parallelised, 11–13 are go-to-market gates.

The MVP's product principles still bind every workstream:

1. AI suggests; humans approve. Nothing is sent, filed, or finalised automatically.
2. Every AI action and every approval writes to the audit log.
3. Financial numbers always come from deterministic DB queries — the LLM only reads and rephrases.
4. Singapore-first: GST, InvoiceNow/Peppol, UEN are product concepts, not afterthoughts.

---

## 1. Data integrity: money and JSON done right

**Why:** The MVP stores money as `Float` and JSON as `String` (SQLite legacy). Floats accumulate rounding errors — unacceptable for a finance product. This must be fixed **before** real customer data exists, because migrating later is far harder.

**Build:**
- Convert all money columns to `Decimal @db.Decimal(12, 2)`: `subtotal`, `gstAmount`, `totalAmount` (Invoice, Bill), `amount` (BankTransaction), `manualCashBalance` (Business).
- Convert `extractionJson`, `beforeJson`, `afterJson`, `citations` from `String` to `Json`.
- Introduce a `money.ts` layer that parses Prisma `Decimal` at the server boundary and never does arithmetic in `number` — use `Decimal.js` (ships with Prisma) or integer cents internally.
- Switch from `prisma db push` to **real migrations** (`prisma migrate dev` / `migrate deploy` in CI). Baseline the current schema as migration 0.
- Add DB-level constraints: `CHECK (total_amount >= 0)`, unique `(businessId, invoiceNumber)` where not null, FK `onDelete` behaviour decided explicitly for every relation (documents restrict, reminders cascade).

**Touches:** `prisma/schema.prisma`, `src/lib/money.ts`, every agent and route that does arithmetic, `prisma/migrations/`.

**Accept:** `0.1 + 0.2`-class bugs impossible (unit test: 1,000 line items sum exactly); `prisma migrate deploy` runs in CI; seeding still works.

---

## 2. Real authentication and multi-user workspaces

**Why:** The MVP's home-grown JWT cookie has no email verification, password reset, MFA, or session revocation. The schema already supports `BusinessMember.role` but nothing enforces it.

**Build:**
- Replace `src/lib/session.ts` internals with **Clerk** (recommended: fastest to MFA + magic links) or Supabase Auth. Keep the `requireBusiness()` / `apiAuth()` call signatures so pages and routes don't churn.
- Email verification, magic-link login, password reset, optional TOTP MFA.
- **Roles:** `owner` (everything), `member` (create/approve records, no settings/billing), `accountant` (read everything + export + correct categorisation; cannot delete). Enforce in `apiAuth()` via a required-role parameter; audit-log denials.
- **Invitations:** owner invites by email → pending `BusinessMember` → accept flow. Multi-business switcher in the sidebar (schema already supports it).
- Session revocation ("sign out everywhere") and audit-log of logins.

**Touches:** `src/lib/session.ts`, `src/app/(auth)/*`, `src/components/Sidebar.tsx`, all API routes (role checks), new `/settings/team` page.

**Accept:** Two users in one business with different roles behave differently; an invited accountant can export but not edit settings; demo account still works for the public demo.

---

## 3. Durable file storage + real OCR

**Why:** Uploads on Vercel go to `/tmp` and evaporate. "Open original file" breaks, and images get placeholder text instead of OCR — the single biggest gap versus the "upload anything" promise.

**Build:**
- Swap `src/lib/files.ts` to **Vercel Blob** (already in the Vercel account; simplest) or Supabase Storage/S3 behind the same `saveUpload`/`readUpload` interface. Store the blob URL/key on `Document.fileUrl`. Private access only — stream through the existing authorised `/api/documents/[id]/file` route.
- **OCR for images and scanned PDFs:** send the image (or rasterised PDF page) to Claude's vision input as the extraction path when text extraction yields < 50 chars. This collapses OCR + field extraction into one call and reuses the existing extraction schema/prompt.
- File hygiene: 10 MB limit, magic-byte MIME validation (not just extension), image stripping of EXIF, virus-scan hook point (stub acceptable, interface required).
- Document deletion (PRD privacy requirement): delete blob + DB row, keep a redacted audit entry.

**Touches:** `src/lib/files.ts`, `src/lib/extract-text.ts`, `src/lib/agents/extraction.ts`, upload route, document detail page.

**Accept:** Upload a photo of a paper receipt on the deployed site → extraction returns real fields → original image viewable a week later; deleting a document removes the file everywhere.

---

## 4. Background jobs + production AI pipeline

**Why:** Extraction runs inline in the request — slow uploads block, big PDFs risk timeouts, and there are no retries. The AI layer has no rate limiting, cost tracking, or observability.

**Build:**
- Adopt **Inngest** (Vercel-native) or Trigger.dev. Jobs: `document.extract`, `reconciliation.suggest`, `invoice.overdue-sweep` (nightly: flips `sent` → `overdue`, currently only computed at render), `reminder.digest` (see WS6).
- Upload route enqueues and returns immediately; document status transitions `uploaded → processing → extracted/needs_review` drive the UI (poll or SWR refresh).
- AI provider hardening in `src/lib/ai/provider.ts`: retries with backoff, 429 handling, per-business daily token budget, structured-output validation with Zod against `ExtractionResult` (reject → retry once → fall back to mock + `needs_review`).
- **Cost + quality telemetry:** log model, tokens, latency, confidence per call to a new `AiCall` table; weekly accuracy report = % of approved extractions with zero user edits (the PRD's 80% beta metric becomes measurable).

**Touches:** new `src/inngest/`, upload/extract routes, `provider.ts`, schema (`AiCall`).

**Accept:** A 30-page PDF upload returns in < 2s and completes extraction async; killing the AI provider mid-job leaves the document in a recoverable state; token spend per business is queryable.

---

## 5. Invoicing you can actually send

**Why:** MVP invoices are records, not artefacts. A real SME needs to produce and deliver the invoice itself.

**Build:**
- **Invoice builder:** line items (schema: new `InvoiceLineItem` table — the MVP flattens them), per-line GST treatment, customer records (`Customer` table with UEN/email/address, replacing free-text `customerName`), running numbering per business (`INV-{YYYY}-{seq}` with a per-business counter, race-safe).
- **PDF generation** (react-pdf or Playwright print route) in a clean LedgerPilot template with GST breakdown — this is also the InvoiceNow-readiness artefact.
- **Email sending via Resend:** invoice send + the payment reminders that MVP only drafts. Strict approval flow preserved: user clicks send, we log `reminder_sent`/`invoice_sent` with message ID; webhook ingests delivery/open events → invoice status `sent → viewed`.
- **Recurring invoices:** template + cadence → nightly job creates a `draft` for approval (never auto-sends).
- PayNow QR block on the PDF (UEN-based PayNow string — no payment integration needed, huge SG-SME value).

**Touches:** schema (Customer, InvoiceLineItem, counters), invoices pages/routes, new email lib, Inngest jobs.

**Accept:** Create → PDF → email to yourself → open tracking flips status → reminder emailed from the app after explicit click; recurring invoice appears as draft on schedule.

---

## 6. Bank feeds and serious reconciliation

**Why:** CSV import works but real stickiness comes from transactions flowing in automatically and matching accurately.

**Build:**
- **Phase A (now):** bank-specific CSV presets (DBS, OCBC, UOB export formats — column maps + date formats), dedupe on `(businessId, date, amount, description)` hash, import preview screen before commit.
- **Phase B (partner-gated):** SGFinDex or a licensed aggregator (Finverse, Brankas) behind a `BankFeedProvider` interface; store consent records.
- Reconciliation upgrades: partial payments (one invoice, many transactions — new `amountMatched` on Reconciliation), multi-invoice payouts, learned matching (approved matches teach counterparty aliases → new `CounterpartyAlias` table), and a **review queue UI** that batches suggestions for one-click approve-all (this is the PRD's "Approve Mode" — ship it as a setting).
- Weekly digest email: "5 matches waiting, 2 invoices overdue" (opt-in, links into the app; still no auto-actions).

**Accept:** Importing the same DBS CSV twice creates zero duplicates; a 60%-paid invoice shows partial state; Approve Mode batch-clears 10 suggestions in one action with 10 audit rows.

---

## 7. GST workbench + InvoiceNow partner integration

**Why:** This is the Singapore wedge and the willingness-to-pay driver. MVP has a readiness score; production needs an accountant-grade output.

**Build:**
- **GST F5 preparation pack** (prepare, never file): per-quarter view mapping records to F5 boxes (standard-rated supplies, taxable purchases, output/input tax), drill-down to source records, exceptions list (unknown treatments, missing UENs), export as accountant-ready PDF + CSV. Big disclaimer + "email to my accountant" action.
- Correct GST edge handling: 9% rate table (date-effective for future changes), reverse-charge flag, zero-rated exports, blocked input tax categories (cars, club fees — warn in categorisation agent).
- **InvoiceNow:** integrate one IMDA-listed Peppol Access Point provider (e.g. Storecove-class API) behind `PeppolProvider` interface: validate invoice → render BIS Billing 3.0 / SG PINT XML → send with explicit approval → store transmission evidence in audit log. Registration flow captures the business's Peppol ID properly.
- Xero/QuickBooks CSV export (chart-of-accounts mapping table) so accountants can pull data into their tools — cheap to build, removes the biggest accountant objection.

**Accept:** A quarter's demo data produces an F5 pack whose totals reconcile to the invoice/bill tables to the cent; a test invoice transmits over a Peppol sandbox and the delivery receipt lands in the audit log.

---

## 8. Copilot v2

**Why:** MVP copilot is regex-intent + canned queries. It's honest but brittle — one rephrase and it falls to the fallback message.

**Build:**
- Replace intent regexes with **LLM tool-use**: define ~12 read-only tools (`get_open_invoices`, `get_spend_by_category`, `get_gst_position`, `get_cash_projection`, `search_records`, …) that wrap the existing deterministic queries. The model orchestrates tools; numbers still only come from tool results. Validate every number in the final answer appears in tool output (regex sweep) — if not, regenerate without polish.
- Streaming responses; conversation context (last N messages) so follow-ups work ("what about last month?").
- **Suggested-action cards** that deep-link with prefilled state (e.g. "Draft firm reminder for INV-2026-013" → opens the draft dialog).
- Monthly close narrative: "Summarise this month" becomes a saved, shareable month-end report (HTML/PDF) — the seed of the V3 "finance health report".
- Keep full mock mode working (tools run without LLM via the existing intent map as fallback).

**Accept:** 20-question eval set (phrasings the regex version fails) answered correctly with citations; a fabricated-number canary test fails closed.

---

## 9. Security, compliance, reliability

**Why:** Financial data + public internet. Currently: no rate limiting, no CSRF token, secrets in `.env` file committed locally, no backups story, no error tracking.

**Build:**
- Rate limiting (Upstash Redis) on auth (5/min/IP) and AI endpoints (20/min/business); generic 429 handling in UI.
- CSRF: move mutating routes to same-site enforced + origin check middleware (Next proxy), or migrate mutations to Server Actions which get CSRF protection.
- Headers: CSP, HSTS, X-Frame-Options via `next.config.ts`.
- Input hardening: Zod on **every** route (audit the few permissive ones), pagination caps, IDs never enumerable (already cuid — keep).
- Secrets: rotate the session secret now that it's in git history if repo ever goes remote; `.env` out of deployment uploads via `.vercelignore`; document rotation runbook.
- **PDPA:** privacy policy page, data-export endpoint (all business data as JSON zip), account deletion flow (30-day soft delete), DPO contact. Confirm Prisma Postgres region / document cross-border storage.
- Observability: Sentry (errors) + Vercel Analytics + a `/api/health` check hitting the DB; uptime monitor.
- Backups: verify Prisma Postgres PITR tier; nightly logical dump to Blob as belt-and-braces; documented restore drill.
- Tests + CI: Vitest for agents (extraction finaliser, reconciliation scoring, GST math, readiness), Playwright smoke (login → upload → approve → dashboard), GitHub Actions running lint/test/migrate-check on PR. **Set up the git repo + GitHub remote first — the project still has no git history.**

**Accept:** `npm audit` clean or triaged; OWASP-top-10 self-review documented; CI red blocks deploy; restore drill performed once.

---

## 10. Onboarding, empty states, and the "service" feel

**Why:** The Minerva principle — feel like a hired finance function. Current onboarding is a form.

**Build:**
- Guided first-run: upload one real document during onboarding → watch extraction live → first approval moment ("aha") within 5 minutes (the PRD metric).
- **Email-in inbox:** each business gets `{slug}@in.ledgerpilot.sg` (Resend/SES inbound webhook) — forwarded invoices/receipts appear in the review queue. This is the single highest-leverage "invisible workflow" feature; it changes daily behaviour from "log in and upload" to "forward and forget".
- Demo-data sandbox toggle for new users (explore with Kestrel Studio data, then wipe).
- Notification preferences (weekly digest, overdue alerts, review-queue reminders) — all email, all opt-in, none auto-acting.
- Polish pass with the Retia system: loading skeletons, optimistic updates on approve actions, mobile-usable tables (cards on narrow screens), keyboard-first review queue (approve/edit/reject on J/K/Enter).

**Accept:** A new user with one PDF reaches an approved record in < 5 min without docs; forwarding an email creates a reviewable document within 2 min.

---

## 11. Billing

**Why:** Priced like work replaced, not seats (PRD principle).

**Build:** Stripe subscriptions with SGD pricing. Suggested ladder (validate with design partners):
- **Starter S$0** — 10 documents/mo, 1 user, copilot, readiness.
- **Solo S$39/mo** — unlimited documents, email-in inbox, reminders by email, GST pack, 2 users.
- **Team S$99/mo** — 10 users, accountant seat free, Approve Mode, Xero export, InvoiceNow sending.
Metering on documents processed (already trackable via `Document` + `AiCall`). Trial 14 days, card-less. Grandfather design partners.

**Touches:** new `/settings/billing`, Stripe webhooks, plan-gate middleware on features.

**Accept:** Upgrade/downgrade/cancel flows work in Stripe test mode; feature gates enforce limits with friendly upsell states.

---

## 12. Trust-model progression: ship Approve Mode, spec Autopilot

- **Approve Mode (ship in V1):** per-business setting; batches low-risk suggestions (recurring categorisations, ≥ 0.9-confidence reconciliations) into a daily review queue with bulk approve. Every bulk approval still writes per-item audit rows.
- **Autopilot (spec only, V2):** define the allowlist (exact-amount + name-match reconciliation; categorisation of a counterparty seen ≥ 3 times with same approved category), the kill switch, and the weekly "what I did" report. Do not build until Approve Mode adoption ≥ 40% of active businesses.

---

## 13. Success metrics (production)

| Metric | Target |
|---|---|
| Signup → first approved record | < 5 min, ≥ 60% of signups |
| Extraction approved with zero edits | ≥ 80% |
| Weekly active businesses using email-in or copilot | ≥ 50% of actives |
| Documents auto-matched to bank transactions | ≥ 70% |
| Paying conversion from trial | ≥ 15% |
| Uptime / P95 page load | 99.9% / < 1.5s |
| Fabricated-number incidents in copilot | 0 (canary-tested weekly) |

---

## 14. Suggested build order for next sessions

1. **Session A (foundations):** git + GitHub + CI, WS1 (Decimal/Json migrations), WS9 security quick wins (rate limit, headers, Zod audit, `.vercelignore`).
2. **Session B (auth):** WS2 Clerk migration + roles + invitations.
3. **Session C (files/AI):** WS3 Blob + vision OCR, WS4 Inngest pipeline.
4. **Session D (revenue features):** WS5 invoice builder + PDF + email send.
5. **Session E (SG wedge):** WS7 GST pack; start Peppol sandbox.
6. **Session F (growth):** WS10 email-in inbox + onboarding, WS8 copilot v2, WS11 billing.

Each session: run the Playwright smoke suite before deploying, deploy with `npx vercel deploy --prod --yes`, and verify on https://ledgerpilot-rho.vercel.app.
