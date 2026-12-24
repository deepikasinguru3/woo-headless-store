import "server-only";
import postgres from "postgres";

/**
 * Postgres connection (Neon on Vercel, or any Postgres locally).
 * Vercel's Neon integration sets DATABASE_URL (and POSTGRES_URL); either works.
 *
 * Tables are created automatically on first use, so a fresh database needs no
 * migration step: deploy, open /setup, create the admin account.
 */

type Sql = ReturnType<typeof postgres>;

const globalForDb = globalThis as unknown as { __sql?: Sql; __schema?: Promise<void> };

export function databaseUrl() {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
}

export function hasDatabase() {
  return databaseUrl() !== "";
}

function client(): Sql {
  if (!globalForDb.__sql) {
    const url = databaseUrl();
    if (!url) {
      throw new Error(
        "DATABASE_URL is not set. On Vercel: Storage → Create Database → Neon. Locally: put DATABASE_URL in .env.local.",
      );
    }
    globalForDb.__sql = postgres(url, {
      // Neon's pooled connection runs in transaction mode, which can't use prepared statements.
      prepare: false,
      max: 5,
      idle_timeout: 20,
      connect_timeout: 15,
      onnotice: () => {},
      // snake_case columns come back as camelCase; JSON values are left as stored.
      transform: { ...postgres.camel, json: false },
    });
  }
  return globalForDb.__sql;
}

/** Returns the SQL client after making sure the tables exist. */
export async function db(): Promise<Sql> {
  const sql = client();
  globalForDb.__schema ??= createSchema(sql).catch((err) => {
    globalForDb.__schema = undefined; // retry on next call
    throw err;
  });
  await globalForDb.__schema;
  return sql;
}

async function createSchema(sql: Sql) {
  await sql.unsafe(`
    create table if not exists settings (
      key text primary key,
      value jsonb not null
    );

    create table if not exists categories (
      id serial primary key,
      name text not null,
      slug text not null unique,
      description text not null default '',
      image_url text,
      parent_id integer references categories(id) on delete set null,
      sort integer not null default 0,
      created_at timestamptz not null default now()
    );

    create table if not exists products (
      id serial primary key,
      name text not null,
      slug text not null unique,
      short_description text not null default '',
      description text not null default '',
      price integer not null check (price >= 0),
      sale_price integer check (sale_price >= 0),
      sku text not null default '',
      stock integer not null default 0,
      manage_stock boolean not null default true,
      status text not null default 'published',
      featured boolean not null default false,
      category_id integer references categories(id) on delete set null,
      images jsonb not null default '[]',
      sales_count integer not null default 0,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
    create index if not exists products_category_idx on products(category_id);
    create index if not exists products_status_idx on products(status);

    create table if not exists product_variants (
      id serial primary key,
      product_id integer not null references products(id) on delete cascade,
      name text not null,
      sku text not null default '',
      price integer check (price >= 0),
      stock integer not null default 0,
      sort integer not null default 0
    );
    create index if not exists variants_product_idx on product_variants(product_id);

    create table if not exists users (
      id serial primary key,
      email text not null unique,
      password_hash text not null,
      first_name text not null default '',
      last_name text not null default '',
      role text not null default 'customer',
      billing jsonb not null default '{}',
      shipping jsonb not null default '{}',
      created_at timestamptz not null default now()
    );

    create table if not exists carts (
      id uuid primary key,
      items jsonb not null default '[]',
      coupon_code text,
      updated_at timestamptz not null default now()
    );

    create table if not exists coupons (
      id serial primary key,
      code text not null unique,
      type text not null default 'percent',
      amount integer not null,
      min_subtotal integer not null default 0,
      max_uses integer,
      usage_count integer not null default 0,
      expires_at timestamptz,
      active boolean not null default true,
      created_at timestamptz not null default now()
    );

    create table if not exists orders (
      id serial primary key,
      order_key text not null,
      user_id integer references users(id) on delete set null,
      status text not null default 'processing',
      email text not null,
      billing jsonb not null,
      shipping jsonb not null,
      items jsonb not null,
      subtotal integer not null,
      discount integer not null default 0,
      shipping_total integer not null default 0,
      total integer not null,
      coupon_code text,
      payment_method text not null default 'cod',
      customer_note text not null default '',
      admin_note text not null default '',
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
    create index if not exists orders_user_idx on orders(user_id);
    create index if not exists orders_status_idx on orders(status);
  `);
}
