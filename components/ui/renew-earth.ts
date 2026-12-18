"use client";
/**
 * Stand-in for `packages/ui`. It loads the RenewEarth design-system bundle and
 * re-exports its components under the same names packages/ui uses, so moving
 * this page into the real web app means changing only the import path to
 * your packages/ui entry.
 *
 * Client-only: the bundle needs `window`, so import it from a component that is
 * rendered with `ssr: false` (see components/missions/mission-admin.tsx).
 */
import "./register-globals";
import "../../vendor/renew-earth/bundle.js";
import type * as React from "react";

// The bundle ships no type declarations for these exports; packages/ui has the real ones.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Component = React.ComponentType<any>;
type Icon = React.ComponentType<React.SVGProps<SVGSVGElement>>;

const U = (globalThis as unknown as { RenewEarth: Record<string, unknown> }).RenewEarth;
const c = (name: string) => U[name] as Component;

export const Avatar = c("Avatar");
export const AvatarImage = c("AvatarImage");
export const AvatarFallback = c("AvatarFallback");
export const Alert = c("Alert");
export const AlertDescription = c("AlertDescription");
export const Badge = c("Badge");
export const Breadcrumb = c("Breadcrumb");
export const BreadcrumbList = c("BreadcrumbList");
export const BreadcrumbItem = c("BreadcrumbItem");
export const BreadcrumbLink = c("BreadcrumbLink");
export const Button = c("Button");
export const Checkbox = c("Checkbox");
export const Collapsible = c("Collapsible");
export const CollapsibleTrigger = c("CollapsibleTrigger");
export const CollapsibleContent = c("CollapsibleContent");
export const DropdownMenu = c("DropdownMenu");
export const DropdownMenuTrigger = c("DropdownMenuTrigger");
export const DropdownMenuContent = c("DropdownMenuContent");
export const DropdownMenuItem = c("DropdownMenuItem");
export const DropdownMenuLabel = c("DropdownMenuLabel");
export const DropdownMenuSeparator = c("DropdownMenuSeparator");
export const DropdownMenuGroup = c("DropdownMenuGroup");
export const DropdownMenuCheckboxItem = c("DropdownMenuCheckboxItem");
export const DropdownMenuRadioGroup = c("DropdownMenuRadioGroup");
export const DropdownMenuRadioItem = c("DropdownMenuRadioItem");
export const Popover = c("Popover");
export const PopoverTrigger = c("PopoverTrigger");
export const PopoverContent = c("PopoverContent");
export const Calendar = c("Calendar");
export const Input = c("Input");
export const Textarea = c("Textarea");
export const Dialog = c("Dialog");
export const DialogContent = c("DialogContent");
export const DialogHeader = c("DialogHeader");
export const DialogFooter = c("DialogFooter");
export const DialogTitle = c("DialogTitle");
export const DialogDescription = c("DialogDescription");
export const Switch = c("Switch");
export const Card = c("Card");
export const Label = c("Label");
export const Separator = c("Separator");
export const Progress = c("Progress");
export const Select = c("Select");
export const SelectTrigger = c("SelectTrigger");
export const SelectValue = c("SelectValue");
export const SelectContent = c("SelectContent");
export const SelectItem = c("SelectItem");
export const Sheet = c("Sheet");
export const SheetTrigger = c("SheetTrigger");
export const SheetClose = c("SheetClose");
export const SheetContent = c("SheetContent");
export const SheetHeader = c("SheetHeader");
export const SheetFooter = c("SheetFooter");
export const SheetTitle = c("SheetTitle");
export const SheetDescription = c("SheetDescription");
export const Sidebar = c("Sidebar");
export const SidebarProvider = c("SidebarProvider");
export const SidebarHeader = c("SidebarHeader");
export const SidebarContent = c("SidebarContent");
export const SidebarFooter = c("SidebarFooter");
export const SidebarGroup = c("SidebarGroup");
export const SidebarMenu = c("SidebarMenu");
export const SidebarMenuItem = c("SidebarMenuItem");
export const SidebarMenuButton = c("SidebarMenuButton");
export const Table = c("Table");
export const TableHeader = c("TableHeader");
export const TableBody = c("TableBody");
export const TableRow = c("TableRow");
export const TableHead = c("TableHead");
export const TableCell = c("TableCell");
export const Tabs = c("Tabs");
export const TabsList = c("TabsList");
export const TabsTrigger = c("TabsTrigger");
export const Tooltip = c("Tooltip");
export const TooltipTrigger = c("TooltipTrigger");
export const TooltipContent = c("TooltipContent");
export const TooltipProvider = c("TooltipProvider");
export const Toaster = c("Toaster");

/** The lucide icons the bundle exposes (in the real app, import from lucide-react). */
export const Icons = U.Icons as Record<
  | "ArrowRight" | "Bug" | "Calendar" | "Camera" | "Check" | "ChevronDown" | "ChevronLeft" | "ChevronRight" | "ChevronsUpDown" | "Download" | "Eye" | "Filter" | "Info" | "ImageOff" | "Leaf" | "Map" | "MapPin" | "Minus"
  | "MoreHorizontal" | "Plus" | "Search" | "SquarePen" | "Trash2" | "TreePine" | "Upload" | "UserPlus" | "Users" | "X",
  Icon
>;
/** Sonner-style toast function from the bundle (rendered by <Toaster />). */
type ToastOptions = { description?: string; action?: { label: string; onClick: () => void } };
export const toast = U.toast as ((message: string, options?: ToastOptions) => void) & {
  success: (message: string, options?: ToastOptions) => void;
  warning: (message: string, options?: ToastOptions) => void;
};
