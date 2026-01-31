import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";

function Router() {
  return (
    <Switch>
      <Route path="/" component={() => <div className="p-8 text-center"><h1>Admin Dashboard</h1><p>Tez orada bu yerda mijozlar tahlili va bot sozlamalari paydo bo'ladi.</p></div>} />
      <Route component={() => <div className="p-8 text-center">404 - Sahifa topilmadi</div>} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
        <Router />
    </QueryClientProvider>
  );
}

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
