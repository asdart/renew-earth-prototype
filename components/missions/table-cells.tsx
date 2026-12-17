"use client";
import { useRef, useState } from "react";
import {
  Avatar, AvatarFallback, Calendar, DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger, Icons, Popover,
  PopoverContent, PopoverTrigger,
} from "@/components/ui/renew-earth";
import { AssetIcon } from "./asset-icon";
import { CATEGORY_OPTIONS, MEMBERS } from "./data";
import { EditableTextCell } from "./editable-text-cell";
import { UserRound } from "./lucide-extra";

/* Editable table cells for the new design, built from design-system DropdownMenu, Popover and Calendar. */

/** The look shared by the cells' triggers: plain text that shows a pill (rounded-full) on hover, as on Staging. */
const trigger =
  "-mx-3 inline-flex h-8 max-w-full cursor-pointer items-center gap-1.5 rounded-full px-3 text-left text-sm hover:bg-border/80 focus-visible:outline-3 focus-visible:outline-ring/50 data-[state=open]:bg-border/80";

/** Category: pick from the list, type another (it's free text), or clear it. */
export function CategoryCell({ value, label, onChange }: { value: string; label: string; onChange: (v: string) => void }) {
  const [typing, setTyping] = useState(false);
  // "Other category…" switches to a text field once the menu has closed, so the menu's
  // focus-return doesn't steal focus from the new field.
  const wantsTyping = useRef(false);
  if (typing) {
    return (
      <EditableTextCell
        startEditing value={value} label={label} placeholder="Type a category"
        onSave={(v) => { onChange(v); setTyping(false); }} onCancel={() => setTyping(false)}
      />
    );
  }
  const options = value && !CATEGORY_OPTIONS.includes(value) ? [value, ...CATEGORY_OPTIONS] : CATEGORY_OPTIONS;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`${label}: ${value || "none"}`} className={trigger}>
          <span className={`truncate ${value ? "text-foreground" : "text-muted-foreground/60"}`}>{value || "Select category"}</span>
          <Icons.ChevronDown className="size-4 flex-none text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start" className="w-56"
        onCloseAutoFocus={(e: Event) => { if (wantsTyping.current) { e.preventDefault(); wantsTyping.current = false; setTyping(true); } }}
      >
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((o) => <DropdownMenuRadioItem key={o} value={o}>{o}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => { wantsTyping.current = true; }}><Icons.SquarePen />Other category…</DropdownMenuItem>
        {value && <DropdownMenuItem onSelect={() => onChange("")}><Icons.X />Clear category</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Owner: as on Staging — "Unassign" first, then the event's members with a check on the current one. */
const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

export function OwnerCell({ owner, missionName, onChange, avatar = false }: {
  owner: string | null; missionName: string; onChange: (owner: string | null) => void;
  /** Show the owner's avatar (side panel) instead of the person icon (table). No photos yet, so initials. */
  avatar?: boolean;
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`Owner of ${missionName}: ${owner ?? "unassigned"}`} className={`${trigger} text-muted-foreground`}>
          {owner && avatar ? (
            <Avatar className="!size-5 flex-none">
              <AvatarFallback className="bg-brand-100 text-[9px] font-semibold text-primary">{initials(owner)}</AvatarFallback>
            </Avatar>
          ) : owner ? <UserRound className="size-4 flex-none" /> : <Icons.UserPlus className="size-4 flex-none" />}
          <span className={owner ? "text-foreground" : ""}>{owner ?? "Unassigned"}</span>
          <Icons.ChevronDown className={`size-4 flex-none ${avatar ? "text-foreground" : ""}`} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuItem disabled={!owner} onSelect={() => onChange(null)}><Icons.UserPlus />Unassign</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-muted-foreground">Members</DropdownMenuLabel>
        {MEMBERS.map((m) => (
          <DropdownMenuCheckboxItem key={m} checked={owner === m} onCheckedChange={() => onChange(m)}>{m}</DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* The table shows dates as DD/MM/YY (UK site). */
export const parseDate = (s: string): Date => {
  const [d, m, y] = s.split("/").map(Number);
  return new Date(2000 + y, m - 1, d);
};
export const formatDate = (date: Date): string =>
  [date.getDate(), date.getMonth() + 1, date.getFullYear() % 100].map((n) => String(n).padStart(2, "0")).join("/");

/** Start / Due date: opens the design-system Calendar in a Popover. `min`/`max` keep start before due. */
export function DateCell({ value, label, onChange, min, max }: {
  value: string; label: string; onChange: (v: string) => void; min?: string; max?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseDate(value);
  const disabled = [
    ...(min ? [{ before: parseDate(min) }] : []),
    ...(max ? [{ after: parseDate(max) }] : []),
  ];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={`${label}: ${value}. Change date`} className={`${trigger} tabular-nums text-muted-foreground`}>
          <AssetIcon name="icon-calendar.svg" size={14} />
          {value}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single" selected={selected} defaultMonth={selected} disabled={disabled}
          onSelect={(d: Date | undefined) => { if (d) { onChange(formatDate(d)); setOpen(false); } }}
        />
      </PopoverContent>
    </Popover>
  );
}

/** Read-only, system-set dates (publish / completed). */
export function SystemDate({ value, label }: { value: string | null; label: string }) {
  if (!value) return <span className="text-muted-foreground/60" aria-label={`${label}: not set`}>—</span>;
  return (
    <span className="inline-flex items-center gap-2 tabular-nums">
      <AssetIcon name="icon-calendar.svg" size={14} />
      {value}
    </span>
  );
}


/**
 * Shows an ID that fits, or cuts it in the MIDDLE when it doesn't: "oh-cereal-cr…pl-3".
 * The end ("pl-3") is what tells similar parcels apart, so it always stays visible; the start
 * shrinks with the column. Hover shows the full ID, and screen readers read it whole.
 */
export function MiddleTruncate({ text, className = "" }: { text: string; className?: string }) {
  const tail = /[^-]+-[^-]+$/.exec(text)?.[0] ?? text.slice(-5);
  const head = text.slice(0, text.length - tail.length);
  return (
    <span className={`flex min-w-0 ${className}`} title={text} aria-label={text}>
      <span className="truncate" aria-hidden>{head}</span>
      <span className="flex-none" aria-hidden>{tail}</span>
    </span>
  );
}
