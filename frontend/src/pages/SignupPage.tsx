import { type FormEvent, useState } from "react";
import { Link } from "react-router";

import { authErrors, hasPendingFlow, signup } from "../api/auth";
import { Alert, Button, Field, FormErrors, Page } from "../components/ui";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const response = await signup(email.trim(), password);
      if (response.status === 401 || hasPendingFlow(response, "verify_email")) {
        setSentTo(email.trim());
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

  if (sentTo) {
    return (
      <Page title="Check your inbox">
        <Alert tone="success">
          <p>
            We've sent a link to <strong>{sentTo}</strong>. Open it on this device to verify your
            email and finish signing up.
          </p>
        </Alert>
        <p className="text-sm text-slate-600">
          No email after a few minutes? Check your spam folder, or{" "}
          <Link to="/login" className="font-medium text-sky-700 underline">
            log in
          </Link>{" "}
          and we'll send a fresh link.
        </p>
      </Page>
    );
  }

  return (
    <Page title="Create your account">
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
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fields.password}
          hint="At least 8 characters. Avoid common words."
        />
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={showPassword}
            onChange={(e) => setShowPassword(e.target.checked)}
          />
          Show password
        </label>
        <Button loading={submitting}>Create account</Button>
      </form>
      <p className="text-sm text-slate-600">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-sky-700 underline">
          Log in
        </Link>
      </p>
    </Page>
  );
}
