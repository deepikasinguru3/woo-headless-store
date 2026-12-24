"use client";

import { useActionState, useRef, useState } from "react";
import { FormMessage, SubmitButton, submitWithoutReset } from "@/components/ui";
import type { ActionState } from "@/app/actions/cart";
import { changeOrderStatus, createCoupon, saveCategory, saveProduct, saveSettings, uploadImage } from "./actions";
import { moneyInput, STATUS_LABELS } from "@/lib/format";
import type { Category, Product, Settings } from "@/lib/types";

const Field = ({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: React.ReactNode; hint?: string }) => (
  <div>
    <label htmlFor={htmlFor} className="label">
      {label}
    </label>
    {children}
    {hint && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
  </div>
);

// ---- Product -----------------------------------------------------------------

type VariantRow = { key: string; id: number | null; name: string; sku: string; price: string; stock: string };

export function ProductForm({ product, categories }: { product: Product | null; categories: Category[] }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveProduct, {});
  const [images, setImages] = useState<string>((product?.images ?? []).join("\n"));
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [variants, setVariants] = useState<VariantRow[]>(
    (product?.variants ?? []).map((v) => ({
      key: String(v.id),
      id: v.id,
      name: v.name,
      sku: v.sku,
      price: moneyInput(v.price),
      stock: String(v.stock),
    })),
  );
  const setRow = (key: string, patch: Partial<VariantRow>) => setVariants((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadMsg(null);
    const fd = new FormData();
    fd.set("file", file);
    const res = await uploadImage(fd);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
    if (res.url) {
      setImages((cur) => (cur.trim() ? `${cur.trim()}\n${res.url}` : res.url!));
      setUploadMsg("Uploaded. Remember to save the product.");
    } else setUploadMsg(res.error ?? "Upload failed.");
  }

  const imageList = images.split(/\s+/).filter((s) => /^https?:\/\//.test(s));

  return (
    <form onSubmit={submitWithoutReset(action)} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <input type="hidden" name="id" value={product?.id ?? ""} />
      <div className="space-y-6">
        <div className="space-y-4 rounded-lg border border-neutral-200 bg-white p-5">
          <Field label="Product name *" htmlFor="name">
            <input id="name" name="name" required defaultValue={product?.name} className="input" />
          </Field>
          <Field label="URL slug" htmlFor="slug" hint="Leave empty to create it from the name. Shown as /product/your-slug.">
            <input id="slug" name="slug" defaultValue={product?.slug} className="input" />
          </Field>
          <Field label="Short description" htmlFor="short_description" hint="Shown next to the price.">
            <textarea id="short_description" name="short_description" rows={2} defaultValue={product?.shortDescription} className="input" />
          </Field>
          <Field label="Full description" htmlFor="description" hint="Plain text. Leave a blank line between paragraphs.">
            <textarea id="description" name="description" rows={6} defaultValue={product?.description} className="input" />
          </Field>
        </div>

        <div className="space-y-4 rounded-lg border border-neutral-200 bg-white p-5">
          <h2 className="font-semibold">Images</h2>
          {imageList.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {imageList.map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" className="h-20 w-20 rounded border border-neutral-200 object-cover" />
              ))}
            </div>
          )}
          <Field label="Image URLs (one per line, first is the main image)" htmlFor="images">
            <textarea id="images" name="images" rows={3} value={images} onChange={(e) => setImages(e.target.value)} className="input font-mono text-xs" />
          </Field>
          <div className="flex items-center gap-3">
            <label className="btn-secondary cursor-pointer">
              {uploading ? "Uploading…" : "Upload image"}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onUpload} disabled={uploading} />
            </label>
            {uploadMsg && <span className="text-xs text-neutral-600">{uploadMsg}</span>}
          </div>
        </div>

        <div className="space-y-4 rounded-lg border border-neutral-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold">Options / variants</h2>
              <p className="text-xs text-neutral-500">For sizes or colours. Each option has its own stock. Leave price empty to use the product price.</p>
            </div>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setVariants((r) => [...r, { key: crypto.randomUUID(), id: null, name: "", sku: "", price: "", stock: "0" }])}
            >
              + Add option
            </button>
          </div>
          {variants.length > 0 && (
            <div className="space-y-2">
              <div className="grid grid-cols-[1fr_1fr_100px_80px_32px] gap-2 text-xs text-neutral-500">
                <span>Name (e.g. M)</span>
                <span>SKU</span>
                <span>Price</span>
                <span>Stock</span>
                <span />
              </div>
              {variants.map((v) => (
                <div key={v.key} className="grid grid-cols-[1fr_1fr_100px_80px_32px] gap-2">
                  <input type="hidden" name="variant_id" value={v.id ?? ""} />
                  <input name="variant_name" aria-label="Option name" value={v.name} onChange={(e) => setRow(v.key, { name: e.target.value })} className="input" required />
                  <input name="variant_sku" aria-label="Option SKU" value={v.sku} onChange={(e) => setRow(v.key, { sku: e.target.value })} className="input" />
                  <input name="variant_price" aria-label="Option price" inputMode="decimal" value={v.price} onChange={(e) => setRow(v.key, { price: e.target.value })} className="input" />
                  <input name="variant_stock" aria-label="Option stock" type="number" min={0} value={v.stock} onChange={(e) => setRow(v.key, { stock: e.target.value })} className="input" />
                  <button type="button" aria-label="Remove option" className="text-red-700" onClick={() => setVariants((r) => r.filter((x) => x.key !== v.key))}>
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-6">
        <div className="space-y-4 rounded-lg border border-neutral-200 bg-white p-5">
          <Field label="Status" htmlFor="status">
            <select id="status" name="status" defaultValue={product?.status ?? "published"} className="input">
              <option value="published">Published (visible in store)</option>
              <option value="draft">Draft (hidden)</option>
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="featured" defaultChecked={product?.featured} /> Featured on home page
          </label>
          <Field label="Category" htmlFor="category_id">
            <select id="category_id" name="category_id" defaultValue={product?.categoryId ?? ""} className="input">
              <option value="">No category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.parentId ? "— " : ""}
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="space-y-4 rounded-lg border border-neutral-200 bg-white p-5">
          <Field label="Regular price *" htmlFor="price" hint="e.g. 499 or 499.50">
            <input id="price" name="price" inputMode="decimal" required defaultValue={moneyInput(product?.price)} className="input" />
          </Field>
          <Field label="Sale price" htmlFor="sale_price" hint="Optional. Must be lower than the regular price.">
            <input id="sale_price" name="sale_price" inputMode="decimal" defaultValue={moneyInput(product?.salePrice)} className="input" />
          </Field>
          <Field label="SKU" htmlFor="sku">
            <input id="sku" name="sku" defaultValue={product?.sku} className="input" />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="manage_stock" defaultChecked={product?.manageStock ?? true} /> Track stock
          </label>
          <Field label="Stock quantity" htmlFor="stock" hint={variants.length ? "Not used: each option has its own stock." : undefined}>
            <input id="stock" name="stock" type="number" min={0} defaultValue={product?.stock ?? 0} className="input" disabled={variants.length > 0} />
          </Field>
        </div>

        <FormMessage state={state} />
        <SubmitButton className="btn w-full" pendingText="Saving…" pending={pending}>
          {product ? "Save changes" : "Create product"}
        </SubmitButton>
      </div>
    </form>
  );
}

// ---- Category ----------------------------------------------------------------

export function CategoryForm({ category, categories }: { category?: Category; categories: Category[] }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveCategory, {});
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        submitWithoutReset(action)(e);
        if (!category) setTimeout(() => formRef.current?.reset(), 0);
      }}
      className="space-y-4"
    >
      <input type="hidden" name="id" value={category?.id ?? ""} />
      <Field label="Name *" htmlFor="cat_name">
        <input id="cat_name" name="name" required defaultValue={category?.name} className="input" />
      </Field>
      <Field label="URL slug" htmlFor="cat_slug" hint="Leave empty to create it from the name.">
        <input id="cat_slug" name="slug" defaultValue={category?.slug} className="input" />
      </Field>
      <Field label="Parent category" htmlFor="parent_id">
        <select id="parent_id" name="parent_id" defaultValue={category?.parentId ?? ""} className="input">
          <option value="">None (top level)</option>
          {categories
            .filter((c) => c.id !== category?.id && c.parentId === null)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </select>
      </Field>
      <Field label="Description" htmlFor="cat_description">
        <textarea id="cat_description" name="description" rows={2} defaultValue={category?.description} className="input" />
      </Field>
      <Field label="Image URL" htmlFor="image_url">
        <input id="image_url" name="image_url" defaultValue={category?.imageUrl ?? ""} className="input" />
      </Field>
      <Field label="Sort order" htmlFor="sort" hint="Lower numbers show first.">
        <input id="sort" name="sort" type="number" defaultValue={category?.sort ?? 0} className="input w-28" />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pendingText="Saving…" pending={pending}>
        {category ? "Save category" : "Add category"}
      </SubmitButton>
    </form>
  );
}

// ---- Order status ------------------------------------------------------------

export function OrderStatusForm({ id, status, adminNote }: { id: number; status: string; adminNote: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(changeOrderStatus, {});
  const locked = status === "cancelled" || status === "refunded";
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <Field label="Status" htmlFor="status" hint={locked ? "Cancelled/refunded orders can't be re-opened." : "Cancelling or refunding puts the items back in stock."}>
        <select id="status" name="status" defaultValue={status} className="input" disabled={locked}>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Private note" htmlFor="admin_note">
        <textarea id="admin_note" name="admin_note" rows={3} defaultValue={adminNote} className="input" />
      </Field>
      <FormMessage state={state} />
      {!locked && (
        <SubmitButton pendingText="Updating…" pending={pending}>
          Update order
        </SubmitButton>
      )}
    </form>
  );
}

// ---- Coupons -----------------------------------------------------------------

export function CouponCreateForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(createCoupon, {});
  const [type, setType] = useState("percent");
  return (
    <form onSubmit={submitWithoutReset(action)} className="grid gap-4 sm:grid-cols-3">
      <Field label="Code *" htmlFor="code">
        <input id="code" name="code" required className="input uppercase" placeholder="DIWALI20" />
      </Field>
      <Field label="Type" htmlFor="type">
        <select id="type" name="type" value={type} onChange={(e) => setType(e.target.value)} className="input">
          <option value="percent">Percent off</option>
          <option value="fixed">Fixed amount off</option>
        </select>
      </Field>
      <Field label={type === "percent" ? "Percent *" : "Amount *"} htmlFor="amount">
        <input id="amount" name="amount" inputMode="decimal" required className="input" placeholder={type === "percent" ? "10" : "100"} />
      </Field>
      <Field label="Minimum order" htmlFor="min_subtotal">
        <input id="min_subtotal" name="min_subtotal" inputMode="decimal" className="input" placeholder="Optional" />
      </Field>
      <Field label="Usage limit" htmlFor="max_uses">
        <input id="max_uses" name="max_uses" type="number" min={1} className="input" placeholder="Unlimited" />
      </Field>
      <Field label="Expires on" htmlFor="expires_at">
        <input id="expires_at" name="expires_at" type="date" className="input" />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-3">
        <SubmitButton pendingText="Creating…" pending={pending}>
          Create coupon
        </SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

// ---- Settings ----------------------------------------------------------------

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveSettings, {});
  return (
    <form onSubmit={submitWithoutReset(action)} className="max-w-lg space-y-4">
      <Field label="Store name *" htmlFor="store_name">
        <input id="store_name" name="store_name" required defaultValue={settings.storeName} className="input" />
      </Field>
      <Field label="Shipping charge" htmlFor="shipping_flat_rate" hint="Flat charge per order. Use 0 for always-free shipping.">
        <input id="shipping_flat_rate" name="shipping_flat_rate" inputMode="decimal" defaultValue={moneyInput(settings.shippingFlatRate)} className="input" />
      </Field>
      <Field label="Free shipping on orders over" htmlFor="free_shipping_over" hint="Leave empty to always charge shipping.">
        <input id="free_shipping_over" name="free_shipping_over" inputMode="decimal" defaultValue={moneyInput(settings.freeShippingOver)} className="input" />
      </Field>
      <Field label="Low stock warning at" htmlFor="low_stock_threshold" hint="Products at or below this stock show on the dashboard.">
        <input id="low_stock_threshold" name="low_stock_threshold" type="number" min={0} defaultValue={settings.lowStockThreshold} className="input w-28" />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pendingText="Saving…" pending={pending}>
        Save settings
      </SubmitButton>
    </form>
  );
}
