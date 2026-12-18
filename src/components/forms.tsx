import { addItem, logEntry } from "@/app/actions";
import type { Venture } from "@/lib/data";

const CURRENCIES = ["XOF", "NGN", "GHS", "KES", "ZAR", "XAF", "MAD", "EGP", "USD", "EUR", "GBP"];

export function LogEntryForm({ ventures, ventureId, defaultCurrency }: { ventures: Venture[]; ventureId?: string; defaultCurrency: string }) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form action={logEntry} className="grid gap-3 sm:grid-cols-6">
      <select name="type" className="field sm:col-span-1" defaultValue="revenue">
        <option value="revenue">Revenue</option>
        <option value="expense">Expense</option>
        <option value="milestone">Milestone</option>
        <option value="note">Note</option>
      </select>
      {ventureId ? <input type="hidden" name="venture_id" value={ventureId} /> : (
        <select name="venture_id" required className="field sm:col-span-2" defaultValue="">
          <option value="" disabled>Venture…</option>
          {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
      )}
      <input name="title" placeholder="What was it? e.g. Mabat invoice #12" className={`field ${ventureId ? "sm:col-span-3" : "sm:col-span-3"}`} />
      <input name="amount" inputMode="decimal" placeholder="Amount" className="field sm:col-span-2" />
      <select name="currency" className="field sm:col-span-1" defaultValue={defaultCurrency}>
        {[...new Set([defaultCurrency, ...CURRENCIES])].map((c) => <option key={c}>{c}</option>)}
      </select>
      <input type="date" name="date" defaultValue={today} className="field sm:col-span-2" />
      <button className={`btn btn-primary justify-center ${ventureId ? "sm:col-span-3" : "sm:col-span-1"}`}>Save</button>
    </form>
  );
}

export function ItemForm({ ventures, ventureId, defaultKind = "task" }: { ventures: Venture[]; ventureId?: string; defaultKind?: string }) {
  return (
    <form action={addItem} className="grid gap-3 sm:grid-cols-6">
      <input name="title" required placeholder="What needs to happen?" className="field sm:col-span-6" />
      <select name="kind" className="field sm:col-span-1" defaultValue={defaultKind}>
        <option value="task">Task</option>
        <option value="goal">Goal</option>
        <option value="blocker">Blocker</option>
      </select>
      {ventureId ? <input type="hidden" name="venture_id" value={ventureId} /> : (
        <select name="venture_id" className="field sm:col-span-2" defaultValue="">
          <option value="">General / holding</option>
          {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
      )}
      <select name="scope" className="field sm:col-span-1" defaultValue="business">
        <option value="business">Business</option>
        <option value="personal">Personal</option>
      </select>
      <select name="priority" className="field sm:col-span-1" defaultValue="2">
        <option value="1">High</option>
        <option value="2">Normal</option>
        <option value="3">Low</option>
      </select>
      <input type="date" name="due_on" className={`field ${ventureId ? "sm:col-span-3" : "sm:col-span-1"}`} />
      <button className="btn btn-primary justify-center sm:col-span-6 sm:justify-self-end sm:px-6">Add</button>
    </form>
  );
}
