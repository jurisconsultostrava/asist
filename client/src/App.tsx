import { QueryClientProvider } from "@tanstack/react-query";
import { Route, Router, Switch, useLocation } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import type { CSSProperties } from "react";
import { queryClient } from "@/lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import DashboardPage from "@/pages/dashboard";
import HistoryPage from "@/pages/history";
import SettingsPage from "@/pages/settings";
import NotFound from "@/pages/not-found";
import { ThemeToggle } from "@/components/theme-toggle";
import { ShieldCheck } from "lucide-react";

function Header() {
  const [location] = useLocation();
  const title = location === "/historie" ? "Historie běhů" : location === "/nastaveni" ? "Nastavení pravidel" : "Právní schránka";

  return (
    <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-border/70 bg-background/95 px-4 backdrop-blur md:px-6">
      <div className="flex items-center gap-3">
        <SidebarTrigger data-testid="button-sidebar-toggle" />
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-card text-foreground">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Zlato.cz · Legal & Compliance</p>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">{title}</h1>
          </div>
        </div>
      </div>
      <ThemeToggle />
    </header>
  );
}

function AppRouter() {
  return (
    <Switch>
      <Route path="/" component={DashboardPage} />
      <Route path="/historie" component={HistoryPage} />
      <Route path="/nastaveni" component={SettingsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AppShell() {
  const style = {
    "--sidebar-width": "19rem",
    "--sidebar-width-icon": "4rem",
  } as CSSProperties;

  return (
    <SidebarProvider style={style}>
      <div className="flex min-h-screen w-full bg-background text-foreground">
        <AppSidebar />
        <SidebarInset>
          <button
            type="button"
            className="sr-only focus:not-sr-only"
            onClick={() => document.getElementById("main-content")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            data-testid="button-skip-content"
          >
            Přeskočit na obsah
          </button>
          <Header />
          <main id="main-content" className="min-h-[calc(100vh-4rem)]">
            <AppRouter />
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Router hook={useHashLocation}>
          <AppShell />
        </Router>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
