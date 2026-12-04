import { type FormEvent, useState } from "react";
import { Link } from "react-router";

import { authErrors, requestPasswordReset } from "../api/auth";
import { Alert, Button, Field, FormErrors, Page } from "../components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const response = await requestPasswordReset(email.trim());
      if (response.status === 200) {
        setSent(true);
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
    <Page title="Reset your password">
      {sent ? (
        // The same message whether or not the account exists, so this page can't be
        // used to find out who has an account.
        <Alert tone="success">
          If there's an account for <strong>{email}</strong>, we've emailed it a link to choose a
          new password.
        </Alert>
      ) : (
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
          <Button loading={submitting}>Email me a reset link</Button>
        </form>
      )}
      <Link to="/login" className="text-sm font-medium text-sky-700 underline">
        Back to log in
      </Link>
    </Page>
  );
}
