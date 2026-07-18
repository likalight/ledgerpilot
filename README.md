<div align="center">

# ⬡ LedgerPilot

**The AI-native finance back office for Singapore SMEs.**

Upload your finance documents, approve what matters, and ask LedgerPilot what needs attention.

[**🔗 Live demo → ledgerpilot-rho.vercel.app**](https://ledgerpilot-rho.vercel.app)
`demo@ledgerpilot.sg` / `demo1234`

![Next.js](https://img.shields.io/badge/Next.js_16-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?logo=tailwindcss&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-2C5A4E)
[![Deployed on Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?logo=vercel)](https://ledgerpilot-rho.vercel.app)

</div>

---

Small businesses don't want better accounting software — they want the accounting work **done for them**. LedgerPilot behaves like a finance operations service, not another dashboard: AI agents extract, categorise, reconcile, draft and summarise. **You approve.** Every action is audit-logged, and nothing is ever sent or filed automatically.

## ✨ Features

- 📄 **Document intelligence** — upload invoices, receipts, supplier bills, bank CSVs; an extraction agent reads them into structured records with confidence scores, missing-field flags and GST warnings
- ✅ **Human-in-the-loop by design** — Suggest Mode: every AI output goes through a review-and-approve queue before it becomes a financial record
- 🏦 **Bank reconciliation** — import bank CSVs, get confidence-scored match suggestions against open invoices and bills, approve or reject in one click
- 💬 **Finance copilot** — "Who owes me money?", "How much GST should I set aside?", "Can I afford to pay myself S$5,000?" — every number is computed from your records and cites its source; the LLM never invents figures
- ⏰ **Payment chasing** — AI-drafted reminders in three tones (polite / firm / final); you copy, send, and mark as sent
- 🇸🇬 **Singapore-first** — UEN, GST treatments, InvoiceNow/Peppol readiness scoring with accountant-ready CSV/JSON export
- 📊 **Cash visibility** — dashboard with cash position, overdue totals, estimated GST reserve, and 7/30/90-day cash-flow projections
- 🔍 **Full audit trail** — every upload, extraction, edit, approval, rejection and copilot answer is on the record with before/after diffs
- 🔌 **Runs with or without an LLM** — set `ANTHROPIC_API_KEY` for Claude-powered extraction and drafting, or run fully offline on deterministic mock agents

## 🚀 Quickstart

```bash
git clone https://github.com/likalight/ledgerpilot.git
cd ledgerpilot
npm install

cp .env.example .env        # add your Postgres DATABASE_URL + a random SESSION_SECRET
npx prisma db push          # create the schema
npm run seed                # demo business + sample records

npm run dev                 # → http://localhost:3000
```

Sign in with the seeded demo account (`demo@ledgerpilot.sg` / `demo1234`) or create your own workspace.

### Environment

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `SESSION_SECRET` | ✅ | Signs session cookies |
| `ANTHROPIC_API_KEY` | — | Enables Claude for extraction, copilot phrasing and reminder drafting; empty = deterministic mock mode |

## 🏗 Architecture

```
Upload → Storage + Document record → Extraction agent → Review & approval UI
      → Invoices / Bills / Bank transactions → Reconciliation agent
      → Copilot (deterministic queries + citations) → Audit log (everything)
```

- **Framework:** Next.js 16 (App Router, RSC) · TypeScript · Tailwind v4
- **Data:** Prisma 6 + PostgreSQL (Prisma Postgres in production)
- **Agents** (`src/lib/agents/`): extraction · categorisation · reconciliation · copilot · reminder · compliance-readiness — deterministic service modules with optional LLM assist, mock-first
- **Design system:** Retia — cream/ink editorial palette, Newsreader + Archivo + IBM Plex Mono, hairline structure (`src/app/globals.css`)
- **Deploy:** Vercel (`npx vercel deploy --prod`)

### Core guarantees

1. **AI suggests; humans approve.** No auto-sending, no auto-filing, no silent record creation.
2. **Numbers are deterministic.** Financial figures come from database queries; the LLM only reads and rephrases.
3. **Everything is auditable.** Every AI action and human decision writes an `AuditLog` row.

## 🗺 Roadmap

The path from this MVP to full production — real auth & roles, durable storage + vision OCR, background job pipeline, invoice builder with PDF + email sending, bank feed integrations, a GST F5 preparation workbench, Peppol/InvoiceNow transmission, copilot v2 with tool-use, billing — is specified in detail in [**docs/PRD-v1-production.md**](docs/PRD-v1-production.md). The original MVP spec lives alongside your own PRD tooling.

## ⚠️ Disclaimer

LedgerPilot prepares and explains financial records; it is **not** an accounting or tax advisor, does not file GST returns, and does not submit anything to IRAS. Always have a qualified accountant review before filing.

## 📄 License

[MIT](LICENSE)

---

<div align="center">
Built for one-person companies who'd rather run their business than their books.
<br/><br/>
<a href="https://ledgerpilot-rho.vercel.app"><b>Try the live demo →</b></a>
</div>
