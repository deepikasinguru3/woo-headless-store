import "server-only";
import crypto from "node:crypto";
import { db } from "@/lib/db";
import { buildCart, checkCoupon, type CartItemRef } from "./cart";
import type { Address, BillingAddress, Order, OrderItem, OrderStatus } from "@/lib/types";

export class OrderError extends Error {}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toOrder(r: any): Order {
  return {
    id: r.id,
    orderKey: r.orderKey,
    userId: r.userId,
    status: r.status,
    email: r.email,
    billing: r.billing,
    shipping: r.shipping,
    items: r.items as OrderItem[],
    subtotal: r.subtotal,
    discount: r.discount,
    shippingTotal: r.shippingTotal,
    total: r.total,
    couponCode: r.couponCode,
    paymentMethod: r.paymentMethod,
    customerNote: r.customerNote,
    adminNote: r.adminNote,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
  };
}

/**
 * Turns the cart into an order in one transaction: re-checks prices and stock,
 * reduces stock (failing cleanly if someone else bought the last one), records
 * coupon usage and empties the cart.
 */
export async function placeOrder(input: {
  cartId: string;
  billing: BillingAddress;
  shipping: Address;
  customerNote: string;
  userId: number | null;
}): Promise<{ id: number; orderKey: string }> {
  const sql = await db();

  return sql.begin(async (tx) => {
    const [cart] = await tx`select items, coupon_code from carts where id = ${input.cartId} for update`;
    const items = (cart?.items ?? []) as CartItemRef[];
    const view = await buildCart(tx as never, items, cart?.couponCode ?? null);
    if (!view.lines.length) throw new OrderError("Your cart is empty.");
    if (view.notices.length) throw new OrderError(view.notices.join(" ") + " Please review your cart.");

    for (const line of view.lines) {
      const label = `"${line.name}${line.variantName ? ` (${line.variantName})` : ""}"`;
      const ok = line.variantId
        ? await tx`
            update product_variants v set stock = v.stock - ${line.quantity}
            from products p
            where v.id = ${line.variantId} and p.id = v.product_id and (not p.manage_stock or v.stock >= ${line.quantity})
            returning v.id`
        : await tx`
            update products set stock = stock - ${line.quantity}
            where id = ${line.productId} and (not manage_stock or stock >= ${line.quantity})
            returning id`;
      if (!ok.length) throw new OrderError(`Sorry, ${label} just sold out or has less stock than you ordered.`);
      await tx`update products set sales_count = sales_count + ${line.quantity}, updated_at = now() where id = ${line.productId}`;
    }

    if (view.couponCode) {
      const res = await checkCoupon(tx as never, view.couponCode, view.subtotal);
      if ("error" in res) throw new OrderError(res.error);
      await tx`update coupons set usage_count = usage_count + 1 where id = ${res.coupon.id}`;
    }

    const orderItems: OrderItem[] = view.lines.map((l) => ({
      productId: l.productId,
      variantId: l.variantId,
      name: l.name,
      variantName: l.variantName,
      sku: l.sku,
      price: l.unitPrice,
      quantity: l.quantity,
      total: l.total,
      image: l.image,
    }));
    const orderKey = "ord_" + crypto.randomBytes(12).toString("hex");

    const [order] = await tx`
      insert into orders (order_key, user_id, status, email, billing, shipping, items, subtotal, discount,
                          shipping_total, total, coupon_code, payment_method, customer_note)
      values (${orderKey}, ${input.userId}, 'processing', ${input.billing.email}, ${tx.json(input.billing as never)},
              ${tx.json(input.shipping as never)}, ${tx.json(orderItems as never)}, ${view.subtotal}, ${view.discount},
              ${view.shipping}, ${view.total}, ${view.couponCode}, 'cod', ${input.customerNote})
      returning id
    `;
    await tx`delete from carts where id = ${input.cartId}`;
    return { id: order.id as number, orderKey };
  });
}

export async function getOrder(id: number): Promise<Order | null> {
  if (!Number.isInteger(id)) return null;
  const sql = await db();
  const [row] = await sql`select * from orders where id = ${id}`;
  return row ? toOrder(row) : null;
}

export async function getOrdersForUser(userId: number): Promise<Order[]> {
  const sql = await db();
  const rows = await sql`select * from orders where user_id = ${userId} order by created_at desc limit 100`;
  return rows.map(toOrder);
}

const RESTOCK_STATUSES: OrderStatus[] = ["cancelled", "refunded"];

/**
 * Changes an order's status. Cancelling or refunding puts the items back in
 * stock once; a cancelled/refunded order can't be re-opened (place a new one).
 */
export async function updateOrderStatus(id: number, status: OrderStatus, adminNote?: string) {
  const sql = await db();
  await sql.begin(async (tx) => {
    const [row] = await tx`select * from orders where id = ${id} for update`;
    if (!row) throw new OrderError("Order not found.");
    const order = toOrder(row);
    if (RESTOCK_STATUSES.includes(order.status) && order.status !== status) {
      throw new OrderError(`This order is ${order.status} and can't be changed. Create a new order instead.`);
    }
    if (RESTOCK_STATUSES.includes(status) && !RESTOCK_STATUSES.includes(order.status)) {
      for (const item of order.items) {
        if (item.variantId) {
          await tx`update product_variants set stock = stock + ${item.quantity} where id = ${item.variantId}`;
        } else {
          await tx`update products set stock = stock + ${item.quantity} where id = ${item.productId} and manage_stock`;
        }
        await tx`update products set sales_count = greatest(0, sales_count - ${item.quantity}) where id = ${item.productId}`;
      }
    }
    await tx`
      update orders set status = ${status}, admin_note = ${adminNote ?? order.adminNote}, updated_at = now()
      where id = ${id}`;
  });
}
