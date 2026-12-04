/**
 * Three-step setup after the first login:
 *   1. Your name, business name and trade (creates the Business)
 *   2. Working hours (one window per day; breaks can be added in Settings later)
 *   3. Travel time between jobs (then setup is marked complete)
 *
 * Each step saves as it goes, so leaving halfway and coming back resumes at step 2.
 */

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";

import {
  type Business,
  createBusiness,
  fieldErrors,
  getPresets,
  getWorkingHours,
  saveWorkingHours,
  type TradePreset,
  updateBusiness,
  type WorkingWindow,
} from "../api/business";
import { businessKey, useBusiness } from "../auth/session";
import { Alert, Button, Field, FormErrors, Page } from "../components/ui";

const STEPS = ["Your business", "Working hours", "Travel time"] as const;

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const GENERIC_ERROR = "Something went wrong saving that. Please try again.";

export default function SetupWizardPage() {
  const { data: business } = useBusiness();
  const [step, setStep] = useState(business ? 1 : 0);
  const navigate = useNavigate();

  return (
    <Page title="Set up your business">
      <StepIndicator current={step} />
      {step === 0 && <BusinessStep onDone={() => setStep(1)} />}
      {step === 1 && business && (
        <HoursStep business={business} onBack={null} onDone={() => setStep(2)} />
      )}
      {step === 2 && business && (
        <TravelStep
          business={business}
          onBack={() => setStep(1)}
          onDone={() => navigate("/", { replace: true })}
        />
      )}
    </Page>
  );
}

function StepIndicator({ current }: { current: number }) {
  return (
    <ol className="flex gap-2 text-sm" aria-label="Setup progress">
      {STEPS.map((label, index) => (
        <li
          key={label}
          aria-current={index === current ? "step" : undefined}
          className={`flex-1 rounded-full px-2 py-1 text-center ${
            index === current
              ? "bg-sky-700 font-semibold text-white"
              : index < current
                ? "bg-sky-100 text-sky-800"
                : "bg-slate-100 text-slate-500"
          }`}
        >
          {index + 1}. {label}
        </li>
      ))}
    </ol>
  );
}

function BusinessStep({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const presets = useQuery({ queryKey: ["presets"], queryFn: getPresets });
  const [ownerName, setOwnerName] = useState("");
  const [name, setName] = useState("");
  const [preset, setPreset] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const chosenPreset = preset || presets.data?.[0]?.key || "";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const created = await createBusiness({
        owner_name: ownerName.trim(),
        name: name.trim(),
        trade_preset: chosenPreset,
      });
      queryClient.setQueryData(businessKey, created);
      onDone();
    } catch (error) {
      const fields = fieldErrors(error);
      setErrors(fields);
      setFormErrors(Object.keys(fields).length ? [] : [GENERIC_ERROR]);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <FormErrors messages={formErrors} />
      <Field
        label="Your name"
        autoComplete="name"
        required
        value={ownerName}
        onChange={(e) => setOwnerName(e.target.value)}
        error={errors.owner_name}
      />
      <Field
        label="Business name"
        autoComplete="organization"
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={errors.name}
        hint="Customers see this on emails and your booking page."
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-slate-800">What do you do?</legend>
        {presets.isPending && <p className="text-slate-500">Loading trades…</p>}
        {presets.isError && <Alert>Couldn't load the list of trades. Reload to try again.</Alert>}
        {presets.data?.map((option: TradePreset) => (
          <label
            key={option.key}
            className="flex items-start gap-3 rounded-lg border border-slate-300 p-3"
          >
            <input
              type="radio"
              name="trade_preset"
              value={option.key}
              checked={chosenPreset === option.key}
              onChange={() => setPreset(option.key)}
              className="mt-1"
            />
            <span>
              <span className="block font-medium text-slate-900">{option.name}</span>
              <span className="block text-sm text-slate-600">
                Sizes: {option.sizes.map((s) => s.label).join(", ")}
              </span>
            </span>
          </label>
        ))}
        {errors.trade_preset && <p className="text-sm text-red-700">{errors.trade_preset}</p>}
        <p className="text-sm text-slate-500">More trades are coming.</p>
      </fieldset>
      <Button loading={saving} disabled={!chosenPreset}>
        Next: working hours
      </Button>
    </form>
  );
}

type DayRow = { working: boolean; start: string; end: string };

function toRows(windows: WorkingWindow[]): DayRow[] {
  return WEEKDAYS.map((_, weekday) => {
    const first = windows.find((w) => w.weekday === weekday);
    return first
      ? { working: true, start: first.start_time, end: first.end_time }
      : { working: false, start: "09:00", end: "17:00" };
  });
}

function HoursStep({
  business,
  onBack,
  onDone,
}: {
  business: Business;
  onBack: (() => void) | null;
  onDone: () => void;
}) {
  // Start from saved hours if there are any, otherwise from the trade's defaults.
  const saved = useQuery({ queryKey: ["working-hours"], queryFn: getWorkingHours });
  const presets = useQuery({ queryKey: ["presets"], queryFn: getPresets });

  if (saved.isPending || presets.isPending) return <p className="text-slate-500">Loading…</p>;
  if (saved.isError || presets.isError) {
    return <Alert>Couldn't load your hours. Reload to try again.</Alert>;
  }

  const defaults = presets.data.find((p) => p.key === business.trade_preset)?.default_hours ?? [];
  const initial = toRows(saved.data.length ? saved.data : defaults);
  return <HoursForm initial={initial} onBack={onBack} onDone={onDone} />;
}

function HoursForm({
  initial,
  onBack,
  onDone,
}: {
  initial: DayRow[];
  onBack: (() => void) | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function update(index: number, change: Partial<DayRow>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...change } : row)));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const badDay = rows.findIndex((row) => row.working && row.end <= row.start);
    if (badDay !== -1) {
      setError(`${WEEKDAYS[badDay]}: the finish time must be after the start time.`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const week = rows.flatMap((row, weekday) =>
        row.working ? [{ weekday, start_time: row.start, end_time: row.end }] : [],
      );
      queryClient.setQueryData(["working-hours"], await saveWorkingHours(week));
      onDone();
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <p className="text-slate-600">
        When are you usually available for jobs? You can add breaks and days off later.
      </p>
      {error && <Alert>{error}</Alert>}
      <div className="flex flex-col divide-y divide-slate-200 rounded-lg border border-slate-300">
        {rows.map((row, index) => (
          <div key={WEEKDAYS[index]} className="flex flex-wrap items-center gap-3 p-3">
            <label className="flex w-32 items-center gap-2 font-medium text-slate-900">
              <input
                type="checkbox"
                checked={row.working}
                onChange={(e) => update(index, { working: e.target.checked })}
              />
              {WEEKDAYS[index]}
            </label>
            {row.working ? (
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  aria-label={`${WEEKDAYS[index]} start`}
                  value={row.start}
                  step={900}
                  onChange={(e) => update(index, { start: e.target.value })}
                  className="rounded-md border border-slate-300 px-2 py-1.5"
                />
                <span className="text-slate-500">to</span>
                <input
                  type="time"
                  aria-label={`${WEEKDAYS[index]} finish`}
                  value={row.end}
                  step={900}
                  onChange={(e) => update(index, { end: e.target.value })}
                  className="rounded-md border border-slate-300 px-2 py-1.5"
                />
              </div>
            ) : (
              <span className="text-sm text-slate-500">Day off</span>
            )}
          </div>
        ))}
      </div>
      <div className="flex gap-3">
        {onBack && (
          <Button type="button" variant="secondary" onClick={onBack} className="flex-1">
            Back
          </Button>
        )}
        <Button loading={saving} className="flex-1">
          Next: travel time
        </Button>
      </div>
    </form>
  );
}

const BUFFER_CHOICES = [0, 10, 15, 20, 30, 45, 60];

function TravelStep({
  business,
  onBack,
  onDone,
}: {
  business: Business;
  onBack: () => void;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [minutes, setMinutes] = useState(business.travel_buffer_mins);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const choices = BUFFER_CHOICES.includes(minutes)
    ? BUFFER_CHOICES
    : [...BUFFER_CHOICES, minutes].sort((a, b) => a - b);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await updateBusiness({ travel_buffer_mins: minutes, setup_completed: true });
      queryClient.setQueryData(businessKey, updated);
      onDone();
    } catch (err) {
      setError(fieldErrors(err).travel_buffer_mins ?? GENERIC_ERROR);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <p className="text-slate-600">
        How much time should be kept free between jobs for driving and setting up? It's added
        before and after every booking.
      </p>
      {error && <Alert>{error}</Alert>}
      <div className="flex flex-col gap-1">
        <label htmlFor="travel-buffer" className="text-sm font-medium text-slate-800">
          Time between jobs
        </label>
        <select
          id="travel-buffer"
          value={minutes}
          onChange={(e) => setMinutes(Number(e.target.value))}
          className="rounded-lg border border-slate-300 px-3 py-2.5 text-base"
        >
          {choices.map((value) => (
            <option key={value} value={value}>
              {value === 0 ? "No gap" : `${value} minutes`}
            </option>
          ))}
        </select>
      </div>
      <div className="flex gap-3">
        <Button type="button" variant="secondary" onClick={onBack} className="flex-1">
          Back
        </Button>
        <Button loading={saving} className="flex-1">
          Finish setup
        </Button>
      </div>
    </form>
  );
}
