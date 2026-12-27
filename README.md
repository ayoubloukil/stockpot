# Stockpot — AI Meal Planner & Pantry Inventory

Stockpot is a full-stack Next.js portfolio application for managing pantry inventory, scanning groceries with AI vision, generating expiry-aware recipes with macros, and syncing missing ingredients straight to a smart shopping list.

## Tech Stack

- **Frontend:** Next.js 15 (App Router, TypeScript), Tailwind CSS, Lucide icons
- **Backend / API:** Next.js Route Handlers (`app/api/**`) with Zod validation
- **Database:** PostgreSQL with Prisma ORM (`docker-compose.yml` included)
- **Auth:** JWT sessions via `jose` (Edge-compatible) + `bcryptjs` + HTTP-only cookies
- **AI Layer:** Provider-agnostic service in `lib/ai.ts` supporting Google Gemini Flash models with strict Zod JSON validation and a deterministic mock fallback (`AI_MOCK_MODE=true`)

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and update values as needed:

```bash
cp .env.example .env
```

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (matches `docker-compose.yml` by default) |
| `JWT_SECRET` | Random secret string (32+ chars) used to sign HTTP-only session cookies |
| `GEMINI_API_KEY` | Google Gemini API key (only needed when `AI_MOCK_MODE=false`) |
| `GEMINI_MODEL` | Gemini model ID (defaults to `gemini-2.0-flash`) |
| `AI_MOCK_MODE` | Set to `true` to use deterministic mock AI responses with zero token spend |

### 3. Start PostgreSQL

```bash
docker compose up -d
```

### 4. Push schema & generate Prisma client

```bash
npx prisma generate
npx prisma db push
```

Optionally seed a demo account (`demo@stockpot.app` / `stockpot123`):

```bash
npm run db:seed
```

### 5. Run the development server

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

## Toggling `AI_MOCK_MODE`

- **Demo / Testing Mode (`AI_MOCK_MODE="true"`):** Both `POST /api/pantry/scan` and `POST /api/recipes/generate` return realistic, deterministic Zod-validated mock data with zero API cost.
- **Live Gemini Mode (`AI_MOCK_MODE="false"`):** Set a valid `GEMINI_API_KEY` in `.env` and restart the server. Stockpot will call the configured `GEMINI_MODEL` and strictly validate the JSON response against Zod schemas before returning it.

## Key Features

- **Human-in-the-loop AI Pantry Scan (`/api/pantry/scan`):** Validates MIME type (`image/jpeg`, `image/png`, `image/webp`) and enforces a 5MB limit. Detected items are never auto-saved — users edit or uncheck items in a review modal before bulk-saving.
- **Smart Inventory Diff (`lib/inventoryDiff.ts`):** Normalizes names (case-insensitive, trimmed, basic singular/plural), converts metric and kitchen units (`g`/`kg`, `ml`/`l`, `tsp`/`tbsp`), flags incompatible units with clear warnings, and merges duplicate unchecked shopping list rows on sync.
- **One-Click Restock:** Move checked shopping list items straight into your pantry inventory.

## Scripts

```bash
npm run dev        # Start Next.js dev server
npm run test       # Run unit tests for lib/inventoryDiff.ts
npm run typecheck  # Run TypeScript type checking
npm run lint       # Run ESLint
npm run build      # Generate Prisma client and build production bundle
```
