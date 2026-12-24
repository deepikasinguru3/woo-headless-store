"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { addToCart, type ActionState } from "@/app/actions/cart";
import { FormMessage, SubmitButton } from "./ui";
import { decodeEntities } from "@/lib/format";
import type { Product } from "@/lib/woo/types";

const norm = (s: string) => s.trim().toLowerCase();

/**
 * Add-to-cart form. For variable products it shows one picker per variation
 * attribute and resolves the selection to a variation id from product.variations.
 */
export function AddToCart({ product }: { product: Product }) {
  const [state, action] = useActionState<ActionState, FormData>(addToCart, {});
  const variationAttrs = product.attributes.filter((a) => a.has_variations);
  const [selected, setSelected] = useState<Record<string, string>>({});

  const match = useMemo(() => {
    if (product.type !== "variable") return null;
    if (variationAttrs.some((a) => !selected[a.name])) return null;
    return (
      product.variations.find((v) =>
        v.attributes.every((va) => {
          const attr = variationAttrs.find((a) => norm(a.name) === norm(va.name) || norm(a.taxonomy ?? "") === norm(va.name));
          if (!attr) return true;
          const chosen = selected[attr.name];
          const term = attr.terms.find((t) => t.slug === chosen);
          // An empty value means "any" for that attribute.
          return va.value === "" || norm(va.value) === norm(chosen) || (term && norm(va.value) === norm(term.name));
        }),
      ) ?? null
    );
  }, [product, selected, variationAttrs]);

  if (!product.is_purchasable) {
    return <p className="text-neutral-500">This product is not available for purchase.</p>;
  }
  if (!["simple", "variable"].includes(product.type)) {
    return <p className="text-neutral-500">This product type ({product.type}) is not supported by the storefront yet.</p>;
  }

  const isVariable = product.type === "variable";
  const allChosen = !isVariable || variationAttrs.every((a) => selected[a.name]);
  const itemId = isVariable ? (match?.id ?? 0) : product.id;
  const variation = isVariable
    ? variationAttrs.map((a) => ({ attribute: a.taxonomy || a.name, value: selected[a.name] ?? "" }))
    : [];

  return (
    <form action={action} className="space-y-5">
      {variationAttrs.map((attr) => (
        <fieldset key={attr.id || attr.name}>
          <legend className="label">{decodeEntities(attr.name)}</legend>
          <div className="flex flex-wrap gap-2">
            {attr.terms.map((term) => {
              const active = selected[attr.name] === term.slug;
              return (
                <button
                  type="button"
                  key={term.id || term.slug}
                  onClick={() => setSelected((s) => ({ ...s, [attr.name]: term.slug }))}
                  aria-pressed={active}
                  className={`rounded-md border px-3 py-1.5 text-sm ${
                    active ? "border-brand bg-brand text-white" : "border-neutral-300 hover:border-neutral-500"
                  }`}
                >
                  {decodeEntities(term.name)}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      {isVariable && allChosen && !match && (
        <p className="text-sm text-red-700">That combination is not available. Try another option.</p>
      )}

      <input type="hidden" name="id" value={itemId} />
      <input type="hidden" name="variation" value={JSON.stringify(variation)} />

      <div className="flex items-end gap-3">
        <div>
          <label htmlFor="qty" className="label">
            Quantity
          </label>
          <input
            id="qty"
            name="quantity"
            type="number"
            min={product.add_to_cart.minimum || 1}
            max={product.add_to_cart.maximum > 0 ? product.add_to_cart.maximum : undefined}
            step={product.add_to_cart.multiple_of || 1}
            defaultValue={product.add_to_cart.minimum || 1}
            className="input w-24"
          />
        </div>
        {product.is_in_stock ? (
          <SubmitButton pendingText="Adding…">
            {isVariable && !allChosen ? "Choose options" : "Add to cart"}
          </SubmitButton>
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
