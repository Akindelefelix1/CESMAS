# Cephas HigherEd (CESMAS)

Frontend-only foundation for a configurable higher education management platform. This phase uses local mock datasets and simulated interactions; no authentication, payment processing, or external data services are connected.


audit every recent implementation for any gap, error or  inconsistency and fix  them neatly end to end to be production ready

## Run locally

```sh
npm install
npm run dev
```

## Production build

```sh
npm run build
npm run preview
```

Vite writes the static site to `dist/`. The included `render.yaml` configures the Render Static Site build, publish directory, and rewrite to `/index.html` so React Router routes work on refresh.

## Quality checks

```sh
npm run typecheck
npm run lint
npm run build
npm test
```

`npm test` runs headless browser checks for every app route, core create/payment/admin flows, uncaught browser errors, and 390px, 768px, and desktop layouts. Install Chrome or Edge locally, or set `CHROME_PATH` to its executable. `npm run qa` runs all checks in sequence; GitHub Actions runs this suite on pushes to `main` and pull requests.

## Current implementation

- React, TypeScript, Vite, Tailwind CSS, React Router and TanStack Query providers.
- Responsive shell with institution workspace, navigation, profile menu, role preview, notifications and theme toggle.
- Institutional dashboard with enrolment chart, activity, attention queue and recent payments.
- Admissions queue with search, filtering and local decision status updates.
- Student directory with text search, status filter, local create flow and mock records.
- Finance overview and route-specific module workspaces for remaining navigation.
- Administration and analytics workspaces with user/role controls, settings, audit log, report generation and CSV export.

The role preview is a development aid and does not enforce access control. Data resets when the page reloads. Module workspaces marked as coming soon are intentionally present so navigation never leads to a dead route.

## Source layout

- `src/features/` — domain pages grouped by product area.
- `src/shared/` — reusable application components, including `shared/ui/` primitives.
- `src/mocks/` — sample records and module definitions used by the frontend demo.
- `src/lib/` — shared helpers such as `cn()` for composing Tailwind classes.
- `src/types.ts` — shared application types.
- `src/App.tsx` — application shell and route composition; `src/main.tsx` mounts providers and the router.

The `@/` import alias resolves to `src/`. Tailwind v4 design tokens live in `src/index.css`; `components.json` configures the shadcn/ui conventions for adding shared primitives. The app uses client-side React Router with a static-host fallback configured in `render.yaml`.
