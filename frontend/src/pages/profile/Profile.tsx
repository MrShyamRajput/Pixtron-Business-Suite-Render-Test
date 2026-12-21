import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface EditableFields {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  designation: string;
  department: string;
  location: string;
  bio: string;
}

export interface ProfileUser extends EditableFields {
  photoUrl?: string;
  employeeId: string;
  role: string;
  manager: string;
  joinedOn: string;
}

export interface SessionItem {
  id: string;
  device: string;
  place: string;
  current?: boolean;
}

export interface ActivityItem {
  id: string;
  text: string;
  when: string;
}

type Maybe<T> = T | Promise<T>;
type ThemeChoice = "light" | "dark" | "auto";

export interface ProfilePageProps {
  user: ProfileUser;
  organization?: string;
  sessions?: SessionItem[];
  activity?: ActivityItem[];
  twoFactorEnabled?: boolean;
  departments?: string[];
  /** Throw an Error to show its message to the user. */
  onSave?: (fields: EditableFields) => Maybe<void>;
  /** Return the uploaded photo URL, or nothing to keep the local preview. */
  onPhotoSelect?: (file: File) => Maybe<string | void>;
  onChangePassword?: (current: string, next: string) => Maybe<void>;
  onToggleTwoFactor?: (enabled: boolean) => Maybe<void>;
  onRevokeSession?: (id: string) => Maybe<void>;
  onRevokeOtherSessions?: () => Maybe<void>;
  onPreferenceChange?: (key: string, value: string | boolean) => void;
  className?: string;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const cleanPhone = (v: string) =>
  v.replace(/[\s+-]/g, "").replace(/^91(?=\d{10}$)/, "");

function validate(f: EditableFields): Partial<Record<keyof EditableFields, string>> {
  const e: Partial<Record<keyof EditableFields, string>> = {};
  if (!f.firstName.trim()) e.firstName = "Enter your first name.";
  if (!f.lastName.trim()) e.lastName = "Enter your last name.";
  if (!EMAIL_RE.test(f.email.trim())) e.email = "Enter a valid email like name@company.com.";
  const p = cleanPhone(f.phone.trim());
  if (p && !/^[6-9]\d{9}$/.test(p)) e.phone = "Enter a 10-digit Indian mobile number.";
  return e;
}

function passwordScore(p: string): number {
  return [
    p.length >= 8,
    /[a-z]/.test(p) && /[A-Z]/.test(p),
    /\d/.test(p),
    /[^A-Za-z0-9]/.test(p),
  ].filter(Boolean).length;
}

const STRENGTH_LABEL = ["Weak", "Fair", "Good", "Strong"];
const STRENGTH_COLOR = ["bg-red-500", "bg-orange-500", "bg-yellow-500", "bg-emerald-600"];

function applyTheme(t: ThemeChoice) {
  const root = document.documentElement;
  const dark = t === "dark" || (t === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("dark", dark);
}

const FIELD_KEYS: (keyof EditableFields)[] = [
  "firstName", "lastName", "email", "phone", "designation", "department", "location", "bio",
];

/* ------------------------------------------------------------------ */
/* Small UI pieces                                                     */
/* ------------------------------------------------------------------ */

const inputCls =
  "w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-800 " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 " +
  "dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 " +
  "disabled:resize-none disabled:appearance-none disabled:border-transparent disabled:bg-transparent disabled:px-0 " +
  "disabled:opacity-100 disabled:text-slate-800 dark:disabled:text-slate-100 aria-[invalid=true]:border-red-500";

const cardCls = "rounded-[14px] border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900";
const btnCls = "rounded-lg px-[18px] py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500";
const primaryBtn = `${btnCls} bg-sky-800 text-white hover:bg-sky-900 dark:bg-sky-600 dark:hover:bg-sky-500`;
const orangeBtn = `${btnCls} bg-orange-600 text-white hover:bg-orange-700`;
const ghostBtn = `${btnCls} border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800`;

function Field({
  id, label, error, className = "", children,
}: { id: string; label: string; error?: string; className?: string; children: ReactNode }) {
  return (
    <div className={`grid gap-1 ${className}`}>
      <label htmlFor={id} className="text-[12.5px] text-slate-500 dark:text-slate-400">{label}</label>
      {children}
      {error && <span id={`${id}-err`} className="text-xs text-red-500">{error}</span>}
    </div>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-[42px] shrink-0 rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 ${
        checked ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-600"
      }`}
    >
      <span className={`absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-white transition-transform ${checked ? "translate-x-[18px]" : ""}`} />
    </button>
  );
}

function Row({ title, hint, children }: { title: ReactNode; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3.5 border-b border-slate-200 py-3 last:border-0 dark:border-slate-800">
      <div className="flex-1">
        <div className="font-medium">{title}</div>
        {hint && <div className="text-[12.5px] text-slate-500 dark:text-slate-400">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

const TABS = ["Personal info", "Security", "Preferences", "Activity"] as const;

export default function ProfilePage({
  user,
  organization = "Pixtron Systems",
  sessions: initialSessions = [],
  activity = [],
  twoFactorEnabled = true,
  departments = ["Sales", "Marketing", "Finance", "HR", "Operations", "Support"],
  onSave,
  onPhotoSelect,
  onChangePassword,
  onToggleTwoFactor,
  onRevokeSession,
  onRevokeOtherSessions,
  onPreferenceChange,
  className = "",
}: ProfilePageProps) {
  const [tab, setTab] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // profile
  const [saved, setSaved] = useState<EditableFields>(() => pick(user));
  const [draft, setDraft] = useState<EditableFields>(() => pick(user));
  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof EditableFields, string>>>({});
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<string | undefined>(user.photoUrl);
  const [bannerUrl, setBannerUrl] = useState<string | undefined>(undefined);
  const blobRef = useRef<string | null>(null);
  const bannerBlobRef = useRef<string | null>(null);

  // security
  const [pw, setPw] = useState({ cur: "", next: "", confirm: "" });
  const [pwErr, setPwErr] = useState<{ cur?: string; next?: string; confirm?: string }>({});
  const [tfa, setTfa] = useState(twoFactorEnabled);
  const [sessions, setSessions] = useState(initialSessions);

  // preferences
  const [theme, setTheme] = useState<ThemeChoice>("auto");
  const [notif, setNotif] = useState<Record<string, boolean>>({
    "Email alerts": true, "Push notifications": true, "Follow-up reminders": true, "Weekly summary": false,
  });

  // toast
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const say = (m: string) => {
    setToast(m);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  useEffect(() => () => {
    clearTimeout(toastTimer.current);
    if (blobRef.current) URL.revokeObjectURL(blobRef.current);
    if (bannerBlobRef.current) URL.revokeObjectURL(bannerBlobRef.current);
  }, []);

  const dirty = useMemo(() => FIELD_KEYS.some((k) => draft[k] !== saved[k]), [draft, saved]);
  const initials = ((saved.firstName[0] ?? "") + (saved.lastName[0] ?? "")).toUpperCase();
  const completeness = Math.round(
    ((FIELD_KEYS.filter((k) => saved[k].trim()).length + (photo ? 1 : 0)) / 9) * 100
  );

  async function run(fn: () => Maybe<void | string>, fail: string) {
    try {
      return { ok: true as const, value: await fn() };
    } catch (e) {
      say(e instanceof Error && e.message ? e.message : fail);
      return { ok: false as const, value: undefined };
    }
  }

  /* ---- profile actions ---- */
  const startEdit = () => {
    setEditing(true);
    setTimeout(() => document.getElementById("f-firstName")?.focus(), 0);
  };
  const cancelEdit = () => {
    setDraft(saved);
    setErrors({});
    setEditing(false);
  };
  const save = async () => {
    const e = validate(draft);
    setErrors(e);
    const first = FIELD_KEYS.find((k) => e[k]);
    if (first) {
      document.getElementById(`f-${first}`)?.focus();
      return;
    }
    const trimmed = Object.fromEntries(FIELD_KEYS.map((k) => [k, draft[k].trim()])) as unknown as EditableFields;
    setBusy(true);
    const r = onSave ? await run(() => onSave(trimmed), "Couldn't save your profile. Try again.") : { ok: true };
    setBusy(false);
    if (!r.ok) return;
    setSaved(trimmed);
    setDraft(trimmed);
    setEditing(false);
    say("Profile updated");
  };

  const pickPhoto = async (ev: ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0];
    ev.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) return say("Choose an image file.");
    if (f.size > 2 * 1024 * 1024) return say("Photo must be under 2 MB.");
    if (blobRef.current) URL.revokeObjectURL(blobRef.current);
    blobRef.current = URL.createObjectURL(f);
    const preview = blobRef.current;
    setPhoto(preview);
    if (onPhotoSelect) {
      const r = await run(() => onPhotoSelect(f), "Couldn't upload the photo. Try again.");
      if (!r.ok) return setPhoto(user.photoUrl);
      if (typeof r.value === "string") setPhoto(r.value);
    }
    say("Photo updated");
  };

  const pickBanner = (ev: ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0];
    ev.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) return say("Choose an image file.");
    if (f.size > 4 * 1024 * 1024) return say("Banner must be under 4 MB.");
    if (bannerBlobRef.current) URL.revokeObjectURL(bannerBlobRef.current);
    bannerBlobRef.current = URL.createObjectURL(f);
    setBannerUrl(bannerBlobRef.current);
    say("Banner updated");
  };

  /* ---- security actions ---- */
  const updatePassword = async () => {
    const e: typeof pwErr = {};
    if (!pw.cur) e.cur = "Enter your current password.";
    if (passwordScore(pw.next) < 4) e.next = "Password needs 8+ characters, upper and lower case, a number and a symbol.";
    if (!pw.confirm || pw.confirm !== pw.next) e.confirm = "Passwords don't match.";
    setPwErr(e);
    const first = (["cur", "next", "confirm"] as const).find((k) => e[k]);
    if (first) return document.getElementById(`pw-${first}`)?.focus();
    setBusy(true);
    const r = onChangePassword
      ? await run(() => onChangePassword(pw.cur, pw.next), "Couldn't update your password. Check the current password.")
      : { ok: true };
    setBusy(false);
    if (!r.ok) return;
    setPw({ cur: "", next: "", confirm: "" });
    say("Password updated");
  };

  const toggleTfa = async (on: boolean) => {
    setTfa(on);
    if (onToggleTwoFactor) {
      const r = await run(() => onToggleTwoFactor(on), "Couldn't change two-factor setting.");
      if (!r.ok) return setTfa(!on);
    }
    say(`Two-factor ${on ? "turned on" : "turned off"}`);
  };

  const revoke = async (id: string) => {
    if (onRevokeSession) {
      const r = await run(() => onRevokeSession(id), "Couldn't sign out that device.");
      if (!r.ok) return;
    }
    setSessions((s) => s.filter((x) => x.id !== id));
    say("Device signed out");
  };
  const revokeOthers = async () => {
    if (onRevokeOtherSessions) {
      const r = await run(() => onRevokeOtherSessions(), "Couldn't sign out other devices.");
      if (!r.ok) return;
    }
    setSessions((s) => s.filter((x) => x.current));
    say("Signed out of all other devices");
  };

  /* ---- prefs ---- */
  const chooseTheme = (t: ThemeChoice) => {
    setTheme(t);
    applyTheme(t);
    onPreferenceChange?.("theme", t);
    say(`Theme: ${t[0].toUpperCase()}${t.slice(1)}`);
  };
  const pref = (key: string, value: string | boolean) => {
    onPreferenceChange?.(key, value);
    say(typeof value === "boolean" ? `${key} ${value ? "on" : "off"}` : `${key} saved`);
  };

  const onTabKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = (tab + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length;
    setTab(n);
    tabRefs.current[n]?.focus();
  };

  const bind = (k: keyof EditableFields) => ({
    id: `f-${k}`,
    value: draft[k],
    disabled: !editing,
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `f-${k}-err` : undefined,
    className: inputCls,
    onChange: (ev: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      setDraft((d) => ({ ...d, [k]: ev.target.value }));
      setErrors((er) => ({ ...er, [k]: undefined }));
    },
  });

  const strength = pw.next ? Math.max(passwordScore(pw.next), 1) : 0;
  const panel = "mt-4 p-5 sm:p-6";

  return (
    <div className={`mx-auto max-w-[980px] text-sm text-slate-800 dark:text-slate-100 ${className}`}>
      {/* Hero */}
      <section className={`${cardCls} overflow-hidden`}>
        <div
          className="relative h-24 bg-[radial-gradient(ellipse_at_80%_40%,rgba(255,255,255,.18),transparent_55%),linear-gradient(110deg,#369fa0_35%,#2b8586)] bg-cover bg-center"
          style={bannerUrl ? { backgroundImage: `url(${bannerUrl})` } : undefined}
        >
          <label className="absolute right-3 top-3 flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900/50 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs transition hover:bg-slate-900/70">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />
            </svg>
            Edit banner
            <input type="file" accept="image/*" className="sr-only" onChange={pickBanner} />
          </label>
        </div>
        <div className="-mt-9 flex flex-wrap items-end gap-4 px-4 pb-4 sm:px-6">
          <div className="relative">
            <div
              className="grid h-[92px] w-[92px] place-items-center rounded-full border-4 border-white bg-white bg-cover bg-center text-3xl font-bold text-teal-700 shadow-md dark:border-slate-900"
              style={photo ? { backgroundImage: `url(${photo})` } : undefined}
              role="img"
              aria-label={photo ? "Profile photo" : `Initials ${initials}`}
            >
              {!photo && initials}
            </div>
            <label className="absolute bottom-0.5 right-0 grid h-[30px] w-[30px] cursor-pointer place-items-center rounded-full border-2 border-white bg-sky-800 text-white focus-within:outline focus-within:outline-2 focus-within:outline-orange-500 dark:border-slate-900">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />
              </svg>
              <span className="sr-only">Change profile photo</span>
              <input type="file" accept="image/*" className="sr-only" onChange={pickPhoto} />
            </label>
          </div>
          <div className="min-w-[200px] flex-1 pt-2 sm:pt-10">
            <h1 className="text-[22px] font-bold leading-tight text-sky-900 dark:text-sky-200">{saved.firstName} {saved.lastName}</h1>
            <p className="text-slate-500 dark:text-slate-400">{saved.designation} · {organization}</p>
            <p className="text-slate-500 dark:text-slate-400">{saved.location}</p>
          </div>
          <div className="min-w-[200px] pt-2 text-xs text-slate-500 dark:text-slate-400 sm:pt-10">
            <span>Profile completeness</span>
            <div className="my-1 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div className="h-full bg-emerald-600 transition-[width] duration-500" style={{ width: `${completeness}%` }} />
            </div>
            <b className="text-slate-800 dark:text-slate-100">{completeness}%</b>
          </div>
        </div>
        <div role="tablist" aria-label="Profile sections" onKeyDown={onTabKey} className="flex gap-1 overflow-x-auto border-t border-slate-200 px-4 dark:border-slate-800">
          {TABS.map((t, i) => (
            <button
              key={t}
              ref={(el) => { tabRefs.current[i] = el; }}
              role="tab"
              id={`tab-${i}`}
              aria-selected={tab === i}
              aria-controls={`panel-${i}`}
              tabIndex={tab === i ? 0 : -1}
              onClick={() => setTab(i)}
              className={`whitespace-nowrap border-b-2 px-3.5 py-3 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500 ${
                tab === i ? "border-orange-500 text-sky-900 dark:text-sky-200" : "border-transparent text-slate-500 dark:text-slate-400"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </section>

      {/* Personal info */}
      <section id="panel-0" role="tabpanel" aria-labelledby="tab-0" hidden={tab !== 0} className={`${cardCls} ${panel}`}>
        <h2 className="text-base font-semibold text-sky-900 dark:text-sky-200">Personal information</h2>
        <p className="mb-4 text-[13px] text-slate-500 dark:text-slate-400">Keep your contact details up to date so your team can reach you.</p>
        <div className="grid gap-x-[18px] gap-y-3.5 sm:grid-cols-2">
          <Field id="f-firstName" label="First name" error={errors.firstName}><input {...bind("firstName")} maxLength={40} autoComplete="given-name" /></Field>
          <Field id="f-lastName" label="Last name" error={errors.lastName}><input {...bind("lastName")} maxLength={40} autoComplete="family-name" /></Field>
          <Field id="f-email" label="Work email" error={errors.email}><input {...bind("email")} type="email" maxLength={80} autoComplete="email" /></Field>
          <Field id="f-phone" label="Phone (India)" error={errors.phone}><input {...bind("phone")} type="tel" maxLength={20} autoComplete="tel" /></Field>
          <Field id="f-designation" label="Designation"><input {...bind("designation")} maxLength={60} /></Field>
          <Field id="f-department" label="Department">
            <select {...bind("department")}>
              {departments.map((d) => <option key={d}>{d}</option>)}
            </select>
          </Field>
          <Field id="f-location" label="Location"><input {...bind("location")} maxLength={60} /></Field>
          <Field id="f-bio" label="About you" className="sm:col-span-2"><textarea {...bind("bio")} rows={3} maxLength={200} /></Field>
        </div>
        <div className="mt-[18px] flex items-center gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
          {editing && dirty && <span className="mr-auto text-[12.5px] text-orange-600">You have unsaved changes</span>}
          {editing ? (
            <>
              <button type="button" className={`${ghostBtn} ${dirty ? "" : "ml-auto"}`} onClick={cancelEdit} disabled={busy}>Cancel</button>
              <button type="button" className={`${orangeBtn} disabled:opacity-60`} onClick={save} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
            </>
          ) : (
            <button type="button" className={`${primaryBtn} ml-auto`} onClick={startEdit}>Edit profile</button>
          )}
        </div>
        <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
          <h3 className="mb-2.5 text-[13px] font-medium text-slate-500 dark:text-slate-400">Work details · managed by your admin</h3>
          <dl className="grid gap-3.5 sm:grid-cols-2">
            {([["Employee ID", user.employeeId], ["Role", user.role], ["Reporting manager", user.manager], ["Date of joining", user.joinedOn]] as const).map(([l, v]) => (
              <div key={l}>
                <dd className="font-medium">{v}</dd>
                <dt className="text-xs text-slate-500 dark:text-slate-400">{l}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Security */}
      <section id="panel-1" role="tabpanel" aria-labelledby="tab-1" hidden={tab !== 1} className={`${cardCls} ${panel}`}>
        <h2 className="text-base font-semibold text-sky-900 dark:text-sky-200">Change password</h2>
        <p className="mb-4 text-[13px] text-slate-500 dark:text-slate-400">Use at least 8 characters with upper and lower case letters, a number and a symbol.</p>
        <div className="grid max-w-[560px] gap-3.5">
          <Field id="pw-cur" label="Current password" error={pwErr.cur}>
            <input id="pw-cur" type="password" autoComplete="current-password" className={inputCls} value={pw.cur} aria-invalid={pwErr.cur ? true : undefined}
              onChange={(e) => { setPw({ ...pw, cur: e.target.value }); setPwErr((x) => ({ ...x, cur: undefined })); }} />
          </Field>
          <Field id="pw-next" label="New password" error={pwErr.next}>
            <input id="pw-next" type="password" autoComplete="new-password" className={inputCls} value={pw.next} aria-invalid={pwErr.next ? true : undefined}
              onChange={(e) => { setPw({ ...pw, next: e.target.value }); setPwErr((x) => ({ ...x, next: undefined })); }} />
            <div className="mt-1 flex gap-1" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <i key={i} className={`h-1 flex-1 rounded ${i < strength ? STRENGTH_COLOR[strength - 1] : "bg-slate-200 dark:bg-slate-700"}`} />
              ))}
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">{strength ? STRENGTH_LABEL[strength - 1] : ""}</span>
          </Field>
          <Field id="pw-confirm" label="Confirm new password" error={pwErr.confirm}>
            <input id="pw-confirm" type="password" autoComplete="new-password" className={inputCls} value={pw.confirm} aria-invalid={pwErr.confirm ? true : undefined}
              onChange={(e) => { setPw({ ...pw, confirm: e.target.value }); setPwErr((x) => ({ ...x, confirm: undefined })); }} />
          </Field>
        </div>
        <div className="mt-[18px] flex border-t border-slate-200 pt-4 dark:border-slate-800">
          <button type="button" className={`${orangeBtn} ml-auto disabled:opacity-60`} onClick={updatePassword} disabled={busy}>Update password</button>
        </div>

        <div className="mt-3.5">
          <Row
            title={<>Two-factor authentication <span className={`ml-1.5 rounded-full px-2 py-px text-[11px] font-bold ${tfa ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>{tfa ? "On" : "Off"}</span></>}
            hint="Ask for a code from your authenticator app at every login."
          >
            <Switch checked={tfa} onChange={toggleTfa} label="Two-factor authentication" />
          </Row>
        </div>

        <h2 className="mt-5 text-base font-semibold text-sky-900 dark:text-sky-200">Active sessions</h2>
        <p className="mb-2 text-[13px] text-slate-500 dark:text-slate-400">Devices currently signed in to your account.</p>
        {sessions.map((s) => (
          <Row
            key={s.id}
            title={<>{s.device}{s.current && <span className="ml-1.5 rounded-full bg-emerald-100 px-2 py-px text-[11px] font-bold text-emerald-800">Current</span>}</>}
            hint={s.place}
          >
            {!s.current && <button type="button" className={ghostBtn} onClick={() => revoke(s.id)}>Sign out</button>}
          </Row>
        ))}
        {sessions.some((s) => !s.current) && (
          <button type="button" className={`${ghostBtn} mt-2`} onClick={revokeOthers}>Sign out all other devices</button>
        )}
      </section>

      {/* Preferences */}
      <section id="panel-2" role="tabpanel" aria-labelledby="tab-2" hidden={tab !== 2} className={`${cardCls} ${panel}`}>
        <h2 className="text-base font-semibold text-sky-900 dark:text-sky-200">Preferences</h2>
        <p className="mb-2 text-[13px] text-slate-500 dark:text-slate-400">Changes here save automatically.</p>
        <Row title="Theme" hint="Match the CRM to your device or pick one.">
          <div className="flex overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700" role="group" aria-label="Theme">
            {(["light", "dark", "auto"] as const).map((t) => (
              <button key={t} type="button" aria-pressed={theme === t} onClick={() => chooseTheme(t)}
                className={`px-3.5 py-1.5 text-[13px] capitalize ${theme === t ? "bg-sky-800 text-white dark:bg-sky-600" : ""}`}>{t}</button>
            ))}
          </div>
        </Row>
        {([
          ["Language", ["English (India)", "हिन्दी", "मराठी"]],
          ["Time zone", ["IST (UTC+5:30)", "UTC", "GST (UTC+4)"]],
          ["Date format", ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]],
        ] as const).map(([label, opts]) => (
          <Row key={label} title={label}>
            <select aria-label={label} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950" onChange={(e) => pref(label, e.target.value)}>
              {opts.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Row>
        ))}
        <h2 className="mt-5 text-base font-semibold text-sky-900 dark:text-sky-200">Notifications</h2>
        {([
          ["Email alerts", "Deal updates and mentions."],
          ["Push notifications", "Instant alerts in the browser."],
          ["Follow-up reminders", "Remind me about overdue follow-ups."],
          ["Weekly summary", "A Monday email with your pipeline."],
        ] as const).map(([k, hint]) => (
          <Row key={k} title={k} hint={hint}>
            <Switch checked={notif[k]} label={k} onChange={(v) => { setNotif((n) => ({ ...n, [k]: v })); pref(k, v); }} />
          </Row>
        ))}
      </section>

      {/* Activity */}
      <section id="panel-3" role="tabpanel" aria-labelledby="tab-3" hidden={tab !== 3} className={`${cardCls} ${panel}`}>
        <h2 className="text-base font-semibold text-sky-900 dark:text-sky-200">Recent activity</h2>
        <p className="mb-4 text-[13px] text-slate-500 dark:text-slate-400">What happened on your account lately.</p>
        {activity.length === 0 ? (
          <p className="text-slate-500 dark:text-slate-400">No recent activity yet. Actions you take in the CRM will show up here.</p>
        ) : (
          <ul className="m-0 list-none border-l-2 border-slate-200 pl-[18px] dark:border-slate-800">
            {activity.map((a) => (
              <li key={a.id} className="relative pb-4 pl-3.5 before:absolute before:-left-[25px] before:top-1.5 before:h-2.5 before:w-2.5 before:rounded-full before:border-2 before:border-sky-800 before:bg-white before:content-[''] dark:before:bg-slate-900">
                {a.text}
                <small className="block text-slate-500 dark:text-slate-400">{a.when}</small>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-800 px-4 py-2 text-white shadow-lg transition-all duration-200 ${
          toast ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"
        }`}
      >
        {toast}
      </div>
    </div>
  );
}

function pick(u: EditableFields): EditableFields {
  return {
    firstName: u.firstName, lastName: u.lastName, email: u.email, phone: u.phone,
    designation: u.designation, department: u.department, location: u.location, bio: u.bio,
  };
}
