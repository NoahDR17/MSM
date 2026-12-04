import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { fieldErrors } from "../../api/business";
import { ApiError } from "../../api/client";
import {
  type Asset,
  type Client,
  archiveAsset,
  archiveClient,
  createAsset,
  deleteClient,
  getClient,
  unarchiveClient,
  updateAsset,
} from "../../api/clients";
import { sizeLabel, usePreset } from "../../auth/preset";
import { Alert, Button } from "../../components/ui";
import {
  addressLine,
  formatPhone,
  formatRegistration,
  mapsHref,
  smsHref,
  telHref,
  whatsappHref,
} from "../../lib/format";
import { EMPTY_VEHICLE, VehicleFields, type VehicleValues, vehiclePayload } from "./VehicleFields";

const contactButton =
  "flex-1 rounded-lg border border-slate-300 bg-white px-3 py-3 text-center font-semibold text-slate-800";

export default function ClientDetailPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const query = useQuery({ queryKey: ["client", id], queryFn: () => getClient(id) });

  if (query.isPending) return <p className="text-slate-500">Loading…</p>;
  if (query.isError) {
    const missing = query.error instanceof ApiError && query.error.status === 404;
    return (
      <div className="flex flex-col gap-4">
        <Alert>{missing ? "That client doesn't exist." : "Couldn't load this client."}</Alert>
        <Link to="/clients" className="font-medium text-sky-700 underline">
          Back to clients
        </Link>
      </div>
    );
  }

  const client = query.data;
  const address = addressLine([
    client.address_line1,
    client.address_line2,
    client.town,
    client.postcode,
  ]);

  async function run(action: () => Promise<Client | void>, after?: () => void) {
    setBusy(true);
    setActionError(null);
    try {
      const result = await action();
      if (result) queryClient.setQueryData(["client", id], result);
      await queryClient.invalidateQueries({ queryKey: ["clients"] });
      after?.();
    } catch {
      setActionError("That didn't work. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Link to="/clients" className="text-sm font-medium text-sky-700">
        ‹ Clients
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">{client.name}</h1>
        {client.archived && (
          <span className="mt-1 inline-block rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
            Archived
          </span>
        )}
        <p className="mt-1 text-slate-700">{formatPhone(client.phone)}</p>
      </div>

      {client.phone && (
        <div className="flex gap-2">
          <a href={telHref(client.phone)} className={contactButton}>
            Call
          </a>
          <a href={smsHref(client.phone)} className={contactButton}>
            Text
          </a>
          <a
            href={whatsappHref(client.phone)}
            target="_blank"
            rel="noreferrer"
            className={contactButton}
          >
            WhatsApp
          </a>
        </div>
      )}

      {actionError && <Alert>{actionError}</Alert>}

      <section className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-slate-900">Details</h2>
        {address ? (
          <p className="text-slate-700">
            {address}{" "}
            <a
              href={mapsHref(address)}
              target="_blank"
              rel="noreferrer"
              className="font-medium whitespace-nowrap text-sky-700 underline"
            >
              Open in Maps
            </a>
          </p>
        ) : (
          <p className="text-slate-500">No address yet.</p>
        )}
        {client.email && (
          <a href={`mailto:${client.email}`} className="text-sky-700 underline">
            {client.email}
          </a>
        )}
        {client.notes && <p className="whitespace-pre-line text-slate-700">{client.notes}</p>}
        <Link to={`/clients/${id}/edit`} className="self-start text-sm font-medium text-sky-700 underline">
          Edit details
        </Link>
      </section>

      <Vehicles client={client} />

      <section className="flex flex-col gap-3 border-t border-slate-200 pt-5">
        {client.archived ? (
          <Button
            type="button"
            variant="secondary"
            loading={busy}
            onClick={() => run(() => unarchiveClient(id))}
          >
            Restore client
          </Button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            loading={busy}
            onClick={() => run(() => archiveClient(id))}
          >
            Archive client
          </Button>
        )}
        <p className="text-sm text-slate-500">
          Archiving hides them from your list but keeps their history.
        </p>
        <Button
          type="button"
          variant="secondary"
          loading={busy}
          className="border-red-300 text-red-700"
          onClick={() =>
            confirmDelete
              ? run(
                  () => deleteClient(id),
                  () => {
                    queryClient.removeQueries({ queryKey: ["client", id] });
                    navigate("/clients", { replace: true });
                  },
                )
              : setConfirmDelete(true)
          }
        >
          {confirmDelete ? "Tap again to delete for good" : "Delete client"}
        </Button>
        {confirmDelete && (
          <p className="text-sm text-red-700">
            This deletes {client.name} and everything about them. It can't be undone.
          </p>
        )}
      </section>
    </div>
  );
}

function Vehicles({ client }: { client: Client }) {
  const preset = usePreset();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const noun = (preset?.asset_kind ?? "Vehicle").toLowerCase();

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="font-semibold text-slate-900">{preset?.asset_kind ?? "Vehicle"}s</h2>
      {client.assets.length === 0 && !adding && (
        <p className="text-slate-500">No {noun}s yet.</p>
      )}
      <ul className="flex flex-col gap-3">
        {client.assets.map((asset) =>
          editingId === asset.id ? (
            <li key={asset.id}>
              <VehicleForm
                clientId={client.id}
                asset={asset}
                onDone={() => setEditingId(null)}
              />
            </li>
          ) : (
            <li key={asset.id} className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-lg font-semibold text-slate-900">
                  {formatRegistration(asset.label)}
                </p>
                <p className="text-sm text-slate-600">
                  {[
                    asset.size && sizeLabel(preset, asset.size),
                    asset.details.colour,
                    asset.details.make,
                    asset.details.model,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingId(asset.id)}
                className="text-sm font-medium text-sky-700 underline"
              >
                Edit
              </button>
            </li>
          ),
        )}
      </ul>
      {adding ? (
        <VehicleForm clientId={client.id} onDone={() => setAdding(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="self-start text-sm font-medium text-sky-700 underline"
        >
          Add a {noun}
        </button>
      )}
    </section>
  );
}

function VehicleForm({
  clientId,
  asset,
  onDone,
}: {
  clientId: number;
  asset?: Asset;
  onDone: () => void;
}) {
  const preset = usePreset();
  const queryClient = useQueryClient();
  const [value, setValue] = useState<VehicleValues>(
    asset ? { label: asset.label, size: asset.size, details: asset.details } : EMPTY_VEHICLE,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  async function save(action: () => Promise<unknown>) {
    setSaving(true);
    setFailed(false);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: ["client", clientId] });
      await queryClient.invalidateQueries({ queryKey: ["clients"] });
      onDone();
    } catch (error) {
      const fields = fieldErrors(error);
      setErrors(fields);
      setFailed(Object.keys(fields).length === 0);
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const payload = vehiclePayload(value);
    void save(() => (asset ? updateAsset(asset.id, payload) : createAsset(clientId, payload)));
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-4 rounded-lg border border-sky-200 bg-sky-50 p-3"
    >
      {failed && <Alert>Couldn't save. Check your connection and try again.</Alert>}
      <VehicleFields preset={preset} value={value} onChange={setValue} errors={errors} />
      <div className="flex gap-2">
        <Button type="button" variant="secondary" onClick={onDone} className="flex-1">
          Cancel
        </Button>
        <Button loading={saving} className="flex-1">
          Save
        </Button>
      </div>
      {asset && (
        <button
          type="button"
          disabled={saving}
          onClick={() => void save(() => archiveAsset(asset.id))}
          className="self-start text-sm font-medium text-red-700 underline"
        >
          Remove (sold or no longer theirs)
        </button>
      )}
    </form>
  );
}
