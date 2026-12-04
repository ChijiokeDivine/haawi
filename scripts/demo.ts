import fs from "node:fs";
import path from "node:path";
import * as dotenv from "dotenv";
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  encodeFunctionData,
  formatEther,
  formatUnits,
  http,
  parseAbi,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { fundAbi } from "../src/lib/abis";

dotenv.config({ path: path.resolve(__dirname, "../.env.local") });
dotenv.config({ path: path.resolve(__dirname, "../.env") });

type Deployment = {
  network: string;
  chainId: number;
  token: Address;
  registry: Address;
  fundFactory: Address;
  registryBlock: number | null;
  fundFactoryBlock: number | null;
};

type TxIntent = { to: Address; data: Hex; value?: string };

type GrantRecord = {
  id: string;
  grantId: string;
  status: string;
  amountFormatted: string;
  txHash: string | null;
  txUrl: string | null;
};

type GrantIntentResponse = {
  grant: GrantRecord;
  typedData: {
    domain: { name: string; version: string; chainId: number; verifyingContract: Address };
    types: Record<string, { name: string; type: string }[]>;
    primaryType: string;
    message: {
      fund: Address;
      nonprofit: Address;
      amount: string;
      grantId: Hex;
      memoHash: Hex;
      nonce: string;
      deadline: string;
    };
  };
};

const GRANT_TYPES = {
  Grant: [
    { name: "fund", type: "address" },
    { name: "nonprofit", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "grantId", type: "bytes32" },
    { name: "memoHash", type: "bytes32" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

const LOCAL_KEYS: Record<string, Hex> = {
  deployer: "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  nonprofit: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  advisor: "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",
  relayer: "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6",
};

const networkName = process.env.DEMO_NETWORK ?? "localhost";
const apiUrl = (process.env.DEMO_API_URL ?? "http://localhost:3000").replace(/\/$/, "");
const deploymentPath = path.resolve(
  __dirname,
  `../contracts/deployments/${networkName}.json`
);

if (!fs.existsSync(deploymentPath)) {
  console.error(
    `No deployment found at ${deploymentPath}. Deploy the contracts first, e.g.\n` +
      `  pnpm --filter @haawi/contracts deploy:local\n` +
      `  pnpm --filter @haawi/contracts deploy:aevum`
  );
  process.exit(1);
}

const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8")) as Deployment;
const rpcUrl =
  networkName === "localhost"
    ? "http://127.0.0.1:8545"
    : (process.env.QDAY_RPC_URL ?? "https://rpc-test.qday.info");

const chain = defineChain({
  id: deployment.chainId,
  name: networkName === "localhost" ? "Hardhat Local" : "QDay Aevum Testnet",
  nativeCurrency: { name: "tQDAY", symbol: "tQDAY", decimals: 18 },
  rpcUrls: { default: { http: [rpcUrl] } },
  testnet: true,
});

const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });

function privateKey(role: string): Hex {
  if (networkName === "localhost") return LOCAL_KEYS[role];

  const envKey =
    process.env[`DEMO_${role.toUpperCase()}_KEY`] ??
    (role === "relayer" ? process.env.RELAYER_PRIVATE_KEY : undefined) ??
    (role === "deployer" ? process.env.QDAY_DEPLOYER_PRIVATE_KEY : undefined);

  if (envKey && /^0x[0-9a-fA-F]{64}$/.test(envKey)) return envKey as Hex;

  throw new Error(
    `Missing DEMO_${role.toUpperCase()}_KEY for ${networkName}. ` +
      `Set it in .env or the environment (use a fresh test wallet).`
  );
}

const accounts = {
  deployer: privateKeyToAccount(privateKey("deployer")),
  nonprofit: privateKeyToAccount(privateKey("nonprofit")),
  advisor: privateKeyToAccount(privateKey("advisor")),
  relayer: privateKeyToAccount(privateKey("relayer")),
};

function wallet(account: typeof accounts.advisor) {
  return createWalletClient({ account, chain, transport: http(rpcUrl) });
}

const wallets = {
  deployer: wallet(accounts.deployer),
  nonprofit: wallet(accounts.nonprofit),
  advisor: wallet(accounts.advisor),
  relayer: wallet(accounts.relayer),
};

function explorerTx(hash: string): string {
  if (networkName === "localhost") return hash;
  const base = process.env.QDAY_EXPLORER_URL;
  return base ? `${base}/tx/${hash}` : hash;
}

async function api<T>(method: string, route: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (process.env.CRON_SECRET) headers.authorization = `Bearer ${process.env.CRON_SECRET}`;

  const response = await fetch(`${apiUrl}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${route} -> ${response.status}: ${text}`);
  }

  return (text ? JSON.parse(text) : null) as T;
}

async function send(
  signer: ReturnType<typeof wallet>,
  tx: TxIntent,
  label: string
): Promise<Hex> {
  const overrides =
    deployment.chainId === 44005
      ? { type: "legacy" as const, gasPrice: BigInt(process.env.QDAY_GAS_PRICE_WEI ?? "1000000000") }
      : {};

  const hash = await signer.sendTransaction({
    account: signer.account!,
    to: tx.to,
    data: tx.data,
    value: tx.value ? BigInt(tx.value) : 0n,
    ...overrides,
  });

  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") {
    throw new Error(`${label} reverted in ${hash}`);
  }

  console.log(`  ${label}: ${explorerTx(hash)}`);
  return hash;
}

async function indexNow(): Promise<void> {
  await api("POST", "/api/cron/index");
}

async function waitFor<T>(
  fn: () => Promise<T>,
  done: (value: T) => boolean,
  label: string,
  options: { timeoutMs?: number; index?: boolean } = {}
): Promise<T> {
  const deadline = Date.now() + (options.timeoutMs ?? 60_000);
  let lastError: unknown;

  while (Date.now() < deadline) {
    if (options.index) {
      try {
        await indexNow();
      } catch {
        // The next pass will retry.
      }
    }

    try {
      const value = await fn();
      if (done(value)) return value;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }

  throw new Error(`Timed out waiting for ${label}${lastError ? `: ${String(lastError)}` : ""}`);
}

const tokenAbi = parseAbi([
  "function balanceOf(address owner) view returns (uint256)",
  "function mint(address to, uint256 amount)",
]);

async function main() {
  console.log(`\nHaawi demo — ${networkName} (chain ${deployment.chainId})`);
  console.log(`API: ${apiUrl}`);
  console.log(`Token: ${deployment.token}`);
  console.log(`Registry: ${deployment.registry}`);
  console.log(`Factory: ${deployment.fundFactory}\n`);

  console.log("1. Health check");
  const health = await api<{ ok: boolean }>("GET", "/api/health");
  if (!health.ok) throw new Error("API health check failed");
  console.log("  ok");

  if (networkName !== "localhost") {
    const roles = ["nonprofit", "advisor", "relayer"] as const;
    const addresses = [...new Set(roles.map((role) => accounts[role].address))];
    const balances = await Promise.all(
      addresses.map((address) => publicClient.getBalance({ address }))
    );
    for (const [index, address] of addresses.entries()) {
      console.log(`  ${address}: ${formatEther(balances[index])} tQDAY`);
    }
    if (balances.some((balance) => balance === 0n)) {
      throw new Error(
        "One or more demo wallets have no tQDAY for gas. Claim at " +
          "https://faucet.qday.info (tQDAY tab, any recipient) or use the QDay " +
          "Discord /faucet <address> command."
      );
    }
  }
  console.log("");

  console.log("2. Register a nonprofit");
  const nonprofitName = `Haawi Demo Water ${Date.now().toString(36)}`;
  const payoutAddress = (process.env.DEMO_PAYOUT_ADDRESS ??
    accounts.relayer.address) as Address;
  try {
    const register = await api<{ tx: TxIntent }>("POST", "/api/nonprofits/intent", {
      admin: accounts.nonprofit.address,
      payout: payoutAddress,
      name: nonprofitName,
      description: "Demo nonprofit registered by the Haawi end-to-end script.",
      category: "water",
      website: "https://example.org",
    });
    await send(wallets.nonprofit, register.tx, "register");
  } catch (error) {
    if (String(error).includes("409")) {
      console.log("  already registered, reusing");
    } else {
      throw error;
    }
  }
  await indexNow();

  const nonprofit = await waitFor(
    () => api<{ address: string; active: boolean }>("GET", `/api/nonprofits/${accounts.nonprofit.address}`),
    (value) => value.active,
    "nonprofit to be indexed",
    { index: true }
  );
  console.log(`  indexed: ${nonprofit.address}\n`);

  console.log("3. Create a giving fund");
  const existingFunds = await api<{ data: { address: Address }[] }>(
    "GET",
    `/api/funds?advisor=${accounts.advisor.address}`
  );

  let fundAddress: Address;
  if (existingFunds.data.length > 0) {
    fundAddress = existingFunds.data[0].address;
    console.log(`  reusing: ${fundAddress}`);
  } else {
    const fundIntent = await api<{ tx: TxIntent }>("POST", "/api/funds/intent", {
      advisor: accounts.advisor.address,
      name: "Demo Family Fund",
    });
    await send(wallets.advisor, fundIntent.tx, "createFund");
    await indexNow();

    const fundList = await waitFor(
      () => api<{ data: { address: Address }[] }>("GET", `/api/funds?advisor=${accounts.advisor.address}`),
      (value) => value.data.length > 0,
      "fund to be indexed",
      { index: true }
    );
    fundAddress = fundList.data[0].address;
    console.log(`  indexed: ${fundAddress}`);
  }
  console.log("");

  console.log("4. Fund the giving fund with tUSD8");
  const amount = 1_000000n;
  const balance = await publicClient.readContract({
    address: deployment.token,
    abi: tokenAbi,
    functionName: "balanceOf",
    args: [accounts.advisor.address],
  });

  if (balance < amount) {
    if (networkName === "localhost") {
      await send(
        wallets.deployer,
        {
          to: deployment.token,
          data: encodeFunctionData({
            abi: tokenAbi,
            functionName: "mint",
            args: [accounts.advisor.address, amount - balance],
          }),
        },
        "mint tUSD8"
      );
    } else {
      throw new Error(
        `Advisor has ${formatUnits(balance, 6)} tUSD8, needs ${formatUnits(amount, 6)}. ` +
          `Claim tUSD8 at https://faucet.qday.info (tUSD8 tab) or send some to ${accounts.advisor.address}.`
      );
    }
  }

  const deposit = await api<{ transactions: TxIntent[] }>(
    "POST",
    `/api/funds/${fundAddress}/deposit/intent`,
    { from: accounts.advisor.address, amount: "1" }
  );
  for (const tx of deposit.transactions) {
    await send(wallets.advisor, tx, "deposit");
  }
  console.log("");

  console.log("5. Create, sign and relay a grant");
  const grantIntent = await api<GrantIntentResponse>("POST", "/api/grants/intent", {
    fundAddress,
    nonprofitAddress: accounts.nonprofit.address,
    amount: "0.5",
    memo: "Clean water for the demo village",
  });

  const message = grantIntent.typedData.message;
  const signature = await accounts.advisor.signTypedData({
    domain: grantIntent.typedData.domain,
    types: GRANT_TYPES,
    primaryType: "Grant",
    message: {
      fund: message.fund,
      nonprofit: message.nonprofit,
      amount: BigInt(message.amount),
      grantId: message.grantId,
      memoHash: message.memoHash,
      nonce: BigInt(message.nonce),
      deadline: BigInt(message.deadline),
    },
  });
  console.log("  advisor signed EIP-712 grant");

  async function submitDirect(): Promise<GrantRecord> {
    const raw = signature.slice(2);
    const txHash = await send(
      wallets.relayer,
      {
        to: fundAddress,
        data: encodeFunctionData({
          abi: fundAbi,
          functionName: "grantBySig",
          args: [
            message.nonprofit,
            BigInt(message.amount),
            message.grantId,
            message.memoHash,
            BigInt(message.deadline),
            Number.parseInt(raw.slice(128, 130), 16),
            `0x${raw.slice(0, 64)}`,
            `0x${raw.slice(64, 128)}`,
          ],
        }),
      },
      "grantBySig"
    );

    return api<GrantRecord>("POST", `/api/grants/${grantIntent.grant.id}/submit`, {
      txHash,
    });
  }

  let grant: GrantRecord;
  if (process.env.RELAYER_PRIVATE_KEY) {
    try {
      grant = await api<GrantRecord>(
        "POST",
        `/api/grants/${grantIntent.grant.id}/relay`,
        { signature }
      );
      console.log(`  relayed: ${grant.txHash ? explorerTx(grant.txHash) : "submitted"}`);
    } catch (error) {
      if (!String(error).includes("503")) throw error;
      console.log("  relayer unavailable, submitting directly");
      grant = await submitDirect();
    }
  } else {
    grant = await submitDirect();
  }

  const confirmed = await waitFor(
    () => api<GrantRecord>("GET", `/api/grants/${grantIntent.grant.id}`),
    (value) => value.status === "CONFIRMED",
    "grant confirmation",
    { index: true }
  );

  console.log(`  confirmed: ${explorerTx(confirmed.txHash ?? "")}\n`);

  console.log("6. Verify the audit trail");
  const grants = await api<{ data: GrantRecord[] }>(
    "GET",
    `/api/grants?nonprofit=${accounts.nonprofit.address}`
  );
  console.log(`  grants indexed for nonprofit: ${grants.data.length}`);

  const csv = await fetch(
    `${apiUrl}/api/grants/export?nonprofit=${accounts.nonprofit.address}`
  );
  if (!csv.ok) throw new Error(`CSV export failed: ${csv.status}`);
  const rows = (await csv.text()).trim().split("\n").length - 1;
  console.log(`  CSV export rows: ${rows}\n`);

  console.log("Done.");
  console.log(`  Nonprofit: ${nonprofit.address}`);
  console.log(`  Fund:      ${fundAddress}`);
  console.log(`  Grant:     ${explorerTx(confirmed.txHash ?? "")}`);
}

main().catch((error) => {
  console.error("\nDemo failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
