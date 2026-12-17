"use client";
import { useEffect, useState } from "react";
import {
  Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, Icons,
} from "@/components/ui/renew-earth";
import { Images } from "../lucide-extra";
import type { EvMission } from "./data";
import { OwnerAvatar } from "./owner-avatar";

/*
 * Floating bulk-action bar for selected missions (dark pill at the bottom of the screen, not draggable).
 * Only the actions that apply to the selection are shown, each with how many missions it affects:
 * - Assign: missions still in play (not completed or cancelled);
 * - Publish: drafts;
 * - Approve photos: missions with uploaded photos waiting for a decision;
 * - Delete: drafts, after a confirmation modal (published missions are cancelled instead, one by one, with a note).
 * It rises in and drops out with transitions.dev's toast motion. Escape or ✕ clears the selection.
 */

export const canAssign = (m: EvMission) => m.status !== "completed" && m.status !== "cancelled";
export const pendingPhotos = (m: EvMission) =>
  m.tasks.filter((t) => t.kind === "photos" && t.status === "photosUploaded").reduce((n, t) => n + Math.max(0, t.photos - t.approved), 0);

export function BulkActionBar({ selected, owners, onAssign, onPublish, onApprove, onDelete, onClear }: {
  selected: EvMission[];
  owners: string[];
  onAssign: (ids: string[], owner: string | null) => void;
  onPublish: (ids: string[]) => void;
  onApprove: (ids: string[]) => void;
  onDelete: (ids: string[]) => void;
  onClear: () => void;
}) {
  // Keep the last selection on screen while the bar animates out.
  const [shown, setShown] = useState(selected);
  useEffect(() => { if (selected.length) setShown(selected); }, [selected]);
  const open = selected.length > 0;
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("[role=menu], [role=dialog]")) onClear(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, onClear]);
  // Delete asks first, in a modal; the drafts are captured when it opens.
  const [toDelete, setToDelete] = useState<EvMission[] | null>(null);

  const list = open ? selected : shown;
  const assignable = list.filter(canAssign);
  const drafts = list.filter((m) => m.status === "draft");
  const withPhotos = list.filter((m) => pendingPhotos(m) > 0);
  const photoCount = withPhotos.reduce((n, m) => n + pendingPhotos(m), 0);
  const ids = (l: EvMission[]) => l.map((m) => m.id);
  const count = (n: number) => (n < list.length ? <span className="text-white/60 tabular-nums">{n}</span> : null);

  const item = "flex h-9 cursor-pointer items-center gap-2 rounded-full px-3 text-sm font-medium whitespace-nowrap text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white/60 disabled:cursor-default";
  const divider = <span aria-hidden className="h-4 w-px flex-none bg-white/20" />;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      <div
        role="toolbar" aria-label={`Bulk actions for ${list.length} selected missions`} aria-hidden={!open} inert={!open}
        data-open={open}
        className="t-toast flex items-center gap-1 rounded-full border border-white/10 bg-[#1f1f1f] p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.28),0_2px_6px_rgba(0,0,0,0.18)]"
      >
        <span className="flex items-center gap-2 pr-2 pl-3 text-sm font-semibold whitespace-nowrap text-white tabular-nums">
          {list.length} selected
        </span>

        {assignable.length > 0 && (<>
          {divider}
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button type="button" className={item}><Icons.UserPlus className="size-4" />Assign {count(assignable.length)}<Icons.ChevronDown className="size-3.5 opacity-70" /></button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" sideOffset={10} className="w-52">
              <DropdownMenuLabel className="text-muted-foreground">Assign {assignable.length} {assignable.length === 1 ? "mission" : "missions"} to</DropdownMenuLabel>
              {owners.map((o) => (
                <DropdownMenuItem key={o} onSelect={() => onAssign(ids(assignable), o)}><OwnerAvatar owner={o} size={20} />{o}</DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => onAssign(ids(assignable), null)}><OwnerAvatar owner={null} size={20} />Unassign</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>)}

        {drafts.length > 0 && (<>
          {divider}
          <button type="button" className={item} onClick={() => onPublish(ids(drafts))}><Icons.Upload className="size-4" />Publish {count(drafts.length)}</button>
        </>)}

        {withPhotos.length > 0 && (<>
          {divider}
          <button type="button" className={item} onClick={() => onApprove(ids(withPhotos))} title={`Approve ${photoCount} photos`}>
            <Images className="size-4" />Approve photos <span className="text-white/60 tabular-nums">{photoCount}</span>
          </button>
        </>)}

        {drafts.length > 0 && (<>
          {divider}
          <button type="button" className={`${item} text-[#fca5a5]`} onClick={() => setToDelete(drafts)} title="Only drafts can be deleted; published missions are cancelled instead">
            <Icons.Trash2 className="size-4" />Delete {count(drafts.length)}
          </button>
        </>)}

        {divider}
        <button type="button" aria-label="Clear selection" onClick={onClear} className={`${item} !px-2.5`}><Icons.X className="size-4" /></button>
      </div>

      <Dialog open={!!toDelete} onOpenChange={(o: boolean) => { if (!o) setToDelete(null); }}>
        <DialogContent className="pointer-events-auto !w-[440px] !max-w-[calc(100vw-2rem)]">
          <DialogHeader>
            <DialogTitle>Delete {toDelete?.length === 1 ? "this draft" : `${toDelete?.length ?? 0} drafts`}?</DialogTitle>
            <DialogDescription>
              {toDelete?.length === 1
                ? "The draft is removed for good. It was never published, so no contractor has seen it. This can’t be undone."
                : "These drafts are removed for good. They were never published, so no contractor has seen them. This can’t be undone."}
            </DialogDescription>
          </DialogHeader>
          <ul className="m-0 flex max-h-40 list-none flex-col gap-1 overflow-y-auto rounded-md border border-border bg-background-muted p-2 text-sm">
            {toDelete?.map((m) => (
              <li key={m.id} className="flex items-center gap-2 truncate"><Icons.Trash2 className="size-3.5 flex-none text-muted-foreground" /><span className="truncate">{m.name}</span></li>
            ))}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => { if (toDelete) onDelete(ids(toDelete)); setToDelete(null); }}>
              <Icons.Trash2 />Delete {toDelete?.length === 1 ? "draft" : `${toDelete?.length ?? 0} drafts`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
