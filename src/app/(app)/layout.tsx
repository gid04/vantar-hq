import { Sidebar } from "@/components/Sidebar";
import { signOut } from "@/app/actions";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Sidebar signOut={signOut} />
      <main className="glow min-w-0 flex-1">
        <div className="mx-auto w-full max-w-6xl px-5 py-8 md:px-10 md:py-10">{children}</div>
      </main>
    </div>
  );
}
