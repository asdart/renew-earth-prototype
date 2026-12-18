"use client";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, Button, DropdownMenu,
  DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Icons,
} from "@/components/ui/renew-earth";
import { NotificationsDrawer } from "./notifications-drawer";
import { SITE_NAME } from "./data";

const iconButton = "!size-8 !p-0 !border-border-strong";

export function PageHeader({ title = SITE_NAME, back = true, onAddMission, actionsBefore, muted = false }: {
  /** Same grey as the page behind it (Evenlode v4's platform layout). */
  muted?: boolean;
  /** Extra buttons before "+ Mission" (Evenlode v4: "All data"). */
  actionsBefore?: React.ReactNode;
  title?: string;
  /** The back arrow to the site list; a customer's admin has only one site, so there's nowhere to go back to. */
  back?: boolean;
  onAddMission?: () => void;
} = {}) {
  return (
    <header className={`sticky top-11 z-10 flex h-16 items-center gap-2 border-b border-border px-4 ${muted ? "bg-background-muted" : "bg-background"}`}>
      <Breadcrumb className="min-w-0 flex-1">
        <BreadcrumbList>
          <BreadcrumbItem>
            {back ? (
              <BreadcrumbLink href="#" className="inline-flex items-center gap-1 text-sm text-foreground no-underline">
                <Icons.ChevronLeft className="size-4" aria-hidden />
                <span>{title}</span>
              </BreadcrumbLink>
            ) : (
              <h1 className="m-0 text-sm font-semibold text-foreground">{title}</h1>
            )}
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex items-center gap-2">
        {actionsBefore}
        <Button size="sm" onClick={onAddMission}>
          <Icons.Plus />
          Mission
        </Button>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" className={iconButton} aria-label="More options">
              <Icons.MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem><Icons.UserPlus />Add members</DropdownMenuItem>
            <DropdownMenuItem><Icons.Download />Download GeoJSON</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <NotificationsDrawer triggerClassName={iconButton} />
      </div>
    </header>
  );
}
