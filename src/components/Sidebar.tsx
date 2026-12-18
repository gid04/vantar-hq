"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const NAV = [
  { href: "/", label: "Overview", icon: "M3 12l9-8 9 8M5 10v10h14V10" },
  { href: "/ventures", label: "Ventures", icon: "M4 7h16v13H4zM9 7V4h6v3" },
  { href: "/analytics", label: "Analytics", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { href: "/progress", label: "Progress", icon: "M4 6h10M4 12h16M4 18h7M18 4l2 2 3-3" },
  { href: "/connections", label: "Connections", icon: "M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" },
];

function Icon({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export function Sidebar({ signOut }: { signOut: () => Promise<void> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  const nav = (
    <nav className="flex flex-col gap-1">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} onClick={() => setOpen(false)}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${active(n.href) ? "bg-panel-2 text-foreground" : "text-muted hover:bg-panel-2/60 hover:text-foreground"}`}>
          <span className={active(n.href) ? "text-accent" : ""}><Icon d={n.icon} /></span>
          {n.label}
        </Link>
      ))}
    </nav>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-background/90 px-4 py-3 backdrop-blur md:hidden">
        <Brand />
        <button onClick={() => setOpen((o) => !o)} className="btn px-2.5 py-1.5" aria-label="Menu">☰</button>
      </div>
      {open && <div className="border-b border-line bg-background px-4 pb-4 md:hidden">{nav}<Actions /></div>}

      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-[#0b0b0d] px-4 py-6 md:flex">
        <div className="px-2"><Brand /></div>
        <div className="mt-8">{nav}</div>
        <Actions />
        <div className="mt-auto border-t border-line pt-4">
          <p className="px-3 text-[11px] text-faint">FTK · Africa first, then the world</p>
          <form action={signOut}>
            <button className="mt-2 w-full rounded-lg px-3 py-2 text-left text-sm text-muted hover:bg-panel-2 hover:text-foreground">Sign out</button>
          </form>
        </div>
      </aside>
    </>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-accent/40 bg-accent/10 text-sm font-semibold text-accent">V</span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold tracking-tight">Vantar HQ</span>
        <span className="block text-[10px] tracking-[0.2em] text-muted uppercase">For the Kingdom</span>
      </span>
    </Link>
  );
}

function Actions() {
  return (
    <div className="mt-8">
      <p className="mb-2 px-3 text-[10px] font-medium tracking-[0.2em] text-faint uppercase">Quick actions</p>
      <div className="flex flex-col gap-1.5">
        <Link href="/ventures?new=1" className="btn btn-primary justify-center">+ New venture</Link>
        <Link href="/progress?new=1" className="btn justify-center">+ Task or goal</Link>
        <Link href="/analytics?log=1" className="btn justify-center">+ Log money</Link>
      </div>
    </div>
  );
}
