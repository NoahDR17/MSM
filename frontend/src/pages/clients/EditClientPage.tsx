import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { fieldErrors } from "../../api/business";
import { type Client, getClient, updateClient } from "../../api/clients";
import { Alert, Button, FormErrors } from "../../components/ui";
import { formatPhone } from "../../lib/format";
import { ClientFields, type ClientValues } from "./ClientFields";

export default function EditClientPage() {
  const id = Number(useParams().id);
  const query = useQuery({ queryKey: ["client", id], queryFn: () => getClient(id) });

  if (query.isPending) return <p className="text-slate-500">Loading…</p>;
  if (query.isError) return <Alert>Couldn't load this client.</Alert>;
  return <EditForm client={query.data} />;
}

function EditForm({ client }: { client: Client }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [value, setValue] = useState<ClientValues>({
    name: client.name,
    phone: formatPhone(client.phone),
    email: client.email,
    address_line1: client.address_line1,
    address_line2: client.address_line2,
    town: client.town,
    postcode: client.postcode,
    notes: client.notes,
  });
  const [doNotContact, setDoNotContact] = useState(client.do_not_contact);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormErrors([]);
    try {
      // Send every field, trimmed, so clearing a box clears it on the server too.
      const trimmed = Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, item.trim()]),
      ) as ClientValues;
      const saved = await updateClient(client.id, { ...trimmed, do_not_contact: doNotContact });
      queryClient.setQueryData(["client", client.id], saved);
      await queryClient.invalidateQueries({ queryKey: ["clients"] });
      navigate(`/clients/${client.id}`, { replace: true });
    } catch (error) {
      const fields = fieldErrors(error);
      setErrors(fields);
      if (Object.keys(fields).length === 0) {
        setFormErrors(["Couldn't save. Check your connection and try again."]);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold text-slate-900">Edit {client.name}</h1>
      <FormErrors messages={formErrors} />
      <ClientFields
        value={value}
        onChange={setValue}
        errors={errors}
        showMore
        onShowMore={() => undefined}
      />
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={doNotContact}
          onChange={(e) => setDoNotContact(e.target.checked)}
          className="mt-1"
        />
        <span>Don't send this client automatic emails (confirmations and reminders).</span>
      </label>
      <div className="flex gap-3">
        <Link
          to={`/clients/${client.id}`}
          className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-3 text-center font-semibold text-slate-800"
        >
          Cancel
        </Link>
        <Button loading={saving} className="flex-1">
          Save changes
        </Button>
      </div>
    </form>
  );
}
