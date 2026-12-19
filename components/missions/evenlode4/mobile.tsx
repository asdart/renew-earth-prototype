"use client";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button, Checkbox, Icons, Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/renew-earth";
import { EV_STATUS_ORDER, fieldName, isOverdue, type EvMission, type EvStatus, type EvTask } from "./data";
import { LEGEND_ICON } from "./ev-map";
import { EV_STATUS } from "./status";
import { EvSidebar } from "./ev-sidebar";
import type { RowActions } from "./ev2-table";
import { EvStatusTag } from "./status";

/*
 * Evenlode v4 on phones (< 768px): the map fills the screen and the missions live in a bottom sheet you drag
 * between three heights (peek, half, full), like a maps/booking app. Tapping a pin raises the sheet to that
 * mission. "+ Mission" is a floating button; ⋯ opens a bottom sheet; the hamburger opens the navigation.
 */

const QUERY = "(max-width: 767px)";
/** True on phone-sized screens (follows resizes). */
export function useIsMobile() {
  return useSyncExternalStore(
    (cb) => { const mq = window.matchMedia(QUERY); mq.addEventListener("change", cb); return () => mq.removeEventListener("change", cb); },
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

export type SheetSnap = "peek" | "half" | "full";
export const PEEK = 132;

/** The draggable missions sheet. Drag the handle/header; it snaps to the nearest height on release. */
export function MissionsSheet({ snap, onSnapChange, title, heading, children, toolbar, action }: {
  /** Right of the header (e.g. the Filter link). */
  action?: React.ReactNode;
  snap: SheetSnap; onSnapChange: (s: SheetSnap) => void;
  /** Left of the header (the page's name). */
  heading?: React.ReactNode;
  /** Under the heading (the count); leave out for none. */
  title?: React.ReactNode; toolbar?: React.ReactNode; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(600);
  useLayoutEffect(() => {
    const measure = () => setAvail(ref.current?.parentElement?.clientHeight ?? window.innerHeight);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  const heights: Record<SheetSnap, number> = { peek: PEEK, half: Math.round(avail * 0.52), full: avail - 12 };
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ y: number; h: number; t: number } | null>(null);
  const height = drag ?? heights[snap];

  const onDown = (e: React.PointerEvent) => {
    start.current = { y: e.clientY, h: heights[snap], t: performance.now() };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    setDrag(Math.max(PEEK - 40, Math.min(heights.full, start.current.h + (start.current.y - e.clientY))));
  };
  const onUp = (e: React.PointerEvent) => {
    if (!start.current) return;
    const dy = start.current.y - e.clientY;
    const fast = Math.abs(dy) / Math.max(1, performance.now() - start.current.t) > 0.6; // a flick moves one step
    const order: SheetSnap[] = ["peek", "half", "full"];
    let next: SheetSnap;
    if (Math.abs(dy) < 6) next = snap; // a tap does nothing: the sheet moves only when dragged
    else if (fast) next = order[Math.max(0, Math.min(2, order.indexOf(snap) + (dy > 0 ? 1 : -1)))];
    else next = order.reduce((a, b) => (Math.abs(heights[b] - (drag ?? heights[snap])) < Math.abs(heights[a] - (drag ?? heights[snap])) ? b : a));
    start.current = null;
    setDrag(null);
    onSnapChange(next);
  };

  return (
    <div
      ref={ref} role="region" aria-label="Missions"
      className="t-sheet fixed inset-x-0 bottom-0 z-30 flex flex-col rounded-t-3xl border-t border-border bg-background shadow-[0_-8px_24px_rgba(15,23,42,0.12)]"
      data-dragging={drag !== null} style={{ height }}
    >
      <div
        className="flex flex-none cursor-grab touch-none flex-col items-center px-4 pt-2 pb-3 select-none active:cursor-grabbing"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      >
        <button
          type="button" aria-label={snap === "full" ? "Collapse missions" : "Expand missions"}
          // Drag to move the sheet; taps are ignored. Keyboard users (no pointer: detail 0) can still step it with Enter/Space or the arrows.
          onClick={(e) => { if (e.detail !== 0) return; e.stopPropagation(); onSnapChange(snap === "full" ? "peek" : snap === "peek" ? "half" : "full"); }}
          onKeyDown={(e) => {
            const order: SheetSnap[] = ["peek", "half", "full"];
            const i = order.indexOf(snap);
            if (e.key === "ArrowUp") { e.preventDefault(); onSnapChange(order[Math.min(2, i + 1)]); }
            if (e.key === "ArrowDown") { e.preventDefault(); onSnapChange(order[Math.max(0, i - 1)]); }
          }}
          className="mb-2 h-6 w-16 cursor-grab rounded-full focus-visible:outline-3 focus-visible:outline-ring/50"
        >
          <span aria-hidden className="mx-auto block h-1.5 w-10 rounded-full bg-[#cbd5e1]" />
        </button>
        <div className="flex w-full items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col">
            <h2 className="m-0 truncate text-base leading-6 font-semibold text-foreground" onPointerDown={(e) => { if ((e.target as HTMLElement).closest("button")) e.stopPropagation(); }}>{heading}</h2>
            {title && <span className="text-sm leading-5 text-muted-foreground tabular-nums">{title}</span>}
          </div>
          {/* Taps on the action shouldn't start a drag. */}
          {action && <div className="flex-none" onPointerDown={(e) => e.stopPropagation()}>{action}</div>}
        </div>
      </div>
      {toolbar && <div className="flex-none px-4 pb-3">{toolbar}</div>}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-28">{children}</div>
    </div>
  );
}

export const shortDate = (d: string) => {
  const [dd, mm] = d.split("/");
  return `${Number(dd)} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(mm) - 1]}`;
};
export const taskHasPhotos = (t: EvTask) => t.kind === "photos" && t.photos > 0 && (t.status === "photosUploaded" || t.status === "completed");
export const needsReview = (m: EvMission) => m.tasks.some((t) => t.kind === "photos" && t.status === "photosUploaded");

/** "Review photos" warning badge (Figma 43:34462): orange subtle, info icon. */
export function ReviewBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#ffedd5] px-2 py-0.5 text-xs leading-4 font-semibold text-[#ea580c]">
      <Icons.Info className="size-3" aria-hidden />Review photos
    </span>
  );
}

/**
 * Missions as cards on phones (Figma "iPhone 16 – 1", 43:33462). Collapsed: status (+ "Review photos"), due date,
 * name with a chevron, field and owner. Expanded: the tasks in a grey panel tucked under the card; tasks with
 * photos open them.
 */
export function MissionCards({ missions, actions, focusId, open, onToggle, onOpen }: {
  missions: EvMission[]; actions: RowActions; focusId: string | null; open: string | null; onToggle: (id: string) => void;
  /** Layered navigation (v7): tapping a card opens the mission's own layer instead of expanding it. */
  onOpen?: (id: string) => void;
}) {
  const refs = useRef(new Map<string, HTMLLIElement>());
  const [menuFor, setMenuFor] = useState<EvMission | null>(null);
  // After the sheet has risen (its height animates for ~380ms), bring the picked mission to the top of the list.
  useEffect(() => {
    if (!focusId) return;
    const t = window.setTimeout(() => refs.current.get(focusId)?.scrollIntoView({ block: "start", behavior: "smooth" }), 420);
    return () => window.clearTimeout(t);
  }, [focusId]);
  if (!missions.length) return <p className="m-0 py-10 text-center text-base text-muted-foreground">No missions match these filters.</p>;
  return (
    <>
    <MissionActionsSheet mission={menuFor} actions={actions} onClose={() => setMenuFor(null)} />
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {missions.map((m) => {
        const expanded = open === m.id;
        const overdue = isOverdue(m);
        const review = needsReview(m);
        const date = m.completedDate ?? m.dueDate;
        return (
          <li key={m.id} ref={(el) => { if (el) refs.current.set(m.id, el); else refs.current.delete(m.id); }} data-mission-id={m.id} className="relative isolate flex flex-col">
            {/* The mission's actions (Publish, Edit, Review, Cancel…) as a bottom sheet. */}
            <button
              type="button" onClick={() => setMenuFor(m)} aria-haspopup="dialog"
              aria-label={`Actions for ${m.name}`}
              className="absolute top-3 right-3 z-[3] inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-foreground active:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50"
            >
              <Icons.MoreHorizontal className="size-5" />
            </button>
            <button
              type="button" onClick={() => (onOpen ? onOpen(m.id) : onToggle(m.id))} aria-expanded={onOpen ? undefined : expanded}
              className={`relative z-[2] flex w-full cursor-pointer flex-col gap-4 rounded-2xl border bg-background p-4 text-left transition-colors focus-visible:outline-3 focus-visible:outline-ring/50 ${focusId === m.id ? "border-primary" : "border-border"}`}
            >
              <span className="flex w-full items-start justify-between gap-3 pr-12">
                <span className="flex flex-col items-start gap-1.5">
                  <EvStatusTag status={m.status} />
                  {review && <ReviewBadge />}
                </span>
                {date && (
                  <span className={`flex flex-none items-center gap-1 text-base leading-6 tabular-nums ${overdue ? "font-medium text-destructive" : "text-muted-foreground"}`} title={m.completedDate ? "Completed" : "Due date"}>
                    {m.completedDate ? <Icons.Check className="size-4" /> : <Icons.Calendar className="size-4" />}{shortDate(date)}
                  </span>
                )}
              </span>
              <span className="flex w-full flex-col gap-0.5">
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="min-w-0 flex-1 truncate text-base leading-6 font-semibold text-foreground">{m.name}</span>
                  {onOpen
                    ? <Icons.ChevronRight className="size-6 flex-none text-foreground" />
                    : <span className="t-acc flex size-6 flex-none items-center justify-center text-foreground" data-open={expanded}><span className="t-acc-chevron"><Icons.ChevronDown className="size-6" /></span></span>}
                </span>
                <span className="flex flex-wrap items-center gap-x-3 text-base leading-6 text-muted-foreground">
                  <span>{fieldName(m.field) || "No field"}</span>
                  <span>{m.owner ?? "Unassigned"}</span>
                </span>
              </span>
            </button>
            {expanded && !onOpen && (
              <ul className="relative z-[1] -mt-5 m-0 list-none rounded-b-2xl border border-border bg-background-muted px-4 pt-8 pb-4">
                {m.tasks.map((t) => {
                  const photos = taskHasPhotos(t);
                  const Row = photos ? "button" : "div";
                  return (
                    <li key={t.id} className="border-b border-border py-4 first:pt-0 last:border-b-0 last:pb-0">
                      <Row
                        {...(photos ? { type: "button" as const, onClick: () => actions.onOpenTask(m.id, t.id), "aria-label": `${t.status === "photosUploaded" ? "Review" : "View"} ${t.name}` } : {})}
                        className={`flex w-full items-center gap-2 text-left ${photos ? "cursor-pointer" : ""}`}
                      >
                        <span className="flex min-w-0 flex-1 flex-col items-start gap-2.5">
                          <span className="flex w-full items-center justify-between gap-2">
                            <span className="flex min-w-0 items-center gap-2">
                              <Icons.Camera className="size-5 flex-none text-foreground" />
                              <span className="truncate text-base leading-6 font-medium text-foreground">{t.name}</span>
                            </span>
                            <EvStatusTag status={t.status} />
                          </span>
                          {t.status === "photosUploaded" && <ReviewBadge />}
                        </span>
                        {photos ? <Icons.ChevronRight className="size-6 flex-none text-foreground" /> : <span className="size-6 flex-none" />}
                      </Row>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
    </>
  );
}

const canCancel = (m: EvMission) => m.status !== "draft" && m.status !== "completed" && m.status !== "cancelled";
const hasPhotos = (m: EvMission) => m.tasks.some((t) => t.kind === "photos" && t.photos > 0 && (t.status === "photosUploaded" || t.status === "completed"));

/** A mission's ⋯ on phones: the same actions as the desktop menu, as a bottom sheet with 56px rows. */
export function MissionActionsSheet({ mission: m, actions, onClose }: { mission: EvMission | null; actions: RowActions; onClose: () => void }) {
  const item = "flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-base text-foreground active:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50";
  const go = (fn: () => void) => () => { onClose(); fn(); };
  return (
    <Sheet open={!!m} onOpenChange={(o: boolean) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" className="gap-0 !rounded-t-3xl !p-0 pb-[env(safe-area-inset-bottom)] [&>button:last-child]:hidden">
        <div className="flex justify-center pt-2 pb-1"><span aria-hidden className="h-1.5 w-10 rounded-full bg-[#cbd5e1]" /></div>
        <SheetTitle className="truncate px-5 pt-2 text-lg font-semibold">{m?.name}</SheetTitle>
        <SheetDescription className="px-5 text-[15px] text-muted-foreground">{m ? `${fieldName(m.field) || "No field"} · ${m.owner ?? "Unassigned"}` : ""}</SheetDescription>
        {m && (
          <div className="flex flex-col p-2 pt-3 pb-6">
            {m.status === "draft" && <button type="button" className={item} onClick={go(() => actions.onPublish(m.id))}><Icons.Upload className="size-5 text-muted-foreground" />Publish</button>}
            {m.status === "draft" && <button type="button" className={item} onClick={go(() => actions.onEdit(m.id))}><Icons.SquarePen className="size-5 text-muted-foreground" />Edit draft</button>}
            {canCancel(m) && <button type="button" className={item} onClick={go(() => actions.onEdit(m.id))}><Icons.SquarePen className="size-5 text-muted-foreground" />Edit mission</button>}
            {hasPhotos(m) && <button type="button" className={item} onClick={go(() => actions.onReview(m.id))}><Icons.Camera className="size-5 text-muted-foreground" />{m.status === "photosUploaded" ? "Review photos" : "View photos"}</button>}
            {(m.status === "draft" || canCancel(m)) && <div className="mx-3 my-1 border-t border-border" />}
            {canCancel(m) && <button type="button" className={`${item} !text-destructive`} onClick={go(() => actions.onCancel(m.id))}><Icons.X className="size-5" />Cancel mission</button>}
            {m.status === "draft" && <button type="button" className={`${item} !text-destructive`} onClick={go(() => actions.onDelete(m.id))}><Icons.Trash2 className="size-5" />Delete draft</button>}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** "+ Mission" as a floating action button (bottom right, above the sheet). */
export function MissionFab({ onClick, bottom = 24 }: { onClick: () => void; bottom?: number }) {
  return (
    <button
      type="button" onClick={onClick} aria-label="New mission" style={{ bottom }}
      className="t-fab fixed right-4 z-40 inline-flex size-14 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_8px_20px_rgba(91,63,158,0.35),0_2px_6px_rgba(15,23,42,0.15)] active:scale-95 focus-visible:outline-3 focus-visible:outline-ring/50 motion-safe:transition-transform"
    >
      <Icons.Plus className="size-6" />
    </button>
  );
}

/** ⋯ on phones: the actions as a bottom sheet with large tap targets. */
export function MoreSheet({ open, onOpenChange, onDownload }: { open: boolean; onOpenChange: (o: boolean) => void; onDownload: () => void }) {
  const item = "flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-[15px] text-foreground active:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50";
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="gap-0 !rounded-t-3xl !p-0 pb-[env(safe-area-inset-bottom)] [&>button:last-child]:hidden">
        <div className="flex justify-center pt-2 pb-1"><span aria-hidden className="h-1.5 w-10 rounded-full bg-[#cbd5e1]" /></div>
        <SheetTitle className="px-5 pt-2 pb-1 text-base font-semibold">Evenlode</SheetTitle>
        <SheetDescription className="sr-only">More actions</SheetDescription>
        <div className="flex flex-col p-2 pb-6">
          <button type="button" className={item} onClick={() => { onOpenChange(false); onDownload(); }}><Icons.Download className="size-5 text-muted-foreground" />Download all data</button>
          <button type="button" className={item} onClick={() => onOpenChange(false)}><Icons.UserPlus className="size-5 text-muted-foreground" />Add members</button>
          <button type="button" className={item} onClick={() => onOpenChange(false)}><Icons.Download className="size-5 text-muted-foreground" />Download GeoJSON</button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** The hamburger's navigation: the sidebar as a slide-in drawer. */
export function NavDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="!w-[288px] gap-0 !p-0 [&>button:last-child]:hidden">
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <SheetDescription className="sr-only">Modules and sites</SheetDescription>
        <EvSidebar drawer collapsed={false} onCollapsedChange={() => onOpenChange(false)} />
      </SheetContent>
    </Sheet>
  );
}

/**
 * Phones: the status legend and filter as a bottom sheet. Big rows (56px, 16px text, 20px icons), the whole row
 * toggles. No dark overlay, so the map (refitted above the sheet) stays visible and updates live behind it.
 */
export function StatusSheet({ open, onClose, selected, onToggle, onSet, onHeight }: {
  open: boolean; onClose: () => void; selected: EvStatus[];
  onToggle: (s: EvStatus) => void; onSet: (s: EvStatus[]) => void;
  /** Reports how much of the screen the sheet covers (0 when closed), so the map can fit the site above it. */
  onHeight: (h: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onMap = EV_STATUS_ORDER.filter((x) => EV_STATUS[x].onMap);
  const allOn = onMap.every((x) => selected.includes(x));
  const noneOn = onMap.every((x) => !selected.includes(x));
  useEffect(() => {
    if (!open) { onHeight(0); return; }
    const el = ref.current;
    if (!el) return;
    const report = () => onHeight(el.offsetHeight);
    report();
    const ro = new ResizeObserver(report);
    ro.observe(el);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    el.querySelector<HTMLElement>("[role=checkbox]")?.focus({ preventScroll: true });
    return () => { ro.disconnect(); window.removeEventListener("keydown", esc); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <div
      ref={ref} role="dialog" aria-label="Status filter" aria-modal="false" data-open={open} inert={!open}
      className="t-status-sheet fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-3xl border-t border-border bg-background pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.14)]"
    >
      <div className="flex justify-center pt-2"><span aria-hidden className="h-1.5 w-10 rounded-full bg-[#cbd5e1]" /></div>
      <div className="flex items-center justify-between px-5 pt-3 pb-2">
        <h2 className="m-0 text-lg leading-7 font-semibold text-foreground">Status</h2>
        <button type="button" onClick={onClose} aria-label="Close status filter" className="-mr-2 inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-foreground active:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50">
          <Icons.X className="size-5" />
        </button>
      </div>
      <div className="flex flex-col px-2">
        {onMap.map((x) => {
          const on = selected.includes(x);
          const id = `status-sheet-${x}`;
          return (
            <label key={x} htmlFor={id} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl px-3 active:bg-background-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LEGEND_ICON[x]} alt="" width={20} height={20} className="size-5 flex-none" />
              <span className="flex-1 text-base text-foreground">{EV_STATUS[x].label}</span>
              <Checkbox id={id} checked={on} onCheckedChange={() => onToggle(x)} className="!size-6 [&_svg]:!size-4" />
            </label>
          );
        })}
      </div>
      <div className="mt-2 flex items-center gap-2 border-t border-border px-5 pt-3">
        <Button variant="ghost" className="!h-11 !px-3 text-[15px]" disabled={allOn} onClick={() => onSet([...new Set([...selected, ...onMap])])}>Select all</Button>
        <Button variant="ghost" className="!h-11 !px-3 text-[15px]" disabled={noneOn} onClick={() => onSet(selected.filter((y) => !onMap.includes(y)))}>Deselect all</Button>
        <Button className="ml-auto !h-11 !rounded-full !px-6 text-[15px]" onClick={onClose}>Done</Button>
      </div>
    </div>
  );
}
