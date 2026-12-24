import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { readCart } from "@/lib/cart-session";
import { getSession } from "@/lib/session";
import { getCustomer } from "@/lib/woo/rest-api";
import { CheckoutForm } from "@/components/CheckoutForm";
import { CartTotals } from "@/components/CartSummary";
import { razorpayEnabled } from "@/lib/razorpay";

export const metadata: Metadata = { title: "Checkout" };

export default function CheckoutPage() {
  return (
    <div>
      <h1 className="mb-8 text-3xl font-semibold tracking-tight">Checkout</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-neutral-50" />}>
        <CheckoutContent />
      </Suspense>
    </div>
  );
}

async function CheckoutContent() {
  const [cart, session] = await Promise.all([readCart(), getSession()]);

  if (!cart || cart.items.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-neutral-600">Your cart is empty.</p>
        <Link href="/shop" className="btn mt-6">
          Continue shopping
        </Link>
      </div>
    );
  }

  // Prefill: the address already on the cart wins, then the saved customer address.
  let billing: Record<string, string> = { ...cart.billing_address };
  let shipping: Record<string, string> = { ...cart.shipping_address };
  if (session && !cart.billing_address?.address_1) {
    try {
      const customer = await getCustomer(session.customerId);
      billing = { ...customer.billing, email: customer.billing.email || customer.email };
      shipping = { ...customer.shipping };
    } catch {
      /* fall back to empty fields */
    }
  }

  return (
    <>
      {!session && (
        <p className="mb-6 text-sm text-neutral-600">
          Have an account?{" "}
          <Link href="/account/login?next=/checkout" className="text-brand underline">
            Log in
          </Link>{" "}
          for faster checkout.
        </p>
      )}
      <CheckoutForm
        cart={cart}
        billingDefaults={billing}
        shippingDefaults={shipping}
        loggedIn={!!session}
        paymentLabel={process.env.WOO_PAYMENT_METHOD_LABEL || "Cash on delivery"}
        onlinePayment={razorpayEnabled()}
        totals={<CartTotals cart={cart} />}
      />
    </>
  );
}
