# Haawi

**Self-custodial donor-advised funds on QDay Aevum.**

Haawi is a backend-first, decentralized take on Chariot-style donor-advised
funds (DAFs). A donor opens a personal giving fund, deposits tUSD8, recommends
grants to nonprofits, and keeps custody the whole time. Nonprofits register
permissionlessly. Every grant is executed on-chain with a memo hash, so the
grant history is auditable without a custodian.

Built for the **QDay Aevum Builder Challenge** (chain `44005`, tUSD8).

> This repository is the backend and smart-contract layer. It is designed to be
> consumed by a frontend through the HTTP API in `src/app/api` and the OpenAPI
> document at `/api/openapi`.

## Why this is different from a hosted DAF

| Hosted DAF (e.g. Chariot) | Haawi |
| --- | --- |
| Platform custodies the money | Donor's fund contract holds the money |
| Platform approves grants | Donor signs every grant (EIP-712 or direct tx) |
| Platform maintains the nonprofit list | Permissionless on-chain registry |
| Platform can freeze the account | No owner, no pause, no upgrade key |
| DAFpay / card checkout | **Excluded** — crypto-native tUSD8 only |
| Platform database is the ledger | Chain is the ledger; Postgres is an index/cache |

## Architecture

```
┌──────────────┐   unsigned tx / typed data   ┌────────────────────┐
│   Frontend   │ ───────────────────────────▶ │  Next.js API       │
│  (separate)  │ ◀─────────────────────────── │  route handlers    │
└──────┬───────┘   reads, intents, audit      └─────────┬──────────┘
       │ signs & sends                                  │ reads / relays
       ▼                                                ▼
┌──────────────────────────────────────────────────────────────────┐
│ QDay Aevum testnet (chain 44005)                                 │
│  NonprofitRegistry → GivingFundFactory → GivingFund (per donor)  │
│  tUSD8 (6 decimals, EIP-2612 + EIP-3009)                         │
└───────────────────────────────┬──────────────────────────────────┘
                                │ events (1,000-block chunks)
                                ▼
                     ┌────────────────────┐
                     │ Indexer            │
                     │ cron route or      │
                     │ `pnpm indexer`     │
                     └─────────┬──────────┘
                               ▼
                     ┌────────────────────┐
                     │ PostgreSQL/Prisma  │
                     └────────────────────┘
```

The API never holds donor funds or donor keys. It builds **unsigned**
transactions and **EIP-712 typed data**; the donor's wallet signs. An optional
relayer can submit an already-signed grant so the donor does not need tQDAY for
gas.

## Grant lifecycle

```
POST /api/grants/intent
        │  creates Grant(INTENT) + typed data (nonce, deadline, grantId)
        ▼
donor signs typed data
        │
        ├── POST /api/grants/{id}/relay  { signature }   (API relayer pays gas)
        │       └── Grant(SUBMITTED) → Grant(CONFIRMED)
        │
        └── donor submits grantBySig themselves
                └── POST /api/grants/{id}/submit { txHash }
                        └── Grant(CONFIRMED)

Indexer also reconciles GrantPaid events, so the database self-heals if a
client disappears after sending a transaction.
```

Statuses: `INTENT → SUBMITTED → CONFIRMED`, or `FAILED` / `EXPIRED`.

## Contracts

| Contract | Purpose |
| --- | --- |
| `NonprofitRegistry` | Permissionless nonprofit registration. The registering address is the nonprofit identity; payouts can go to a separate wallet. Supports update, deactivate, and metadata hash/URI. |
| `GivingFundFactory` | Deploys one `GivingFund` per advisor and tracks funds by advisor. |
| `GivingFund` | Holds tUSD8 for one advisor. Deposit, withdraw before granting, `grant`, and `grantBySig` with EIP-712. |
| `MockUSD8` | Unit-test token with a simplified EIP-3009 path. **Not deployed to Aevum.** |

### `GivingFund` authorization

- `deposit(amount)` / `depositWithAuthorization(...)` — anyone can add funds.
- `withdraw(amount)` — advisor only, before the money is granted.
- `grant(nonprofit, amount, grantId, memoHash)` — advisor only.
- `grantBySig(...)` — anyone can relay a grant signed by the advisor.

EIP-712 domain: `name = "Haawi Giving Fund"`, `version = "1"`, `chainId`,
`verifyingContract = fund`.

```
Grant(address fund,address nonprofit,uint256 amount,bytes32 grantId,
      bytes32 memoHash,uint256 nonce,uint256 deadline)
```

Replay protection combines a unique `grantId`, the advisor nonce, and a
deadline. The nonprofit must be active in the registry at execution time. The
fund has no owner, no upgrade path, and takes no fee.

## Quickstart (local, no Docker)

Requirements: Node 22+, pnpm 12+, and a local PostgreSQL (the Prisma dev server
is enough).

```bash
pnpm install

# Terminal 1 — local Postgres. Keep it running; copy the printed URL into .env.
pnpm db:local
pnpm db:push

# Terminal 2 — local EVM
pnpm --filter @haawi/contracts node

# Terminal 3 — deploy MockUSD8 + registry + factory and mint test tUSD8
pnpm --filter @haawi/contracts deploy:local
```

Create `.env.local` so the Next server points at the local chain. The
addresses below are deterministic for a fresh Hardhat node deployed with the
included script:

```dotenv
QDAY_RPC_URL="http://127.0.0.1:8545"
QDAY_CHAIN_ID="31337"
QDAY_NETWORK_NAME="Hardhat Local"
QDAY_EXPLORER_URL=""
QDAY_TUSD8_ADDRESS="0x5FbDB2315678afecb367f032d93F642f64180aa3"
QDAY_REGISTRY_ADDRESS="0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512"
QDAY_FUND_FACTORY_ADDRESS="0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0"
QDAY_INDEXER_START_BLOCK="0"
RELAYER_PRIVATE_KEY="0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6"
```

That relayer key is Hardhat account #3 — a publicly known test key. Never use it
anywhere real.

```bash
# Terminal 4 — API
pnpm dev

# Terminal 5 — full end-to-end demo
DEMO_NETWORK=localhost pnpm demo
```

The demo registers a nonprofit, creates a fund, deposits 1 tUSD8, creates a
grant intent, signs it with the advisor wallet, relays it (or submits it
directly if no relayer is configured), waits for confirmation, and verifies the
CSV audit export. The grant itself is 0.5 tUSD8, so a single faucet claim is
enough for a live run.

For Aevum, leave `DEMO_NETWORK=aevum` (the default in `.env.example`) and run
`pnpm demo` after `pnpm deploy:aevum`.

## Deploy to QDay Aevum

1. Fund a fresh test wallet:
   - **tQDAY (gas):** claim at <https://faucet.qday.info> (tQDAY tab, any
     recipient address) or with the QDay Discord `/faucet <address>` command.
   - **tUSD8 (the grant token):** claim at <https://faucet.qday.info> (tUSD8
     tab). This faucet uses a Trellis Wallet email and sends 1 tUSD8 per 24h to
     your linked main wallet; transfer that tUSD8 to the deployer wallet (or use
     the Trellis wallet as the advisor).
   - The demo needs only **1 tUSD8**: it deposits 1 and grants 0.5.
   - Check the faucets and your wallet any time with `pnpm faucet:status`. If the
     tQDAY faucet shows `EMPTY`, wait for the QDay team to top it up or ask in
     their Discord for testnet tQDAY.
2. Put the wallet key in `.env` as `QDAY_DEPLOYER_PRIVATE_KEY`. The same key can
   play the nonprofit, advisor, and relayer roles for a one-wallet demo.
3. Deploy:

```bash
pnpm deploy:aevum
```

This compiles, deploys, writes `contracts/deployments/aevum.json`, and updates
`.env` with the token, registry, factory, indexer start block, and the matching
`NEXT_PUBLIC_*` addresses.

4. Set `RELAYER_PRIVATE_KEY` if you want gasless grants (it can be the same test
   wallet), and a strong `CRON_SECRET`.
5. Apply migrations and start:

```bash
pnpm db:deploy
pnpm build
pnpm start

# In a second process, either run the long-lived indexer:
pnpm indexer
# or call GET/POST /api/cron/index from your scheduler with
# Authorization: Bearer $CRON_SECRET
```

Aevum notes:

- EVM is **Shanghai**; the contracts compile with `evmVersion: "shanghai"`.
- `eth_getLogs` is capped at **1,000 blocks**; the indexer chunks accordingly.
- No WebSocket RPC; the indexer polls over HTTPS.
- Deploy and relay transactions use **legacy type-0** transactions.
- Blockscout verification is attempted manually; the explorer's contract
  verification flow has been unreliable on Aevum. Source and commit links are
  the fallback.

## Deploy to Vercel (one project)

The API is a single Next.js app at the repository root, so the whole backend
runs as one Vercel project. Contracts are deployed separately with Hardhat;
Vercel hosts the API, database access, and the indexer cron.

1. Create a Postgres database (Vercel Postgres/Neon, Supabase, or Railway).
2. Import the repository into Vercel with the **root directory** set to the
   repository root and the framework preset **Next.js**.
3. Add the environment variables:
   - `DATABASE_URL` — pooled runtime URL
   - `DIRECT_URL` — direct (non-pooled) URL used by migrations
   - `QDAY_RPC_URL`, `QDAY_CHAIN_ID`, `QDAY_EXPLORER_URL`, `QDAY_TUSD8_ADDRESS`
   - `QDAY_REGISTRY_ADDRESS`, `QDAY_FUND_FACTORY_ADDRESS`, `QDAY_INDEXER_START_BLOCK`
   - `RELAYER_PRIVATE_KEY` — optional, for gasless grants
   - `CRON_SECRET` — random string; Vercel Cron sends it as a bearer token
   - `CORS_ORIGINS` — optional frontend origin allowlist
4. Vercel runs `pnpm vercel-build`, which applies migrations, generates the
   Prisma client, and builds Next.js. No separate migration step is required.
5. `vercel.json` registers a daily cron at `/api/cron/index`. The Hobby plan
   only allows daily crons; on Pro, change the schedule to `0 * * * *` (hourly)
   or `*/10 * * * *`. The demo also calls the index route itself, so the live
   demo does not depend on the cron.
6. Deploy the contracts first (`pnpm deploy:aevum`), then set the registry,
   factory, and start-block variables. If you deploy Vercel first, chain routes
   return `503 not_configured` until the addresses are set and you redeploy.

The long-lived `pnpm indexer` worker is for local or self-hosted runs. On
Vercel, the cron route is the indexer.

## API

All responses are JSON unless noted. Errors use
`{ "error": string, "code": string, "details"?: unknown }`.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/config` | Chain, token, contract addresses, endpoint map |
| `GET` | `/api/health` | Database + RPC health |
| `GET` | `/api/nonprofits?q=&active=&limit=` | List indexed nonprofits |
| `POST` | `/api/nonprofits/intent` | Build `register(...)` tx + metadata hash |
| `GET` | `/api/nonprofits/{address}` | One indexed nonprofit |
| `GET` | `/api/funds?advisor=&limit=` | List indexed funds |
| `POST` | `/api/funds/intent` | Build `createFund(name)` tx |
| `GET` | `/api/funds/{address}` | Fund + live on-chain balances |
| `POST` | `/api/funds/{address}/deposit/intent` | Build sequential approve + deposit txs |
| `POST` | `/api/funds/{address}/withdraw/intent` | Build an advisor-only withdraw tx |
| `GET` | `/api/grants?fund=&nonprofit=&status=&limit=` | List grants |
| `POST` | `/api/grants/intent` | Create intent + EIP-712 typed data |
| `GET` | `/api/grants/{id}` | Grant by database id or on-chain grantId |
| `POST` | `/api/grants/{id}/relay` | Relay an advisor-signed grant |
| `POST` | `/api/grants/{id}/submit` | Report a self-submitted tx hash |
| `GET` | `/api/grants/export?nonprofit=` | CSV audit export |
| `GET`/`POST` | `/api/cron/index` | One indexing pass (Bearer `CRON_SECRET`) |
| `GET` | `/api/openapi` | OpenAPI 3.1 document |

### Example: create a grant intent

```bash
curl -s -X POST http://localhost:3000/api/grants/intent \
  -H 'content-type: application/json' \
  -d '{
    "fundAddress": "0x...",
    "nonprofitAddress": "0x...",
    "amount": "10.00",
    "memo": "Clean water"
  }'
```

The response contains `grant` (including `id`), `typedData` (sign with the fund
advisor wallet), and `next.relay` / `next.submit` links. Amounts are decimal
strings with at most 6 places; raw values are 6-decimal integers. In the JSON
typed data, `amount`, `nonce`, and `deadline` are decimal **strings** — convert
them to `BigInt` before signing.

### Example: relay

```bash
curl -s -X POST http://localhost:3000/api/grants/<id>/relay \
  -H 'content-type: application/json' \
  -d '{"signature":"0x..."}'
```

If no relayer is configured the route returns `503 relayer_unavailable`; the
frontend can submit `grantBySig` itself and report the hash to `/submit`.

## Data model

- `Nonprofit` — registry mirror: address, payout, metadata, active flag, block.
- `Fund` — factory mirror: address, advisor, name, creation block.
- `Grant` — intent and execution record: grantId, amount (raw), memo + memoHash,
  status, txHash, block, signer, nonce, expiry.
- `IndexerCursor` — last indexed block per contract.
- `AuditLog` — reserved for operational actions.

The database is a cache. Contract events are the source of truth, and the
indexer is idempotent (`upsert` by address/grantId).

## Security model and limits

**Properties**

- Non-custodial: only the advisor can withdraw or authorize a grant.
- Replay-safe: unique grantId + nonce + deadline.
- Nonprofit must be active at grant time; payout comes from the registry.
- No owner, pause, proxy, or fee.
- The API cannot move funds; it only builds transactions and verifies
  signatures before relaying.
- Grant memos are committed on-chain as `keccak256(memo)`; the text stays in the
  database.

**Known limits (hackathon scope)**

- The registry is permissionless, so it can contain spam or unverified
  organizations. Curation/verification is a frontend/product concern.
- One advisor per fund. Multi-advisor and recurring grants are future work.
- The relayer is optional and can censor; users can always self-submit.
- The indexer is trusted for read convenience. A compromised database cannot
  change on-chain balances or grant outcomes.
- No fiat on-ramp, card checkout, or DAFpay integration by design.

## Repository layout

```
contracts/                 Hardhat 2 workspace
  contracts/               Solidity sources
  test/Haawi.ts            10 contract tests
  scripts/deploy*.ts       local + Aevum deployment
  deployments/             generated deployment JSON
prisma/
  schema.prisma            data model
  migrations/              SQL migrations
scripts/
  demo.ts                  end-to-end API + chain demo
  indexer.ts               long-lived indexer worker
  faucet-status.ts         check testnet faucet and wallet balances
docs/
  DEMO.md                  recording script
  SUBMISSION.md            hackathon checklist
src/
  app/api/                 Next.js route handlers
  lib/                     chain, ABIs, indexer, serializers, validation
```

## Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the API |
| `pnpm build` | Prisma generate + production build |
| `pnpm lint` | ESLint |
| `pnpm demo` | End-to-end grant flow |
| `pnpm indexer` | Poll and index chain events |
| `pnpm faucet:status` | Check faucet and wallet balances |
| `pnpm deploy:aevum` | Deploy and sync `.env` |
| `pnpm --filter @haawi/contracts test` | Contract tests |
| `pnpm --filter @haawi/contracts build` | Compile contracts |
| `pnpm --filter @haawi/contracts deploy:local` | Deploy to Hardhat node |
| `pnpm --filter @haawi/contracts deploy:aevum` | Deploy to Aevum |
| `pnpm db:local` | Start local Prisma Postgres |
| `pnpm db:push` | Sync schema (prototyping) |
| `pnpm db:migrate` | Create a migration |
| `pnpm db:deploy` | Apply migrations |
| `pnpm db:studio` | Open Prisma Studio |

## Frontend integration

1. `GET /api/config` for chain id, RPC, token, and contract addresses.
2. Wallet connect (viem/wagmi/RainbowKit are not installed yet — add them in the
   frontend workspace).
3. Registration/fund/deposit: POST the matching `/intent` route, then send the
   returned transaction(s) in order.
4. Grant: POST `/api/grants/intent`, sign `typedData` with the advisor wallet,
   then POST the signature to `/relay` (or submit `grantBySig` yourself and POST
   `/submit`).
5. Read lists from `/api/nonprofits`, `/api/funds`, `/api/grants`; export
   receipts from `/api/grants/export`.

The full API contract is machine-readable at `GET /api/openapi`. API routes
send permissive CORS headers by default; set `CORS_ORIGINS` to a
comma-separated allowlist when the frontend is on another origin.

## License

MIT. See [`LICENSE`](./LICENSE) and [`NOTICE.md`](./NOTICE.md) for third-party
notices.
