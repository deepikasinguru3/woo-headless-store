"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { addToCart, type ActionState } from "@/app/actions/cart";
import { FormMessage, SubmitButton } from "./ui";
import { formatMoney } from "@/lib/format";
import type { Product } from "@/lib/types";

export function AddToCart({ product }: { product: Product }) {
  const [state, action] = useActionState<ActionState, FormData>(addToCart, {});
  const hasVariants = product.variants.length > 0;
  const [variantId, setVariantId] = useState<number | null>(null);
  const variant = product.variants.find((v) => v.id === variantId) ?? null;

  const basePrice = product.salePrice != null && product.salePrice < product.price ? product.salePrice : product.price;
  const stock = !product.manageStock ? 9999 : hasVariants ? (variant?.stock ?? null) : product.stock;
  const anyInStock = !product.manageStock || (hasVariants ? product.variants.some((v) => v.stock > 0) : product.stock > 0);
  const maxQty = stock == null ? undefined : Math.max(1, Math.min(stock, 99));

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="productId" value={product.id} />
      <input type="hidden" name="variantId" value={variantId ?? ""} />

      {hasVariants && (
        <fieldset>
          <legend className="label">Choose an option</legend>
          <div className="flex flex-wrap gap-2">
            {product.variants.map((v) => {
              const active = v.id === variantId;
              const soldOut = product.manageStock && v.stock <= 0;
              return (
                <button
                  type="button"
                  key={v.id}
                  disabled={soldOut}
                  onClick={() => setVariantId(v.id)}
                  aria-pressed={active}
                  className={`rounded-md border px-3 py-1.5 text-sm ${
                    active ? "border-brand bg-brand text-white" : "border-neutral-300 hover:border-neutral-500"
                  } disabled:cursor-not-allowed disabled:opacity-40 disabled:line-through`}
                >
                  {v.name}
                  {v.price != null && v.price !== basePrice && <span className="ml-1 opacity-75">({formatMoney(v.price)})</span>}
                </button>
              );
            })}
          </div>
          {variant && product.manageStock && variant.stock <= 5 && (
            <p className="mt-2 text-sm text-amber-700">Only {variant.stock} left in {variant.name}</p>
          )}
        </fieldset>
      )}

      <div className="flex items-end gap-3">
        <div>
          <label htmlFor="qty" className="label">
            Quantity
          </label>
          <input id="qty" name="quantity" type="number" min={1} max={maxQty} defaultValue={1} className="input w-24" />
        </div>
        {anyInStock ? (
          <SubmitButton pendingText="Adding…">{hasVariants && !variant ? "Choose an option" : "Add to cart"}</SubmitButton>
        ) : (
          <button type="button" className="btn" disabled>
            Out of stock
          </button>
        )}
      </div>

      <FormMessage state={state} />
      {state.ok && (
        <Link href="/cart" className="inline-block text-sm text-brand underline">
          View cart
        </Link>
      )}
    </form>
  );
}
