# Submission checklist

Deadline: **11 Dec 2026, 16:00 HKT (08:00 UTC)**.

## Deliverables

- [x] Public repository with backend, contracts, migrations, tests, and docs
- [x] Self-custodial DAF flow on QDay Aevum using tUSD8
- [x] Permissionless nonprofit registry (no admin approval)
- [x] EIP-712 signed grants with replay and expiry protection
- [x] Optional gasless relayer
- [x] Postgres indexer with 1,000-block chunks (Aevum `eth_getLogs` limit)
- [x] REST API + OpenAPI document + CORS
- [x] End-to-end demo script (`pnpm demo`)
- [x] Contract tests (10 passing) and `pnpm build` / `pnpm lint`
- [ ] Live Aevum deployment (blocked on testnet tQDAY)
- [ ] Demo video (script in `docs/DEMO.md`)
- [ ] Repository pushed to a public remote

## Live deployment

1. Fund the deployer with tQDAY and 1 tUSD8. Run `pnpm faucet:status` to check.
   The web tQDAY faucet has been empty since 1 Dec; use the QDay Discord
   `/faucet <address>` command or ask the team to top it up.
2. `pnpm deploy:aevum` — deploys, writes `contracts/deployments/aevum.json`,
   and syncs `.env`.
3. Deploy the API as one Vercel project (see the README section). Vercel runs
   `vercel-build`, which applies migrations and starts the daily index cron.
4. `pnpm demo` — prints the explorer links for the grant.
5. Copy the registry, factory, Vercel URL, and grant links into the README and
   the submission form.

## Video outline (5–7 minutes)

1. Problem: donor-advised funds depend on a custodian.
2. Haawi: donor keeps the keys; the fund contract enforces the grant rules.
3. Show the registry, fund creation, and deposit.
4. Sign the grant off-chain (EIP-712) and relay it.
5. Show the indexed grant, audit CSV, and explorer links.
6. Close with the security model and Aevum-specific constraints.

## Final checks

```bash
pnpm lint
pnpm build
pnpm --filter @haawi/contracts test
pnpm faucet:status
```

- No secrets in `git status` or the committed `.env.example`.
- `contracts/deployments/aevum.json` is committed after deployment.
- The README lists the live addresses and the explorer links.
