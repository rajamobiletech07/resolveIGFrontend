import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AgentOnly } from "./components/AgentOnly";
import { Layout } from "./components/Layout";
import { Spinner } from "./components/ui";
import { usePrefs } from "./lib/prefs";
import { ChatPage } from "./pages/Chat";
import { DashboardPage } from "./pages/Dashboard";

// Heavier agent-only screens load on demand.
const TicketsPage = lazy(() => import("./pages/Tickets"));
const ApprovalsPage = lazy(() => import("./pages/Approvals"));
const ItsmPage = lazy(() => import("./pages/Itsm"));
const MemoryPage = lazy(() => import("./pages/Memory"));
const EvalsPage = lazy(() => import("./pages/Evals"));

function Home() {
  const { role } = usePrefs();
  return role === "store" ? <Navigate to="/chat" replace /> : <DashboardPage />;
}

function NotFound() {
  return (
    <div className="mt-16 text-center">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <a href="/" className="mt-2 inline-block text-sm underline">Go home</a>
    </div>
  );
}

const agent = (el: ReactNode) => (
  <AgentOnly>
    <Suspense fallback={<Spinner />}>{el}</Suspense>
  </AgentOnly>
);

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="chat" element={<ChatPage />} />
        <Route path="tickets" element={agent(<TicketsPage />)} />
        <Route path="approvals" element={agent(<ApprovalsPage />)} />
        <Route path="itsm" element={agent(<ItsmPage />)} />
        <Route path="memory" element={agent(<MemoryPage />)} />
        <Route path="evals" element={agent(<EvalsPage />)} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
