# Haawi demo script

A 3–5 minute recording for the QDay Aevum Builder Challenge submission.

## Before recording

- A funded Aevum test wallet: tQDAY for gas (faucet tQDAY tab or Discord
  `/faucet <address>`) and 1 tUSD8 (faucet tUSD8 tab, then transfer it to the
  deployer wallet). For a one-wallet demo, use the same key for
  `QDAY_DEPLOYER_PRIVATE_KEY`, `RELAYER_PRIVATE_KEY`, and all `DEMO_*_KEY`
  values; set `DEMO_PAYOUT_ADDRESS` to a different receive-only address so the
  grant visibly leaves the advisor.
- Contracts are deployed (`pnpm deploy:aevum`), `.env` is synced, and the API is
  running (`pnpm build && pnpm start` or `pnpm dev`).
- Wallet speed: the app registers its own RPC proxy at `/api/rpc`, because the
  public Aevum RPC occasionally stalls on the nonce lookup every wallet makes
  before signing. On the first connect, MetaMask may ask to update
  **QDay Aevum Testnet** — approve it once. After that the prompt never
  returns and confirmations appear immediately. Check it under
  Settings → Networks: the RPC should read `http://localhost:3000/api/rpc`
  (or your deployed URL + `/api/rpc`).
- Terminal font is large enough to read; hide private keys.

Optional: open the API config endpoint and the OpenAPI document in a browser
tab before recording.

## 1. The problem (20 s)

> Hosted donor-advised funds make giving easy, but the platform custodies the
> money and approves the grants. Haawi keeps the fund self-custodial: the donor
> holds the keys, signs every grant, and the nonprofit registry is permissionless.

## 2. Show the contracts (30 s)

Open `contracts/contracts/GivingFund.sol` and point at:

- `deposit` / `withdraw` — only the advisor can withdraw.
- `grant` — direct advisor transaction.
- `grantBySig` — EIP-712 signature, so anyone can relay it.
- `executed[grantId]` and `nonces[advisor]` — replay protection.
- `registry.isActive(nonprofit)` and `registry.payoutOf(nonprofit)` — the
  nonprofit must be active and the payout is resolved on-chain.

Open `NonprofitRegistry.sol` and show `register`, `update`, `setActive`.

## 3. Run the end-to-end flow (2 min)

```bash
pnpm demo
```

Narrate each step as it prints:

1. **Health** — API, database, and RPC are up.
2. **Nonprofit** — the script builds `register(...)` through the API, the
   nonprofit wallet sends it, and the indexer mirrors it.
3. **Fund** — the advisor creates a `GivingFund` through the factory.
4. **Deposit** — approve + deposit 1 tUSD8. Show the fund balance in
   `GET /api/funds/{address}` if you have it open.
5. **Grant** — the API creates an intent and returns EIP-712 typed data. The
   advisor signs; the relayer submits `grantBySig`; the grant confirms.
6. **Audit** — `GET /api/grants?nonprofit=...` and the CSV export show the grant.

## 4. Show the decentralized properties (45 s)

- Open the grant transaction on the explorer. Point out:
  - the fund contract is the sender of tUSD8,
  - the nonprofit payout address is the recipient,
  - the memo hash is in the event.
- Open `GET /api/config` and show that the API exposes only public chain config.
- Explain: the API never has the donor key, cannot withdraw, and cannot move
  funds without an advisor signature. If the relayer disappears, the donor can
  submit the same signed grant directly.

## 5. Close (20 s)

> Haawi is a backend and contract layer ready for a frontend: intent endpoints,
> EIP-712 grants, a chunked indexer for Aevum's 1,000-block log limit, and a CSV
> audit trail. No custody, no fees, no owner keys.

## Reset between takes

```bash
# Fresh chain (same deterministic addresses)
# Ctrl-C the Hardhat node, restart it, then:
pnpm --filter @haawi/contracts deploy:local

# Clear indexed state
node -e "const {Client}=require('pg');require('dotenv').config();const c=new Client({connectionString:process.env.DATABASE_URL,ssl:false});c.connect().then(async()=>{await c.query('delete from \"IndexerCursor\"');await c.query('delete from \"Grant\"');await c.query('delete from \"Fund\"');await c.query('delete from \"Nonprofit\"');await c.end()})"
```

The demo is idempotent for the nonprofit and fund: it reuses an existing
registration/fund when the addresses are already present.

## Local rehearsal

Rehearse without spending testnet funds:

```bash
pnpm db:local                 # terminal 1
pnpm --filter @haawi/contracts node   # terminal 2
pnpm --filter @haawi/contracts deploy:local   # terminal 3
pnpm dev                      # terminal 4, with .env.local pointing at localhost
DEMO_NETWORK=localhost pnpm demo      # terminal 5
```

See the README quickstart for the local `.env.local` values. The demo prints
transaction hashes; on localhost they are not explorer links.
