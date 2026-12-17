"use client";
import {
  Avatar, AvatarFallback, AvatarImage, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuTrigger, Icons, Sidebar, SidebarContent, SidebarFooter, SidebarGroup,
  SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider,
} from "@/components/ui/renew-earth";
import { AssetIcon } from "./asset-icon";

const NAV = [
  { label: "Customers", icon: <Icons.Users /> },
  { label: "Monitoring Events", icon: <AssetIcon name="icon-calendar-days.svg" /> },
  { label: "Monitoring Events Analisys", icon: <AssetIcon name="icon-file-search.svg" /> },
  { label: "Registry", icon: <AssetIcon name="icon-badge-check.svg" /> },
  { label: "Taxonomies", icon: <Icons.TreePine /> },
];

/** What a customer's own admin sees (e.g. Evenlode): no workspace switcher, no Customers / Registry / Taxonomies. */
const CUSTOMER_HIDDEN = ["Customers", "Registry", "Taxonomies"];

export function AppSidebar({ active, onNavigate, collapsed, onCollapsedChange, customerAdmin = false }: {
  /** A customer's admin managing their own site, rather than a Renew admin across customers. */
  customerAdmin?: boolean;
  active: string;
  onNavigate: (label: string) => void;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}) {
  return (
    <aside className={`sticky top-11 h-[calc(100vh-2.75rem)] flex-none transition-[width] duration-200 motion-reduce:transition-none max-md:hidden ${collapsed ? "w-[60px]" : "w-64"}`}>
      <SidebarProvider open={!collapsed} onOpenChange={(o: boolean) => onCollapsedChange(!o)} className="h-full !min-h-0">
        <Sidebar collapsible="none" className="h-full !w-full border-r border-sidebar-border bg-sidebar pt-2">
          <SidebarHeader className="h-12 justify-center p-2">
            <div className={`flex items-center p-2 ${collapsed ? "justify-center px-0" : "justify-between"}`}>
              {!collapsed && <AssetIcon name="renew-logo.svg" width={94.6667} height={20} className="block" />}
              <Button
                variant="ghost" size="icon" className="!size-7 !p-0"
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                onClick={() => onCollapsedChange(!collapsed)}
              >
                <AssetIcon name="icon-panel-left.svg" />
              </Button>
            </div>
          </SidebarHeader>

          <SidebarContent className="gap-2 p-2">
            {!customerAdmin && <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button
                  aria-label="Switch workspace"
                  className="inline-flex cursor-pointer items-center gap-2 self-start rounded-md px-1.5 py-2 text-sm font-semibold text-sidebar-foreground hover:bg-hover-neutral"
                >
                  <span className="inline-flex size-5 items-center justify-center rounded-md bg-sidebar-primary">
                    <AssetIcon name="icon-command.svg" size={12} />
                  </span>
                  {!collapsed && <span>Wildroot</span>}
                  {!collapsed && <Icons.ChevronDown className="size-4 opacity-50" />}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
                <DropdownMenuItem>Wildroot</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>}

            <SidebarGroup className="!px-0 py-2">
              <SidebarMenu>
                {NAV.filter((item) => !customerAdmin || !CUSTOMER_HIDDEN.includes(item.label)).map((item) => (
                  <SidebarMenuItem key={item.label}>
                    <SidebarMenuButton
                      isActive={item.label === active}
                      tooltip={collapsed ? item.label : undefined}
                      onClick={() => onNavigate(item.label)}
                      className={`h-8 text-sm data-[active=true]:rounded-md data-[active=true]:bg-secondary data-[active=true]:font-normal data-[active=true]:text-accent-foreground ${collapsed ? "justify-center" : ""}`}
                    >
                      {item.icon}
                      {!collapsed && <span>{item.label}</span>}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="mt-auto p-2">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton size="lg" className="h-auto gap-2 p-2">
                  <Avatar className="size-8 rounded-lg">
                    <AvatarImage src="/missions/avatar.png" alt="" />
                    <AvatarFallback>SC</AvatarFallback>
                  </Avatar>
                  {!collapsed && (
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-none">
                      <span className="truncate text-sm font-semibold">shadcn</span>
                      <span className="truncate text-xs">m@example.com</span>
                    </span>
                  )}
                  {!collapsed && <Icons.ChevronsUpDown className="size-4" />}
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>
      </SidebarProvider>
    </aside>
  );
}
