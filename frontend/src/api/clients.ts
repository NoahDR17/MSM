import { apiFetch } from "./client";

export type AssetDetails = Partial<Record<"make" | "model" | "colour", string>>;

export type Asset = {
  id: number;
  client?: number;
  kind: string;
  label: string; // registration, stored as AB12CDE
  size: string;
  details: AssetDetails;
  notes: string;
  archived?: boolean;
};

export type Client = {
  id: number;
  name: string;
  phone: string; // stored as +447700900123
  email: string;
  address_line1: string;
  address_line2: string;
  town: string;
  postcode: string;
  notes: string;
  do_not_contact: boolean;
  source: "manual" | "import" | "online";
  archived: boolean;
  archived_at: string | null;
  assets: Asset[];
  created_at: string;
  updated_at: string;
};

export type ClientInput = Partial<
  Pick<
    Client,
    | "name"
    | "phone"
    | "email"
    | "address_line1"
    | "address_line2"
    | "town"
    | "postcode"
    | "notes"
    | "do_not_contact"
  >
>;

export type AssetInput = { label: string; size: string; details: AssetDetails; notes?: string };

function query(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

export const listClients = (params: { search?: string; archived?: "true" | "all" } = {}) =>
  apiFetch<Client[]>(`/clients/${query(params)}`);

/** Clients already saved with this phone number (to warn before adding a duplicate). */
export const findClientsByPhone = (phone: string) =>
  apiFetch<Client[]>(`/clients/${query({ phone, archived: "all" })}`);

export const getClient = (id: number) => apiFetch<Client>(`/clients/${id}/`);

export const createClient = (data: ClientInput & { first_asset?: AssetInput | null }) =>
  apiFetch<Client>("/clients/", json("POST", data));

export const updateClient = (id: number, data: ClientInput) =>
  apiFetch<Client>(`/clients/${id}/`, json("PATCH", data));

export const archiveClient = (id: number) =>
  apiFetch<Client>(`/clients/${id}/archive/`, { method: "POST" });

export const unarchiveClient = (id: number) =>
  apiFetch<Client>(`/clients/${id}/unarchive/`, { method: "POST" });

export const deleteClient = (id: number) =>
  apiFetch<void>(`/clients/${id}/`, { method: "DELETE" });

export const createAsset = (clientId: number, data: AssetInput) =>
  apiFetch<Asset>("/assets/", json("POST", { ...data, client: clientId }));

export const updateAsset = (id: number, data: Partial<AssetInput>) =>
  apiFetch<Asset>(`/assets/${id}/`, json("PATCH", data));

export const archiveAsset = (id: number) =>
  apiFetch<Asset>(`/assets/${id}/archive/`, { method: "POST" });
