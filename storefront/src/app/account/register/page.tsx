import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RegisterForm } from "@/components/AuthForms";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage(props: PageProps<"/account/register">) {
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 text-2xl font-semibold">Create an account</h1>
      <Suspense>
        <Form searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/account/register">, "searchParams">) {
  const { next } = await searchParams;
  return (
    <>
      <RegisterForm next={typeof next === "string" ? next : undefined} />
      <p className="mt-6 text-sm text-neutral-600">
        Already have an account?{" "}
        <Link href="/account/login" className="text-brand underline">
          Log in
        </Link>
      </p>
    </>
  );
}
