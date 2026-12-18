"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

export async function addItem(form: FormData) {
  const title = String(form.get("title") ?? "").trim();
  if (!title) return;
  const venture = String(form.get("venture_id") ?? "");
  const db = await supabaseServer();
  await db.from("items").insert({
    title: title.slice(0, 200),
    scope: form.get("scope") === "personal" ? "personal" : "business",
    kind: form.get("kind") === "blocker" ? "blocker" : "task",
    priority: Number(form.get("priority") ?? 2) || 2,
    venture_id: venture || null,
  });
  revalidatePath("/");
}

export async function completeItem(form: FormData) {
  const db = await supabaseServer();
  await db.from("items").update({ status: "done", done_at: new Date().toISOString() }).eq("id", String(form.get("id")));
  revalidatePath("/");
}

export async function signOut() {
  const db = await supabaseServer();
  await db.auth.signOut();
  redirect("/login");
}
