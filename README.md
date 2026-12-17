# Renew web: Missions page

Next.js 16 (App Router) + Tailwind v4 version of the Mission admin page, built from the Figma frame "renew earth - Cleanup" with the RenewEarth design-system components.

```bash
npm install
npm run dev   # http://localhost:5179/missions
```

## Layout

- `app/missions/page.tsx`: the route.
- `components/missions/`: the page, split as `app-sidebar`, `page-header`, `missions-toolbar`, `mission-map`, `missions-table`. `data.ts` holds the placeholder data from the design.
- `components/ui/renew-earth.ts`: stand-in for `packages/ui`. It loads the design-system bundle (`vendor/renew-earth/`) and re-exports its components under the packages/ui names.
- `public/missions/`: the logo, the map image, parcel outlines and the icons exported from Figma.

## Moving into the real web app

1. Copy `components/missions/` and `public/missions/` across.
2. Change imports from `@/components/ui/renew-earth` to your packages/ui entry. Take `Icons.X` from `lucide-react`, and replace the `AssetIcon` lucide icons (Bell, Goal, Flag, Mountain, ListFilter, CalendarDays, FileSearch, BadgeCheck, Command, PanelLeft, LocateFixed, Expand, MapPin, Calendar) with their lucide-react equivalents.
3. Drop `mission-admin.tsx` (the `ssr: false` wrapper), and render `MissionAdminPage` from the route. The real components don't need `window`.
4. Delete `vendor/` and `components/ui/`.

`vendor/renew-earth/bundle.css` has its Google Fonts `@import` removed, because Next rejects one mid-file. Inter loads through `next/font` in `app/layout.tsx` instead.
