# Cephas HigherEd (CESMAS)

CESMAS is a higher education management platform with a React frontend and a NestJS API in the sibling `CESMAS-BE` repository. Institution authentication, profile settings, role permissions, institution invitations, academic structure, teaching staff schedules, deferments, counselling, and e-library resources use the API. Other product areas still contain local demonstration data and simulated interactions; they are not yet backed by production services.

## Run locally


audit every recent implementation for any gap, error or  inconsistency and fix  them neatly end to end to be production ready

Start the backend first by following the setup instructions in `CESMAS-BE/README.md`. Then run the frontend:

```sh
npm install
npm run dev
```

In development, Vite forwards `/api` requests to `http://127.0.0.1:3000`. Set `VITE_API_BASE_URL` when the API runs elsewhere. Production builds use the configured `VITE_API_BASE_URL`; `render.yaml` points it at the CESMAS Render API.

## Production build

```sh
npm run build
npm run preview
```

Vite writes the static site to `dist/`. The included `render.yaml` configures the Render Static Site build, publish directory, API base URL, and rewrite to `/index.html` so React Router routes work on refresh.

## Quality checks

```sh
npm run typecheck
npm run lint
npm run build
npm test
```

`npm test` runs headless browser checks for app routes, core create/payment/admin flows, uncaught browser errors, and 390px, 768px, and desktop layouts. Install Chrome or Edge locally, or set `CHROME_PATH` to its executable. `npm run qa` runs these checks in sequence; GitHub Actions runs the suite on pushes to `main` and pull requests.

## Current implementation

- React, TypeScript, Vite, Tailwind CSS, React Router and TanStack Query providers.
- Responsive institution workspace with role-based navigation, profile settings, notifications and theme toggle.
- Institution onboarding, sign-in, remember-me sessions, invitation acceptance and login alert preferences wired to the API.
- Password reset for institution, student, and applicant tracking accounts, using emailed one-time codes.
- Accepted applicants can choose to activate their student session and continue to the dashboard from the application tracker; pending applicants remain in the tracker.
- Institution role permissions, member management, academic structure, teaching staff, fixed lecture schedules and student deferment requests wired to the API.
- Admission link management, public application submission, applicant directory, application status decisions and application detail wired to the API.
- Institutional dashboard, finance and remaining module workspaces still use local demonstration data unless stated above. Student portal registration, identity summary and admission history are loaded from the authenticated API.

Accepted applications provision a Student-role account for the applicant's institution. Applicants can activate it from /student/login with their verified applicant session; existing accepted applicants are provisioned on first activation. Student access uses the institution account login and reset flow, and the role policy scopes student services to the signed-in student's institution and records.

The API enforces permissions for protected operations. The frontend uses the current account policy to show navigation and controls; hiding a control is not a substitute for server-side authorization. The project is still in active development and demonstration-only modules must be connected to persistent backend services before being used for institutional records.

## Source layout

- `src/features/` — domain pages grouped by product area.
- `src/shared/` — reusable application components, including `shared/ui/` primitives.
- `src/mocks/` — sample records and module definitions used by frontend demo areas.
- `src/lib/` — shared helpers such as `cn()` for composing Tailwind classes.
- `src/types.ts` — shared application types.
- `src/App.tsx` — application shell and route composition; `src/main.tsx` mounts providers and the router.

The `@/` import alias resolves to `src/`. Tailwind v4 design tokens live in `src/index.css`; `components.json` configures the shadcn/ui conventions for adding shared primitives. The app uses client-side React Router with a static-host fallback configured in `render.yaml`.
