import { useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";

import { fieldErrors } from "../../api/business";
import { type Client, createClient, findClientsByPhone } from "../../api/clients";
import { usePreset } from "../../auth/preset";
import { Alert, Button, FormErrors } from "../../components/ui";
import { ClientFields, type ClientValues, EMPTY_CLIENT, clientPayload } from "./ClientFields";
import { EMPTY_VEHICLE, VehicleFields, type VehicleValues, vehiclePayload } from "./VehicleFields";

/** Quick add: name and phone, plus the car if he has the reg to hand. */
export default function NewClientPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const preset = usePreset();

  const [client, setClient] = useState<ClientValues>(EMPTY_CLIENT);
  const [vehicle, setVehicle] = useState<VehicleValues>(EMPTY_VEHICLE);
  const [showMore, setShowMore] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [vehicleErrors, setVehicleErrors] = useState<Record<string, string>>({});
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [samePhone, setSamePhone] = useState<Client[]>([]);
  const [saving, setSaving] = useState(false);

  async function checkPhone() {
    if (client.phone.replace(/\D/g, "").length < 10) return setSamePhone([]);
    try {
      setSamePhone(await findClientsByPhone(client.phone));
    } catch {
      setSamePhone([]); // only a warning, so a failed check doesn't block saving
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormErrors([]);
    try {
      const hasVehicle = vehicle.label.trim() !== "";
      const created = await createClient({
        ...clientPayload(client),
        first_asset: hasVehicle ? vehiclePayload(vehicle) : null,
      });
      await queryClient.invalidateQueries({ queryKey: ["clients"] });
      queryClient.setQueryData(["client", created.id], created);
      navigate(`/clients/${created.id}`, { replace: true });
    } catch (error) {
      const fields = fieldErrors(error);
      const carErrors = nestedErrors(error, "first_asset");
      setErrors(fields);
      setVehicleErrors(carErrors);
      if (Object.keys(fields).length === 0 && Object.keys(carErrors).length === 0) {
        setFormErrors(["Couldn't save the client. Check your connection and try again."]);
      } else if (fields.address_line1 || fields.email || fields.postcode || fields.notes) {
        setShowMore(true);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold text-slate-900">Add client</h1>
      <FormErrors messages={formErrors} />
      <ClientFields
        value={client}
        onChange={setClient}
        errors={errors}
        showMore={showMore}
        onShowMore={() => setShowMore(true)}
        onPhoneBlur={checkPhone}
        phoneNotice={
          samePhone.length > 0 && (
            <Alert tone="info">
              This number is already saved for{" "}
              {samePhone.map((match, index) => (
                <span key={match.id}>
                  {index > 0 && ", "}
                  <Link to={`/clients/${match.id}`} className="font-semibold underline">
                    {match.name}
                  </Link>
                </span>
              ))}
              . You can still add a new client with it.
            </Alert>
          )
        }
      />

      <section className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-slate-900">
          {preset?.asset_kind ?? "Vehicle"} <span className="font-normal text-slate-500">(optional)</span>
        </h2>
        <VehicleFields
          preset={preset}
          value={vehicle}
          onChange={setVehicle}
          errors={vehicleErrors}
        />
      </section>

      <div className="flex gap-3">
        <Link
          to="/clients"
          className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-3 text-center font-semibold text-slate-800"
        >
          Cancel
        </Link>
        <Button loading={saving} className="flex-1">
          Save client
        </Button>
      </div>
    </form>
  );
}

/** DRF puts errors for a nested object under its name: {first_asset: {size: ["..."]}}. */
function nestedErrors(error: unknown, key: string): Record<string, string> {
  const body = (error as { body?: Record<string, unknown> } | null)?.body;
  const nested = body?.[key];
  if (!nested || typeof nested !== "object" || Array.isArray(nested)) return {};
  const result: Record<string, string> = {};
  for (const [field, messages] of Object.entries(nested)) {
    if (Array.isArray(messages) && typeof messages[0] === "string") result[field] = messages[0];
  }
  return result;
}
