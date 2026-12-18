import { Suspense } from "react";
import { sendLink } from "./actions";

export default async function Login({ searchParams }: PageProps<"/login">) {
  return (
    <main className="glow flex min-h-screen flex-1 items-center justify-center px-6">
      <form action={sendLink} className="card w-full max-w-sm space-y-6 p-8">
        <div>
          <p className="text-xs tracking-[0.3em] text-muted uppercase">FTK · Vantar Holdings</p>
          <h1 className="mt-2 text-2xl font-medium">Command center</h1>
        </div>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@domain.com"
          className="field w-full py-3"
        />
        <button className="btn btn-primary w-full justify-center py-3">Send sign-in link</button>
        <Suspense fallback={null}>
          <Status searchParams={searchParams} />
        </Suspense>
      </form>
    </main>
  );
}

async function Status({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  if (sp.sent) return <p className="text-sm text-muted">If that address is allowed, a link is on its way.</p>;
  if (sp.error) return <p className="text-sm text-red-400">That link didn&apos;t work. Request a new one.</p>;
  return null;
}
