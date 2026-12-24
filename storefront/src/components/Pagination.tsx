import Link from "next/link";

export function Pagination({
  page,
  totalPages,
  basePath,
  params,
}: {
  page: number;
  totalPages: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  if (totalPages <= 1) return null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  return (
    <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
      {page > 1 && (
        <Link className="btn-secondary" href={href(page - 1)}>
          Previous
        </Link>
      )}
      <span className="px-3 text-sm text-neutral-600">
        Page {page} of {totalPages}
      </span>
      {page < totalPages && (
        <Link className="btn-secondary" href={href(page + 1)}>
          Next
        </Link>
      )}
    </nav>
  );
}
