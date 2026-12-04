import type { ReactNode } from "react";

import type { ClientInput } from "../../api/clients";
import { Field, TextArea } from "../../components/ui";

export type ClientValues = Required<Omit<ClientInput, "do_not_contact">>;

export const EMPTY_CLIENT: ClientValues = {
  name: "",
  phone: "",
  email: "",
  address_line1: "",
  address_line2: "",
  town: "",
  postcode: "",
  notes: "",
};

type Props = {
  value: ClientValues;
  onChange: (value: ClientValues) => void;
  errors: Record<string, string>;
  showMore: boolean;
  onShowMore: () => void;
  onPhoneBlur?: () => void;
  phoneNotice?: ReactNode;
};

/** Name and phone up front; address, email and notes behind "More details". */
export function ClientFields({
  value,
  onChange,
  errors,
  showMore,
  onShowMore,
  onPhoneBlur,
  phoneNotice,
}: Props) {
  const set = (field: keyof ClientValues) => (e: { target: { value: string } }) =>
    onChange({ ...value, [field]: e.target.value });

  return (
    <div className="flex flex-col gap-4">
      <Field
        label="Name"
        autoComplete="off"
        autoCapitalize="words"
        required
        value={value.name}
        onChange={set("name")}
        error={errors.name}
      />
      <Field
        label="Phone"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        required
        value={value.phone}
        onChange={set("phone")}
        onBlur={onPhoneBlur}
        error={errors.phone}
      />
      {phoneNotice}
      {showMore ? (
        <>
          <Field
            label="Address"
            autoComplete="off"
            value={value.address_line1}
            onChange={set("address_line1")}
            error={errors.address_line1}
          />
          <Field
            label="Address line 2"
            autoComplete="off"
            value={value.address_line2}
            onChange={set("address_line2")}
            error={errors.address_line2}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Town" value={value.town} onChange={set("town")} error={errors.town} />
            <Field
              label="Postcode"
              autoCapitalize="characters"
              value={value.postcode}
              onChange={set("postcode")}
              error={errors.postcode}
            />
          </div>
          <Field
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="off"
            value={value.email}
            onChange={set("email")}
            error={errors.email}
          />
          <TextArea
            label="Notes"
            value={value.notes}
            onChange={set("notes")}
            error={errors.notes}
            hint="Gate codes, parking, anything to remember."
          />
        </>
      ) : (
        <button
          type="button"
          onClick={onShowMore}
          className="self-start text-sm font-medium text-sky-700 underline"
        >
          Add address, email or notes
        </button>
      )}
    </div>
  );
}

/** Only the fields that have something in them (blank optional fields aren't sent). */
export function clientPayload(value: ClientValues): ClientInput {
  const payload: ClientInput = {};
  for (const [key, item] of Object.entries(value) as [keyof ClientValues, string][]) {
    if (item.trim() || key === "name" || key === "phone") payload[key] = item.trim();
  }
  return payload;
}
