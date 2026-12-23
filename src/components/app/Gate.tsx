"use client";

import { useWallet } from "@/components/wallet/WalletProvider";
import { useWalletModal } from "@/components/wallet/WalletButton";
import { CHAIN } from "@/config/brand";

/** What stands between the visitor and a write: no contract yet, no wallet, wrong network. Null when ready. */
export function useGate(live: boolean) {
  const w = useWallet();
  if (!live) return "not-deployed" as const;
  if (!w.address) return "connect" as const;
  if (!w.onChain) return "network" as const;
  return null;
}

export function GateButton({ live, children, onClick, disabled, testid }: { live: boolean; children: React.ReactNode; onClick: () => void; disabled?: boolean; testid?: string }) {
  const w = useWallet();
  const modal = useWalletModal();
  const gate = useGate(live);
  if (gate === "not-deployed")
    return (
      <button type="button" className="sl-pill sl-pill-lg sl-dark" disabled data-testid={testid}>
        Contract not deployed yet
      </button>
    );
  if (gate === "connect")
    return (
      <button type="button" className="sl-pill sl-pill-lg sl-dark" onClick={modal.open} data-testid={testid}>
        Connect a wallet
      </button>
    );
  if (gate === "network")
    return (
      <button type="button" className="sl-pill sl-pill-lg sl-red" onClick={() => w.switchNetwork()} disabled={w.switching} data-testid={testid}>
        Switch to {CHAIN.name}
      </button>
    );
  return (
    <button type="button" className="sl-pill sl-pill-lg sl-red" onClick={onClick} disabled={disabled} data-testid={testid}>
      {children}
    </button>
  );
}

export function Status({ msg, tone, testid }: { msg: string; tone?: "good" | "bad"; testid?: string }) {
  if (!msg) return null;
  return (
    <p className={`sl-status ${tone ?? ""}`} role="status" aria-live="polite" data-testid={testid}>
      {msg}
    </p>
  );
}
