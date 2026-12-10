"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Address, Hex } from "viem";
import type { GrantTypedData, TxPayload } from "../_lib/types";
import {
  CHAIN_ID,
  chainIdFromHex,
  ensureFastRpc,
  getProvider,
  readAccounts,
  readChainId,
  requestAccounts,
  sendGrantBySig,
  sendTransaction,
  signGrantTypedData,
  switchToAevum,
  walletErrorMessage,
} from "../_lib/wallet";

interface WalletContextValue {
  address: Address | null;
  chainId: number | null;
  connecting: boolean;
  connected: boolean;
  correctChain: boolean;
  hasProvider: boolean;
  error: string | null;
  connect: () => Promise<boolean>;
  disconnect: () => void;
  switchNetwork: () => Promise<boolean>;
  clearError: () => void;
  signGrantData: (typedData: GrantTypedData) => Promise<Hex>;
  submitTransaction: (tx: TxPayload) => Promise<Hex>;
  submitGrantDirect: (input: {
    fund: Address;
    nonprofit: Address;
    amountRaw: bigint;
    grantId: Hex;
    memoHash: Hex;
    deadline: bigint;
    signature: Hex;
  }) => Promise<Hex>;
}

const WalletContext = createContext<WalletContextValue | null>(null);

const DISCONNECT_KEY = "haawi:wallet-disconnected";
const FAST_RPC_KEY = "haawi:fast-rpc";

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<Address | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [hasProvider, setHasProvider] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const provider = getProvider();
    setHasProvider(Boolean(provider));
    if (!provider) return;

    let alive = true;
    const previouslyDisconnected =
      window.localStorage.getItem(DISCONNECT_KEY) === "1";

    const bootstrap = async () => {
      try {
        const currentChain = await readChainId();
        if (alive) setChainId(currentChain);
        if (previouslyDisconnected) return;
        const accounts = await readAccounts();
        if (alive && accounts.length > 0) {
          setAddress(accounts[0]);
          // Already-connected wallets never call connect(), so nudge them onto
          // the fast RPC here. Silent once the wallet has been updated.
          if (
            window.localStorage.getItem(FAST_RPC_KEY) !== "1" &&
            currentChain === CHAIN_ID
          ) {
            void ensureFastRpc().then((updated) => {
              if (updated) window.localStorage.setItem(FAST_RPC_KEY, "1");
            });
          }
        }
      } catch {
        // A locked wallet can reject reads; treat it as disconnected.
      }
    };
    void bootstrap();

    const onAccountsChanged = (...args: unknown[]) => {
      const accounts = (args[0] ?? []) as Address[];
      if (!alive) return;
      if (accounts.length === 0) {
        setAddress(null);
      } else {
        setAddress(accounts[0]);
        window.localStorage.removeItem(DISCONNECT_KEY);
      }
    };

    const onChainChanged = (...args: unknown[]) => {
      if (!alive) return;
      setChainId(chainIdFromHex(args[0]));
    };

    provider.on?.("accountsChanged", onAccountsChanged);
    provider.on?.("chainChanged", onChainChanged);

    return () => {
      alive = false;
      provider.removeListener?.("accountsChanged", onAccountsChanged);
      provider.removeListener?.("chainChanged", onChainChanged);
    };
  }, []);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const accounts = await requestAccounts();
      if (accounts.length === 0) throw new Error("No account was returned.");
      const before = await readChainId();
      await switchToAevum();
      const currentChain = await readChainId();
      setAddress(accounts[0]);
      setChainId(currentChain ?? CHAIN_ID);
      window.localStorage.removeItem(DISCONNECT_KEY);
      if (before === CHAIN_ID) {
        // Network already existed; point it at the fast RPC. Not awaited so an
        // unanswered wallet prompt can never stall the connect button.
        void ensureFastRpc().then((updated) => {
          if (updated) window.localStorage.setItem(FAST_RPC_KEY, "1");
        });
      } else {
        // switchToAevum adds the network with the fast RPC already.
        window.localStorage.setItem(FAST_RPC_KEY, "1");
      }
      return true;
    } catch (caught) {
      setError(walletErrorMessage(caught));
      return false;
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    setAddress(null);
    setError(null);
    window.localStorage.setItem(DISCONNECT_KEY, "1");
  }, []);

  const switchNetwork = useCallback(async () => {
    setError(null);
    try {
      await switchToAevum();
      const updated = await ensureFastRpc();
      if (updated) window.localStorage.setItem(FAST_RPC_KEY, "1");
      const currentChain = await readChainId();
      setChainId(currentChain);
      return currentChain === CHAIN_ID;
    } catch (caught) {
      setError(walletErrorMessage(caught));
      return false;
    }
  }, []);

  const requireReady = useCallback(() => {
    if (!address) throw new Error("Connect your wallet to continue.");
    if (chainId !== null && chainId !== CHAIN_ID) {
      throw new Error(`Switch your wallet to ${CHAIN_ID === 44005 ? "QDay Aevum" : "the Aevum network"} to continue.`);
    }
    return address;
  }, [address, chainId]);

  const signGrantData = useCallback(
    async (typedData: GrantTypedData) => {
      const account = requireReady();
      return signGrantTypedData(account, typedData);
    },
    [requireReady]
  );

  const submitTransaction = useCallback(
    async (tx: TxPayload) => {
      const account = requireReady();
      return sendTransaction(account, tx);
    },
    [requireReady]
  );

  const submitGrantDirect = useCallback(
    async (input: {
      fund: Address;
      nonprofit: Address;
      amountRaw: bigint;
      grantId: Hex;
      memoHash: Hex;
      deadline: bigint;
      signature: Hex;
    }) => {
      const account = requireReady();
      return sendGrantBySig(account, input);
    },
    [requireReady]
  );

  const value = useMemo<WalletContextValue>(
    () => ({
      address,
      chainId,
      connecting,
      connected: Boolean(address),
      correctChain: chainId === null || chainId === CHAIN_ID,
      hasProvider,
      error,
      connect,
      disconnect,
      switchNetwork,
      clearError: () => setError(null),
      signGrantData,
      submitTransaction,
      submitGrantDirect,
    }),
    [
      address,
      chainId,
      connecting,
      hasProvider,
      error,
      connect,
      disconnect,
      switchNetwork,
      signGrantData,
      submitTransaction,
      submitGrantDirect,
    ]
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) throw new Error("useWallet must be used inside WalletProvider");
  return context;
}
