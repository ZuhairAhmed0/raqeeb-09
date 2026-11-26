# Frontend Plan: Patient Records and Chronic Follow-up

Completes `frontend/` (Next.js 16.4, React 19.3, Tailwind 4, App Router, `cacheComponents: true`) against the
finished backend. The API contract is [contracts/api.md](contracts/api.md). This plan replaces the frontend
tasks in [tasks.md](tasks.md) (T006 to T009, T031 to T035, T046 to T051, T062 to T065, T073 to T076, T081, T082,
T085, T086, T090, T092): those assumed `localStorage`, a `src/` folder and client pages, which the rules below
forbid.

## Rules

1. **Tokens live in httpOnly cookies.** The browser never sees the token. Login and register run as Server
   Actions that call the backend and set the cookies. Every backend call is made on the Next server (Server
   Actions and the `/api` Route Handler), which reads the cookie and adds `Authorization: Token <token>`.
2. **No client component at page level.** No `page.tsx` or `layout.tsx` has `"use client"`. A page is a thin
   Server Component: static chrome (title, back link, layout) plus one client `*View` component that loads the
   screen's data with SWR. Shells read no request data, so they prerender and navigate instantly.
3. **zod + react-hook-form.** Every form uses `useForm` with `zodResolver(schema)`. The Server Action parses the
   same schema again before calling the backend. Every backend response is parsed with a zod schema at runtime
   (`useApi(path, Schema)` for reads, `api(Schema, config)` in Server Actions), so a contract drift fails loudly
   in one place. Types come from `z.infer`; there is no hand-written `types.ts`.
4. **API URL in `.env`.** `frontend/.env` holds `API_URL=http://localhost:8000/api`. It is a server-only
   variable (no `NEXT_PUBLIC_` prefix) because only the Next server calls the backend.
5. **axios + SWR.** axios is the only HTTP client. Reads: client views call `useApi`, an SWR hook whose fetcher
   is a browser axios instance with base URL `/api`; the GET-only Route Handler `app/api/[...path]/route.ts`
   adds the token from the cookie and forwards to the backend with the server axios instance. Writes: Server
   Actions call the backend with the server axios instance, then the view calls SWR's `mutate` on the keys the
   write changed.

Also from the constitution: no comments, no docstrings, no emojis, no dead code, Arabic-only RTL UI, Latin digits
everywhere, the simplest thing that works.

## Current code style to keep

- Components are `export default function Name()` with a local `type Props`; shared ones in `components/`,
  area-only ones in `app/<area>/components/`.
- Styling is Tailwind with the theme tokens in `app/globals.css`: `primary-50/100/200`, `secondary`, `accent`,
  `bg`, `border`, `text-muted`, and the fonts `font-thmanyah-regular/medium/bold`.
- Recurring classes: card `border rounded-2xl p-2 bg-white border-slate-200`, hero `bg-primary-100 rounded-3xl
  p-3 text-white`, chip `flex items-center gap-1 text-xs px-2.5 py-1 bg-secondary/10 rounded-full text-secondary`,
  section label `text-xs font-thmanyah-bold`, card title `font-thmanyah-medium text-secondary`, lucide icons at
  15 to 20 px.
- `Button` / `ButtonLink` (variants `normal`, `primary`, `danger`, `dangerSoft`, `ghost`; `loading` prop),
  `Field` / `Input` / `Select` from `components/Form.tsx`, `Modal` for forms that open over a page
  (as `UploadDocument` does).
- Navigation items are constants in `lib/constants.ts`.
- Patient area: phone width (`max-w-sm`), sticky `Header` with back link, floating bottom `Nav`.
  Doctor area: sidebar plus top bar, desktop grid.

## Fixes to the existing code (do first)

| File | Problem | Fix |
| --- | --- | --- |
| `tsconfig.json` | stray `"app/(auth)/login"` in `include` | remove it |
| `lib/constants.ts` | patient links `علاجي`, `الفحوصات`, `حسابي` have `href: ""` (also duplicate React keys); doctor link `/doctor/requset-acces` | `/patient/medicines`, `/patient/checks`, `/patient/profile`; `/doctor/request-access`; add `{label: "حسابي", href: "/doctor/profile"}` |
| `lib/utils.ts`, `Sidebar.tsx` | two class mergers (`cn` package and `tailwind-merge`) | use `twMerge` from `tailwind-merge` everywhere, drop the `cn` package and `lib/utils.ts` |
| `components/ui/select.tsx`, `components.json` | unused shadcn select | delete; the native `Select` in `Form.tsx` works with `register` |
| `app/globals.css` | large commented-out block (constitution III) | delete it and the `shadcn/tailwind.css` import if nothing uses it after the select is gone |
| `app/layout.tsx` | title "No Name Yet" | `رقيب`, Arabic description |
| `app/patient/components/Header.tsx` | back link goes to `/` | take a `backHref` prop, default `/patient` |
| `app/(auth)/login/page.tsx` | register link `href=""` | `/register` |
| `app/patient/record/page.tsx`, `app/patient/page.tsx` | mock markup and unused imports | the markup moves into `RecordView` and `HomeView` with real data; the pages become shells |

## Setup

```bash
cd frontend
npm install zod react-hook-form @hookform/resolvers axios swr server-only
npm uninstall cn shadcn
```

`frontend/.env`:

```
API_URL=http://localhost:8000/api
```

`.gitignore` ignores `.env*`. Add `!.env.example` to it and commit `.env.example` with the same line so a fresh
clone knows the variable. Update the root `README.md` frontend block to `cp .env.example .env && npm run dev`.

`next.config.ts`: drop the template comment, keep the current flags, and add

```ts
experimental: {
  agentFeedback: true,
  serverActions: { bodySizeLimit: "6mb" },
},
```

because uploads (5 MB, contract) pass through a Server Action, whose default limit is 1 MB.

CORS needs no change: the browser calls only the Next server (pages, Server Actions, `/api`), except signed
`file_url` links, which are plain navigations.

## Architecture

### Request flow

```
login:  LoginForm --Server Action login()--> zod parse -> axios POST API_URL/auth/login/
        -> cookies().set("token", ..., {httpOnly}) and ("role", ...) -> redirect("/patient" | "/doctor")

page:   GET /patient --> proxy.ts (optimistic: no token -> /login, wrong role -> own area)
        -> page.tsx (static Server Component shell) -> <HomeView /> (client)

read:   HomeView useApi("patient/today/") --axios GET /api/patient/today/--> app/api/[...path]/route.ts
        -> token from cookie -> axios GET API_URL/patient/today/ -> same status and body back
        -> zod parse in the browser; 401 -> window.location.assign("/logout")

write:  ActionButton -> Server Action markDose(id, "taken") -> zod parse -> axios POST API_URL/...
        -> ActionResult back -> mutate("patient/today/")
```

Cookie options: `httpOnly: true`, `sameSite: "lax"`, `secure: process.env.NODE_ENV === "production"`,
`path: "/"`, `maxAge: 60 * 60 * 24 * 30`. Both `token` and `role` are httpOnly; `proxy.ts` reads them on the
server. The backend token never expires (research R3), so there is no refresh logic. Logout is a Server Action
that deletes both cookies and redirects to `/login`; `app/logout/route.ts` (`GET`) does the same for the 401
case, because the SWR fetcher can only navigate.

`proxy.ts` (Next 16 renamed `middleware` to `proxy`) is only an optimistic redirect; the backend still enforces
role and grant on every call (403).

### Cache Components consequences

- Page shells read no cookies, params or search params, so every page prerenders into a static shell: no
  `loading.tsx` and no `<Suspense>` needed. Loading states are the views' skeletons while SWR has no data.
- Dynamic routes read their id in the view with `useParams()` (`/doctor/patients/[patientId]`), not with
  `await params` in the shell, which would be request data.
- Register uses two routes, `/register` (patient) and `/register/doctor`, with `Link` tabs, instead of a
  `?role=` search param.
- No `new Date()` in render outside data: "today" on the patient home comes from `now` in `patient/today/`, and
  "is in the future" checks run in zod at submit time. Formatting backend strings with `new Date(value)` is fine.
- No `use cache` anywhere; medical data is always fetched fresh through SWR.

### Files

```
frontend/
  .env, .env.example
  proxy.ts
  lib/
    session.ts      server-only: getToken(), setSession(token, role), clearSession()
    api.ts          server-only: axios instance `backend`, api(schema, config), toActionResult(error)
    swr.ts          browser axios instance (baseURL "/api"), useApi(path, schema, options), SWR keys
    schemas.ts      zod schemas for every response object in the contract
    forms.ts        zod schemas for every form + ActionResult type + applyActionErrors()
    format.ts       Khartoum date/time formatters with Latin digits, toLatinDigits(), Arabic labels for enums
    constants.ts    nav links, tag suggestions, default units per check type
  components/
    Button.tsx, Form.tsx, Modal.tsx, Overlay.tsx     existing
    ActionButton.tsx    runs a Server Action, pending spinner, shows its error, optional confirm modal, mutates keys
    UnreadBadge.tsx     unread count from SWR, refreshInterval 60 s
    TagInput.tsx        chips + suggestions, used with react-hook-form Controller
    ErrorState.tsx      the error's Arabic detail and a retry button (calls the view's mutate)
    CardsSkeleton.tsx   pulse cards in the card style, shown while a view has no data
    EmptyState.tsx      icon + one Arabic line
    TimelineList.tsx    the record timeline grouped by date (patient record and doctor summary)
    ProfileCard.tsx     the profile block from patient/record (reused in doctor summary)
    NotificationList.tsx list; tapping an item marks it read and goes to its link (both roles)
  app/
    layout.tsx, page.tsx (landing), globals.css
    logout/route.ts
    api/[...path]/route.ts                 GET-only bridge for SWR: cookie token -> backend
    (auth)/actions.ts                      login, registerPatient, registerDoctor, logout
    (auth)/login/page.tsx + LoginForm.tsx
    (auth)/register/page.tsx + PatientRegisterForm.tsx
    (auth)/register/doctor/page.tsx + DoctorRegisterForm.tsx
    patient/actions.ts                     markDose, markCheckDone, uploadDocument, decideAccess, updateProfile, readNotification
    patient/layout.tsx
    patient/page.tsx, record/, medicines/, checks/, access/, access/log/, notifications/, profile/   shells
    patient/components/Header.tsx, Nav.tsx, UploadDocument.tsx, ProfileForm.tsx,
      HomeView.tsx, RecordView.tsx, MedicinesView.tsx, ChecksView.tsx, AccessView.tsx, AccessLogView.tsx, ProfileView.tsx
    doctor/actions.ts                      requestAccess, createPrescription, stopPrescription, addResult, scheduleCheck, uploadPatientDocument, updateProfile, readNotification
    doctor/layout.tsx
    doctor/page.tsx, patients/, patients/[patientId]/, request-access/, notifications/, profile/      shells
    doctor/components/Sidebar.tsx, DoctorName.tsx, RequestAccessForm.tsx, DoctorProfileForm.tsx,
      PrescriptionForm.tsx, ResultForm.tsx, CheckForm.tsx, StopPrescription.tsx,
      DashboardView.tsx, PatientsView.tsx, SummaryView.tsx, DoctorProfileView.tsx
```

Route paths must match the `link` values the backend writes into notifications: `/patient/access`,
`/patient/medicines`, `/patient/checks`, `/doctor/patients/{id}`.

A shell looks like this:

```tsx
import Header from "../components/Header";
import RecordView from "../components/RecordView";

export default function Record() {
  return (
    <>
      <Header title="سجلي الطبي" />
      <RecordView />
    </>
  );
}
```

### Server side: `lib/api.ts` and the bridge

```ts
import "server-only";
import axios, { AxiosRequestConfig, isAxiosError } from "axios";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getToken } from "./session";

export const backend = axios.create({ baseURL: process.env.API_URL });

backend.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (token) config.headers.Authorization = `Token ${token}`;
  return config;
});

export async function api<T extends z.ZodType>(schema: T, config: AxiosRequestConfig): Promise<z.infer<T>> {
  try {
    const response = await backend.request(config);
    return schema.parse(response.data);
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 401) redirect("/logout");
    throw error;
  }
}
```

Paths have no leading slash so axios appends them to `API_URL`. axios sends a plain object as JSON and a
`FormData` as multipart with its own boundary, so uploads need no extra code. `toActionResult(error)` turns an
`AxiosError` whose `response.status` is 400, 403 or 404 into `{ ok: false, fieldErrors, message }`: field keys of
`response.data` become `fieldErrors`, `detail` or `non_field_errors[0]` becomes `message`. Anything else is
rethrown.

`app/api/[...path]/route.ts`:

```ts
import { isAxiosError } from "axios";
import { backend } from "@/lib/api";

export async function GET(request: Request, ctx: RouteContext<"/api/[...path]">) {
  const { path } = await ctx.params;
  try {
    const response = await backend.get(`${path.join("/")}/`);
    return Response.json(response.data);
  } catch (error) {
    if (isAxiosError(error) && error.response) {
      return Response.json(error.response.data, { status: error.response.status });
    }
    throw error;
  }
}
```

GET only: every write goes through a Server Action, so the bridge cannot change anything. The backend checks
the token, role and grant on each call, so the bridge needs no allowlist.

### Client side: `lib/swr.ts`

```ts
import axios, { isAxiosError } from "axios";
import useSWR, { SWRConfiguration } from "swr";
import { z } from "zod";

const browser = axios.create({ baseURL: "/api" });

export function useApi<T extends z.ZodType>(path: string, schema: T, options: SWRConfiguration = {}) {
  return useSWR(path, async (url: string) => {
    try {
      const response = await browser.get(url);
      return schema.parse(response.data);
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 401) window.location.assign("/logout");
      throw error;
    }
  }, options);
}
```

Every view follows the same three states:

```tsx
const { data, error, mutate } = useApi("patient/records/", Timeline);
if (error) return <ErrorState error={error} retry={() => mutate()} />;
if (!data) return <CardsSkeleton />;
if (data.length === 0) return <EmptyState text="لا توجد سجلات بعد" />;
return <TimelineList items={data} />;
```

`ErrorState` shows `error.response.data.detail` when there is one (for example the doctor summary's 403
"no active grant") and a generic Arabic message otherwise.

SWR keys are the backend paths, so two components on the same key share one request (the home view and the
patient bell badge both read `patient/today/`; `DoctorName` and `SummaryView` both read `me/profile/`).

| View | Keys | Options |
| --- | --- | --- |
| `HomeView` (patient home) and patient `UnreadBadge` | `patient/today/`, plus `me/profile/` for the name in the hero | `patient/today/`: `refreshInterval: 60000` (FR-050: on open and every 60 s) |
| `RecordView` | `me/profile/`, `patient/records/` | defaults |
| `MedicinesView` | `patient/prescriptions/` | defaults |
| `ChecksView` | `patient/checks/` | defaults |
| `AccessView` | `patient/access/` | defaults |
| `AccessLogView` | `patient/access-log/` | defaults |
| `NotificationList` (both roles), doctor `UnreadBadge` | `notifications/` | badge: `refreshInterval: 60000` |
| `ProfileView`, `DoctorProfileView`, `DoctorName` | `me/profile/` | defaults |
| `DashboardView` | `doctor/patients/`, `notifications/` | defaults |
| `PatientsView` | `doctor/patients/` | defaults |
| `SummaryView` | `doctor/patients/{id}/summary/`, `me/profile/` | `revalidateOnFocus: false`, `revalidateOnReconnect: false`, because every summary fetch writes a "viewed" access log entry the patient sees |

"defaults" means SWR's own: fetch on mount, revalidate on focus and reconnect, dedupe within 2 s.

Keys each write revalidates (the view calls `mutate` for each after `ok: true`):

| Server Action | Mutates |
| --- | --- |
| `markDose` | `patient/today/` |
| `markCheckDone` | `patient/checks/`, `patient/today/` |
| `uploadDocument` (patient) | `patient/records/` |
| `decideAccess` (approve, reject, revoke) | `patient/access/` |
| `updateProfile` (both) | `me/profile/` |
| `readNotification` (both) | `notifications/`, and `patient/today/` for a patient (unread count) |
| `createPrescription`, `stopPrescription`, `addResult`, `scheduleCheck`, `uploadPatientDocument` | `doctor/patients/{id}/summary/` |
| `requestAccess` | none (the reply never says whether a request was made) |

`lib/schemas.ts` covers DoctorBrief, PatientProfile, DoctorProfile, AccessRequest, Prescription, Dose,
CheckResult, Document, ScheduledCheck, TimelineItem (`z.discriminatedUnion("kind", ...)` over the three objects
extended with `kind`), Notification, and the wrappers (`Today`, `AccessLists`, `AccessLogEntry`,
`DoctorPatientRow`, `DoctorSummary`, `MeProfile` as a discriminated union on `role`, `AuthResponse`,
`NotificationFeed`, `CheckDoneResponse`, `AccessRequestReply`). Use `z.iso.date()`, `z.iso.datetime({ offset: true })`,
`z.enum([...])` for every enum in the contract, `.nullable()` where the contract shows `null`
(`percent_taken`, `value_secondary`, `corrects`, `linked_result`, `decided_at`, ...).

### Form pattern

One schema per form in `lib/forms.ts`, used twice:

```tsx
"use client";
export default function RequestAccessForm() {
  const form = useForm<z.input<typeof RequestAccessSchema>, unknown, z.output<typeof RequestAccessSchema>>({
    resolver: zodResolver(RequestAccessSchema),
    defaultValues: { identifier: "", days: 30 },
  });
  async function onSubmit(values: z.output<typeof RequestAccessSchema>) {
    const result = await requestAccess(values);
    applyActionErrors(result, form.setError);
  }
  ...
  <Field label="الرقم الوطني أو رقم الهاتف" error={form.formState.errors.identifier?.message}>
    <Input inputMode="numeric" {...form.register("identifier")} />
  </Field>
  <Button type="submit" variant="primary" loading={form.formState.isSubmitting}>إرسال الطلب</Button>
```

```ts
"use server";
export async function requestAccess(input: unknown): Promise<ActionResult> {
  const parsed = RequestAccessSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: z.flattenError(parsed.error).fieldErrors };
  try {
    const reply = await api(AccessRequestReply, { method: "POST", url: "doctor/access-requests/", data: parsed.data });
    return { ok: true, message: reply.detail };
  } catch (error) {
    return toActionResult(error);
  }
}
```

- `applyActionErrors(result, setError)` puts each backend field error under its field and `message` under
  `root`; the form shows `errors.root?.message` above the submit button. It is shared because about twelve
  forms use it.
- After `ok: true` the form closes its modal (when it has one), resets, and calls `mutate` on the keys in the
  table above.
- Edit forms (profiles) render only once the view has data, with `defaultValues` from it.
- Zod messages are Arabic, written in the schemas.
- Numeric fields use `z.coerce.number()` so the same schema parses the browser's strings and the action's
  numbers. Native `type="date"` / `type="time"` inputs give `YYYY-MM-DD` / `HH:MM`, which match the contract.
- Arabic-Indic and Persian digits (contract conventions): `Input` in `components/Form.tsx` rewrites
  `e.target.value = toLatinDigits(e.target.value)` before calling the passed `onChange`, so every form gets Latin
  digits with no per-field code. Number fields are `type="text" inputMode="numeric"` (a `type="number"` input
  rejects Arabic digits).
- `Input` and `Select` already take `ComponentPropsWithRef`, so `{...register("x")}` works as is (React 19 ref as
  a prop).
- Uploads: the client builds a `FormData` (`file`, `title`, `document_type`, `document_date`, optional
  `linked_result`) and passes it to the action; the schema checks `z.instanceof(File)`, type JPG/PNG/PDF and
  size at most 5 MB on both sides; the action forwards the same `FormData` to the backend.

### Buttons that only call an action

Dose taken/missed, approve/reject/revoke, check done: no form fields, so no react-hook-form.
`ActionButton` takes `action={() => markDose(dose.id, "taken")}` and `keys={["patient/today/"]}`, shows
`loading` while it runs, shows the returned `message` (for example the dose window error) under the button, and
mutates `keys` on success. With `confirm="..."` it opens a `Modal` first (revoke).

Notifications: tapping an item calls `readNotification(id)`, mutates the keys, then `router.push(link)`.

### Client and server components

- Server Components: the root layout, the landing page, every `page.tsx` shell and both area layouts.
- Client entry points (`"use client"`): every `*View`, every form, `ActionButton`, `UnreadBadge`, `TagInput`,
  `DoctorName`, `Nav`, `Sidebar`, `Modal`.
- Presentational components with no hooks (`TimelineList`, `ProfileCard`, `EmptyState`, `CardsSkeleton`,
  `ErrorState`, `Header`) have no directive; they run on the client when a view imports them.

## Screens

| Route | View and keys | Content |
| --- | --- | --- |
| `/` | none | landing: name, one-line pitch, `ButtonLink` to login and register; `proxy.ts` sends a logged-in user to their area |
| `/login` | `LoginForm` | existing card; one field "رقم الهاتف أو الرقم الوطني" sent as `identifier`, password; `non_field_errors` as the root error |
| `/register`, `/register/doctor` | `PatientRegisterForm`, `DoctorRegisterForm` | `Link` tabs between the two; patient: phone, password, full name, national ID, date of birth, sex, blood group (with `غير معروف`), weight, height, allergies, chronic conditions (tags with suggestions), city optional; doctor: phone, password, full name, specialty, hospital |
| `/patient` | `HomeView`: `patient/today/` every 60 s, `me/profile/` | existing design wired: hero with name (from `me/profile/`), date from `now`, count of today's doses and checks due, bell to `/patient/notifications` with `UnreadBadge`; "مستحق الآن" = `due_now` with taken/missed `ActionButton`s; "تنبيهات المتابعة" = `running_out` (days left) and `checks_due` (overdue in red, "متأخر N أيام"); "بقية اليوم" = `today_doses` with status chip |
| `/patient/record` | `RecordView`: `me/profile/`, `patient/records/` | existing design wired: `ProfileCard`, `TimelineList` grouped by Khartoum date, each card by `kind` with author name and role ("طبيب"/"مريض"); result value and unit (BP as `150/95`); prescription medicine and strength; document title, "رفع غير موثق" chip, `file_url` link opening in a new tab; corrections show "تصحيح لنتيجة سابقة"; `UploadDocument` in the header |
| `/patient/medicines` | `MedicinesView`: `patient/prescriptions/` | active then stopped; per card medicine, strength, units, times, dates, instructions, doctor, percentage taken (or "لا جرعات بعد" when `null`), remaining quantity, days left, running-out warning; stopped ones with reason and date |
| `/patient/checks` | `ChecksView`: `patient/checks/` | upcoming checks soonest first, overdue marked "متأخر", doctor name, repeat interval; "تم" `ActionButton`; the mutate shows the next check |
| `/patient/access` | `AccessView`: `patient/access/` | pending (doctor name, specialty, hospital, "غير موثق" chip, requested days, approve/reject), active (expiry, revoke with confirm), past (status chip); link to the log |
| `/patient/access/log` | `AccessLogView`: `patient/access-log/` | doctor, action in Arabic, date and time |
| `/patient/notifications` | `NotificationList`: `notifications/` | unread items highlighted |
| `/patient/profile` | `ProfileView`: `me/profile/` | phone read-only, `ProfileForm` (PATCH), links to access and log, logout button |
| `/doctor` | `DashboardView`: `doctor/patients/`, `notifications/` | count of active patients, the three grants that expire soonest, latest notifications, button to request access |
| `/doctor/patients` | `PatientsView`: `doctor/patients/` | table: name, age, sex, access expiry, link to the summary |
| `/doctor/patients/[patientId]` | `SummaryView`: `doctor/patients/{id}/summary/`, `me/profile/` | `ProfileCard` with allergies and chronic conditions first, access expiry; active prescriptions with percentage taken in large type, days left, running-out warning, `StopPrescription` (author only, `prescription.doctor.id === me.profile.id`); recent results; upcoming checks; `TimelineList`; action bar: `PrescriptionForm`, `ResultForm`, `CheckForm`, `UploadDocument` with linked-result select; a `403` shows its `detail` and a link back to `/doctor/patients` |
| `/doctor/request-access` | `RequestAccessForm` | identifier and days (1 to 90, default 30); after `202` show `detail` exactly and reset the form |
| `/doctor/notifications` | `NotificationList`: `notifications/` | same as the patient's |
| `/doctor/profile` | `DoctorProfileView`: `me/profile/` | `DoctorProfileForm` for name, specialty, hospital; "غير موثق" chip; logout |

Doctor forms (from the contract):

- **Prescription**: medicine name, strength, units per dose, 1 to 6 times of day (`useFieldArray`, no
  duplicates), start and end date (end not before start, span at most 90 days), total quantity, instructions.
- **Result**: check type select; blood pressure shows systolic and diastolic and fixes the unit to `mmHg`; other
  types fill a default unit from `lib/constants.ts` (`mg/dL`, `%`, `kg`) that stays editable; measured date and
  time (not in the future), notes, optional "corrects" select listing the summary's results. `measured_at` is
  sent as `YYYY-MM-DDTHH:MM:00+02:00` (Khartoum).
- **Check**: type, due date (today or later), once / repeat every N days.
- **Stop prescription**: reason, required.

Layouts:

- `patient/layout.tsx`: unchanged shell plus `Nav`.
- `doctor/layout.tsx`: unchanged grid; the header shows `DoctorName` (SWR `me/profile/`) in place of the
  hard-coded "خالد عبدالرحمن"; the sidebar gets a notifications link with `UnreadBadge` on `notifications/`.

Shared formatting (`lib/format.ts`): `Intl.DateTimeFormat("ar-SD-u-nu-latn", { timeZone: "Africa/Khartoum" })`
for dates, times and weekday ("الخميس, 26 نوفمبر"), plus label maps for `check_type`, `document_type`,
`blood_group`, `sex`, access `status`, dose `status`, access log `action`, `author_role`.

## Build order (vertical slices, always demoable)

Each phase ends with a check in the browser against `seed_demo` data. Times are rough, for one person.

**Phase 0, foundation (about 3 h of work, 1.5 h with two people)**

Phase 0 holds everything more than one later phase needs, so that Phases 1 to 7 can run in parallel (see
[Parallel work](#parallel-work)). It splits in two parts that run side by side once the setup is done:

0. Setup (`npm install`, `.env`, `next.config.ts`), done first because both parts need the packages.
1. **0a, server and auth**: `lib/session.ts`, `lib/api.ts`, `proxy.ts`, `app/logout/route.ts`,
   `app/api/[...path]/route.ts`, `lib/swr.ts` (`useApi`), the `login` Server Action and `LoginForm`.
2. **0b, shared code**: the fixes table above (except the login page's register link, which 0a fixes while
   building `LoginForm`); `lib/schemas.ts` with every response object; `lib/forms.ts` with
   every form schema of every phase, `ActionResult` and `applyActionErrors`; `lib/format.ts`; digit conversion in
   `Input`; `lib/constants.ts` with the tag suggestions and default units; `ErrorState`, `CardsSkeleton`,
   `EmptyState`, `ActionButton`; `ProfileCard` and `TimelineList` built from the existing record markup, typed
   by the schemas.

0a writes `LoginSchema` into `lib/forms.ts` first; 0b adds the rest around it.

Check: `npm run build` passes; log in as Khadija and land on `/patient`; DevTools shows the `token` cookie as
HttpOnly and `document.cookie` does not contain it; `/api/me/profile/` returns her profile; after `/logout`
it returns 401.

**Phase 1, accounts (US1, about 1.5 h)**
1. Both register pages and forms, `TagInput`.
2. Logout action; `ProfileView` and `ProfileForm`; `DoctorProfileView` and `DoctorProfileForm`; `DoctorName`
   in the doctor layout.
Check: register a new patient, land on `/patient`; log out; log in with the national ID.

**Phase 2, record (US1, about 0.5 h)**
1. `RecordView` in `/patient/record` with `ProfileCard` and `TimelineList` from Phase 0.
Check: Khadija's record shows real entries newest first with authors.

**Phase 3, access (US2, about 2.5 h)**
1. `RequestAccessForm`.
2. `AccessView` with approve/reject/revoke, `AccessLogView`.
3. `PatientsView` and `SummaryView` (read-only parts), the 403 state.
Check: Dr. Osman requests Amna, Amna approves, Osman opens her summary, Amna sees "viewed" in the log, Amna
revokes, Osman's next open shows the refusal.

**Phase 4, prescriptions and doses (US3, about 2.5 h)**
1. `HomeView` (60 s) with taken/missed `ActionButton`s.
2. `MedicinesView`.
3. `PrescriptionForm` and `StopPrescription` on the summary.
Check: Khadija's amlodipine shows 71% and "ينفد خلال 3 أيام" on the doctor summary (SC-004); a new metformin
prescription appears in "مستحق الآن" when within the window and marking it taken updates the list at once.

**Phase 5, checks and results (US4, about 1.5 h)**
1. `ResultForm` (BP two values), `CheckForm`.
2. `ChecksView` with done.
Check: BP without diastolic is stopped by the client schema; a repeating HbA1c marked done shows the next one
90 days later.

**Phase 6, documents (US5, about 1 h)**
1. Wire `UploadDocument` for the patient; reuse it on the summary with the linked-result select.
Check: a JPG appears in the timeline as "رفع غير موثق" and opens; a 6 MB file is refused before upload.

**Phase 7, notifications and dashboard (US6, about 1 h)**
1. `NotificationList`, both notification pages, both `UnreadBadge`s.
2. `DashboardView`.
Check: a new access request raises Amna's badge within 60 s; opening it marks it read and goes to
`/patient/access`.

**Phase 8, polish (about 1 h)**
1. Empty states on every list, skeletons that match each view's cards.
2. Slop pass (constitution III): no comments, no unused imports, no mock arrays left (`[0, 1].map` placeholders
   in the current pages), Arabic-only text, Latin digits.
3. `npm run lint` and `npm run build` pass; run the full demo story from quickstart.md in about 3 minutes
   (SC-001) at phone width for the patient and desktop width for the doctor.

## Parallel work

Phase 0 is first and Phase 8 is last. Between them, Phases 1 to 7 can run in parallel. The seed data is what
makes this work: Khadija already has a grant to Dr. Osman and two weeks of doses, so the doctor screens can be
tested before the access flow exists, and the patient home before the prescription form exists. Amna has no
grant and is kept for the live access flow.

### Dependencies

| Phase | Needs | Can run alongside |
| --- | --- | --- |
| 0 Foundation | nothing | none; its own parts 0a and 0b run side by side after the setup |
| 1 Accounts | 0 | 2 to 7 |
| 2 Record | 0 | 1, 3 to 7 |
| 3 Access | 0 | 1, 2, 4 to 7 |
| 4 Prescriptions | patient part (`HomeView`, `MedicinesView`): 0. Doctor part (`PrescriptionForm`, `StopPrescription`): `SummaryView` from 3 | 1, 2, 5, 6, 7 |
| 5 Checks | patient part (`ChecksView`): 0. Doctor part (`ResultForm`, `CheckForm`): `SummaryView` from 3 | 1, 2, 4, 6, 7 |
| 6 Documents | patient part (`UploadDocument`): 0. Doctor part (the same component with a `results` prop for the linked-result select): the patient part and `SummaryView` | 1 to 5, 7 |
| 7 Notifications | `NotificationList` and the dashboard: 0. Patient notifications page: `NotificationList` | 1 to 6 |
| 8 Polish | all | none |

The only real blocker inside 1 to 7 is `SummaryView` (Phase 3), which the doctor parts of 4, 5 and 6 add forms
to. Phases 4, 5 and 6 do not depend on each other: different endpoints, different form files.

### Two lanes

Split by role, not by phase. Each lane then owns its own actions file and screens, and `SummaryView` belongs to
Lane B alone.

| Order | Lane A (patient) | Lane B (doctor) |
| --- | --- | --- |
| 1 | Setup, then 0a (server and auth) | 0b (shared code), once the setup is done |
| 2 | Phase 1 patient part: `PatientRegisterForm`, `TagInput`, `ProfileView`, `ProfileForm`, logout | Phase 1 doctor part: `DoctorRegisterForm`, `DoctorProfileView`, `DoctorProfileForm`, `DoctorName` |
| 3 | Phase 2 and Phase 6 patient part: `RecordView`, `UploadDocument` in its header | Phase 3 doctor part: `RequestAccessForm`, `PatientsView` |
| 4 | Phase 3 patient part: `AccessView`, `AccessLogView` | Phase 3: `SummaryView` (read-only parts, 403 state) |
| 5 | Phase 4 patient part: `HomeView`, `MedicinesView` | Phase 4 doctor part: `PrescriptionForm`, `StopPrescription` |
| 6 | Phase 5 patient part: `ChecksView` | Phase 5 doctor part: `ResultForm`, `CheckForm` |
| 7 | Phase 7 patient part: patient `UnreadBadge`, `/patient/notifications` (uses Lane B's `NotificationList`) | Phase 6 doctor part: `UploadDocument` on the summary with `results` (Lane A built it at step 3) |
| 8 | | Phase 7 doctor part: `NotificationList`, `DashboardView`, doctor `UnreadBadge`, `/doctor/notifications` |
| 9 | Phase 8 together: one lane per area for empty states and skeletons, then the slop pass and the demo run | |

Rough load after Phase 0: about 5.5 h per lane, so about 8 h of wall time in total (Phase 0 1.5 h, lanes 5.5 h,
Phase 8 1 h) against 14.5 h done in order.

### Files both lanes touch

| File | Rule |
| --- | --- |
| `lib/schemas.ts`, `lib/forms.ts` | complete after 0b; a later change is told to the other lane, as with a contract change |
| `lib/constants.ts` | complete after 0b (nav links, tag suggestions, default units) |
| `patient/actions.ts`, `(auth)/actions.ts` | Lane A only (0a writes `login`, the rest come in Lane A's steps) |
| `doctor/actions.ts`, `SummaryView.tsx` | Lane B only |
| `UploadDocument.tsx` | Lane A builds it; Lane B only adds the optional `results` prop and the select |
| `NotificationList.tsx` | Lane B builds it; Lane A only uses it |
| `components/*` from 0b | either lane may fix a bug in one; a change to its props is told to the other lane |

## Risks

| Risk | Handling |
| --- | --- |
| Next 16 APIs differ from older habits | read `node_modules/next/dist/docs/` (AGENTS.md) for `proxy`, `cookies`, Route Handlers and Cache Components before each new API; `02-guides/forms.md` and `03-api-reference/03-file-conventions/route.md` are the main ones |
| A shell reads request data and fails the build | shells stay static; ids come from `useParams()` in the view |
| Doctor summary refetches write extra "viewed" log entries | `revalidateOnFocus: false`, `revalidateOnReconnect: false` on that key; only the doctor's own writes mutate it |
| Stale list after a write | every action has its keys in the mutate table; `ActionButton` and the forms take the keys as a prop |
| Route Handler bridge used for writes | it exports `GET` only; writes are Server Actions |
| Upload over the Server Action limit | `serverActions.bodySizeLimit: "6mb"` plus the client 5 MB check |
| Contract drift | zod parse error points at the exact field; tell the backend side before changing either (constitution IV) |
| Time running short | cut in this order: doctor dashboard (point `/doctor` at the patient list), access log page, notifications pages (keep badges), document linked-result select, repeating checks UI |
