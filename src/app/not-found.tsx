import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-24 text-center">
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="mt-3 text-neutral-600">The page or product you are looking for doesn&apos;t exist.</p>
      <Link href="/shop" className="btn mt-8">
        Browse products
      </Link>
    </div>
  );
}
