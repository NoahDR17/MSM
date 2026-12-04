import { Navigate, Outlet, useLocation } from "react-router";

import { useBusiness, useSession } from "../auth/session";
import { FullPageMessage } from "../components/ui";

const SERVER_DOWN = "Can't reach the server. Is Django running?";

/**
 * Pages for logged-in operators.
 *
 * mode "app":   also needs setup finished, otherwise sends the user to /setup.
 * mode "setup": the setup wizard itself; once setup is finished it sends them home.
 */
export function RequireAuth({ mode = "app" }: { mode?: "app" | "setup" }) {
  const location = useLocation();
  const session = useSession();
  const business = useBusiness(session.user !== null);

  if (session.isPending) return <FullPageMessage>Loading…</FullPageMessage>;
  if (session.isError) return <FullPageMessage tone="error">{SERVER_DOWN}</FullPageMessage>;
  if (!session.user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (business.isPending) return <FullPageMessage>Loading…</FullPageMessage>;
  if (business.isError) return <FullPageMessage tone="error">{SERVER_DOWN}</FullPageMessage>;

  const setupDone = business.data?.setup_completed === true;
  if (mode === "app" && !setupDone) return <Navigate to="/setup" replace />;
  if (mode === "setup" && setupDone) return <Navigate to="/" replace />;
  return <Outlet />;
}

/** Sign-up, login and password pages: a logged-in user goes straight to the app. */
export function RequireGuest() {
  const session = useSession();

  if (session.isPending) return <FullPageMessage>Loading…</FullPageMessage>;
  if (session.user) return <Navigate to="/" replace />;
  return <Outlet />;
}
