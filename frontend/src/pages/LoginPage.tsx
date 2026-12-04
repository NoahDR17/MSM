import { useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { authErrors, hasPendingFlow, isAuthenticated, login } from "../api/auth";
import { businessKey, sessionKey } from "../auth/session";
import { Alert, Button, Field, FormErrors, Page } from "../components/ui";

type LocationState = { from?: string; message?: string } | null;

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState;
  const queryClient = useQueryClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setNeedsVerification(false);
    try {
      const response = await login(email.trim(), password);
      if (isAuthenticated(response)) {
        queryClient.setQueryData(sessionKey, response);
        await queryClient.invalidateQueries({ queryKey: businessKey });
        navigate(state?.from ?? "/", { replace: true });
        return;
      }
      if (hasPendingFlow(response, "verify_email")) {
        setNeedsVerification(true);
        setFields({});
        setFormErrors([]);
        return;
      }
      const errors = authErrors(response);
      setFields(errors.fields);
      setFormErrors(errors.form);
    } catch {
      setFormErrors(["Something went wrong. Check your connection and try again."]);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Page title="Log in">
      {state?.message && <Alert tone="success">{state.message}</Alert>}
      {needsVerification && (
        <Alert tone="info">
          Please verify your email first. We've sent a fresh link to <strong>{email}</strong>.
        </Alert>
      )}
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FormErrors messages={formErrors} />
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fields.email}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fields.password}
        />
        <Button loading={submitting}>Log in</Button>
      </form>
      <div className="flex flex-col gap-2 text-sm text-slate-600">
        <Link to="/forgot-password" className="font-medium text-sky-700 underline">
          Forgot your password?
        </Link>
        <p>
          New here?{" "}
          <Link to="/signup" className="font-medium text-sky-700 underline">
            Create an account
          </Link>
        </p>
      </div>
    </Page>
  );
}
