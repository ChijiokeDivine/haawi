import path from "node:path";
import * as dotenv from "dotenv";
import type { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-ethers";
import "@nomicfoundation/hardhat-chai-matchers";

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const rawKey = process.env.QDAY_DEPLOYER_PRIVATE_KEY?.trim();
const accounts =
  rawKey && /^0x[0-9a-fA-F]{64}$/.test(rawKey) ? [rawKey] : [];

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: {
      evmVersion: "shanghai",
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    hardhat: {
      chainId: 31337,
      hardfork: "shanghai",
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
    aevum: {
      url: process.env.QDAY_RPC_URL ?? "https://rpc-test.qday.info",
      chainId: 44005,
      accounts,
    },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};

export default config;
