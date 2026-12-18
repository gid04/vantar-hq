"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { supabaseServer } from "@/lib/supabase/server";

export async function sendLink(form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const allowed = (process.env.OWNER_EMAIL ?? "").toLowerCase();
  // Same response either way, so the page never reveals the owner address.
  if (email && email === allowed) {
    const h = await headers();
    const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
    const supabase = await supabaseServer();
    await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${origin}/auth/confirm` } });
  }
  redirect("/login?sent=1");
}
