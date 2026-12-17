import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

type AuthPageProps = PageProps<"/auth">;

export default function AuthPage({ searchParams }: AuthPageProps) {
  // No fallback form: it could show the wrong tab and lose what was typed in it
  return (
    <Suspense fallback={null}>
      <AuthFromUrl searchParams={searchParams} />
    </Suspense>
  );
}

/** /auth?tab=sign-up opens the sign-up tab; anything else opens sign-in. */
async function AuthFromUrl({ searchParams }: Pick<AuthPageProps, "searchParams">) {
  const { tab } = await searchParams;
  const initialTab = tab === "sign-up" ? "sign-up" : "sign-in";
  return <AuthForm key={initialTab} initialTab={initialTab} />;
}
