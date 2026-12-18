import { Suspense } from "react";
import { sendLink } from "./actions";

export default async function Login({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex flex-1 items-center justify-center px-6">
      <form action={sendLink} className="w-full max-w-sm space-y-6">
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
          className="w-full rounded-lg border border-line bg-panel px-4 py-3 outline-none focus:border-accent"
        />
        <button className="w-full rounded-lg bg-foreground px-4 py-3 text-background font-medium">Send sign-in link</button>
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
