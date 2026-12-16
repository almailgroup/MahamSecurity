import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const signIn = vi.fn(async (values: unknown) => {
  void values;
  return { ok: false as const, error: { kind: "network" as const } };
});
vi.mock("@/server/actions/auth", () => ({
  signIn: (values: unknown) => signIn(values),
  signInWithCode: vi.fn(),
  cancelCodeStep: vi.fn(async () => undefined),
}));

import { LoginForm } from "@/app/[lng]/(auth)/login/login-form";
import { emailLoginSchema as loginSchema, mobileLoginSchema } from "@/app/[lng]/(auth)/login/login-schema";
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
    renderWithProviders(<LoginForm next={null} startWithCode={false} />);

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
    renderWithProviders(<LoginForm next={null} startWithCode={false} />);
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

  it("sends good values and shows a connection problem with Try again", async () => {
    Element.prototype.scrollIntoView = vi.fn();
    signIn.mockClear();
    renderWithProviders(<LoginForm next="/en/companies" startWithCode={false} />);
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: " owner@example.com " } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/Can't reach the Maham server right now/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(signIn).toHaveBeenCalledWith({
      email: "owner@example.com",
      password: "secret",
      method: "email",
      next: "/en/companies",
    });
  });

  it("offers mobile sign-in with Kuwait +965 chosen first", () => {
    renderWithProviders(<LoginForm next={null} startWithCode={false} />);
    fireEvent.click(screen.getByLabelText("Mobile number", { selector: "input[type=radio]" }));
    const country = screen.getByLabelText("Country code") as HTMLSelectElement;
    expect(country.value).toBe("965");
    expect(country.options[0]?.textContent).toContain("+965");
    expect(screen.queryByLabelText("Email address")).toBeNull();
    expect(checkValues(mobileLoginSchema, { dial: "965", mobile: "5000 1234", password: "x" }).ok).toBe(true);
    expect(checkValues(mobileLoginSchema, { dial: "965", mobile: "12", password: "x" }).errors).toEqual({
      mobile: "auth.errors.mobileInvalid",
    });
  });

  it("the Show button reveals the password and says so in words", () => {
    renderWithProviders(<LoginForm next={null} startWithCode={false} />);
    const password = screen.getByLabelText("Password") as HTMLInputElement;
    expect(password.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password.type).toBe("text");
    expect(screen.getByRole("button", { name: "Hide password" }).textContent).toContain("Hide");
  });
});
