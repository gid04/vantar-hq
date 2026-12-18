"use client";
import { useActionState } from "react";
import { createKey, type NewKey } from "./actions";

export function KeyMaker({ slug, endpoint }: { slug: string; endpoint: string }) {
  const [state, action, pending] = useActionState<NewKey, FormData>(createKey, {});
  return (
    <div>
      <form action={action}>
        <input type="hidden" name="slug" value={slug} />
        <button disabled={pending} className="rounded-md border border-line px-3 py-1.5 text-xs hover:border-accent hover:text-accent disabled:opacity-50">
          {pending ? "Creating…" : "New key"}
        </button>
      </form>
      {state.error && <p className="mt-2 text-xs text-bad">{state.error}</p>}
      {state.secret && (
        <div className="mt-3 rounded-lg border border-accent/40 bg-background p-3 text-xs">
          <p className="mb-2 text-accent">Copy these into the venture&apos;s server environment now. The secret is not shown again.</p>
          <pre className="overflow-x-auto font-mono leading-6 select-all">{`VANTAR_ENDPOINT=${endpoint}
VANTAR_KEY_ID=${state.keyId}
VANTAR_KEY_SECRET=${state.secret}`}</pre>
        </div>
      )}
    </div>
  );
}
