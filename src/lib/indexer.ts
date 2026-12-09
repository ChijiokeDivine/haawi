import { parseEventLogs, type Address, type Hex } from "viem";
import { GrantStatus } from "../generated/prisma/client";
import { fundAbi, fundFactoryAbi, registryAbi } from "./abis";
import { publicClient } from "./chain";
import { env } from "./env";
import { AppError } from "./errors";
import { decodeMetadata, slugify } from "./metadata";
import { prisma } from "./prisma";

const CHUNK_SIZE = 1000n;

function defaultStartBlock(): bigint {
  const raw = env.QDAY_INDEXER_START_BLOCK?.trim();
  if (raw) {
    try {
      const block = BigInt(raw);
      // The caller scans from cursor + 1, so store one block before the start.
      return block > 0n ? block - 1n : 0n;
    } catch {
      throw new AppError(
        503,
        "QDAY_INDEXER_START_BLOCK must be a block number",
        "not_configured"
      );
    }
  }

  if (env.QDAY_CHAIN_ID === 31337) return 0n;

  throw new AppError(
    503,
    "QDAY_INDEXER_START_BLOCK is required on public networks. Set it to the registry deployment block.",
    "not_configured"
  );
}

async function cursorStart(id: string, fallback: bigint): Promise<bigint> {
  const cursor = await prisma.indexerCursor.findUnique({ where: { id } });
  return cursor?.lastBlock ?? fallback;
}

async function saveCursor(id: string, contract: string, block: bigint) {
  await prisma.indexerCursor.upsert({
    where: { id },
    update: { lastBlock: block },
    create: {
      id,
      chainId: env.QDAY_CHAIN_ID,
      contract,
      lastBlock: block,
    },
  });
}

async function getLogsWithRetry(args: {
  address: Address;
  fromBlock: bigint;
  toBlock: bigint;
}) {
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await publicClient.getLogs(args);
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }

  throw lastError;
}

async function blockDate(blockNumber: bigint, cache: Map<string, Date>): Promise<Date> {
  const key = blockNumber.toString();
  const cached = cache.get(key);
  if (cached) return cached;

  try {
    const block = await publicClient.getBlock({ blockNumber });
    const date = new Date(Number(block.timestamp) * 1000);
    cache.set(key, date);
    return date;
  } catch {
    const date = new Date();
    cache.set(key, date);
    return date;
  }
}

function nonprofitSlug(name: string, address: string): string {
  return `${slugify(name) || "nonprofit"}-${address.slice(2, 8).toLowerCase()}`;
}

async function indexRegistry(address: Address, latest: bigint): Promise<number> {
  const id = `registry:${address.toLowerCase()}`;
  let from = (await cursorStart(id, defaultStartBlock())) + 1n;
  let count = 0;
  const dates = new Map<string, Date>();

  while (from <= latest) {
    const to = from + CHUNK_SIZE - 1n > latest ? latest : from + CHUNK_SIZE - 1n;
    const logs = await getLogsWithRetry({ address, fromBlock: from, toBlock: to });
    const parsed = parseEventLogs({ abi: registryAbi, logs, strict: false });

    for (const log of parsed) {
      const args = log.args as {
        admin?: Address;
        payout?: Address;
        metadataHash?: Hex;
        metadataURI?: string;
        active?: boolean;
      };
      if (!args.admin) continue;

      const admin = args.admin.toLowerCase();
      const date = await blockDate(log.blockNumber, dates);

      if (log.eventName === "NonprofitRegistered") {
        const meta = decodeMetadata(args.metadataURI ?? "");
        const name = meta?.name ?? `Nonprofit ${args.admin.slice(0, 6)}`;

        await prisma.nonprofit.upsert({
          where: { address: admin },
          update: {
            payout: args.payout?.toLowerCase() ?? admin,
            name,
            slug: nonprofitSlug(meta?.slug ?? name, admin),
            description: meta?.description,
            website: meta?.website,
            category: meta?.category,
            logoUrl: meta?.logoUrl,
            metadataHash: args.metadataHash ?? "0x0",
            metadataUri: args.metadataURI,
            active: true,
            registeredTx: log.transactionHash,
            registeredBlock: log.blockNumber,
            registeredAt: date,
          },
          create: {
            address: admin,
            payout: args.payout?.toLowerCase() ?? admin,
            name,
            slug: nonprofitSlug(meta?.slug ?? name, admin),
            description: meta?.description,
            website: meta?.website,
            category: meta?.category,
            logoUrl: meta?.logoUrl,
            metadataHash: args.metadataHash ?? "0x0",
            metadataUri: args.metadataURI,
            active: true,
            registeredTx: log.transactionHash,
            registeredBlock: log.blockNumber,
            registeredAt: date,
          },
        });
        count++;
      }

      if (log.eventName === "NonprofitUpdated") {
        const meta = decodeMetadata(args.metadataURI ?? "");
        const name = meta?.name ?? `Nonprofit ${args.admin.slice(0, 6)}`;

        await prisma.nonprofit.updateMany({
          where: { address: admin },
          data: {
            payout: args.payout?.toLowerCase() ?? admin,
            name,
            slug: nonprofitSlug(meta?.slug ?? name, admin),
            description: meta?.description,
            website: meta?.website,
            category: meta?.category,
            logoUrl: meta?.logoUrl,
            metadataHash: args.metadataHash ?? "0x0",
            metadataUri: args.metadataURI,
          },
        });
        count++;
      }

      if (log.eventName === "NonprofitStatusChanged") {
        await prisma.nonprofit.updateMany({
          where: { address: admin },
          data: { active: args.active ?? false },
        });
        count++;
      }
    }

    await saveCursor(id, address, to);
    from = to + 1n;
  }

  return count;
}

async function indexFactory(address: Address, latest: bigint): Promise<number> {
  const id = `factory:${address.toLowerCase()}`;
  let from = (await cursorStart(id, defaultStartBlock())) + 1n;
  let count = 0;

  while (from <= latest) {
    const to = from + CHUNK_SIZE - 1n > latest ? latest : from + CHUNK_SIZE - 1n;
    const logs = await getLogsWithRetry({ address, fromBlock: from, toBlock: to });
    const parsed = parseEventLogs({ abi: fundFactoryAbi, logs, strict: false });

    for (const log of parsed) {
      if (log.eventName !== "FundCreated") continue;

      const args = log.args as {
        advisor?: Address;
        fund?: Address;
        name?: string;
      };
      if (!args.fund || !args.advisor) continue;

      const fundAddress = args.fund.toLowerCase();
      const advisor = args.advisor.toLowerCase();
      const name = args.name ?? `Fund ${args.fund.slice(0, 6)}`;

      await prisma.fund.upsert({
        where: { address: fundAddress },
        update: {
          advisor,
          name,
          createdBlock: log.blockNumber,
        },
        create: {
          address: fundAddress,
          advisor,
          name,
          createdBlock: log.blockNumber,
        },
      });
      count++;
    }

    await saveCursor(id, address, to);
    from = to + 1n;
  }

  return count;
}

async function indexFund(address: Address, latest: bigint): Promise<number> {
  const fundAddress = address.toLowerCase();
  const fund = await prisma.fund.findUnique({ where: { address: fundAddress } });
  const fallback = fund?.createdBlock ? fund.createdBlock - 1n : defaultStartBlock();
  const id = `fund:${fundAddress}`;
  let from = (await cursorStart(id, fallback)) + 1n;
  let count = 0;
  const dates = new Map<string, Date>();

  while (from <= latest) {
    const to = from + CHUNK_SIZE - 1n > latest ? latest : from + CHUNK_SIZE - 1n;
    const logs = await getLogsWithRetry({ address, fromBlock: from, toBlock: to });
    const parsed = parseEventLogs({ abi: fundAbi, logs, strict: false });

    for (const log of parsed) {
      if (log.eventName !== "GrantPaid") continue;

      const args = log.args as {
        grantId?: Hex;
        advisor?: Address;
        nonprofit?: Address;
        payout?: Address;
        amount?: bigint;
        memoHash?: Hex;
      };
      if (!args.grantId || !args.nonprofit || !args.advisor || args.amount === undefined) {
        continue;
      }

      const nonprofit = args.nonprofit.toLowerCase();
      const advisor = args.advisor.toLowerCase();
      const date = await blockDate(log.blockNumber, dates);

      await prisma.fund.upsert({
        where: { address: fundAddress },
        update: {},
        create: {
          address: fundAddress,
          advisor,
          name: `Fund ${address.slice(0, 6)}`,
          createdBlock: log.blockNumber,
        },
      });

      await prisma.nonprofit.upsert({
        where: { address: nonprofit },
        update: { payout: args.payout?.toLowerCase() ?? nonprofit },
        create: {
          address: nonprofit,
          payout: args.payout?.toLowerCase() ?? nonprofit,
          name: `Nonprofit ${args.nonprofit.slice(0, 6)}`,
          slug: nonprofitSlug("nonprofit", nonprofit),
          metadataHash: "0x0",
          active: true,
        },
      });

      const existing = await prisma.grant.findUnique({
        where: { grantId: args.grantId },
      });

      if (existing) {
        await prisma.grant.update({
          where: { grantId: args.grantId },
          data: {
            status: GrantStatus.CONFIRMED,
            txHash: log.transactionHash,
            blockNumber: log.blockNumber,
            signer: existing.signer ?? advisor,
            error: null,
            confirmedAt: date,
          },
        });
      } else {
        await prisma.grant.create({
          data: {
            grantId: args.grantId,
            fundAddress,
            nonprofitAddress: nonprofit,
            amount: args.amount.toString(),
            memoHash: args.memoHash ?? "0x0",
            status: GrantStatus.CONFIRMED,
            txHash: log.transactionHash,
            blockNumber: log.blockNumber,
            signer: advisor,
            confirmedAt: date,
          },
        });
      }
      count++;
    }

    await saveCursor(id, address, to);
    from = to + 1n;
  }

  return count;
}

let running = false;
let lastRunAt = 0;

/**
 * Best-effort sync used by read routes so dashboard polling picks up on-chain
 * events without waiting for the daily cron. Throttled per instance.
 */
export async function syncIndex(maxAgeMs = 8_000) {
  if (Date.now() - lastRunAt < maxAgeMs) {
    return { skipped: true, processed: 0, latest: null };
  }

  lastRunAt = Date.now();
  return indexOnce();
}

export async function indexOnce() {
  if (running) {
    return { skipped: true, processed: 0 };
  }

  running = true;

  try {
    const latest = await publicClient.getBlockNumber();
    let processed = 0;

    if (env.QDAY_REGISTRY_ADDRESS) {
      processed += await indexRegistry(env.QDAY_REGISTRY_ADDRESS as Address, latest);
    }

    if (env.QDAY_FUND_FACTORY_ADDRESS) {
      processed += await indexFactory(env.QDAY_FUND_FACTORY_ADDRESS as Address, latest);
    }

    const funds = await prisma.fund.findMany({ select: { address: true } });
    for (const fund of funds) {
      processed += await indexFund(fund.address as Address, latest);
    }

    return { skipped: false, latest: latest.toString(), processed };
  } finally {
    running = false;
  }
}
