import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { listCategories } from "@/lib/data/admin";
import { ProductForm } from "../../forms";
import { AdminSkeleton, PageHeader } from "../../ui";

export const metadata = { title: "Add product" };

export default function NewProductPage() {
  return (
    <div>
      <Link href="/admin/products" className="text-sm text-brand hover:underline">
        ← Products
      </Link>
      <PageHeader title="Add product" />
      <Suspense fallback={<AdminSkeleton />}>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  await requireAdmin("/admin/products/new");
  return <ProductForm product={null} categories={await listCategories()} />;
}
