import { fireEvent, screen } from "@testing-library/react";
import { Plus } from "lucide-react";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/render";

import { Button, IconButton } from "../button";
import { ButtonRow, rowFits } from "../button-row";

describe("Button", () => {
  it("shows its word, capitalised by the component", () => {
    renderWithProviders(<Button icon={Plus}>add company</Button>);
    const button = screen.getByRole("button", { name: "Add company" });
    expect(button).toBeTruthy();
    expect(button.getAttribute("type")).toBe("button");
    // The icon is decoration: hidden from screen readers.
    expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("leaves Arabic labels as they are", () => {
    renderWithProviders(<Button>قراءة المزيد</Button>, { locale: "ar" });
    expect(screen.getByRole("button", { name: "قراءة المزيد" })).toBeTruthy();
  });

  it("uses the size and variant classes", () => {
    renderWithProviders(
      <>
        <Button size="lg">Save</Button>
        <Button size="md" variant="danger">
          Delete
        </Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Save" }).className).toContain("min-h-control-lg");
    const del = screen.getByRole("button", { name: "Delete" });
    expect(del.className).toContain("min-h-control-md");
    expect(del.className).toContain("bg-danger");
  });

  it("when busy shows a spinner, keeps its word and ignores clicks without losing focus", () => {
    const onClick = vi.fn();
    renderWithProviders(
      <Button busy onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.hasAttribute("disabled")).toBe(false);
    expect(button.querySelector(".animate-spin")).not.toBeNull();
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("when disabled is really disabled but keeps a readable label", () => {
    renderWithProviders(<Button disabled>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.className).toContain("text-disabled-fg");
  });

  it("icon-only buttons need a label", () => {
    renderWithProviders(<IconButton icon={Plus} label="Close" />);
    const button = screen.getByRole("button", { name: "Close" });
    expect(button.className).toContain("size-control-md");
  });
});

describe("ButtonRow", () => {
  it("renders its buttons in order, in a row container", () => {
    renderWithProviders(
      <ButtonRow>
        <Button>Approve</Button>
        <Button variant="danger">Reject</Button>
      </ButtonRow>,
    );
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual(["Approve", "Reject"]);
    expect(buttons[0]?.parentElement?.className).toContain("button-row");
  });

  it("is always stacked in dialogs", () => {
    renderWithProviders(
      <ButtonRow stack="always">
        <Button>Keep</Button>
        <Button variant="danger">Delete</Button>
      </ButtonRow>,
    );
    expect(screen.getByRole("button", { name: "Keep" }).parentElement?.dataset.layout).toBe("stacked");
  });

  it("decides between side by side and stacked from the natural widths", () => {
    // 360px phone, 16px gutters: 328px available.
    expect(rowFits([120, 110], 12, 328)).toBe(true);
    expect(rowFits([200, 140], 12, 328)).toBe(false);
    expect(rowFits([158, 158], 12, 328)).toBe(true);
    expect(rowFits([158.4, 158.4], 12, 328)).toBe(false);
    expect(rowFits([400], 12, 328)).toBe(true);
    expect(rowFits([], 12, 328)).toBe(true);
  });
});
