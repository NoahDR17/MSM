import { useState } from "react";

import type { AssetDetails, AssetInput } from "../../api/clients";
import type { TradePreset } from "../../api/business";
import { ChoiceChips, Field } from "../../components/ui";

export type VehicleValues = { label: string; size: string; details: AssetDetails };

export const EMPTY_VEHICLE: VehicleValues = { label: "", size: "", details: {} };

const DETAIL_LABELS: Record<string, string> = { make: "Make", model: "Model", colour: "Colour" };

/** Registration, size and optional make/model/colour. Used when adding a client or a car. */
export function VehicleFields({
  preset,
  value,
  onChange,
  errors = {},
}: {
  preset: TradePreset | undefined;
  value: VehicleValues;
  onChange: (value: VehicleValues) => void;
  errors?: Record<string, string>;
}) {
  const detailFields = preset?.asset_detail_fields ?? [];
  const [showDetails, setShowDetails] = useState(
    detailFields.some((key) => value.details[key as keyof AssetDetails]),
  );

  return (
    <div className="flex flex-col gap-4">
      <Field
        label={preset?.asset_label ?? "Registration"}
        autoCapitalize="characters"
        autoComplete="off"
        value={value.label}
        onChange={(e) => onChange({ ...value, label: e.target.value.toUpperCase() })}
        error={errors.label}
      />
      {preset && (
        <ChoiceChips
          legend="Size"
          options={preset.sizes.map((size) => ({
            value: size.key,
            label: size.label,
            hint: size.hint,
          }))}
          value={value.size}
          onChange={(size) => onChange({ ...value, size })}
          error={errors.size}
        />
      )}
      {detailFields.length > 0 &&
        (showDetails ? (
          <div className="grid grid-cols-2 gap-3">
            {detailFields.map((key) => (
              <Field
                key={key}
                label={DETAIL_LABELS[key] ?? key}
                value={value.details[key as keyof AssetDetails] ?? ""}
                onChange={(e) =>
                  onChange({ ...value, details: { ...value.details, [key]: e.target.value } })
                }
              />
            ))}
            {errors.details && <p className="col-span-2 text-sm text-red-700">{errors.details}</p>}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowDetails(true)}
            className="self-start text-sm font-medium text-sky-700 underline"
          >
            Add make, model and colour
          </button>
        ))}
    </div>
  );
}

/** What to send to the API: trimmed details, blanks dropped. */
export function vehiclePayload(value: VehicleValues): AssetInput {
  const details: AssetDetails = {};
  for (const [key, item] of Object.entries(value.details)) {
    if (item?.trim()) details[key as keyof AssetDetails] = item.trim();
  }
  return { label: value.label.trim(), size: value.size, details };
}
