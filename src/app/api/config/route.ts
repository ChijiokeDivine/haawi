import { connection } from "next/server";
import { chain, getRelayer } from "@/lib/chain";
import { env } from "@/lib/env";
import { json } from "@/lib/http";

export async function GET() {
  await connection();
  return json({
    app: {
      name: "Haawi",
      description: "Decentralized donor-advised giving funds on QDay Aevum.",
    },
    chain: {
      id: chain.id,
      name: chain.name,
      rpcUrl: env.QDAY_RPC_URL,
      explorerUrl: env.QDAY_EXPLORER_URL || null,
      nativeSymbol: env.QDAY_NATIVE_SYMBOL,
      testnet: true,
    },
    contracts: {
      tusd8: env.QDAY_TUSD8_ADDRESS,
      registry: env.QDAY_REGISTRY_ADDRESS || null,
      fundFactory: env.QDAY_FUND_FACTORY_ADDRESS || null,
    },
    tusd8: {
      address: env.QDAY_TUSD8_ADDRESS,
      symbol: "tUSD8",
      decimals: 6,
    },
    relayer: Boolean(getRelayer()),
    endpoints: {
      nonprofits: "/api/nonprofits",
      funds: "/api/funds",
      grants: "/api/grants",
      openapi: "/api/openapi",
      health: "/api/health",
    },
  });
}
