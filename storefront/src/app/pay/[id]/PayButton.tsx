"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (res: { error?: { description?: string } }) => void) => void;
    };
  }
}

export function PayButton({
  orderId,
  orderKey,
  label,
  storeName,
  checkoutUrl,
}: {
  orderId: number;
  orderKey: string;
  label: string;
  storeName: string;
  checkoutUrl: string;
}) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "info"; text: string } | null>(null);

  async function pay() {
    if (!window.Razorpay) {
      setMessage({ tone: "error", text: "The payment window couldn't load. Check your connection and reload the page." });
      return;
    }
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/razorpay/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, key: orderKey }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBusy(false);
      if (res.status === 409) router.refresh(); // already paid: the page will redirect
      setMessage({ tone: "error", text: data.error ?? "Couldn't start the payment." });
      return;
    }

    const rzp = new window.Razorpay({
      key: data.keyId,
      amount: data.amount,
      currency: data.currency,
      order_id: data.razorpayOrderId,
      name: storeName,
      description: `Order #${orderId}`,
      prefill: { name: data.name, email: data.email, contact: data.contact },
      notes: { woo_order_id: String(orderId) },
      theme: { color: "#1f3a5f" },
      handler: async (response: RazorpayResponse) => {
        setMessage({ tone: "info", text: "Confirming your payment…" });
        const verify = await fetch("/api/razorpay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId, key: orderKey, ...response }),
        });
        const result = await verify.json();
        if (verify.ok && result.redirect) {
          router.push(result.redirect);
        } else {
          setBusy(false);
          setMessage({ tone: "error", text: result.error ?? "We couldn't confirm your payment." });
        }
      },
      modal: {
        ondismiss: () => {
          setBusy(false);
          setMessage({ tone: "info", text: "Payment was cancelled. You can try again whenever you're ready." });
        },
      },
    });
    rzp.on("payment.failed", (r) => {
      setMessage({ tone: "error", text: r.error?.description ?? "The payment failed. Please try again." });
    });
    rzp.open();
  }

  return (
    <div className="space-y-3">
      <Script src={checkoutUrl} strategy="afterInteractive" onReady={() => setReady(true)} />
      <button type="button" className="btn w-full" onClick={pay} disabled={!ready || busy}>
        {!ready ? "Loading secure payment…" : busy ? "Processing…" : label}
      </button>
      {message && (
        <p
          role={message.tone === "error" ? "alert" : "status"}
          className={`rounded-md px-3 py-2 text-sm ${message.tone === "error" ? "bg-red-50 text-red-700" : "bg-blue-50 text-blue-800"}`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
