export type GrantStatus =
  | "INTENT"
  | "SUBMITTED"
  | "CONFIRMED"
  | "FAILED"
  | "EXPIRED";

export interface FundDto {
  address: string;
  advisor: string;
  name: string;
  grantCount?: number;
  balance: string | null;
  totalDeposited: string | null;
  totalGranted: string | null;
  explorerUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FundSummary {
  address: string;
  advisor: string;
  name: string;
  grantCount?: number;
  balance: string | null;
  totalDeposited: string | null;
  totalGranted: string | null;
  explorerUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NonprofitDto {
  address: string;
  payout: string;
  name: string;
  slug: string;
  description: string | null;
  website: string | null;
  category: string | null;
  logoUrl: string | null;
  metadataHash: string;
  metadataUri: string | null;
  active: boolean;
  registeredTx: string | null;
  registeredAt: string | null;
  grantCount?: number;
  explorerUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GrantDto {
  id: string;
  grantId: string;
  fundAddress: string;
  nonprofitAddress: string;
  amount: string;
  amountFormatted: string;
  memo: string | null;
  memoHash: string;
  status: GrantStatus;
  txHash: string | null;
  txUrl: string | null;
  blockNumber: string | null;
  signer: string | null;
  error: string | null;
  expiresAt: string | null;
  confirmedAt: string | null;
  createdAt: string;
  updatedAt: string;
  fund: {
    address: string;
    advisor: string;
    name: string;
  } | null;
  nonprofit: {
    address: string;
    payout: string;
    name: string;
    slug: string;
  } | null;
}

export interface ListResponse<T> {
  data: T[];
  count: number;
}

export interface HealthDto {
  ok: boolean;
  database: "up" | "down";
  chain: {
    status: "up" | "down";
    blockNumber: string | null;
  };
}

export interface AppConfigDto {
  app: { name: string; description: string };
  chain: {
    id: number;
    name: string;
    rpcUrl: string;
    explorerUrl: string | null;
    nativeSymbol: string;
    testnet: boolean;
  };
  contracts: {
    tusd8: string;
    registry: string | null;
    fundFactory: string | null;
  };
  tusd8: { address: string; symbol: string; decimals: number };
  relayer: boolean;
  endpoints: Record<string, string>;
}

export interface TypedDataField {
  name: string;
  type: string;
}

export interface GrantTypedData {
  domain: {
    name: string;
    version: string;
    chainId: number;
    verifyingContract: string;
  };
  types: Record<string, readonly TypedDataField[]>;
  primaryType: string;
  message: {
    fund: string;
    nonprofit: string;
    amount: string;
    grantId: string;
    memoHash: string;
    nonce: string;
    deadline: string;
  };
}

export interface GrantIntentResponse {
  grant: GrantDto;
  typedData: GrantTypedData;
  next: { relay: string; submit: string };
  note: string;
  chainId: number;
}

export interface TxPayload {
  to: string;
  data: string;
  value: string;
  /** Pre-computed gas ceiling (hex), so the wallet opens without estimating. */
  gas?: string;
  /** Pre-set legacy gas price (hex), so the wallet skips fee lookups. */
  gasPrice?: string;
}

export interface FundIntentResponse {
  chainId: number;
  from: string;
  tx: TxPayload;
  note: string;
}

export interface DepositIntentResponse {
  chainId: number;
  from: string;
  amount: string;
  amountRaw: string;
  sequential: boolean;
  transactions: Array<TxPayload & { label: string }>;
}

export interface WithdrawIntentResponse {
  chainId: number;
  from: string;
  amount: string;
  amountRaw: string;
  tx: TxPayload;
}

export interface NonprofitIntentResponse {
  chainId: number;
  from: string;
  tx: TxPayload;
  metadata: {
    name: string;
    slug: string;
    description?: string;
    website?: string;
    category?: string;
    logoUrl?: string;
  };
  metadataHash: string;
  metadataUri: string;
}

export interface ApiErrorBody {
  error?: string;
  code?: string;
  details?: unknown;
}
