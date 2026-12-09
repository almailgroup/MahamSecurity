import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LoginForm } from "@/app/[lng]/(auth)/login/login-form";
import { loginSchema } from "@/app/[lng]/(auth)/login/login-schema";
import { renderWithProviders } from "@/test/render";

import { checkValues } from "../form-check";

describe("checkValues", () => {
  it("keeps the first problem of each field, as dictionary keys", () => {
    const result = checkValues(loginSchema, { email: "", password: "" });
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual({
      email: "auth.errors.emailRequired",
      password: "auth.errors.passwordRequired",
    });
  });

  it("checks the email format", () => {
    expect(checkValues(loginSchema, { email: "not-an-email", password: "x" }).errors).toEqual({
      email: "auth.errors.emailInvalid",
    });
  });

  it("passes good values through, trimmed", () => {
    const result = checkValues(loginSchema, { email: "  owner@example.com ", password: "secret" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.email).toBe("owner@example.com");
  });
});

describe("FormCheck on the sign-in form", () => {
  it("on submit shows every problem and focuses the first invalid field", () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    renderWithProviders(<LoginForm />);

    const submit = screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement;
    expect(submit.disabled).toBe(false); // never silently greyed out
    fireEvent.click(submit);

    expect(screen.getByText("Enter your email address.")).toBeTruthy();
    expect(screen.getByText("Enter your password.")).toBeTruthy();

    const email = screen.getByLabelText("Email address");
    expect(document.activeElement).toBe(email);
    expect(scrollIntoView).toHaveBeenCalled();
    expect(email.getAttribute("aria-invalid")).toBe("true");
    const describedBy = email.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(describedBy)?.textContent).toContain("Enter your email address.");
  });

  it("focuses the password when only the password is missing, and updates errors while typing", async () => {
    Element.prototype.scrollIntoView = vi.fn();
    renderWithProviders(<LoginForm />);
    const email = screen.getByLabelText("Email address");
    fireEvent.change(email, { target: { value: "owner" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Enter a valid email address, like name@example.com.")).toBeTruthy();
    expect(document.activeElement).toBe(email);

    fireEvent.change(email, { target: { value: "owner@example.com" } });
    await waitFor(() => expect(screen.queryByText("Enter a valid email address, like name@example.com.")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(document.activeElement).toBe(screen.getByLabelText("Password"));
  });

  it("shows a message once the fields are right", async () => {
    Element.prototype.scrollIntoView = vi.fn();
    renderWithProviders(<LoginForm />);
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "owner@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/Signing in will work after the next update/)).toBeTruthy();
  });

  it("the Show button reveals the password and says so in words", () => {
    renderWithProviders(<LoginForm />);
    const password = screen.getByLabelText("Password") as HTMLInputElement;
    expect(password.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password.type).toBe("text");
    expect(screen.getByRole("button", { name: "Hide password" }).textContent).toContain("Hide");
  });
});
