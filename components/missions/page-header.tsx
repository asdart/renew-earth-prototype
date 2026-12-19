"use client";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, Button, DropdownMenu,
  DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Icons,
} from "@/components/ui/renew-earth";
import { NotificationsDrawer } from "./notifications-drawer";
import { SITE_NAME } from "./data";

const iconButton = "!size-8 !p-0 !border-border-strong";

export function PageHeader({ title = SITE_NAME, back = true, onAddMission, actionsBefore, muted = false, onMenu, onMobileMore }: {
  /** Phones: a hamburger before the title that opens the navigation. */
  onMenu?: () => void;
  /** Phones: ⋯ opens this (a bottom sheet) instead of the dropdown; "+ Mission" and the extra actions move out of the bar. */
  onMobileMore?: () => void;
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
    <header className={`sticky top-11 z-10 flex h-16 items-center gap-2 border-b border-border px-4 max-md:px-2 ${muted ? "bg-background-muted" : "bg-background"}`}>
      {onMenu && (
        <Button variant="ghost" size="icon" className="!size-10 !p-0 md:!hidden" aria-label="Open navigation" onClick={onMenu}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden className="size-5"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </Button>
      )}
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
        {actionsBefore && <span className={onMobileMore ? "max-md:!hidden" : ""}>{actionsBefore}</span>}
        <Button size="sm" onClick={onAddMission} className={onMobileMore ? "max-md:!hidden" : ""}>
          <Icons.Plus />
          Mission
        </Button>
        {onMobileMore && (
          <Button variant="outline" size="icon" className="!size-10 !p-0 !border-border-strong md:!hidden" aria-label="More options" onClick={onMobileMore}>
            <Icons.MoreHorizontal />
          </Button>
        )}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" className={`${iconButton} ${onMobileMore ? "max-md:!hidden" : ""}`} aria-label="More options">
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
