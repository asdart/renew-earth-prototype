"use client";
import { useEffect, useState } from "react";
import {
  Alert, AlertDescription, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
  Checkbox, Icons, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Sheet, SheetContent, SheetDescription, SheetTitle, Textarea,
} from "@/components/ui/renew-earth";
import { EV_FIELDS, EV_TODAY, fieldName, type EvMission, type EvTask } from "./data";
import { FIELD_POINTS } from "./field-points";
import { OwnerAvatar } from "./owner-avatar";
import { useIsMobile } from "./mobile";

/* Create-mission form and cancel-mission dialog, per the PRD. */

export const OWNERS = ["Dan", "Denys", "Super Admin"];
const UNASSIGNED = "__none";

/** dd/mm/yy ↔ yyyy-mm-dd (the date input's format). */
const toInput = (d: string) => { const [dd, mm, yy] = d.split("/"); return d ? `20${yy}-${mm}-${dd}` : ""; };
const fromInput = (v: string) => { const [y, m, d] = v.split("-"); return v ? `${d}/${m}/${y.slice(2)}` : ""; };

export interface MissionForm {
  name: string; field: string; poNumber: string; owner: string; category: string;
  startDate: string; dueDate: string; startTask: boolean;
}
const blank = (): MissionForm => ({ name: "", field: "", poNumber: "", owner: "", category: "", startDate: EV_TODAY, dueDate: "", startTask: true });

/** What's missing to publish: everything except categorisation. */
export function missingToPublish(m: Pick<EvMission, "name" | "field" | "poNumber" | "owner" | "startDate" | "dueDate">) {
  const missing: string[] = [];
  if (!m.name.trim()) missing.push("name");
  if (!m.field) missing.push("field");
  if (!m.poNumber.trim()) missing.push("PO number");
  if (!m.owner) missing.push("owner");
  if (!m.startDate) missing.push("start date");
  if (!m.dueDate) missing.push("due date");
  return missing;
}

let seq = 0;
/** A new mission from the form, or (with `keepId`) the edited draft rebuilt: drafts have no progress, so its tasks are recreated. */
function buildMission(f: MissionForm, publish: boolean, keepId?: string): EvMission {
  const id = keepId ?? `ev-new-${++seq}`;
  // Field level: tasks sit at the field's centre.
  const at = (): [number, number] => (FIELD_POINTS[f.field]?.label ?? [0, 0]) as [number, number];
  const specs: [string, EvTask["kind"]][] = f.startTask ? [["Before photos", "photos"], ["After photos", "photos"]] : [["After photos", "photos"]];
  const tasks: EvTask[] = specs.map(([name, kind], j) => {
    const [lon, lat] = at();
    return { id: `${id}-t${j + 1}`, name, kind, status: "notStarted", due: j === specs.length - 1 ? f.dueDate : f.startDate, completed: null, photos: 0, approved: 0, lon, lat };
  });
  return {
    id, name: f.name.trim(), field: f.field, category: f.category.trim(), poNumber: f.poNumber.trim(), owner: f.owner || null,
    status: publish ? "notStarted" : "draft", publishDate: publish ? EV_TODAY : null, startDate: f.startDate, dueDate: f.dueDate,
    completedDate: null, description: "", tasks,
  };
}

function FormField({ id, label, required, hint, error, locked, children }: { id: string; label: string; required?: boolean; hint?: string; error?: string; locked?: boolean; children: React.ReactNode }) {
  if (locked) hint = "Can't be changed after publishing.";
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="!gap-0.5 text-sm font-medium text-foreground">{label}{required && <span aria-hidden className="text-[#f87171]">*</span>}</Label>
      {children}
      {error ? <p role="alert" className="m-0 text-xs text-destructive">{error}</p> : hint ? <p className="m-0 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** The draft as form values, for "Edit draft". */
const fromMission = (m: EvMission): MissionForm => ({
  name: m.name, field: m.field, poNumber: m.poNumber, owner: m.owner ?? "", category: m.category,
  startDate: m.startDate || EV_TODAY, dueDate: m.dueDate, startTask: m.tasks.length > 1,
});

export function CreateMissionDialog({ open, onOpenChange, existing, onCreate, editing = null, onSave, flagMissing = false }: {
  /** Opened from "Publish" on an incomplete draft: flag the fields still needed. */
  flagMissing?: boolean;
  open: boolean; onOpenChange: (o: boolean) => void; existing: EvMission[]; onCreate: (m: EvMission) => void;
  /** Editing a draft: the form opens filled in, and saving updates it (or publishes it) instead of creating one. */
  editing?: EvMission | null;
  onSave?: (m: EvMission) => void;
}) {
  const [f, setF] = useState<MissionForm>(blank);
  // Fill the form from the draft each time it opens for editing; a fresh form for a new mission.
  useEffect(() => {
    if (!open) return;
    setF(editing ? fromMission(editing) : blank());
    const e: Record<string, string> = {};
    if (editing && flagMissing) {
      const miss = missingToPublish(editing as never);
      if (miss.includes("field")) e.field = "Choose a field to publish.";
      if (miss.includes("PO number")) e.poNumber = "Add a PO number to publish.";
      if (miss.includes("owner")) e.owner = "Assign an owner to publish.";
      if (miss.includes("start date")) e.startDate = "Add a start date to publish.";
      if (miss.includes("due date")) e.dueDate = "Add a due date to publish.";
    }
    setErrors(e);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const isMobile = useIsMobile();
  // A published mission (PRD): only owner, due date and category can change; the rest is shown locked.
  const live = !!editing && editing.status !== "draft";
  const set = <K extends keyof MissionForm>(k: K, v: MissionForm[K]) => { setF((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: "" , form: "" })); };

  const submit = (publish: boolean) => {
    const e: Record<string, string> = {};
    if (live && editing) {
      if (!f.owner) e.owner = "A published mission needs an owner.";
      if (!f.dueDate) e.dueDate = "Add a due date.";
      if (Object.values(e).some(Boolean)) { setErrors(e); return; }
      // The last task's due date follows the mission's (After photos is due when the mission is).
      const tasks = editing.tasks.map((t, i) => (i === editing.tasks.length - 1 ? { ...t, due: f.dueDate } : t));
      (onSave ?? onCreate)({ ...editing, owner: f.owner || null, category: f.category.trim(), dueDate: f.dueDate, tasks });
      setErrors({});
      onOpenChange(false);
      return;
    }
    if (!f.name.trim()) e.name = "Give the mission a name.";
    if (publish) {
      const miss = missingToPublish({ ...f, owner: f.owner } as never);
      if (miss.includes("field")) e.field = "Choose a field to publish.";
      if (miss.includes("PO number")) e.poNumber = "Add a PO number to publish.";
      if (miss.includes("owner")) e.owner = "Assign an owner to publish.";
      if (miss.includes("start date")) e.startDate = "Add a start date to publish.";
      if (miss.includes("due date")) e.dueDate = "Add a due date to publish.";
    }
    if (f.name.trim() && f.field && f.poNumber.trim() && existing.some((m) => m.id !== editing?.id && m.name.toLowerCase() === f.name.trim().toLowerCase() && m.field === f.field && m.poNumber.toLowerCase() === f.poNumber.trim().toLowerCase())) {
      e.form = "A mission with this name, PO number and field already exists.";
    }
    if (Object.values(e).some(Boolean)) { setErrors(e); return; }
    if (editing) (onSave ?? onCreate)(buildMission(f, publish, editing.id));
    else onCreate(buildMission(f, publish));
    setF(blank());
    setErrors({});
    onOpenChange(false);
  };

  const actionButtons = (cls: string) => live ? (<>
    <Button variant="outline" className={cls} onClick={() => onOpenChange(false)}>Cancel</Button>
    <Button type="submit" form="ev2-create" className={cls}>Save changes</Button>
  </>) : (<>
    <Button variant="outline" className={cls} onClick={() => submit(false)}>{editing ? "Save draft" : "Save as draft"}</Button>
    <Button type="submit" form="ev2-create" className={cls}><Icons.Upload />Publish</Button>
  </>);
  const form = (
        <form id="ev2-create" className={isMobile ? "flex flex-col gap-5 px-5 py-5" : "flex max-h-[calc(100vh-14rem)] flex-col gap-5 overflow-y-auto px-6 py-5"} onSubmit={(e) => { e.preventDefault(); submit(true); }}>
          {errors.form && <Alert variant="destructive"><AlertDescription>{errors.form}</AlertDescription></Alert>}
          <FormField id="ev2-name" label="Mission name" required error={errors.name} hint="The only thing a draft needs." locked={live}>
            <Input id="ev2-name" disabled={live} value={f.name} maxLength={80} onChange={(e: React.ChangeEvent<HTMLInputElement>) => set("name", e.target.value)} placeholder="e.g. Stock fencing – north boundary" />
          </FormField>
          <FormField id="ev2-field" label="Field" required error={errors.field} locked={live}>
            <Select disabled={live} value={f.field} onValueChange={(v: string) => set("field", v)}>
              <SelectTrigger id="ev2-field" className="w-full"><SelectValue placeholder="Choose a field" /></SelectTrigger>
              {/* Alphabetical, with a capped height so the long list scrolls. */}
              <SelectContent className="max-h-72">
                {[...EV_FIELDS].sort((a, b) => fieldName(a.parcel).localeCompare(fieldName(b.parcel))).map((x) => (
                  <SelectItem key={x.parcel} value={x.parcel}>
                    {fieldName(x.parcel)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <div className={isMobile ? "grid grid-cols-1 gap-5" : "grid grid-cols-2 gap-3"}>
            <FormField id="ev2-po" label="PO number" required error={errors.poNumber} locked={live}>
              <Input id="ev2-po" disabled={live} value={f.poNumber} maxLength={20} onChange={(e: React.ChangeEvent<HTMLInputElement>) => set("poNumber", e.target.value.replace(/[^A-Za-z0-9-]/g, ""))} placeholder="PO-EV-2050" />
            </FormField>
            <FormField id="ev2-owner" label="Owner" required error={errors.owner}>
              <Select value={f.owner || UNASSIGNED} onValueChange={(v: string) => set("owner", v === UNASSIGNED ? "" : v)}>
                <SelectTrigger id="ev2-owner" className="w-full"><SelectValue placeholder="Assign" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNASSIGNED}><span className="flex items-center gap-2"><OwnerAvatar owner={null} size={20} /><span className="text-muted-foreground">Unassigned</span></span></SelectItem>
                  {OWNERS.map((o) => <SelectItem key={o} value={o}><span className="flex items-center gap-2"><OwnerAvatar owner={o} size={20} />{o}</span></SelectItem>)}
                </SelectContent>
              </Select>
            </FormField>
          </div>
          <FormField id="ev2-category" label="Category" hint="Free text, e.g. Fencing or Seeding. Optional when publishing.">
            <Input id="ev2-category" value={f.category} maxLength={40} onChange={(e: React.ChangeEvent<HTMLInputElement>) => set("category", e.target.value)} />
          </FormField>
          <div className={isMobile ? "grid grid-cols-1 gap-5" : "grid grid-cols-2 gap-3"}>
            <FormField id="ev2-start" label="Start date" required error={errors.startDate} locked={live}>
              <Input id="ev2-start" disabled={live} type="date" value={toInput(f.startDate)} onChange={(e: React.ChangeEvent<HTMLInputElement>) => set("startDate", fromInput(e.target.value))} />
            </FormField>
            <FormField id="ev2-due" label="Due date" required error={errors.dueDate}>
              <Input id="ev2-due" type="date" value={toInput(f.dueDate)} min={toInput(f.startDate)} onChange={(e: React.ChangeEvent<HTMLInputElement>) => set("dueDate", fromInput(e.target.value))} />
            </FormField>
          </div>
          {/* The mission's tasks (Figma 38:28903): Before photos is optional (work may already have started); After photos is always there. */}
          <fieldset className="m-0 flex flex-col border-0 p-0">
            <legend className="mb-2 p-0 text-sm leading-5 font-medium text-foreground">Tasks</legend>
            <div className="flex flex-col divide-y divide-border rounded-lg border border-border shadow-xs">
              <label htmlFor="ev2-before" className={`flex items-start gap-2 p-4 ${live ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
                <Checkbox id="ev2-before" disabled={live} checked={f.startTask} onCheckedChange={(v: boolean | "indeterminate") => set("startTask", v === true)} />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm">
                  <span className="leading-none font-medium text-foreground">Before photos</span>
                  <span className="leading-5 text-muted-foreground">{live ? "Can't be changed after publishing." : "Untick for work that has already started."}</span>
                </span>
              </label>
              <div className="flex items-start gap-2 p-4">
                <Checkbox id="ev2-after" checked disabled aria-describedby="ev2-after-hint" className="disabled:!opacity-50" />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm">
                  <span className="flex items-center gap-2 leading-none font-medium text-foreground">
                    <label htmlFor="ev2-after">After photos</label>
                    <span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] leading-3 font-medium text-muted-foreground">Required</span>
                  </span>
                  <span id="ev2-after-hint" className="leading-5 text-muted-foreground">Every mission ends with photos of the finished work.</span>
                </span>
              </div>
            </div>
          </fieldset>
        </form>
  );

  // Phones: a bottom sheet with 48px inputs, 16px text (no iOS zoom on focus), one column, and a sticky action bar.
  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={(o: boolean) => { if (!o) setErrors({}); onOpenChange(o); }}>
        <SheetContent
          side="bottom" onOpenAutoFocus={(e: Event) => e.preventDefault()}
          className="ev-mobile-form flex !h-[94dvh] flex-col gap-0 !rounded-t-3xl !p-0 [&>button:last-child]:hidden"
        >
          <div className="flex justify-center pt-2"><span aria-hidden className="h-1.5 w-10 rounded-full bg-[#cbd5e1]" /></div>
          <div className="flex items-start justify-between gap-3 border-b border-border px-5 pt-3 pb-4">
            <div className="min-w-0">
              <SheetTitle className="text-lg leading-7 font-semibold">{live ? "Edit mission" : editing ? "Edit draft" : "New mission"}</SheetTitle>
              <SheetDescription className="text-[15px] leading-5 text-muted-foreground">{live ? "This mission is published: you can change its owner, category and due date." : editing ? "Complete the draft and save it or publish it." : "Save it as a draft or publish it to the contractor."}</SheetDescription>
            </div>
            <button type="button" onClick={() => onOpenChange(false)} aria-label="Close" className="-mr-2 inline-flex size-11 flex-none cursor-pointer items-center justify-center rounded-full active:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50">
              <Icons.X className="size-5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{form}</div>
          {/* Sticky action bar: always reachable, above the home indicator. */}
          <div className="grid flex-none grid-cols-2 gap-3 border-t border-border bg-background px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
            {actionButtons("!h-12 !w-full !rounded-full !text-base font-semibold")}
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(o: boolean) => { if (!o) setErrors({}); onOpenChange(o); }}>
      {/* A centred dialog, like creating anything else in the platform. */}
      <DialogContent className="!w-[520px] !max-w-[calc(100vw-2rem)] gap-0 overflow-hidden !rounded-[10px] !p-0">
        <DialogHeader className="gap-0.5 border-b border-border px-6 pt-5 pb-4 text-left">
          <DialogTitle className="text-base leading-6 font-semibold">{live ? "Edit mission" : editing ? "Edit draft" : "New mission"}</DialogTitle>
          <DialogDescription>{live ? "This mission is published: you can change its owner, category and due date." : editing ? "Complete the draft and save it or publish it." : "Save it as a draft or publish it to the contractor."}</DialogDescription>
        </DialogHeader>
        {form}
        <DialogFooter className="flex flex-row items-center justify-end gap-2 border-t border-border px-6 py-4">
          {actionButtons("!h-10 !rounded-full !px-4")}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CancelMissionDialog({ mission, onClose, onConfirm }: {
  mission: EvMission | null; onClose: () => void; onConfirm: (id: string, note: string) => void;
}) {
  const [note, setNote] = useState("");
  const firstDone = !!mission && mission.tasks[0]?.status === "completed";
  const close = () => { setNote(""); onClose(); };
  return (
    <Dialog open={!!mission} onOpenChange={(o: boolean) => { if (!o) close(); }}>
      <DialogContent className="!w-[440px] !max-w-[calc(100vw-2rem)]">
        <DialogHeader>
          <DialogTitle>Cancel “{mission?.name}”?</DialogTitle>
          <DialogDescription>The mission stays in the list as Cancelled and disappears from the map and from the contractor’s app.</DialogDescription>
        </DialogHeader>
        {firstDone && (
          <Alert variant="destructive"><AlertDescription>The first task is already completed. Some information will be lost if you cancel.</AlertDescription></Alert>
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ev2-cancel-note" className="text-sm font-medium">Why is it being cancelled? <span className="text-destructive">*</span></Label>
          <Textarea id="ev2-cancel-note" value={note} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNote(e.target.value)} rows={3} maxLength={300} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={close}>Keep mission</Button>
          <Button variant="destructive" disabled={!note.trim()} onClick={() => { if (mission) onConfirm(mission.id, note.trim()); close(); }}>Cancel mission</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
