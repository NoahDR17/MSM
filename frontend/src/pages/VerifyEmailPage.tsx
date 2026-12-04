import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { isAuthenticated, verifyEmail } from "../api/auth";
import { businessKey, sessionKey } from "../auth/session";
import { Alert, Page } from "../components/ui";

type Outcome = "checking" | "verified" | "invalid" | "error";

/** Opened from the link in the verification email: /verify-email/:key */
export default function VerifyEmailPage() {
  const { key = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [outcome, setOutcome] = useState<Outcome>("checking");
  const started = useRef(false); // React StrictMode runs effects twice in development

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    verifyEmail(key)
      .then(async (response) => {
        if (isAuthenticated(response)) {
          // Verified in the same browser it signed up in: logged straight in.
          queryClient.setQueryData(sessionKey, response);
          await queryClient.invalidateQueries({ queryKey: businessKey });
          navigate("/setup", { replace: true });
        } else if (response.status === 401) {
          setOutcome("verified"); // verified, but on another device: log in next
        } else {
          setOutcome("invalid");
        }
      })
      .catch(() => setOutcome("error"));
  }, [key, navigate, queryClient]);

  return (
    <Page title="Verify your email">
      {outcome === "checking" && <p className="text-slate-600">Checking your link…</p>}
      {outcome === "verified" && (
        <>
          <Alert tone="success">Your email is verified.</Alert>
          <Link to="/login" className="font-medium text-sky-700 underline">
            Log in to set up your business
          </Link>
        </>
      )}
      {outcome === "invalid" && (
        <>
          <Alert>This link has expired or has already been used.</Alert>
          <p className="text-sm text-slate-600">
            <Link to="/login" className="font-medium text-sky-700 underline">
              Log in
            </Link>{" "}
            and, if your email still needs verifying, we'll send a fresh link.
          </p>
        </>
      )}
      {outcome === "error" && (
        <Alert>Something went wrong. Check your connection and reload this page.</Alert>
      )}
    </Page>
  );
}
