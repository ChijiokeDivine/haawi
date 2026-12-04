import { parseAbi } from "viem";

export const registryAbi = parseAbi([
  "function register(address payout, bytes32 metadataHash, string metadataURI)",
  "function update(address payout, bytes32 metadataHash, string metadataURI)",
  "function setActive(bool active)",
  "function isActive(address admin) view returns (bool)",
  "function payoutOf(address admin) view returns (address)",
  "function get(address admin) view returns ((address admin, address payout, bytes32 metadataHash, string metadataURI, bool active, uint64 registeredAt, uint64 updatedAt))",
  "function count() view returns (uint256)",
  "function adminAt(uint256 index) view returns (address)",
  "event NonprofitRegistered(address indexed admin, address indexed payout, bytes32 metadataHash, string metadataURI)",
  "event NonprofitUpdated(address indexed admin, address indexed payout, bytes32 metadataHash, string metadataURI)",
  "event NonprofitStatusChanged(address indexed admin, bool active)",
]);

export const fundFactoryAbi = parseAbi([
  "function createFund(string name) returns (address fund)",
  "function fundsOf(address advisor) view returns (address[])",
  "function fundCount(address advisor) view returns (uint256)",
  "function isFund(address fund) view returns (bool)",
  "event FundCreated(address indexed advisor, address indexed fund, string name)",
]);

export const fundAbi = parseAbi([
  "function advisor() view returns (address)",
  "function balance() view returns (uint256)",
  "function totalDeposited() view returns (uint256)",
  "function totalGranted() view returns (uint256)",
  "function nonces(address advisor) view returns (uint256)",
  "function executed(bytes32 grantId) view returns (bool)",
  "function deposit(uint256 amount)",
  "function withdraw(uint256 amount)",
  "function grant(address nonprofit, uint256 amount, bytes32 grantId, bytes32 memoHash)",
  "function grantBySig(address nonprofit, uint256 amount, bytes32 grantId, bytes32 memoHash, uint256 deadline, uint8 v, bytes32 r, bytes32 s)",
  "function depositWithAuthorization(address from, uint256 amount, uint256 validAfter, uint256 validBefore, bytes32 authNonce, uint8 v, bytes32 r, bytes32 s)",
  "event Deposited(address indexed from, uint256 amount)",
  "event Withdrawn(address indexed to, uint256 amount)",
  "event GrantPaid(bytes32 indexed grantId, address indexed advisor, address indexed nonprofit, address payout, uint256 amount, bytes32 memoHash)",
]);

export const erc20Abi = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address owner) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
]);
