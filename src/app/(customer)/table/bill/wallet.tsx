"use client";

import qrcode from "qrcode-generator";
import { useEffect, useMemo, useState } from "react";
import { METHOD_NAMES, type Method } from "@/lib/bill";
import { money } from "@/lib/menu";

const WAIT_MS = 1800;

/** Looks like an eSewa or Khalti checkout, then reports back when the wallet confirms. */
export function WalletPay({
  cafe,
  method,
  amount,
  onPaid,
  onCancel,
}: {
  cafe: string;
  method: Method;
  amount: number;
  onPaid: () => Promise<void>;
  onCancel: () => void;
}) {
  const wallet = METHOD_NAMES[method];
  const [phase, setPhase] = useState<"waiting" | "confirming" | "failed">("waiting");
  const code = useMemo(() => walletCode(`${wallet} ${cafe} ${money(amount)}`), [wallet, cafe, amount]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPhase("confirming");
      void onPaid().catch(() => setPhase("failed"));
    }, WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [onPaid]);

  return (
    <main className="panel wallet" data-wallet={method}>
      <p className="wallet-name">{wallet}</p>
      <h1 className="amount">
        <span className="hidden">Pay </span>
        {money(amount)}
      </h1>
      <p className="lead">{cafe}</p>
      <div
        className="wallet-qr"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: code }}
      />
      <p className="lead" aria-live="polite">
        {phase === "waiting" && `Waiting for ${wallet} to confirm this payment.`}
        {phase === "confirming" && `${wallet} is confirming the payment.`}
        {phase === "failed" && `We couldn’t reach ${wallet}. Try again.`}
      </p>
      <p className="small">Scan with {wallet}, or keep this screen open until it confirms.</p>
      {phase === "failed" ? (
        <button className="do" onClick={() => void onPaid().catch(() => setPhase("failed"))}>
          Try {wallet} again
        </button>
      ) : (
        <button className="do do-line" onClick={onCancel}>
          Pay another way
        </button>
      )}
    </main>
  );
}

function walletCode(text: string) {
  const code = qrcode(0, "M");
  code.addData(text);
  code.make();
  return code.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
}
