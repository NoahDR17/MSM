import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";

import { logout } from "../api/auth";
import { useBusiness } from "../auth/session";
import { Button, Page } from "../components/ui";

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
    <Page title={business?.name ?? "Your business"}>
      <p className="text-slate-600">
        You're all set up as a {business?.trade_preset_name.toLowerCase()} business. Clients and
        vehicles come next.
      </p>
      <Button type="button" variant="secondary" loading={loggingOut} onClick={handleLogout}>
        Log out
      </Button>
    </Page>
  );
}
