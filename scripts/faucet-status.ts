import path from "node:path";
import * as dotenv from "dotenv";
import { createPublicClient, formatEther, formatUnits, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";

dotenv.config({ path: path.resolve(__dirname, "../.env.local") });
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const TQDAY_FAUCET = "0x33d19Bde2e1798c13808f17BfBa1780b28e4bACC";
const TUSD8_FAUCET = "0x4551B2a3dE4F43e6613E23edf798Ab4FB0211564";
const TUSD8 = "0x456569838f1d43009A91ebA4263147Afd7233483";

const erc20 = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
]);
const faucet = parseAbi([
  "function dripAmount() view returns (uint256)",
  "function paused() view returns (bool)",
]);

const key = process.env.QDAY_DEPLOYER_PRIVATE_KEY?.trim();
const address =
  key && /^0x[0-9a-fA-F]{64}$/.test(key)
    ? privateKeyToAccount(key as `0x${string}`).address
    : null;

const client = createPublicClient({
  transport: http(process.env.QDAY_RPC_URL ?? "https://rpc-test.qday.info"),
});

async function main() {
  const [tqdayDrip, tqdayPaused, tusd8Drip, tusd8Paused, tusd8Decimals] =
    await Promise.all([
      client.readContract({ address: TQDAY_FAUCET, abi: faucet, functionName: "dripAmount" }),
      client.readContract({ address: TQDAY_FAUCET, abi: faucet, functionName: "paused" }),
      client.readContract({ address: TUSD8_FAUCET, abi: faucet, functionName: "dripAmount" }),
      client.readContract({ address: TUSD8_FAUCET, abi: faucet, functionName: "paused" }),
      client.readContract({ address: TUSD8, abi: erc20, functionName: "decimals" }),
    ]);

  const [tqdayFaucetBalance, tusd8FaucetBalance] = await Promise.all([
    client.getBalance({ address: TQDAY_FAUCET }),
    client.readContract({ address: TUSD8, abi: erc20, functionName: "balanceOf", args: [TUSD8_FAUCET] }),
  ]);

  console.log(`tQDAY faucet ${TQDAY_FAUCET}`);
  console.log(`  drip:    ${formatEther(tqdayDrip)} tQDAY / 24h`);
  console.log(`  balance: ${formatEther(tqdayFaucetBalance)} tQDAY`);
  console.log(`  paused:  ${tqdayPaused}`);
  console.log(
    tqdayFaucetBalance === 0n ? "  EMPTY — wait for a top-up or ask in Discord" : "  ready"
  );

  console.log(`\ntUSD8 faucet ${TUSD8_FAUCET}`);
  console.log(`  drip:    ${formatUnits(tusd8Drip, tusd8Decimals)} tUSD8 / 24h`);
  console.log(`  balance: ${formatUnits(tusd8FaucetBalance, tusd8Decimals)} tUSD8`);
  console.log(`  paused:  ${tusd8Paused}`);

  if (address) {
    const [native, token] = await Promise.all([
      client.getBalance({ address }),
      client.readContract({ address: TUSD8, abi: erc20, functionName: "balanceOf", args: [address] }),
    ]);
    console.log(`\ndeployer ${address}`);
    console.log(`  ${formatEther(native)} tQDAY`);
    console.log(`  ${formatUnits(token, tusd8Decimals)} tUSD8`);
  } else {
    console.log("\nQDAY_DEPLOYER_PRIVATE_KEY is not set.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
