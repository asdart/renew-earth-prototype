"use client";
import { Avatar, AvatarFallback, AvatarImage, Icons } from "@/components/ui/renew-earth";

/** Owners with a profile photo (none in the mock data yet): name → image URL. Everyone else shows initials. */
const OWNER_PHOTOS: Record<string, string> = {};
const ownerInitials = (name: string) => name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

/** Design-system avatar: photo if we have one, else initials; unassigned shows a dashed person-plus. */
export function OwnerAvatar({ owner, size = 24 }: { owner: string | null; size?: number }) {
  const style = { width: size, height: size };
  if (!owner) {
    return (
      <Avatar className="flex-none" style={style}>
        <AvatarFallback className="border border-dashed border-border-strong bg-transparent text-muted-foreground"><Icons.UserPlus className="size-3" /></AvatarFallback>
      </Avatar>
    );
  }
  return (
    <Avatar className="flex-none" style={style}>
      {OWNER_PHOTOS[owner] && <AvatarImage src={OWNER_PHOTOS[owner]} alt="" />}
      <AvatarFallback className="bg-brand-100 text-[10px] font-semibold text-primary">{ownerInitials(owner)}</AvatarFallback>
    </Avatar>
  );
}
