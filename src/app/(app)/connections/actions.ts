"use server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

export type NewKey = { slug?: string; keyId?: string; secret?: string; error?: string };

export async function createKey(_prev: NewKey, form: FormData): Promise<NewKey> {
  const slug = String(form.get("slug") ?? "");
  const db = await supabaseServer();
  const { data, error } = await db.rpc("create_api_key", { p_venture_slug: slug, p_label: "production" });
  if (error || !data?.[0]) return { slug, error: "Could not create a key." };
  revalidatePath("/connections");
  return { slug, keyId: data[0].key_id, secret: data[0].secret };
}

export async function revokeKey(form: FormData) {
  const db = await supabaseServer();
  await db.rpc("revoke_api_key", { p_key_id: String(form.get("id")) });
  revalidatePath("/connections");
}
