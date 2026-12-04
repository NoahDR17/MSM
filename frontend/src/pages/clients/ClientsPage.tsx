import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { listClients } from "../../api/clients";
import { Alert } from "../../components/ui";
import { formatPhone, formatRegistration } from "../../lib/format";

/** Wait until typing pauses before searching, so each keystroke isn't a request. */
function useDebounced<T>(value: T, ms = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

export default function ClientsPage() {
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const term = useDebounced(search.trim());

  const clients = useQuery({
    queryKey: ["clients", { search: term, showArchived }],
    queryFn: () => listClients({ search: term, archived: showArchived ? "true" : undefined }),
    placeholderData: (previous) => previous, // keep the old list on screen while searching
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Clients</h1>
        <Link
          to="/clients/new"
          className="rounded-lg bg-sky-700 px-4 py-2.5 text-base font-semibold text-white"
        >
          Add client
        </Link>
      </div>

      <input
        type="search"
        aria-label="Search clients"
        placeholder="Name, phone, postcode or reg"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base shadow-sm outline-none focus:ring-2 focus:ring-sky-500"
      />

      {clients.isError && <Alert>Couldn't load your clients. Pull down or reload to retry.</Alert>}
      {clients.isPending && <p className="text-slate-500">Loading…</p>}

      {clients.data && clients.data.length === 0 && (
        <p className="py-6 text-center text-slate-500">
          {term
            ? `No clients match "${term}".`
            : showArchived
              ? "No archived clients."
              : "No clients yet. Add one when you next book a job."}
        </p>
      )}

      {clients.data && clients.data.length > 0 && (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {clients.data.map((client) => (
            <li key={client.id}>
              <Link to={`/clients/${client.id}`} className="block px-4 py-3 hover:bg-slate-50">
                <span className="block font-medium text-slate-900">{client.name}</span>
                <span className="block text-sm text-slate-600">
                  {[
                    formatPhone(client.phone),
                    ...client.assets.map((asset) => formatRegistration(asset.label)),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input
          type="checkbox"
          checked={showArchived}
          onChange={(e) => setShowArchived(e.target.checked)}
        />
        Show archived clients
      </label>
    </div>
  );
}
