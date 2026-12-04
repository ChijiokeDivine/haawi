import { connection } from "next/server";
import { json } from "@/lib/http";

const txRequest = {
  type: "object",
  required: ["chainId", "from", "tx"],
  properties: {
    chainId: { type: "integer" },
    from: { type: "string" },
    tx: {
      type: "object",
      required: ["to", "data", "value"],
      properties: {
        to: { type: "string" },
        data: { type: "string" },
        value: { type: "string" },
      },
    },
  },
};

const errorResponse = {
  description: "Error",
  content: {
    "application/json": {
      schema: {
        type: "object",
        properties: {
          error: { type: "string" },
          code: { type: "string" },
          details: {},
        },
      },
    },
  },
};

export async function GET() {
  await connection();
  return json({
    openapi: "3.1.0",
    info: {
      title: "Haawi API",
      version: "0.1.0",
      description:
        "Backend for decentralized donor-advised giving funds on QDay Aevum testnet. Builds unsigned transactions and EIP-712 grant intents; never custodies funds.",
    },
    servers: [{ url: "/", description: "Current deployment" }],
    tags: [
      { name: "Config" },
      { name: "Nonprofits" },
      { name: "Funds" },
      { name: "Grants" },
      { name: "Indexer" },
    ],
    paths: {
      "/api/config": {
        get: {
          tags: ["Config"],
          summary: "Chain, contract and tUSD8 configuration",
          responses: { "200": { description: "Configuration" } },
        },
      },
      "/api/health": {
        get: {
          tags: ["Config"],
          summary: "Database and RPC health",
          responses: { "200": { description: "Healthy" }, "503": errorResponse },
        },
      },
      "/api/nonprofits": {
        get: {
          tags: ["Nonprofits"],
          summary: "List indexed nonprofits",
          parameters: [
            { name: "q", in: "query", schema: { type: "string" } },
            { name: "active", in: "query", schema: { type: "boolean" } },
            { name: "limit", in: "query", schema: { type: "integer", default: 50 } },
          ],
          responses: { "200": { description: "Nonprofits" } },
        },
      },
      "/api/nonprofits/intent": {
        post: {
          tags: ["Nonprofits"],
          summary: "Build an unsigned NonprofitRegistry.register transaction",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["admin", "payout", "name"],
                  properties: {
                    admin: { type: "string", description: "Wallet that will send the tx" },
                    payout: { type: "string" },
                    name: { type: "string" },
                    slug: { type: "string" },
                    description: { type: "string" },
                    website: { type: "string" },
                    category: { type: "string" },
                    logoUrl: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Unsigned transaction plus metadata hash/URI",
              content: { "application/json": { schema: txRequest } },
            },
            "409": errorResponse,
          },
        },
      },
      "/api/nonprofits/{address}": {
        get: {
          tags: ["Nonprofits"],
          summary: "Get one indexed nonprofit",
          parameters: [
            { name: "address", in: "path", required: true, schema: { type: "string" } },
          ],
          responses: { "200": { description: "Nonprofit" }, "404": errorResponse },
        },
      },
      "/api/funds": {
        get: {
          tags: ["Funds"],
          summary: "List indexed funds",
          parameters: [
            { name: "advisor", in: "query", schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer", default: 50 } },
          ],
          responses: { "200": { description: "Funds" } },
        },
      },
      "/api/funds/intent": {
        post: {
          tags: ["Funds"],
          summary: "Build an unsigned GivingFundFactory.createFund transaction",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["advisor", "name"],
                  properties: {
                    advisor: { type: "string" },
                    name: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Unsigned transaction", content: { "application/json": { schema: txRequest } } },
          },
        },
      },
      "/api/funds/{address}": {
        get: {
          tags: ["Funds"],
          summary: "Fund details with on-chain balances",
          parameters: [
            { name: "address", in: "path", required: true, schema: { type: "string" } },
          ],
          responses: { "200": { description: "Fund" }, "404": errorResponse },
        },
      },
      "/api/funds/{address}/deposit/intent": {
        post: {
          tags: ["Funds"],
          summary: "Build approve + deposit transactions",
          parameters: [
            { name: "address", in: "path", required: true, schema: { type: "string" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["from", "amount"],
                  properties: {
                    from: { type: "string" },
                    amount: { type: "string", example: "3.00" },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "Sequential transactions" } },
        },
      },
      "/api/funds/{address}/withdraw/intent": {
        post: {
          tags: ["Funds"],
          summary: "Build an advisor-only withdraw transaction",
          parameters: [
            { name: "address", in: "path", required: true, schema: { type: "string" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["from", "amount"],
                  properties: {
                    from: { type: "string" },
                    amount: { type: "string", example: "1.00" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Unsigned transaction" },
            "403": errorResponse,
          },
        },
      },
      "/api/grants": {
        get: {
          tags: ["Grants"],
          summary: "List grants",
          parameters: [
            { name: "fund", in: "query", schema: { type: "string" } },
            { name: "nonprofit", in: "query", schema: { type: "string" } },
            {
              name: "status",
              in: "query",
              schema: {
                type: "string",
                enum: ["INTENT", "SUBMITTED", "CONFIRMED", "FAILED", "EXPIRED"],
              },
            },
            { name: "limit", in: "query", schema: { type: "integer", default: 50 } },
          ],
          responses: { "200": { description: "Grants" } },
        },
      },
      "/api/grants/intent": {
        post: {
          tags: ["Grants"],
          summary: "Create a grant intent and return EIP-712 typed data",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["fundAddress", "nonprofitAddress", "amount"],
                  properties: {
                    fundAddress: { type: "string" },
                    nonprofitAddress: { type: "string" },
                    amount: { type: "string", example: "10.00" },
                    memo: { type: "string", maxLength: 280 },
                  },
                },
              },
            },
          },
          responses: {
            "201": {
              description: "Grant intent and typed data",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      grant: { type: "object" },
                      typedData: { type: "object" },
                      next: { type: "object" },
                    },
                  },
                },
              },
            },
          },
        },
      },
      "/api/grants/{id}": {
        get: {
          tags: ["Grants"],
          summary: "Get a grant by id or grantId",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string" } },
          ],
          responses: { "200": { description: "Grant" }, "404": errorResponse },
        },
      },
      "/api/grants/{id}/relay": {
        post: {
          tags: ["Grants"],
          summary: "Relay an advisor-signed grant",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["signature"],
                  properties: {
                    signature: { type: "string", description: "65-byte EIP-712 signature" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Relayed or confirmed grant" },
            "400": errorResponse,
            "410": errorResponse,
            "503": errorResponse,
          },
        },
      },
      "/api/grants/{id}/submit": {
        post: {
          tags: ["Grants"],
          summary: "Report a frontend-submitted grant transaction",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string" } },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["txHash"],
                  properties: { txHash: { type: "string" } },
                },
              },
            },
          },
          responses: { "200": { description: "Grant status" } },
        },
      },
      "/api/grants/export": {
        get: {
          tags: ["Grants"],
          summary: "CSV export of confirmed grants for a nonprofit",
          parameters: [
            { name: "nonprofit", in: "query", required: true, schema: { type: "string" } },
          ],
          responses: {
            "200": {
              description: "CSV",
              content: { "text/csv": { schema: { type: "string" } } },
            },
          },
        },
      },
      "/api/cron/index": {
        get: {
          tags: ["Indexer"],
          summary: "Run one indexing pass (requires Bearer CRON_SECRET)",
          security: [{ bearerAuth: [] }],
          responses: { "200": { description: "Indexer result" }, "401": errorResponse },
        },
      },
    },
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer" },
      },
    },
  });
}
