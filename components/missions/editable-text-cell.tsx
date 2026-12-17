"use client";
import { useState } from "react";
import { Input } from "@/components/ui/renew-earth";

/**
 * A table cell value that's edited in place: click (or Enter) to edit,
 * Enter or leaving the field saves, Escape cancels.
 */
export function EditableTextCell({ value, label, placeholder, onSave, onCancel, startEditing = false }: {
  /** Open straight into the text field (e.g. after choosing "Other…" in a dropdown). */
  startEditing?: boolean;
  onCancel?: () => void;
  value: string;
  /** Accessible name, e.g. "PO number for Habitat: Cereal crops". */
  label: string;
  placeholder: string;
  onSave: (value: string) => void;
}) {
  const [editing, setEditing] = useState(startEditing);
  const [draft, setDraft] = useState(value);

  if (editing) {
    const commit = () => {
      setEditing(false);
      if (draft.trim() !== value) onSave(draft.trim());
      else onCancel?.();
    };
    return (
      <Input
        autoFocus
        aria-label={label}
        value={draft}
        placeholder={placeholder}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") { setDraft(value); setEditing(false); onCancel?.(); }
        }}
        className="!h-8 !w-full !min-w-0 !rounded-md !px-2 text-sm"
      />
    );
  }

  return (
    <button
      type="button"
      aria-label={`${label}: ${value || "empty"}. Edit`}
      onClick={() => { setDraft(value); setEditing(true); }}
      className="-mx-2 flex h-8 w-[calc(100%+1rem)] cursor-text items-center truncate rounded-md px-2 text-left hover:bg-background-muted focus-visible:outline-3 focus-visible:outline-ring/50"
    >
      {value || <span className="text-muted-foreground/60">{placeholder}</span>}
    </button>
  );
}
