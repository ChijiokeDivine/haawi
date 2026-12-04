import fs from "node:fs";
import path from "node:path";

type Deployment = {
  network: string;
  chainId: number;
  token: string;
  registry: string;
  fundFactory: string;
  registryBlock: number | null;
  fundFactoryBlock: number | null;
};

const network = process.argv[2] ?? "aevum";
const deploymentPath = path.resolve(__dirname, `../contracts/deployments/${network}.json`);
const envPath = path.resolve(__dirname, "../.env");

if (!fs.existsSync(deploymentPath)) {
  console.error(`No deployment at ${deploymentPath}`);
  process.exit(1);
}

const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8")) as Deployment;
let env = fs.readFileSync(envPath, "utf8");

function set(key: string, value: string) {
  const line = `${key}="${value}"`;
  const pattern = new RegExp(`^${key}=.*$`, "m");
  env = pattern.test(env) ? env.replace(pattern, line) : `${env.trimEnd()}\n${line}\n`;
}

set("QDAY_TUSD8_ADDRESS", deployment.token);
set("QDAY_REGISTRY_ADDRESS", deployment.registry);
set("QDAY_FUND_FACTORY_ADDRESS", deployment.fundFactory);
set(
  "QDAY_INDEXER_START_BLOCK",
  String(deployment.registryBlock ?? deployment.fundFactoryBlock ?? 0)
);
set("NEXT_PUBLIC_TUSD8_ADDRESS", deployment.token);
set("NEXT_PUBLIC_REGISTRY_ADDRESS", deployment.registry);
set("NEXT_PUBLIC_FUND_FACTORY_ADDRESS", deployment.fundFactory);

fs.writeFileSync(envPath, env);

console.log(`Updated .env from ${deploymentPath}`);
console.log(`  token:    ${deployment.token}`);
console.log(`  registry: ${deployment.registry} (block ${deployment.registryBlock})`);
console.log(`  factory:  ${deployment.fundFactory} (block ${deployment.fundFactoryBlock})`);
