import { useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { authErrors, isAuthenticated, resetPassword } from "../api/auth";
import { businessKey, sessionKey } from "../auth/session";
import { Button, Field, FormErrors, Page } from "../components/ui";

/** Opened from the link in the password reset email: /reset-password/:key */
export default function ResetPasswordPage() {
  const { key = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [password, setPassword] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const response = await resetPassword(key, password);
      if (isAuthenticated(response)) {
        queryClient.setQueryData(sessionKey, response);
        await queryClient.invalidateQueries({ queryKey: businessKey });
        navigate("/", { replace: true });
        return;
      }
      if (response.status === 401) {
        navigate("/login", {
          replace: true,
          state: { message: "Your password has been changed. Log in with your new password." },
        });
        return;
      }
      const errors = authErrors(response);
      // A bad key comes back as an error on "key": show it to the user as a form error.
      const { key: keyError, ...rest } = errors.fields;
      setFields(rest);
      setFormErrors(
        keyError ? ["This reset link has expired or has already been used."] : errors.form,
      );
    } catch {
      setFormErrors(["Something went wrong. Check your connection and try again."]);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Page title="Choose a new password">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FormErrors messages={formErrors} />
        <Field
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fields.password}
          hint="At least 8 characters. Avoid common words."
        />
        <Button loading={submitting}>Save new password</Button>
      </form>
      <Link to="/forgot-password" className="text-sm font-medium text-sky-700 underline">
        Need a new link?
      </Link>
    </Page>
  );
}
