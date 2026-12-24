import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/components/AuthForms";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage(props: PageProps<"/account/login">) {
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 text-2xl font-semibold">Log in</h1>
      <Suspense>
        <Form searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/account/login">, "searchParams">) {
  const { next } = await searchParams;
  const nextPath = typeof next === "string" ? next : undefined;
  return (
    <>
      <LoginForm next={nextPath} />
      <p className="mt-6 text-sm text-neutral-600">
        New here?{" "}
        <Link
          href={nextPath ? `/account/register?next=${encodeURIComponent(nextPath)}` : "/account/register"}
          className="text-brand underline"
        >
          Create an account
        </Link>
      </p>
    </>
  );
}
