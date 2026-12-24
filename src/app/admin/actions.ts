"use server";

import { redirect } from "next/navigation";
import { refresh, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/session";
import * as admin from "@/lib/data/admin";
import { OrderError, updateOrderStatus } from "@/lib/data/orders";
import { parseMoney, slugify } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";
import type { ActionState } from "@/app/actions/cart";

/** Every action here starts with requireAdmin(): never trust the page that called it. */

function fail(err: unknown): ActionState {
  if (err instanceof admin.AdminError || err instanceof OrderError) return { error: err.message };
  console.error(err);
  return { error: "Something went wrong. Please try again." };
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const int = (fd: FormData, k: string, d = 0) => {
  const n = parseInt(str(fd, k), 10);
  return Number.isFinite(n) ? n : d;
};

function catalogChanged() {
  updateTag("products");
  updateTag("categories");
}

// ---- Products ----------------------------------------------------------------

export async function saveProduct(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = int(fd, "id") || null;
  const name = str(fd, "name");
  const price = parseMoney(fd.get("price"));
  const salePrice = parseMoney(fd.get("sale_price"));
  if (!name) return { error: "Product name is required." };
  if (price == null) return { error: "Enter a valid price, e.g. 499 or 499.50." };
  if (salePrice != null && salePrice >= price) return { error: "Sale price must be lower than the regular price." };

  const variantNames = fd.getAll("variant_name").map(String);
  const variants = variantNames
    .map((vName, i) => ({
      id: Number(fd.getAll("variant_id")[i]) || null,
      name: vName.trim(),
      sku: String(fd.getAll("variant_sku")[i] ?? "").trim(),
      price: parseMoney(fd.getAll("variant_price")[i] ?? null),
      stock: Math.max(0, parseInt(String(fd.getAll("variant_stock")[i] ?? "0"), 10) || 0),
    }))
    .filter((v) => v.name);

  const images = str(fd, "images")
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\//.test(s));

  let savedId: number;
  try {
    savedId = await admin.saveProduct(id, {
      name,
      slug: slugify(str(fd, "slug") || name) || `product-${Date.now()}`,
      shortDescription: str(fd, "short_description"),
      description: str(fd, "description"),
      price,
      salePrice,
      sku: str(fd, "sku"),
      stock: Math.max(0, int(fd, "stock")),
      manageStock: fd.get("manage_stock") === "on",
      status: fd.get("status") === "draft" ? "draft" : "published",
      featured: fd.get("featured") === "on",
      categoryId: int(fd, "category_id") || null,
      images,
      variants,
    });
  } catch (err) {
    return fail(err);
  }
  catalogChanged();
  redirect(`/admin/products/${savedId}?saved=1`);
}

export async function deleteProduct(fd: FormData) {
  await requireAdmin();
  await admin.deleteProduct(int(fd, "id"));
  catalogChanged();
  redirect("/admin/products?deleted=1");
}

export async function uploadImage(fd: FormData): Promise<{ url?: string; error?: string }> {
  await requireAdmin();
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an image file." };
  if (!file.type.startsWith("image/")) return { error: "That file isn't an image." };
  if (file.size > 4 * 1024 * 1024) return { error: "Image must be under 4 MB." };
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return { error: "Image upload needs Vercel Blob: in Vercel, Storage → Create → Blob, connect it, redeploy. Or paste an image URL instead." };
  }
  const { put } = await import("@vercel/blob");
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-60);
  const blob = await put(`products/${Date.now()}-${safeName}`, file, { access: "public" });
  return { url: blob.url };
}

// ---- Inventory ---------------------------------------------------------------

export async function updateStock(fd: FormData) {
  await requireAdmin();
  const kind = fd.get("kind") === "variant" ? "variant" : "product";
  await admin.setStock(kind, int(fd, "id"), Math.max(0, int(fd, "stock")));
  catalogChanged();
  refresh();
}

// ---- Categories --------------------------------------------------------------

export async function saveCategory(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = int(fd, "id") || null;
  const name = str(fd, "name");
  if (!name) return { error: "Category name is required." };
  try {
    await admin.saveCategory(id, {
      name,
      slug: slugify(str(fd, "slug") || name),
      description: str(fd, "description"),
      imageUrl: /^https?:\/\//.test(str(fd, "image_url")) ? str(fd, "image_url") : null,
      parentId: int(fd, "parent_id") || null,
      sort: int(fd, "sort"),
    });
  } catch (err) {
    return fail(err);
  }
  catalogChanged();
  if (id) redirect("/admin/categories?saved=1");
  refresh();
  return { ok: true, message: `Category "${name}" added` };
}

export async function deleteCategory(fd: FormData) {
  await requireAdmin();
  await admin.deleteCategory(int(fd, "id"));
  catalogChanged();
  redirect("/admin/categories");
}

// ---- Orders ------------------------------------------------------------------

const STATUSES: OrderStatus[] = ["pending", "processing", "on-hold", "completed", "cancelled", "refunded"];

export async function changeOrderStatus(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const status = str(fd, "status") as OrderStatus;
  if (!STATUSES.includes(status)) return { error: "Unknown status." };
  try {
    await updateOrderStatus(int(fd, "id"), status, str(fd, "admin_note"));
  } catch (err) {
    return fail(err);
  }
  catalogChanged(); // cancelling restocks items
  refresh();
  return { ok: true, message: "Order updated" };
}

// ---- Coupons -----------------------------------------------------------------

export async function createCoupon(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const code = str(fd, "code").toUpperCase().replace(/\s+/g, "");
  const type = fd.get("type") === "fixed" ? "fixed" : "percent";
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return { error: "Code must be 3–30 letters, numbers, - or _." };
  const amount = type === "percent" ? int(fd, "amount") : parseMoney(fd.get("amount"));
  if (!amount || amount <= 0 || (type === "percent" && amount > 100)) {
    return { error: type === "percent" ? "Percent must be between 1 and 100." : "Enter a valid amount." };
  }
  try {
    await admin.createCoupon({
      code,
      type,
      amount,
      minSubtotal: parseMoney(fd.get("min_subtotal")) ?? 0,
      maxUses: int(fd, "max_uses") || null,
      expiresAt: str(fd, "expires_at") ? new Date(`${str(fd, "expires_at")}T23:59:59`).toISOString() : null,
    });
  } catch (err) {
    return fail(err);
  }
  refresh();
  return { ok: true, message: `Coupon ${code} created` };
}

export async function toggleCoupon(fd: FormData) {
  await requireAdmin();
  await admin.setCouponActive(int(fd, "id"), fd.get("active") === "true");
  refresh();
}

export async function deleteCoupon(fd: FormData) {
  await requireAdmin();
  await admin.deleteCoupon(int(fd, "id"));
  refresh();
}

// ---- Settings ----------------------------------------------------------------

export async function saveSettings(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const storeName = str(fd, "store_name");
  if (!storeName) return { error: "Store name is required." };
  const shippingFlatRate = parseMoney(fd.get("shipping_flat_rate"));
  if (shippingFlatRate == null) return { error: "Enter a shipping rate (0 for free shipping)." };
  await admin.saveSettings({
    storeName,
    shippingFlatRate,
    freeShippingOver: parseMoney(fd.get("free_shipping_over")),
    lowStockThreshold: Math.max(0, int(fd, "low_stock_threshold", 5)),
  });
  updateTag("settings");
  refresh();
  return { ok: true, message: "Settings saved" };
}
