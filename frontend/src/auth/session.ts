import { useQuery } from "@tanstack/react-query";

import { type AuthUser, getSession, isAuthenticated } from "../api/auth";
import { getBusiness } from "../api/business";

export const sessionKey = ["session"] as const;
export const businessKey = ["business"] as const;

/** Who is logged in (null if nobody), from allauth's session endpoint. */
export function useSession() {
  const query = useQuery({ queryKey: sessionKey, queryFn: getSession, staleTime: 60_000 });
  const user: AuthUser | null =
    query.data && isAuthenticated(query.data) ? (query.data.data?.user ?? null) : null;
  return { user, isPending: query.isPending, isError: query.isError };
}

/** The logged-in user's business (null before setup step 1). */
export function useBusiness(enabled = true) {
  return useQuery({ queryKey: businessKey, queryFn: getBusiness, enabled });
}
