# Haawi

**Self-custodial donor-advised funds on QDay Aevum.**

Haawi is a decentralized take on donor-advised funds (DAFs). A donor opens a personal giving fund, deposits tUSD8, recommends grants to nonprofits, and keeps custody the whole time. Nonprofits register permissionlessly. Every grant is executed on-chain with a memo hash, so the grant history is auditable without a custodian.

Built for the **QDay Aevum Builder Challenge #1** on chain `44005` using tUSD8.

| Resource | Link |
| --- | --- |
| Live app | <https://haawi-ten.vercel.app/> |
| Source code | <https://github.com/ChijiokeDivine/haawi> |
| Demo recording script | [`docs/DEMO.md`](./docs/DEMO.md) |
| Submission checklist | [`docs/SUBMISSION.md`](./docs/SUBMISSION.md) |
| QDay Aevum explorer | <https://explorer-test.qday.info> |
| tQDAY and tUSD8 faucet | <https://faucet.qday.info> |
| QDay community Discord | <https://discord.gg/bYPhjmrSfK> |

## The problem

Hosted donor-advised funds make giving easy, but the platform custodies the money, approves the grants, maintains the nonprofit list, and can freeze an account. The donor gets a dashboard, not ownership.

Haawi moves the important parts on-chain:

- The donor's own `GivingFund` contract holds the tUSD8.
- The donor signs every grant with their wallet.
- The nonprofit registry is open to anyone.
- The grant ledger is public and can be exported as a CSV audit trail.

The API never holds donor funds or donor keys. It builds unsigned transactions and EIP-712 typed data. The donor's wallet signs. An optional relayer can submit an already-signed grant so the donor does not need tQDAY for gas.

## What it does

Haawi delivers one complete stablecoin payment flow on the Aevum testnet:

1. A donor connects an EVM wallet and opens a `GivingFund` through the `GivingFundFactory`.
2. The donor approves and deposits tUSD8 into their fund.
3. A nonprofit registers in the permissionless `NonprofitRegistry` with a payout address and metadata.
4. The donor creates a grant intent. The API validates the fund, balance, nonprofit status, and payout, then returns EIP-712 typed data.
5. The donor signs the grant in their wallet. The grant is relayed through the API or submitted directly by the donor.
6. `GivingFund` verifies the signature, nonce, deadline, and unique grant ID, then transfers tUSD8 to the nonprofit payout address.
7. The indexer reads `GrantPaid`, `NonprofitRegistered`, and `FundCreated` events in 1,000-block chunks and mirrors them into PostgreSQL.
8. The app shows the confirmed grant, explorer links, on-chain state, and a downloadable audit CSV.

The result is a working DAF flow with no custodian, no platform approval queue, no owner key, and no fee.

## Why this is different from a hosted DAF

| Hosted DAF (for example Chariot) | Haawi |
| --- | --- |
| Platform custodies the money | The donor's fund contract holds the money |
| Platform approves grants | The donor signs every grant with EIP-712 or a direct transaction |
| Platform maintains the nonprofit list | Permissionless on-chain registry |
| Platform can freeze the account | No owner, no pause, no upgrade key |
| DAFpay or card checkout | Excluded by design, crypto-native tUSD8 only |
| Platform database is the ledger | The chain is the ledger; PostgreSQL is an index and cache |

## Architecture

```mermaid
flowchart TB
    subgraph Client["Browser"]
        UI["Next.js app and landing page"]
        Wallet["Injected EVM wallet, EIP-1193"]
    end

    subgraph Server["Next.js 16 on Vercel"]
        API["API route handlers"]
        Builder["Transaction and typed-data builder"]
        Relay["Optional gas relayer"]
        Indexer["Indexer cron or worker"]
        DB[("PostgreSQL with Prisma")]
    end

    Chain["QDay Aevum testnet, chain 44005"]
    Payout["Nonprofit payout wallets"]

    UI --> API
    API --> Builder
    Builder -->|"unsigned tx and EIP-712 payloads"| Wallet
    Wallet -->|"signed tx or signature"| API
    API --> Relay
    Relay --> Chain
    API --> DB
    Indexer --> DB
    DB --> API
    Chain -->|"events in 1,000-block chunks"| Indexer
    Chain -->|"tUSD8 transfers"| Payout
```

The API is stateless with respect to funds. It has no endpoint that can move donor money. The only server-side signing key is the optional relayer, which can submit a valid advisor signature but cannot create one.

## Grant lifecycle

```text
POST /api/grants/intent
        |
        |  creates Grant(INTENT) plus EIP-712 typed data
        |  (nonce, deadline, unique grantId, memo hash)
        v
Donor signs typed data
        |
        +-- POST /api/grants/{id}/relay { signature }
        |       API relayer pays gas and calls grantBySig
        |       Grant(SUBMITTED) -> Grant(CONFIRMED)
        |
        +-- Donor submits grantBySig directly
                POST /api/grants/{id}/submit { txHash }
                Grant(CONFIRMED)
```

Statuses are `INTENT`, `SUBMITTED`, `CONFIRMED`, `FAILED`, and `EXPIRED`.

The indexer also reconciles `GrantPaid` events, so the database self-heals if a client disappears after sending a transaction.

## Deployed contracts

All addresses below are live on the **QDay Aevum testnet**. Only test tokens are used. No token is issued or promised.

| Item | Value |
| --- | --- |
| Network | QDay Aevum Testnet, the official testnet for QDay.io |
| Chain ID | `44005` |
| RPC URL | <https://rpc-test.qday.info> |
| Explorer | <https://explorer-test.qday.info> |
| Native gas token | tQDAY |
| Payment token | tUSD8, 6 decimals, EIP-2612 and EIP-3009 |
| tUSD8 address | `0x456569838f1d43009A91ebA4263147Afd7233483` |
| NonprofitRegistry | `0xc50E95b8b6a5DBE0d1aBf46571B36A4F5ba7456F` |
| Registry deployment block | `5265693` |
| GivingFundFactory | `0x1397ba228793962a71eB0E507d38B5a3ce7C97fA` |
| Factory deployment block | `5265698` |
| Multicall3 | `0xcA11bde05977b3631167028862bE2a173976CA11` |
| Deployment timestamp | `2026-12-09T08:01:37.913Z` |

Explorer links:

- tUSD8: <https://explorer-test.qday.info/address/0x456569838f1d43009A91ebA4263147Afd7233483>
- NonprofitRegistry: <https://explorer-test.qday.info/address/0xc50E95b8b6a5DBE0d1aBf46571B36A4F5ba7456F>
- GivingFundFactory: <https://explorer-test.qday.info/address/0x1397ba228793962a71eB0E507d38B5a3ce7C97fA>

Deployment metadata is committed in [`contracts/deployments/aevum.json`](./contracts/deployments/aevum.json). Contract source is public in [`contracts/contracts`](./contracts/contracts). Solidity `0.8.24`, optimizer enabled with 200 runs, EVM version `shanghai`.

## Features

### For donors

- Self-custodial `GivingFund` per advisor, with no owner, no pause switch, and no upgrade key.
- Deposit tUSD8 with a standard ERC-20 approval or an EIP-3009 authorization.
- Withdraw ungranted funds at any time.
- Grant directly, or sign off-chain with EIP-712 and let any relayer submit it.
- Optional gasless grants: the relayer pays tQDAY, the donor still signs the grant.
- Replay-safe grants with a unique `grantId`, an advisor nonce, and a deadline.
- Full grant history, status feedback, transaction hashes, explorer links, and CSV export.
- Plain-language wallet errors for rejected requests, wrong networks, and missing gas.

### For nonprofits

- Permissionless registration with no admin approval.
- Separate payout address from the registering admin address.
- Update payout details or metadata at any time.
- Deactivate and reactivate without losing history.
- Public on-chain identity that any fund can verify before granting.

### For developers

- REST API with an OpenAPI 3.1 document at `/api/openapi`.
- Transaction intent endpoints that return unsigned transactions for wallet signing.
- EIP-712 typed-data endpoint for grants.
- Idempotent PostgreSQL indexer with 1,000-block chunks for the Aevum `eth_getLogs` limit.
- Wallet-facing JSON-RPC proxy at `/api/rpc` that avoids Aevum nonce stalls before signing.
- Contract tests, an end-to-end demo script, and a faucet status script.

## Tech stack

| Layer | Technology |
| --- | --- |
| Web app | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Wallet | Injected EIP-1193 provider, viem |
| API | Next.js route handlers, Zod validation |
| Contracts | Solidity 0.8.24, Hardhat 2, OpenZeppelin Contracts 5 |
| Indexing | viem event logs in 1,000-block chunks |
| Database | PostgreSQL, Prisma 7, Prisma Postgres adapter |
| Hosting | Vercel for the app, API, and cron indexer |
| Chain | QDay Aevum testnet, chain 44005, tUSD8 |

## Smart contracts

| Contract | Purpose |
| --- | --- |
| `NonprofitRegistry` | Permissionless nonprofit registration. The registering address is the nonprofit identity. Payouts can go to a separate wallet. Supports update, deactivate, metadata hash, and metadata URI. |
| `GivingFundFactory` | Deploys one `GivingFund` per advisor and tracks funds by advisor. |
| `GivingFund` | Holds tUSD8 for one advisor. Supports deposit, EIP-3009 deposit, withdraw, direct grant, and EIP-712 `grantBySig`. |
| `MockUSD8` | Unit-test token with a simplified EIP-3009 path. Not deployed to Aevum. |

### `GivingFund` authorization

- `deposit(amount)` lets anyone add funds.
- `depositWithAuthorization(...)` pulls tUSD8 with an EIP-3009 authorization.
- `withdraw(amount)` is advisor only and only for ungranted funds.
- `grant(nonprofit, amount, grantId, memoHash)` is advisor only.
- `grantBySig(...)` lets anyone relay a grant signed by the advisor.

EIP-712 domain:

```text
name = "Haawi Giving Fund"
version = "1"
chainId = 44005
verifyingContract = fund address
```

Grant type:

```text
Grant(
  address fund,
  address nonprofit,
  uint256 amount,
  bytes32 grantId,
  bytes32 memoHash,
  uint256 nonce,
  uint256 deadline
)
```

Replay protection combines a unique `grantId`, the advisor nonce, and a deadline. The nonprofit must be active in the registry at execution time, and the payout address is resolved from the registry on-chain. The fund has no owner, no upgrade path, and takes no fee.

### `NonprofitRegistry` interface

```solidity
function register(address payout, bytes32 metadataHash, string calldata metadataURI) external;
function update(address payout, bytes32 metadataHash, string calldata metadataURI) external;
function setActive(bool active) external;
function isActive(address admin) external view returns (bool);
function payoutOf(address admin) external view returns (address);
function get(address admin) external view returns (Nonprofit memory);
```

### `GivingFund` interface

```solidity
function deposit(uint256 amount) external;
function depositWithAuthorization(
  address from,
  uint256 amount,
  uint256 validAfter,
  uint256 validBefore,
  bytes32 authNonce,
  uint8 v,
  bytes32 r,
  bytes32 s
) external;
function withdraw(uint256 amount) external;
function grant(address nonprofit, uint256 amount, bytes32 grantId, bytes32 memoHash) external;
function grantBySig(
  address nonprofit,
  uint256 amount,
  bytes32 grantId,
  bytes32 memoHash,
  uint256 deadline,
  uint8 v,
  bytes32 r,
  bytes32 s
) external;
function balance() external view returns (uint256);
function grantDigest(
  address nonprofit,
  uint256 amount,
  bytes32 grantId,
  bytes32 memoHash,
  uint256 nonce,
  uint256 deadline
) external view returns (bytes32);
```

## Quickstart for local development

Requirements:

- Node.js 22 or newer
- pnpm 12 or newer
- PostgreSQL. The Prisma dev server is enough, or use Docker.

```bash
pnpm install

# Terminal 1: local Postgres. Keep it running and copy the printed URL into .env.
pnpm db:local
pnpm db:push

# Terminal 2: local EVM node
pnpm --filter @haawi/contracts node

# Terminal 3: deploy MockUSD8, registry, and factory, then mint test tUSD8
pnpm --filter @haawi/contracts deploy:local
```

Create `.env.local` so the Next.js app points at the local chain. These addresses are deterministic for a fresh Hardhat node deployed with the included script:

```dotenv
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXT_PUBLIC_QDAY_NETWORK="Hardhat Local"
NEXT_PUBLIC_QDAY_CHAIN_ID="31337"
NEXT_PUBLIC_QDAY_RPC_URL="http://127.0.0.1:8545"
NEXT_PUBLIC_QDAY_EXPLORER_URL=""
NEXT_PUBLIC_QDAY_NATIVE_SYMBOL="tQDAY"
NEXT_PUBLIC_TUSD8_ADDRESS="0x5FbDB2315678afecb367f032d93F642f64180aa3"
NEXT_PUBLIC_REGISTRY_ADDRESS="0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512"
NEXT_PUBLIC_FUND_FACTORY_ADDRESS="0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0"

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

That relayer key is Hardhat account #3, a publicly known test key. Never use it anywhere real.

```bash
# Terminal 4: API and app
pnpm dev

# Terminal 5: full end-to-end demo
DEMO_NETWORK=localhost pnpm demo
```

The demo registers a nonprofit, creates a fund, deposits 1 tUSD8, creates a grant intent, signs it with the advisor wallet, relays it, or submits it directly when no relayer is configured, waits for confirmation, and verifies the CSV audit export. The grant itself is 0.5 tUSD8, so a single faucet claim is enough for a live run.

For Aevum, leave `DEMO_NETWORK=aevum`, which is the default in `.env.example`, and run `pnpm demo` after `pnpm deploy:aevum`.

### Environment variables

Copy `.env.example` to `.env` and fill in the required values. Next.js and the Prisma CLI read `.env`. Use `.env.local` for local overrides.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by Prisma at runtime. |
| `DIRECT_URL` | Optional | Direct, non-pooled database URL for migrations on hosted Postgres. |
| `NEXT_PUBLIC_APP_NAME` | Optional | App name shown in the UI. |
| `NEXT_PUBLIC_APP_URL` | Optional | Public app URL used in links and API examples. |
| `NEXT_PUBLIC_REPO_URL` | Optional | Public repository link. |
| `NEXT_PUBLIC_QDAY_NETWORK` | Optional | Wallet network name. Defaults to QDay Aevum Testnet. |
| `NEXT_PUBLIC_QDAY_CHAIN_ID` | Optional | Wallet chain ID. Defaults to `44005`. |
| `NEXT_PUBLIC_QDAY_RPC_URL` | Optional | Public RPC used by the browser. Defaults to `https://rpc-test.qday.info`. |
| `NEXT_PUBLIC_QDAY_EXPLORER_URL` | Optional | Explorer base URL. |
| `NEXT_PUBLIC_QDAY_FAUCET_URL` | Optional | Faucet link shown in the app. |
| `NEXT_PUBLIC_QDAY_NATIVE_SYMBOL` | Optional | Native gas symbol. Defaults to tQDAY. |
| `NEXT_PUBLIC_TUSD8_ADDRESS` | Optional | tUSD8 address. Defaults to the Aevum deployment. |
| `NEXT_PUBLIC_MULTICALL3_ADDRESS` | Optional | Multicall3 address on Aevum. |
| `NEXT_PUBLIC_REGISTRY_ADDRESS` | Yes | `NonprofitRegistry` address used by the app. |
| `NEXT_PUBLIC_FUND_FACTORY_ADDRESS` | Yes | `GivingFundFactory` address used by the app. |
| `NEXT_PUBLIC_WC_PROJECT_ID` | Optional | WalletConnect or Reown project ID. Browser wallets work without it. |
| `QDAY_RPC_URL` | Yes | Server-side RPC URL. |
| `QDAY_CHAIN_ID` | Yes | Server-side chain ID. |
| `QDAY_NETWORK_NAME` | Optional | Server-side network name. |
| `QDAY_EXPLORER_URL` | Optional | Server-side explorer URL, also used by the RPC proxy. |
| `QDAY_NATIVE_SYMBOL` | Optional | Server-side native token symbol. |
| `QDAY_TUSD8_ADDRESS` | Yes | tUSD8 address used by the server. |
| `QDAY_REGISTRY_ADDRESS` | Yes | Registry address used by the server and indexer. |
| `QDAY_FUND_FACTORY_ADDRESS` | Yes | Factory address used by the server and indexer. |
| `QDAY_INDEXER_START_BLOCK` | Yes on public networks | Block to start indexing from. Use the registry deployment block. |
| `QDAY_GAS_PRICE_WEI` | Optional | Legacy gas price for Aevum transactions. Defaults to `1000000000`. |
| `INDEXER_POLL_MS` | Optional | Poll interval for the long-lived indexer. |
| `CRON_SECRET` | Recommended | Bearer token required by `/api/cron/index`. |
| `RELAYER_PRIVATE_KEY` | Optional | Fresh test wallet used for gasless grant relays. |
| `QDAY_DEPLOYER_PRIVATE_KEY` | For deployment | Fresh test wallet used by Hardhat to deploy contracts. |
| `CORS_ORIGINS` | Optional | Comma-separated allowlist of browser origins. Empty allows any origin. |
| `TRUSTED_IP_HEADER` | Optional | Header set by the host with the real client IP, for example `x-vercel-forwarded-for`. |
| `DEMO_NETWORK` | For the demo | `aevum` or `localhost`. |
| `DEMO_API_URL` | For the demo | API base URL. Defaults to `http://localhost:3000`. |
| `DEMO_DEPLOYER_KEY` | For the demo | Deployer key used by the demo script. |
| `DEMO_NONPROFIT_KEY` | For the demo | Nonprofit key used by the demo script. |
| `DEMO_ADVISOR_KEY` | For the demo | Advisor key used by the demo script. |
| `DEMO_RELAYER_KEY` | For the demo | Relayer key used by the demo script. |
| `DEMO_PAYOUT_ADDRESS` | Optional | Receive-only address for nonprofit payouts in the demo. |

Never prefix a private key or secret with `NEXT_PUBLIC_`. Values with that prefix are shipped to the browser.

## Deploy to QDay Aevum

1. Fund a fresh test wallet.
   - **tQDAY for gas:** claim at <https://faucet.qday.info> on the tQDAY tab, or use the QDay Discord `/faucet <address>` command.
   - **tUSD8 for the grant:** claim at <https://faucet.qday.info> on the tUSD8 tab. This faucet uses a Trellis Wallet email and sends 1 tUSD8 per 24 hours to your linked main wallet. Transfer that tUSD8 to the deployer wallet, or use the Trellis wallet as the advisor.
   - The demo needs only 1 tUSD8. It deposits 1 and grants 0.5.
   - Check faucets and wallet balances at any time with `pnpm faucet:status`. If the tQDAY faucet shows `EMPTY`, wait for the QDay team to top it up or ask in their Discord for testnet tQDAY.
2. Put the wallet key in `.env` as `QDAY_DEPLOYER_PRIVATE_KEY`. The same key can play the nonprofit, advisor, and relayer roles for a one-wallet demo.
3. Deploy:

```bash
pnpm deploy:aevum
```

This compiles, deploys, writes `contracts/deployments/aevum.json`, and updates `.env` with the token, registry, factory, indexer start block, and the matching `NEXT_PUBLIC_*` addresses.

4. Set `RELAYER_PRIVATE_KEY` if you want gasless grants. It can be the same test wallet. Set a strong `CRON_SECRET`.
5. Apply migrations and start:

```bash
pnpm db:deploy
pnpm build
pnpm start
```

6. Run the indexer in a second process:

```bash
pnpm indexer
```

Or call `GET` or `POST /api/cron/index` from a scheduler with `Authorization: Bearer $CRON_SECRET`.

### Deploy the app to Vercel

The app is a single Next.js project at the repository root, so the web app, API, database access, and indexer cron run as one Vercel project. Contracts are deployed separately with Hardhat.

1. Create a Postgres database with Vercel Postgres, Neon, Supabase, or Railway.
2. Import the repository into Vercel with the root directory set to the repository root and the framework preset set to Next.js.
3. Add the environment variables:
   - `DATABASE_URL` for pooled runtime access
   - `DIRECT_URL` for direct, non-pooled migrations
   - `QDAY_RPC_URL`, `QDAY_CHAIN_ID`, `QDAY_EXPLORER_URL`, `QDAY_TUSD8_ADDRESS`
   - `QDAY_REGISTRY_ADDRESS`, `QDAY_FUND_FACTORY_ADDRESS`, `QDAY_INDEXER_START_BLOCK`
   - `NEXT_PUBLIC_QDAY_*`, `NEXT_PUBLIC_TUSD8_ADDRESS`, `NEXT_PUBLIC_REGISTRY_ADDRESS`, `NEXT_PUBLIC_FUND_FACTORY_ADDRESS`
   - `RELAYER_PRIVATE_KEY`, optional, for gasless grants
   - `CRON_SECRET`, a random string. Vercel Cron sends it as a bearer token.
   - `CORS_ORIGINS`, optional frontend origin allowlist
4. Vercel runs `pnpm vercel-build`, which applies migrations, generates the Prisma client, and builds Next.js.
5. `vercel.json` registers a daily cron at `/api/cron/index`. The Hobby plan only allows daily crons. On Pro, change the schedule to hourly or every 10 minutes. The demo also calls the index route itself, so the live demo does not depend on the cron.
6. Deploy the contracts first, then set the registry, factory, and start-block variables. If Vercel is deployed first, chain routes return `503 not_configured` until the addresses are set and the project is redeployed.

The long-lived `pnpm indexer` worker is for local or self-hosted runs. On Vercel, the cron route is the indexer.

## API

All responses are JSON unless noted. Errors use `{ "error": string, "code": string, "details"?: unknown }`.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/config` | Chain, token, contract addresses, and endpoint map |
| `GET` | `/api/health` | Database and RPC health |
| `GET` | `/api/nonprofits?q=&active=&limit=` | List indexed nonprofits |
| `POST` | `/api/nonprofits/intent` | Build a `register(...)` transaction and metadata hash |
| `GET` | `/api/nonprofits/{address}` | One indexed nonprofit |
| `GET` | `/api/funds?advisor=&limit=` | List indexed funds |
| `POST` | `/api/funds/intent` | Build a `createFund(name)` transaction |
| `GET` | `/api/funds/{address}` | Fund plus live on-chain balances |
| `POST` | `/api/funds/{address}/deposit/intent` | Build sequential approve and deposit transactions |
| `POST` | `/api/funds/{address}/withdraw/intent` | Build an advisor-only withdraw transaction |
| `GET` | `/api/grants?fund=&nonprofit=&status=&limit=` | List grants |
| `POST` | `/api/grants/intent` | Create an intent and EIP-712 typed data |
| `GET` | `/api/grants/{id}` | Grant by database ID or on-chain grant ID |
| `POST` | `/api/grants/{id}/relay` | Relay an advisor-signed grant |
| `POST` | `/api/grants/{id}/submit` | Report a self-submitted transaction hash |
| `GET` | `/api/grants/export?nonprofit=` | CSV audit export |
| `GET` and `POST` | `/api/cron/index` | One indexing pass with Bearer `CRON_SECRET` |
| `GET` | `/api/openapi` | OpenAPI 3.1 document |
| `POST` | `/api/rpc` | Wallet-facing JSON-RPC proxy for Aevum |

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

The response contains `grant` with its `id`, `typedData` to sign with the fund advisor wallet, and `next.relay` and `next.submit` links. Amounts are decimal strings with at most 6 places. Raw values are 6-decimal integers. In the JSON typed data, `amount`, `nonce`, and `deadline` are decimal strings. Convert them to `BigInt` before signing.

### Example: relay a signed grant

```bash
curl -s -X POST http://localhost:3000/api/grants/<id>/relay \
  -H 'content-type: application/json' \
  -d '{"signature":"0x..."}'
```

If no relayer is configured, the route returns `503 relayer_unavailable`. The frontend can submit `grantBySig` itself and report the hash to `/submit`.

### Example: check configuration

```bash
curl -s https://haawi-ten.vercel.app/api/config
```

The response never includes private keys. It exposes only public chain, token, and contract configuration plus whether a relayer is configured.

## Data model

- `Nonprofit`: registry mirror with address, payout, metadata, active flag, registration block, and transaction.
- `Fund`: factory mirror with address, advisor, name, and creation block.
- `Grant`: intent and execution record with grant ID, raw amount, memo, memo hash, status, transaction hash, block, signer, nonce, and expiry.
- `IndexerCursor`: last indexed block per contract.
- `AuditLog`: reserved for operational actions.

The database is a cache. Contract events are the source of truth, and the indexer is idempotent through upserts by address and grant ID.

## Indexer and Aevum constraints

- Aevum caps `eth_getLogs` at **1,000 blocks**, so the indexer requests fixed-size chunks and saves a cursor after each pass.
- Aevum has no WebSocket RPC, so the indexer polls over HTTPS.
- Aevum EVM is **Shanghai**. Contracts compile with `evmVersion: "shanghai"`.
- Deploy and relay transactions use **legacy type-0** transactions with a fixed gas price.
- `eth_getTransactionCount` on the public RPC can stall before a wallet signature. The app registers `/api/rpc` as the wallet RPC. The proxy answers the chain ID locally, serves the nonce from the explorer index with a short cache, forwards everything else upstream unchanged, and keeps a nonce floor for transactions it has seen.
- Explorer verification on Aevum has been unreliable. Contract source, compiler settings, and deployment metadata are all committed to the repository so anyone can reproduce and verify the deployment.

## Security model and controls

### Properties

- Non-custodial: only the advisor can withdraw or authorize a grant.
- Replay-safe: unique `grantId` plus advisor nonce plus deadline.
- The nonprofit must be active at grant time, and the payout address comes from the registry.
- No owner, no pause, no proxy, and no fee in `GivingFund`.
- The API cannot move funds. It only builds transactions and verifies signatures before relaying.
- Grant memos are committed on-chain as `keccak256(memo)`. The memo text stays in the database.
- Private keys are never sent to the browser. Only `NEXT_PUBLIC_*` values are public.
- The relayer is optional and can only submit a grant that the advisor already signed.
- Users review and approve every transaction in their own wallet, and the UI shows plain-language errors.
- Every grant has an on-chain transaction hash and explorer link, and the CSV export provides an independent audit trail.
- Grant authorization can be revoked by simply not signing a new grant. Funds can be withdrawn before a grant is executed, and there is no session key or persistent allowance over the fund.

### Known limits at hackathon scope

- The registry is permissionless, so it can contain spam or unverified organizations. Curation and verification are product concerns for the frontend.
- One advisor per fund. Multi-advisor funds and recurring grants are future work.
- The relayer is optional and can censor. Users can always self-submit the same signed grant.
- The indexer is trusted for read convenience. A compromised database cannot change on-chain balances or grant outcomes.
- No fiat on-ramp, card checkout, or DAFpay integration by design.
- Contracts have not been audited. This is testnet software and must not be used with real funds.

## Testing and verification

```bash
pnpm lint
pnpm build
pnpm --filter @haawi/contracts test
pnpm faucet:status
```

The contract suite covers 10 cases:

- Nonprofit registration, duplicate rejection, and admin-only updates
- Deposit and withdraw before a grant
- Grant payout to the nonprofit payout address
- Rejection of duplicate grant IDs, inactive nonprofits, and non-advisors
- EIP-712 `grantBySig` relayed by a third party
- Rejection of expired signatures and wrong signers
- EIP-3009 deposit path
- Fund tracking by advisor

The end-to-end demo is the integration test:

```bash
pnpm demo
```

It prints every transaction hash, verifies the API state, and checks the CSV audit export. On localhost the hashes are not explorer links. On Aevum they are.

## Frontend integration

The web app in this repository already implements the full flow:

1. Connect an injected EVM wallet and switch to Aevum.
2. Read `/api/config` for chain ID, RPC URL, token, and contract addresses.
3. Register a nonprofit or open a fund with the matching `/intent` route, then send the returned transactions in order.
4. Deposit tUSD8 with the approve and deposit sequence from `/api/funds/{address}/deposit/intent`.
5. Create a grant with `POST /api/grants/intent`, sign the returned `typedData` with the advisor wallet, then post the signature to `/relay` or submit `grantBySig` yourself and post the hash to `/submit`.
6. Read lists from `/api/nonprofits`, `/api/funds`, and `/api/grants`, and export receipts from `/api/grants/export`.

The full API contract is machine-readable at `GET /api/openapi`. API routes send permissive CORS headers by default. Set `CORS_ORIGINS` to a comma-separated allowlist when the frontend runs on another origin.

App routes:

| Route | Purpose |
| --- | --- |
| `/` | Public landing page with the product story, flow, nonprofit examples, and FAQ |
| `/dashboard` | Fund overview, balance, recent grants, supported causes, and network status |
| `/fund` | Open a fund, deposit tUSD8, withdraw, and view on-chain balances |
| `/grants` | Create, sign, relay, and review grants |
| `/nonprofits` | Browse and register nonprofits, then grant directly |
| `/activity` | Audit ledger of every grant, status, and transaction |
| `/developers` | API health, contract configuration, EIP-712 domain, and endpoint examples |

## Roadmap

- Mainnet launch on QDay with real stablecoin settlement.
- Recurring grants with scoped, expiring authorization instead of one-off signatures.
- Multi-advisor funds with role-based permissions and spend caps.
- Nonprofit curation, verification badges, and impact reporting.
- More payment rails, including EIP-3009 sponsored deposits and batch payouts.
- Account abstraction and smart accounts for social recovery and session-scoped automation.
- Mobile client on top of the existing OpenAPI contract.
- Independent security audit before real funds are accepted.

## Hackathon submission

Haawi is submitted to **Aevum Builder Challenge #1** as a stablecoin payment application on the Aevum testnet.

### Deliverables

- **Open source codebase:** <https://github.com/ChijiokeDivine/haawi>
- **Aevum blockchain integration:** `NonprofitRegistry`, `GivingFundFactory`, and `GivingFund` deployed on chain `44005`, using tUSD8 and EIP-712 grant authorization. Addresses and deployment blocks are listed above.
- **Live deployment:** <https://haawi-ten.vercel.app/>. The contracts are live on Aevum testnet and the app runs as one Vercel project.
- **Video pitch and demo:** recording script in [`docs/DEMO.md`](./docs/DEMO.md). The top 5 projects are invited to a 3 to 5 minute live presentation.
- **Project documentation:** this README covers the problem, architecture, workflows, technology, API examples, environment variables, testnet addresses, known constraints, and reproduction steps.
- **No malicious code:** Haawi does not attack the platform or other participants, does not contain hidden fund transfers, and only uses test tokens on testnet.

### Submission checklist

- [x] Public repository with app, API, contracts, migrations, tests, and docs
- [x] Self-custodial DAF flow on QDay Aevum using tUSD8
- [x] Permissionless nonprofit registry with no admin approval
- [x] EIP-712 signed grants with replay and expiry protection
- [x] Optional gasless relayer
- [x] PostgreSQL indexer with 1,000-block chunks for the Aevum log limit
- [x] Wallet-facing RPC proxy for reliable signing
- [x] REST API, OpenAPI document, and CORS
- [x] End-to-end demo script
- [x] Contract tests, lint, and production build
- [x] Live Aevum contract deployment
- [ ] Demo video recording
- [ ] Final submission form

## About Aevum Builder Challenge #1

Aevum Builder Challenge #1 is a free, online hackathon for developers worldwide. Builders are challenged to ship practical stablecoin payment related applications on the Aevum testnet, the official testnet for QDay.io, using tUSD8. Participants deliver one end-to-end flow including a smart contract, a simple interface or script, verified source code, and a short demo. Participants earn a fast track into the mainnet builder program ahead of QDay's mainnet launch in February.

### Timeline

| Date and time | Milestone |
| --- | --- |
| 16 Nov, 14:00 HKT (06:00 UTC) | Registration opens and starter kit is released |
| 16 Nov to 11 Dec | Build period |
| 11 Dec, 16:00 HKT (08:00 UTC) | Submissions close |
| 12 to 14 Dec | Judging period |
| 14 Dec | Demo Day with top 5 finalist presentations |
| 15 Dec, 14:00 HKT (06:00 UTC) | Winner announcements |

### Prizes

A total prize pool of $1,500 paid in USDT:

| Place | Prize |
| --- | --- |
| 1st Place | $800 USDT |
| 2nd Place | $500 USDT |
| 3rd Place | $200 USDT |

### Starter guide

Join the QDay Discord server and download the starter kit at <https://discord.gg/bYPhjmrSfK>.

### How to submit

To successfully submit a project, teams must provide a comprehensive delivery package through the submission page. A standard submission requires the following components:

#### 1. Technical deliverables

- **Open source codebase:** a public GitHub repository link containing clean, readable code.
- **Aevum blockchain integration:** evidence that the application uses QDay infrastructure, such as smart contracts, ERC-8004, or QDay dapps.
- **Live deployment:** a functional demo, prototype interface, or access to the packaged Docker image executing the application logic.

#### 2. Documentation and presentation

- **Video pitch and demo:** top 5 projects are invited to a 3 to 5 minute video call presentation demonstrating the live, operational workflow of the application.
- **Project documentation:** a brief overview explaining the problem the application solves, its system architecture, the core workflows, and a list of technologies used.

#### 3. No malicious code

No malicious code and no attempts to attack the platform or other participants.

### Eligibility

- **Who can join:** Solidity and EVM developers, payment and fintech engineers, Web2 developers exploring Web3, and hackathon veterans.
- **Team structure:** solo developers or teams of 2 to 4 members formed prior to the event.
- **Build constraints:** all code must be developed during the build window. All smart contracts must run on the Aevum testnet with test tokens only. No tokens are issued or promised.
- **Compliance:** submission deadlines are firm, and prize distributions are subject to eligibility checks.

### Judging criteria

#### 1. User experience and presentation

- **Intuitive interface and onboarding:** a clean, accessible, and responsive design for desktop and mobile that enables first-time users to complete actions quickly with clear status feedback and plain-language error handling.
- **Compelling narrative and delivery:** a concise, confident pitch that clearly articulates the problem statement, user journey, and product value.

#### 2. Demo clear and well-structured

- **Reliable end-to-end execution:** a well-paced, reproducible walkthrough showing the core flow, agent actions, and edge cases working reliably on testnet.
- **Verifiable on-chain activity:** transparent proof of live execution, including visible transaction hashes, explorer links, and verifiable state changes.

#### 3. Comprehensive documentation

- **Turnkey setup and architecture:** a clear README with architectural flowcharts, environment variable specifications, testnet addresses, and working step-by-step reproduction instructions.
- **Integration depth and specifications:** detailed documentation explaining how each platform technology is integrated, complete with API examples, known constraints, and future roadmap items.

#### 4. Innovation and originality

- **Fresh problem-solving:** a distinct, non-derivative approach that goes beyond standard templates, sample tracks, and existing hackathon submissions.
- **Creative agentic mechanics:** novel implementations of autonomous agents, agentic payment primitives, or emerging on-chain business models.

#### 5. Technical quality and platform integration

- **Idiomatic platform integration:** deep, correct adoption of native platform tooling, including smart accounts, scoped session keys, spending limits, and identity primitives.
- **Resilience and code excellence:** clean, well-structured, and tested code that robustly handles retries, asynchronous confirmations, edge cases, and smart contract security best practices.

#### 6. Real-world utility and market potential

- **Workflow fit and user demand:** a practical solution targeting a well-defined audience with genuine demand, designed to slot smoothly into real merchant or automated agent operations.
- **Path to scale and monetization:** a viable business model supported by a sensible distribution plan and a realistic roadmap toward production and mainnet adoption.

#### 7. Safety, trust and controls

- **Proactive risk parameters:** strict adherence to least-privilege permissions, session expiration, and spend caps to guard against compromised keys, runaway spending, or prompt injection.
- **Auditability and user sovereignty:** clear transaction review and approval steps, instant revocation mechanisms, full user data privacy, and verifiable on-chain audit trails.

### About QDay

QDay is a post-quantum, EVM-compatible network built for the next generation of decentralized applications, autonomous agents, and programmable payments. QDay provides fast, low-cost infrastructure for applications that need frequent, programmable on-chain transactions. It is EVM-compatible today and designed for sub-second settlement at mainnet, with SDKs, APIs, and agent-ready payment capabilities built for both human and machine-driven commerce.

## License

MIT. See [`LICENSE`](./LICENSE) and [`NOTICE.md`](./NOTICE.md) for third-party notices.
