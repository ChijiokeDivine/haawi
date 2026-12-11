# Haawi

**Self-custodial donor-advised funds on QDay Aevum.**

Haawi is a decentralized donor-advised fund (DAF) built on the QDay Aevum testnet. It lets a donor open a personal giving fund, deposit tUSD8, and grant to nonprofits while keeping custody the entire time.

## Why it was built

Hosted donor-advised funds make giving convenient, but the platform custodies the money, approves every grant, controls the nonprofit list, and can freeze the account. The donor gets a dashboard, not ownership.

Haawi moves those responsibilities on-chain. The donor's own contract holds the tUSD8, the donor signs each grant, and any nonprofit can register without an approval queue. The goal is not to replace charity infrastructure, but to remove the custodian and the approval layer from on-chain giving.

## How it works

1. A donor creates a `GivingFund` through the `GivingFundFactory`.
2. The donor deposits tUSD8 into their own fund.
3. A nonprofit registers in the permissionless `NonprofitRegistry` with a payout address and metadata.
4. The donor creates a grant intent and signs it with EIP-712.
5. An optional relayer submits `grantBySig`, so the donor does not need gas.
6. `GivingFund` verifies the signature, nonce, deadline, and unique grant ID, then sends tUSD8 to the nonprofit payout address.
7. An indexer reads the on-chain events and exposes the grant history and a CSV audit trail.

## What makes it different

- The fund contract holds the money, not a platform.
- The donor signs every grant with their own wallet.
- Nonprofits register permissionlessly and can use a separate payout wallet.
- There is no owner, no pause switch, no upgrade key, and no fee.
- Every grant has a transaction hash, an explorer link, and an on-chain memo hash.
- The API builds unsigned transactions and typed data. It cannot move funds.

## Live proof

- Grant: 1 tUSD8 from Divine Fund to Aevum Community Water: [transaction](https://explorer-test.qday.info/tx/0x8c15bf9f01be6a8e18a4c991b004a7ac8b4772e1f2ed7b47d89f360767890027)
- Fund: [Divine Fund](https://explorer-test.qday.info/address/0xe8fc01b10672f2cba57040d0bebd447f14ee6c95)
- Nonprofit: [Aevum Community Water](https://explorer-test.qday.info/address/0x73d9b147f2a956dc24b4f4b6e087da3cd44e5a0e)

## Built with

Next.js 16, React 19, TypeScript, viem, Solidity 0.8.24, Hardhat, OpenZeppelin, PostgreSQL, Prisma 7, and the QDay Aevum testnet.

## Links

- Live app: <https://haawi-ten.vercel.app/>
- Source code: <https://github.com/ChijiokeDivine/haawi>
- Documentation: [`README.md`](./README.md)
- Demo script: [`docs/DEMO.md`](./docs/DEMO.md)
