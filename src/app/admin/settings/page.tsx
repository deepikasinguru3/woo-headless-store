import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { getSettings } from "@/lib/data/catalog";
import { SettingsForm } from "../forms";
import { AdminSkeleton, Card, PageHeader } from "../ui";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div>
      <PageHeader title="Settings" />
      <Suspense fallback={<AdminSkeleton />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireAdmin("/admin/settings");
  return (
    <Card className="max-w-2xl">
      <SettingsForm settings={await getSettings()} />
      <p className="mt-6 border-t border-neutral-100 pt-4 text-xs text-neutral-500">
        Currency is set with the NEXT_PUBLIC_CURRENCY environment variable (default INR). Payment is Cash on delivery until a payment gateway is added.
      </p>
    </Card>
  );
}
