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
import { emailLoginSchema as loginSchema, identityLoginSchema } from "@/app/[lng]/(auth)/login/login-schema";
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
    renderWithProviders(<LoginForm next={null} startWithCode={false} appStoreUrl={null} />);

    const submit = screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement;
    expect(submit.disabled).toBe(false); // never silently greyed out
    fireEvent.click(submit);

    expect(screen.getByText("Enter your email address or mobile number.")).toBeTruthy();
    expect(screen.getByText("Enter your password.")).toBeTruthy();

    const identity = screen.getByLabelText("Email or mobile number");
    expect(document.activeElement).toBe(identity);
    expect(scrollIntoView).toHaveBeenCalled();
    expect(identity.getAttribute("aria-invalid")).toBe("true");
    const describedBy = identity.getAttribute("aria-describedby") ?? "";
    expect(describedBy.split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ")).toContain(
      "Enter your email address or mobile number.",
    );
  });

  it("focuses the password when only the password is missing, and updates errors while typing", async () => {
    Element.prototype.scrollIntoView = vi.fn();
    renderWithProviders(<LoginForm next={null} startWithCode={false} appStoreUrl={null} />);
    const identity = screen.getByLabelText("Email or mobile number");
    fireEvent.change(identity, { target: { value: "owner@" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Enter a valid email address, like name@example.com.")).toBeTruthy();
    expect(document.activeElement).toBe(identity);

    fireEvent.change(identity, { target: { value: "owner@example.com" } });
    await waitFor(() => expect(screen.queryByText("Enter a valid email address, like name@example.com.")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(document.activeElement).toBe(screen.getByLabelText("Password"));
  });

  it("sends good values and shows a connection problem with Try again", async () => {
    Element.prototype.scrollIntoView = vi.fn();
    signIn.mockClear();
    renderWithProviders(<LoginForm next="/en/companies" startWithCode={false} appStoreUrl={null} />);
    fireEvent.change(screen.getByLabelText("Email or mobile number"), { target: { value: " owner@example.com " } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/Can't reach the Maham server right now/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(signIn).toHaveBeenCalledWith(
      expect.objectContaining({ identity: "owner@example.com", password: "secret", next: "/en/companies" }),
    );
  });

  it("asks for the country only for a mobile number without a code, with Kuwait +965 first", () => {
    renderWithProviders(<LoginForm next={null} startWithCode={false} appStoreUrl={null} />);
    expect(screen.queryByLabelText("Country code")).toBeNull();
    fireEvent.change(screen.getByLabelText("Email or mobile number"), { target: { value: "5000 1234" } });
    const country = screen.getByLabelText("Country code") as HTMLSelectElement;
    expect(country.value).toBe("965");
    expect(country.options[0]?.textContent).toContain("+965");
    fireEvent.change(screen.getByLabelText("Email or mobile number"), { target: { value: "+965 5000 1234" } });
    expect(screen.queryByLabelText("Country code")).toBeNull();
    expect(checkValues(identityLoginSchema, { identity: "5000 1234", dial: "965", password: "x" }).ok).toBe(true);
    expect(checkValues(identityLoginSchema, { identity: "12", password: "x" }).errors).toEqual({
      identity: "welcome.errors.mobileInvalid",
    });
  });

  it("the Show button reveals the password and says so in words", () => {
    renderWithProviders(<LoginForm next={null} startWithCode={false} appStoreUrl={null} />);
    const password = screen.getByLabelText("Password") as HTMLInputElement;
    expect(password.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password.type).toBe("text");
    expect(screen.getByRole("button", { name: "Hide password" }).textContent).toContain("Hide");
  });
});
