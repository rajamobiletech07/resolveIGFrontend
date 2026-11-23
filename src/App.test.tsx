import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { PrefsProvider } from "./components/PrefsProvider";
import { mockFetch, status } from "./test/fixtures";

function setup(path = "/") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <PrefsProvider>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </PrefsProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal("fetch", mockFetch({ "/api/status": status, "/api/approvals": [], "/api/test-messages": [] }));
});

describe("App", () => {
  it("shows the agent dashboard with status from the API", async () => {
    setup("/");
    expect(await screen.findByText("Dataset tickets")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Approvals/ }).length).toBeGreaterThan(0);
  });

  it("store staff only see the chat", async () => {
    setup("/");
    await userEvent.click(screen.getByRole("radio", { name: "Store staff" }));
    expect(await screen.findByText("IT help for your store")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Approvals/ })).toBeNull();
  });

  it("guards agent screens in the store view", async () => {
    localStorage.setItem("riq.role", JSON.stringify("store"));
    setup("/approvals");
    expect(await screen.findByText("This screen is for L1 support agents")).toBeInTheDocument();
  });
});
