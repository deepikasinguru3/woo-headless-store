import Link from "next/link";

export function PageHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {action}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-lg border border-neutral-200 bg-white p-5 ${className}`}>{children}</div>;
}

export function Table({ head, children }: { head: React.ReactNode[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
      <table className="w-full text-sm">
        <thead className="border-b border-neutral-200 bg-neutral-50 text-left text-neutral-500">
          <tr>
            {head.map((h, i) => (
              <th key={i} className="px-4 py-2.5 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100">{children}</tbody>
      </table>
    </div>
  );
}

export function Notice({ children, tone = "green" }: { children: React.ReactNode; tone?: "green" | "amber" }) {
  return (
    <p className={`mb-4 rounded-md px-3 py-2 text-sm ${tone === "green" ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-800"}`}>
      {children}
    </p>
  );
}

export function Pager({ page, totalPages, href }: { page: number; totalPages: number; href: (p: number) => string }) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-end gap-2 text-sm">
      {page > 1 && (
        <Link className="btn-secondary" href={href(page - 1)}>
          Previous
        </Link>
      )}
      <span className="text-neutral-600">
        Page {page} of {totalPages}
      </span>
      {page < totalPages && (
        <Link className="btn-secondary" href={href(page + 1)}>
          Next
        </Link>
      )}
    </div>
  );
}

export const AdminSkeleton = () => <div className="h-64 animate-pulse rounded-lg bg-white" />;

export const sp1 = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
