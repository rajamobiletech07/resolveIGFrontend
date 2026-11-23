import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { outcome } from "../test/fixtures";
import { RichText, RunDetails } from "./RunDetails";

describe("RunDetails", () => {
  it("shows the route, the approval notice and the cited plan", async () => {
    render(<RunDetails out={outcome} />);
    expect(screen.getByText("L1 guided")).toBeInTheDocument();
    expect(screen.getByText("Waiting for human approval")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Plan" }));
    expect(screen.getByText("Power-cycle the printer")).toBeInTheDocument();
    expect(screen.getByText("runbooks/printer-offline.md#immediate-steps")).toBeInTheDocument();
  });

  it("renders bold markers without injecting HTML", () => {
    const { container } = render(<RichText text={"**Hi** there\n<img src=x onerror=alert(1)>"} />);
    expect(container.querySelector("strong")?.textContent).toBe("Hi");
    expect(container.querySelector("img")).toBeNull();
  });
});
