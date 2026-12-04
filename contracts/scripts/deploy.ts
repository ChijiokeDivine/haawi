import fs from "node:fs";
import path from "node:path";
import { ethers, network } from "hardhat";

const DEFAULT_TUSD8 = "0x456569838f1d43009A91ebA4263147Afd7233483";

async function main() {
  const [deployer] = await ethers.getSigners();
  const token = process.env.QDAY_TUSD8_ADDRESS ?? DEFAULT_TUSD8;
  const gasPrice = BigInt(process.env.QDAY_GAS_PRICE_WEI ?? "1000000000");
  const overrides = { type: 0, gasPrice };

  console.log(`Deploying to ${network.name} from ${deployer.address}`);
  console.log(`tUSD8: ${token}`);

  if (network.name !== "localhost") {
    const balance = await ethers.provider.getBalance(deployer.address);
    console.log(`tQDAY balance: ${ethers.formatEther(balance)}`);

    if (balance < ethers.parseEther("0.01")) {
      console.error(
        `\nDeployer ${deployer.address} needs testnet tQDAY for gas.` +
          `\nClaim at https://faucet.qday.info (tQDAY tab, any recipient)` +
          `\nor run /faucet ${deployer.address} in the QDay Discord.`
      );
      process.exitCode = 1;
      return;
    }

    const erc20 = new ethers.Contract(
      token,
      [
        "function balanceOf(address) view returns (uint256)",
        "function decimals() view returns (uint8)",
      ],
      ethers.provider
    );
    const [tokenBalance, decimals] = await Promise.all([
      erc20.balanceOf(deployer.address),
      erc20.decimals(),
    ]);
    console.log(`tUSD8 balance: ${ethers.formatUnits(tokenBalance, decimals)}`);
  }

  const Registry = await ethers.getContractFactory("NonprofitRegistry");
  const registry = await Registry.deploy(overrides);
  await registry.waitForDeployment();
  const registryAddress = await registry.getAddress();

  const Factory = await ethers.getContractFactory("GivingFundFactory");
  const factory = await Factory.deploy(token, registryAddress, overrides);
  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();

  const registryTx = registry.deploymentTransaction();
  const factoryTx = factory.deploymentTransaction();
  const registryReceipt = registryTx ? await registryTx.wait() : null;
  const factoryReceipt = factoryTx ? await factoryTx.wait() : null;

  const deployment = {
    network: network.name,
    chainId: Number((await ethers.provider.getNetwork()).chainId),
    deployer: deployer.address,
    token,
    registry: registryAddress,
    fundFactory: factoryAddress,
    registryBlock: registryReceipt?.blockNumber ?? null,
    fundFactoryBlock: factoryReceipt?.blockNumber ?? null,
    deployedAt: new Date().toISOString(),
  };

  const dir = path.resolve(__dirname, "../deployments");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, `${network.name}.json`),
    JSON.stringify(deployment, null, 2) + "\n"
  );

  console.log(JSON.stringify(deployment, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
