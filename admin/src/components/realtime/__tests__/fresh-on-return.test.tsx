import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const { useFreshOnReturn } = await import("../fresh-on-return");

function LivePage({ rows }: { rows: object }) {
  useFreshOnReturn(rows);
  return null;
}

describe("useFreshOnReturn", () => {
  beforeEach(() => refresh.mockClear());

  it("does not read a page again the first time it shows", () => {
    render(<LivePage rows={[{ id: "a" }]} />);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("reads the page again when the same server data is shown again (a remembered page)", () => {
    const rows = [{ id: "b" }];
    render(<LivePage rows={rows} />).unmount();
    render(<LivePage rows={rows} />);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("does not read it again after fresh data arrives", () => {
    const view = render(<LivePage rows={[{ id: "c" }]} />);
    view.rerender(<LivePage rows={[{ id: "c" }]} />);
    expect(refresh).not.toHaveBeenCalled();
  });
});
