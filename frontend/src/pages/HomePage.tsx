import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { logout } from "../api/auth";
import { useBusiness } from "../auth/session";
import { Button } from "../components/ui";

/** Placeholder home until the Today screen arrives in milestone 5. */
export default function HomePage() {
  const { data: business } = useBusiness();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      queryClient.clear(); // forget everything cached for this user
      navigate("/login", { replace: true });
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold text-slate-900">{business?.name ?? "Your business"}</h1>
      <p className="text-slate-600">
        Your calendar and today's jobs will appear here. For now, start adding your customers.
      </p>
      <Link
        to="/clients/new"
        className="rounded-lg bg-sky-700 px-4 py-3 text-center text-base font-semibold text-white"
      >
        Add a client
      </Link>
      <Button type="button" variant="secondary" loading={loggingOut} onClick={handleLogout}>
        Log out
      </Button>
    </div>
  );
}
