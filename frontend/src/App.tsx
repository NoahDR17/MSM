import { useQuery } from "@tanstack/react-query";
import { Route, Routes } from "react-router";

import { apiFetch } from "./api/client";

type Health = { status: "ok" | "error"; database: string };

function ApiStatus() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["health"],
    queryFn: () => apiFetch<Health>("/health/"),
  });

  if (isPending) return <p className="text-slate-500">Checking the API…</p>;
  if (isError || data.status !== "ok") {
    return <p className="font-medium text-red-600">API unreachable. Is Django running?</p>;
  }
  return <p className="font-medium text-emerald-600">API connected</p>;
}

function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold text-slate-900">Mobile Service Manager</h1>
      <p className="text-slate-600">Milestone 1: the foundations are in place.</p>
      <ApiStatus />
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
    </Routes>
  );
}
