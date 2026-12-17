"use client";
import { useState } from "react";
import {
  Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Sheet, SheetClose,
  SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger,
} from "@/components/ui/renew-earth";
import { EscHint, floatingPanel, PanelOverlay } from "./floating-panel";
import { AssetIcon } from "./asset-icon";
import { Archive, CheckCheck } from "./lucide-extra";

type NotificationKind = "photos" | "overdue" | "dueSoon";

interface Notification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  date: string;
  unread: boolean;
}

const KIND_ICON: Record<NotificationKind, string> = {
  photos: "icon-images.svg",
  overdue: "icon-list-x.svg",
  dueSoon: "icon-calendar-16.svg",
};

// Placeholder notifications from the Figma frame. Replace with API data.
const SEED: Omit<Notification, "id">[] = [
  { kind: "photos", title: "Photos pending approval", body: "You have 6 photos pending approval in the Habitat: Cereal crops", date: "Nov 17th", unread: true },
  { kind: "overdue", title: "Mission due date", body: "Habitat: Cereal crops was due Nov 30", date: "Nov 18th", unread: true },
  { kind: "dueSoon", title: "Mission due date soon", body: "Habitat: Cereal crops is due today.", date: "Nov 19th", unread: true },
  { kind: "photos", title: "Mission due date soon", body: "Habitat: Cereal crops is due today.", date: "Nov 19th", unread: true },
];
const INITIAL: Notification[] = Array.from({ length: 4 }, (_, round) =>
  SEED.map((n, i) => ({ ...n, id: `n${round * SEED.length + i + 1}` })),
).flat();

function NotificationItem({ n, onRead }: { n: Notification; onRead: (id: string) => void }) {
  return (
    <li className="bg-background px-4 pt-2 transition-colors hover:bg-background-muted motion-reduce:transition-none">
      <button
        type="button"
        onClick={() => onRead(n.id)}
        className="flex w-full cursor-pointer flex-col gap-0.5 border-b border-border pt-2 pb-4 text-left focus-visible:rounded-md focus-visible:outline-3 focus-visible:outline-ring/50"
      >
        <span className="flex w-full items-center gap-2">
          <span className="flex p-0.5"><AssetIcon name={KIND_ICON[n.kind]} /></span>
          <span className="min-w-0 flex-1 text-sm font-medium text-sidebar-foreground">{n.title}</span>
          <span className="flex items-center">
            <span className="text-xs leading-none font-medium text-muted-foreground">{n.date}</span>
            {/* On read, the dot fades out and collapses, so the date slides right into its place. */}
            <span
              aria-hidden
              className={`flex overflow-hidden transition-[opacity,width,margin] duration-300 ease-out motion-reduce:transition-none ${
                n.unread ? "ml-2 w-2 opacity-100" : "ml-0 w-0 opacity-0"
              }`}
            >
              <AssetIcon name="icon-unread-dot.svg" size={8} className="block max-w-none" />
            </span>
            <span className="sr-only">{n.unread ? "Unread" : "Read"}</span>
          </span>
        </span>
        <span className="pr-4 pl-7 text-sm text-muted-foreground">{n.body}</span>
      </button>
    </li>
  );
}

/** The bell in the page header, opening the notifications drawer from the right. */
export function NotificationsDrawer({ triggerClassName }: { triggerClassName?: string }) {
  const [items, setItems] = useState(INITIAL);
  const unreadCount = items.filter((n) => n.unread).length;
  const markRead = (id: string) => setItems((all) => all.map((n) => (n.id === id ? { ...n, unread: false } : n)));
  const markAllRead = () => setItems((all) => all.map((n) => ({ ...n, unread: false })));
  const archiveAll = () => setItems([]);
  const [open, setOpen] = useState(false);

  return (
    <>
    <PanelOverlay open={open} onClose={() => setOpen(false)} />
    <Sheet open={open} onOpenChange={setOpen} modal={false}>
      <SheetTrigger asChild>
        <Button
          variant="outline" size="icon" className={`relative !overflow-visible ${triggerClassName ?? ""}`}
          aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        >
          <AssetIcon name="icon-bell.svg" />
          {/* transitions.dev "Notification badge": slides in from the lower left and pops when there are unread items. */}
          <span className="t-badge" data-open={unreadCount > 0} aria-hidden>
            <span className="t-badge-dot flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-4 font-semibold text-white tabular-nums ring-2 ring-background">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          </span>
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className={floatingPanel("!w-[400px]")}
      >
        <SheetHeader className="flex h-12 flex-row items-center justify-between gap-2 bg-background !px-4 !py-2">
          <SheetTitle className="text-sm leading-5 font-semibold text-sidebar-foreground">Notifications</SheetTitle>
          <SheetDescription className="sr-only">Recent activity on your missions</SheetDescription>
          <div className="flex items-center gap-1">
            <EscHint />
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="!size-7 !p-0" aria-label="Notification options">
                  <AssetIcon name="icon-ellipsis-20.svg" size={20} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem disabled={unreadCount === 0} onSelect={markAllRead}>
                  <CheckCheck />
                  Mark all as read
                </DropdownMenuItem>
                <DropdownMenuItem disabled={items.length === 0} onSelect={archiveAll}>
                  <Archive />
                  Archive all
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <SheetClose asChild>
              <Button variant="ghost" size="icon" className="!size-7 !p-0" aria-label="Close notifications">
                <AssetIcon name="icon-x.svg" size={20} />
              </Button>
            </SheetClose>
          </div>
        </SheetHeader>
        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-sidebar px-8 text-center">
            <AssetIcon name="icon-bell-20.svg" size={20} />
            <p className="m-0 text-sm font-medium text-sidebar-foreground">You are all caught up!</p>
          </div>
        ) : (
          <ul className="m-0 flex-1 list-none overflow-y-auto p-0">
            {items.map((n) => <NotificationItem key={n.id} n={n} onRead={markRead} />)}
          </ul>
        )}
      </SheetContent>
    </Sheet>
    </>
  );
}
