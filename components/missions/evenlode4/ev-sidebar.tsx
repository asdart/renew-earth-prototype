"use client";
import {
  Avatar, AvatarFallback, AvatarImage, Button, Icons, Sidebar, SidebarContent, SidebarFooter, SidebarGroup,
  SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider,
} from "@/components/ui/renew-earth";
import { AssetIcon } from "../asset-icon";

/*
 * Evenlode v4 sidebar (Dan's example, 17 Dec): the platform's two modules, each with its own "Your sites" list.
 * Biodiversity Overview (Remote sensing / MRV) and Operations evidencing, with Evenlode selected.
 */

const svg = (d: React.ReactNode) => function I(props: React.SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-4 flex-none" {...props}>{d}</svg>;
};
const LayoutPanel = svg(<><rect width="18" height="7" x="3" y="3" rx="1" /><rect width="7" height="7" x="3" y="14" rx="1" /><rect width="7" height="7" x="14" y="14" rx="1" /></>);
const ClipboardCheck = svg(<><rect width="8" height="4" x="8" y="2" rx="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><path d="m9 14 2 2 4-4" /></>);
const Folder = svg(<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />);
const FolderOpen = svg(<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2" />);

const MODULES = [
  { label: "Biodiversity Overview", icon: <LayoutPanel />, sites: ["Beckton Estate", "Newton Forest", "Silverwood Estate", "Harborfield Site", "Greenvale Project"] },
  { label: "Operations evidencing", icon: <ClipboardCheck />, sites: ["Beckton Estate", "Evenlode", "Silverwood Estate", "Greenvale Project"] },
];

const item = "h-8 text-sm data-[active=true]:rounded-md data-[active=true]:bg-secondary data-[active=true]:font-normal data-[active=true]:text-accent-foreground";

export function EvSidebar({ collapsed, onCollapsedChange, module = "Operations evidencing", site = "Evenlode", drawer = false }: {
  collapsed: boolean; onCollapsedChange: (c: boolean) => void; module?: string; site?: string;
  /** Phones: shown inside a slide-in drawer (full height, never collapsed). */
  drawer?: boolean;
}) {
  return (
    <aside className={drawer ? "h-full w-full" : `sticky top-11 h-[calc(100vh-2.75rem)] flex-none transition-[width] duration-200 motion-reduce:transition-none max-md:hidden ${collapsed ? "w-[60px]" : "w-64"}`}>
      <SidebarProvider open={!collapsed} onOpenChange={(o: boolean) => onCollapsedChange(!o)} className="h-full !min-h-0">
        <Sidebar collapsible="none" className="h-full !w-full border-r border-sidebar-border bg-sidebar pt-2">
          <SidebarHeader className="h-12 justify-center p-2">
            <div className={`flex items-center p-2 ${collapsed ? "justify-center px-0" : "justify-between"}`}>
              {!collapsed && <AssetIcon name="renew-logo.svg" width={94.6667} height={20} className="block" />}
              <Button variant="ghost" size="icon" className="!size-7 !p-0" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => onCollapsedChange(!collapsed)}>
                <AssetIcon name="icon-panel-left.svg" />
              </Button>
            </div>
          </SidebarHeader>

          <SidebarContent className="gap-0 p-2">
            {MODULES.map((mod, i) => (
              <SidebarGroup key={mod.label} className={`!px-0 py-2 ${i > 0 ? "mt-1 border-t border-sidebar-border pt-3" : ""}`}>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={mod.label === module && !site} tooltip={collapsed ? mod.label : undefined} className={`${item} font-medium ${collapsed ? "justify-center" : ""} ${mod.label === module ? "!text-primary" : ""}`}>
                      {mod.icon}
                      {!collapsed && <span>{mod.label}</span>}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
                {!collapsed && (
                  <>
                    <p className="m-0 mt-2 mb-1 px-2 text-xs text-muted-foreground">Your sites</p>
                    <SidebarMenu>
                      {mod.sites.map((s) => {
                        const active = mod.label === module && s === site;
                        return (
                          <SidebarMenuItem key={s}>
                            <SidebarMenuButton isActive={active} aria-current={active ? "page" : undefined} className={item}>
                              {active ? <FolderOpen /> : <Folder />}
                              <span>{s}</span>
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        );
                      })}
                    </SidebarMenu>
                  </>
                )}
              </SidebarGroup>
            ))}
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
