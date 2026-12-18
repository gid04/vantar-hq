import Link from "next/link";
import { signOut } from "@/app/actions";

export function Header({ active }: { active: "overview" | "keys" }) {
  const tab = (href: string, label: string, on: boolean) => (
    <Link href={href} className={on ? "text-foreground" : "text-muted hover:text-foreground"}>{label}</Link>
  );
  return (
    <header className="flex items-end justify-between border-b border-line pb-6">
      <div>
        <p className="text-[11px] tracking-[0.3em] text-accent uppercase">For the Kingdom</p>
        <h1 className="mt-1 text-2xl font-medium tracking-tight">Vantar Holdings</h1>
      </div>
      <nav className="flex items-center gap-6 text-sm">
        {tab("/", "Overview", active === "overview")}
        {tab("/keys", "Connections", active === "keys")}
        <form action={signOut}><button className="text-muted hover:text-foreground">Sign out</button></form>
      </nav>
    </header>
  );
}
