import { Link, useLocation } from "wouter";
import { History, LayoutDashboard, Scale, Settings2 } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

const items = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Historie běhů", url: "/historie", icon: History },
  { title: "Nastavení", url: "/nastaveni", icon: Settings2 },
];

export function AppSidebar() {
  const [location] = useLocation();

  return (
    <Sidebar>
      <SidebarHeader className="border-b border-sidebar-border px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-sidebar-border bg-sidebar-accent text-sidebar-foreground">
            <Scale className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-sidebar-foreground">Právní schránka</div>
            <div className="text-xs text-muted-foreground">Ruční CEO režim</div>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Správa</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={location === item.url} data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}>
                    <Link href={item.url}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border px-4 py-4">
        <div className="rounded-md bg-sidebar-accent/70 p-3 text-xs leading-5 text-sidebar-foreground/80">
          Appka pracuje ručně nad Outlook schránkou pravni.oddeleni@zlato.cz a zobrazuje jen položky s právní nebo compliance relevancí.
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
