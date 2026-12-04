import fs from "node:fs";
import path from "node:path";
import { ethers, network } from "hardhat";

async function main() {
  const signers = await ethers.getSigners();
  const [deployer] = signers;

  const Token = await ethers.getContractFactory("MockUSD8");
  const token = await Token.deploy();
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();

  const Registry = await ethers.getContractFactory("NonprofitRegistry");
  const registry = await Registry.deploy();
  await registry.waitForDeployment();
  const registryAddress = await registry.getAddress();

  const Factory = await ethers.getContractFactory("GivingFundFactory");
  const factory = await Factory.deploy(tokenAddress, registryAddress);
  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();

  // Fund the first few local accounts so the demo can run immediately.
  const mintAmount = 1_000_000_000n; // 1,000 tUSD8
  for (const signer of signers.slice(0, 4)) {
    await (await token.mint(signer.address, mintAmount)).wait();
  }

  const deployment = {
    network: network.name,
    chainId: Number((await ethers.provider.getNetwork()).chainId),
    deployer: deployer.address,
    token: tokenAddress,
    registry: registryAddress,
    fundFactory: factoryAddress,
    registryBlock: (await registry.deploymentTransaction()?.wait())?.blockNumber ?? null,
    fundFactoryBlock: (await factory.deploymentTransaction()?.wait())?.blockNumber ?? null,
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
