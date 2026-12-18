"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { minorDigits } from "@/lib/format";

const BRANCHES = ["studios", "construction", "sports", "funding"];
const STATUSES = ["idea", "building", "active", "paused", "archived"];
const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function slugify(name: string) {
  return name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "venture";
}

function refresh() {
  revalidatePath("/", "layout");
}

/* ---------- Ventures ---------- */

export async function createVenture(form: FormData) {
  const name = s(form, "name").slice(0, 80);
  if (!name) return;
  const db = await supabaseServer();
  let slug = slugify(name);
  const { data: clash } = await db.from("ventures").select("slug").like("slug", `${slug}%`);
  if (clash?.some((c) => c.slug === slug)) slug = `${slug}-${(clash?.length ?? 0) + 1}`;
  await db.from("ventures").insert({
    name,
    slug,
    branch_id: BRANCHES.includes(s(form, "branch_id")) ? s(form, "branch_id") : "studios",
    kind: s(form, "kind") === "client" ? "client" : "own",
    status: STATUSES.includes(s(form, "status")) ? s(form, "status") : "building",
    default_currency: /^[A-Z]{3}$/.test(s(form, "currency")) ? s(form, "currency") : "XOF",
    url: s(form, "url") || null,
    description: s(form, "description").slice(0, 500) || null,
  });
  refresh();
  redirect(`/ventures/${slug}`);
}

export async function updateVenture(form: FormData) {
  const id = s(form, "id");
  const db = await supabaseServer();
  const patch: Record<string, unknown> = {};
  if (form.has("name") && s(form, "name")) patch.name = s(form, "name").slice(0, 80);
  if (BRANCHES.includes(s(form, "branch_id"))) patch.branch_id = s(form, "branch_id");
  if (STATUSES.includes(s(form, "status"))) patch.status = s(form, "status");
  if (form.has("kind")) patch.kind = s(form, "kind") === "client" ? "client" : "own";
  if (/^[A-Z]{3}$/.test(s(form, "currency"))) patch.default_currency = s(form, "currency");
  if (form.has("url")) patch.url = s(form, "url") || null;
  if (form.has("description")) patch.description = s(form, "description").slice(0, 500) || null;
  await db.from("ventures").update(patch).eq("id", id);
  refresh();
}

export async function deleteVenture(form: FormData) {
  const id = s(form, "id");
  const db = await supabaseServer();
  const { data: v } = await db.from("ventures").select("name").eq("id", id).single();
  // Permanent delete removes its reports and keys too, so the name must be typed to confirm.
  if (!v || s(form, "confirm") !== v.name) redirect(`/ventures?error=confirm`);
  await db.from("ventures").delete().eq("id", id);
  refresh();
  redirect("/ventures?deleted=1");
}

/* ---------- Money & notes logged by hand ---------- */

export async function logEntry(form: FormData) {
  const type = s(form, "type");
  if (!["revenue", "expense", "milestone", "note"].includes(type)) return;
  const venture_id = s(form, "venture_id");
  if (!venture_id) return;
  const currency = s(form, "currency").toUpperCase();
  const amount = Number(s(form, "amount").replace(/[, ]/g, ""));
  const money = type === "revenue" || type === "expense";
  if (money && (!/^[A-Z]{3}$/.test(currency) || !(amount > 0))) return;
  const date = s(form, "date");
  const db = await supabaseServer();
  await db.from("events").insert({
    venture_id,
    type,
    title: s(form, "title").slice(0, 200) || null,
    amount_minor: money ? Math.round(amount * 10 ** minorDigits(currency)) : null,
    currency: money ? currency : null,
    occurred_at: date ? new Date(`${date}T12:00:00Z`).toISOString() : new Date().toISOString(),
    meta: { source: "manual" },
  });
  refresh();
}

export async function deleteEntry(form: FormData) {
  const db = await supabaseServer();
  // Only hand-logged entries can be removed; reports from ventures are the audit trail.
  await db.from("events").delete().eq("id", s(form, "id")).is("key_id", null);
  refresh();
}

/* ---------- Tasks, blockers, goals ---------- */

export async function addItem(form: FormData) {
  const title = s(form, "title");
  if (!title) return;
  const kind = ["task", "blocker", "goal"].includes(s(form, "kind")) ? s(form, "kind") : "task";
  const db = await supabaseServer();
  await db.from("items").insert({
    title: title.slice(0, 200),
    notes: s(form, "notes").slice(0, 2000) || null,
    scope: s(form, "scope") === "personal" ? "personal" : "business",
    kind,
    priority: [1, 2, 3].includes(Number(s(form, "priority"))) ? Number(s(form, "priority")) : 2,
    venture_id: s(form, "venture_id") || null,
    due_on: s(form, "due_on") || null,
  });
  refresh();
}

export async function setItemStatus(form: FormData) {
  const status = s(form, "status");
  if (!["open", "doing", "done", "dropped"].includes(status)) return;
  const db = await supabaseServer();
  await db.from("items").update({
    status,
    done_at: status === "done" ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
    ...(status === "done" ? { progress: 100 } : {}),
  }).eq("id", s(form, "id"));
  refresh();
}

export async function setItemProgress(form: FormData) {
  const p = Math.max(0, Math.min(100, Math.round(Number(s(form, "progress")))));
  const db = await supabaseServer();
  await db.from("items").update({
    progress: p,
    status: p >= 100 ? "done" : p > 0 ? "doing" : "open",
    done_at: p >= 100 ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  }).eq("id", s(form, "id"));
  refresh();
}

export async function deleteItem(form: FormData) {
  const db = await supabaseServer();
  await db.from("items").delete().eq("id", s(form, "id"));
  refresh();
}

export async function signOut() {
  const db = await supabaseServer();
  await db.auth.signOut();
  redirect("/login");
}
