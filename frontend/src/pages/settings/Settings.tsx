import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  CloudUpload,
  CreditCard,
  FileText,
  Globe,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { DynamicRbac } from './DynamicRbac';
import { Subscription } from './Subscription';
import { Security } from './Security';
import { AuditLogs } from './AuditLogs';
import { LiveSettings, LiveSettingsPanel, type Section as LiveSection } from './LiveSettings';
import { getCurrentUser } from '../../api/auth';
import { apiRawRequest, apiRequest } from '../../api/http';
import type { EffectivePermission } from '../../api/moduleAccess';

/* ==========================================================================
   TYPES + DEFAULT DATA  (exports kept so other modules can reuse the profile)
   ========================================================================== */

export interface CompanyProfileData {
  companyName: string;
  registeredName: string;
  logoUrl?: string;
  website: string;
  addressLine1: string;
  addressLine2: string;
  country: string;
  state: string;
  city: string;
  pinCode: string;
  gstin: string;
  registrationNumber: string;
  registrationType: string;
  primaryEmail: string;
  primaryPhone: string;
  alternatePhone: string;
  supportEmail: string;
  fyType?: 'standard' | 'custom';
  fyStartDate: string;
  fyEndDate: string;
  fySetBy?: string;
  fySetOn?: string;
}

const STORAGE_KEY = 'pixtron_company_profile';
const HOURS_KEY = 'pixtron_business_hours';
const HOLIDAYS_KEY = 'pixtron_holidays';
const CURRENCIES_KEY = 'pixtron_currencies';

export const DEFAULT_COMPANY_PROFILE: CompanyProfileData = {
  companyName: 'Pixtron Systems Private Limited',
  registeredName: 'Pixtron Systems Private Limited',
  logoUrl: undefined,
  website: 'https://www.pixtron.in',
  addressLine1: 'Plot 21, MIDC Industrial Area',
  addressLine2: 'Bhosari, Pimpri-Chinchwad',
  country: 'India',
  state: 'Maharashtra',
  city: 'Pune',
  pinCode: '411026',
  gstin: '27AABCP1234M1Z5',
  registrationNumber: 'U72900PN2020PTC190001',
  registrationType: 'Private Limited Company',
  primaryEmail: 'info@pixtron.in',
  primaryPhone: '+91 20 4012 8890',
  alternatePhone: '+91 98201 11223',
  supportEmail: 'support@pixtron.in',
  fyType: 'standard',
  fyStartDate: '2026-04-01',
  fyEndDate: '2027-03-31',
  fySetBy: 'Admin',
  fySetOn: '',
};

export function getSavedCompanyProfile(): CompanyProfileData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULT_COMPANY_PROFILE, ...JSON.parse(raw) };
  } catch {
    // ignore storage errors
  }
  return DEFAULT_COMPANY_PROFILE;
}

const COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'United Arab Emirates',
  'Singapore',
  'Germany',
];
const STATES_BY_COUNTRY: Record<string, string[]> = {
  India: [
    'Maharashtra',
    'Karnataka',
    'Tamil Nadu',
    'Telangana',
    'Gujarat',
    'Delhi',
    'Uttar Pradesh',
    'Goa',
    'Rajasthan',
    'West Bengal',
  ],
  'United States': ['California', 'New York', 'Texas', 'Washington'],
  'United Kingdom': ['England', 'Scotland', 'Wales'],
  'United Arab Emirates': ['Dubai', 'Abu Dhabi', 'Sharjah'],
  Singapore: ['Central Region', 'East Region', 'West Region'],
  Germany: ['Bavaria', 'Berlin', 'Hesse'],
};
const REGISTRATION_TYPES = [
  'Private Limited Company',
  'Public Limited Company',
  'LLP (Limited Liability Partnership)',
  'Partnership Firm',
  'Sole Proprietorship',
];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/* ==========================================================================
   HELPERS
   ========================================================================== */

const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parseIso = (iso: string) => new Date(`${iso}T00:00:00`);
const uid = () => Math.random().toString(36).slice(2, 9);

function fmtDate(iso?: string): string {
  if (!iso) return '—';
  const d = parseIso(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatFYLabel(startIso: string, endIso: string): string {
  if (!startIso || !endIso) return '—';
  const s = parseIso(startIso);
  const e = parseIso(endIso);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return '—';
  if (s.getFullYear() === e.getFullYear()) return `FY ${s.getFullYear()}`;
  return `FY ${s.getFullYear()}–${e.getFullYear()}`;
}

function standardFY(monthIdx: number) {
  const today = new Date();
  const y = today.getMonth() >= monthIdx ? today.getFullYear() : today.getFullYear() - 1;
  const end = new Date(y + 1, monthIdx, 0);
  return {
    start: toIso(y, monthIdx, 1),
    end: toIso(end.getFullYear(), end.getMonth(), end.getDate()),
  };
}

function usePersisted<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw) as T;
    } catch {
      // ignore
    }
    return initial;
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore
    }
  }, [key, value]);
  return [value, setValue] as const;
}

const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GSTIN_RX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const phoneOk = (v: string) => {
  const digits = v.replace(/\D/g, '').length;
  return /^[+\d\s()-]+$/.test(v) && digits >= 8 && digits <= 15;
};

function validateCompany(d: CompanyProfileData): Record<string, string> {
  const e: Record<string, string> = {};
  if (!d.companyName.trim()) e.companyName = 'Company Name is required.';
  if (d.website.trim() && !/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(d.website.trim())) {
    e.website = 'Enter a valid URL starting with http:// or https://';
  }
  if (!d.addressLine1.trim()) e.addressLine1 = 'Address Line 1 is required.';
  if (!d.country) e.country = 'Select a country.';
  if (!d.state) e.state = 'Select a state.';
  if (!d.city.trim()) e.city = 'City is required.';
  if (!d.pinCode.trim()) e.pinCode = 'PIN Code is required.';
  else if (d.country === 'India' && !/^[1-9][0-9]{5}$/.test(d.pinCode.trim())) {
    e.pinCode = 'Indian PIN Code must be 6 digits.';
  }
  if (d.gstin.trim() && !GSTIN_RX.test(d.gstin.trim().toUpperCase())) {
    e.gstin = 'Invalid GSTIN. Expected 15 characters, e.g. 27AABCP1234M1Z5.';
  }
  if (!EMAIL_RX.test(d.primaryEmail.trim())) e.primaryEmail = 'Enter a valid primary email address.';
  if (d.supportEmail.trim() && !EMAIL_RX.test(d.supportEmail.trim())) {
    e.supportEmail = 'Enter a valid support email address.';
  }
  if (!phoneOk(d.primaryPhone.trim())) e.primaryPhone = 'Enter a valid contact number (8–15 digits).';
  if (d.alternatePhone.trim() && !phoneOk(d.alternatePhone.trim())) {
    e.alternatePhone = 'Enter a valid alternate number (8–15 digits).';
  }
  return e;
}

/* ==========================================================================
   SMALL UI PIECES
   ========================================================================== */

const inputCls = (err?: string) =>
  `h-10 w-full rounded-md border bg-white px-3 text-sm text-[#1F2A44] placeholder:text-slate-400 focus:outline-none focus:ring-2 ${err
    ? 'border-red-400 focus:ring-red-100'
    : 'border-[#D4D4D4] focus:border-[#003985] focus:ring-[#003985]/10'
  }`;

function Field({
  label,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label className="mb-1.5 block text-xs font-semibold text-[#5C6B85]">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {error ? (
        <p className="mt-1 flex items-center gap-1 text-xs text-red-600">
          <AlertCircle className="h-3 w-3 shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

function Card({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Building2;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[#E1E6EF] bg-white">
      <header className="flex items-center gap-2.5 border-b border-[#E1E6EF] px-5 py-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#003985]/10 text-[#003985]">
          <Icon className="h-4 w-4" />
        </span>
        <h3 className="text-sm font-bold text-[#003985]">{title}</h3>
      </header>
      <div className="grid grid-cols-1 gap-x-5 gap-y-4 p-5 md:grid-cols-2">{children}</div>
    </section>
  );
}

function ViewValue({ children, mono }: { children: ReactNode; mono?: boolean }) {
  return (
    <p className={`min-h-[40px] py-2 text-sm font-medium text-[#1F2A44] ${mono ? 'font-mono' : ''}`}>
      {children || '—'}
    </p>
  );
}

function SearchSelect({
  value,
  options,
  onChange,
  placeholder,
  error,
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
  placeholder: string;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const filtered = options.filter((o) => o.toLowerCase().includes(q.toLowerCase()));
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((p) => !p);
          setQ('');
        }}
        className={`flex h-10 w-full items-center justify-between rounded-md border bg-white px-3 text-left text-sm ${error ? 'border-red-400' : 'border-[#D4D4D4]'
          }`}
      >
        <span className={value ? 'text-[#1F2A44]' : 'text-slate-400'}>{value || placeholder}</span>
        <Search className="h-3.5 w-3.5 text-slate-400" />
      </button>
      {open && (
        <div className="absolute z-30 mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white p-2 shadow-xl">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${placeholder.toLowerCase()}…`}
            className="mb-1.5 h-8 w-full rounded border border-[#D4D4D4] px-2 text-sm focus:border-[#003985] focus:outline-none"
          />
          <div className="max-h-40 overflow-y-auto">
            {filtered.length === 0 && (
              <p className="px-2 py-2 text-xs text-slate-400">No matches found.</p>
            )}
            {filtered.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => {
                  onChange(o);
                  setOpen(false);
                }}
                className={`block w-full rounded px-2.5 py-1.5 text-left text-sm hover:bg-[#E6F1FB] ${o === value ? 'font-semibold text-[#003985]' : 'text-[#1F2A44]'
                  }`}
              >
                {o}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/45 p-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E1E6EF] px-5 py-3">
          <h3 className="text-sm font-bold text-[#003985]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-[#E1E6EF] px-5 py-3">{footer}</div>
        )}
      </div>
    </div>
  );
}

function ConfirmDialog({
  title,
  message,
  confirmLabel,
  danger,
  cancelLabel = 'Cancel',
  onCancel,
  onConfirm,
}: {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  cancelLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button type="button" onClick={onCancel} className={btnGhost}>
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={danger ? 'rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700' : btnOrange}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-[#5C6B85]">{message}</p>
    </Modal>
  );
}

const btnOrange =
  'inline-flex items-center justify-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#d65b15]';
const btnBlue =
  'inline-flex items-center justify-center gap-1.5 rounded-md bg-[#003985] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#002d6b]';
const btnGhost =
  'inline-flex items-center justify-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-4 py-2 text-sm font-semibold text-[#003985] transition hover:bg-[#F3F6FB]';

/* ==========================================================================
   REUSABLE LETTERHEAD  (import this in Quotations / Invoices / POs / Payslips)
   ========================================================================== */

export type DocumentVariant = 'Quotation' | 'Invoice' | 'Purchase Order' | 'Payslip';

export function CompanyLetterhead({
  profile,
  variant,
}: {
  profile: CompanyProfileData;
  variant: DocumentVariant;
}) {
  const address = [
    profile.addressLine1,
    profile.addressLine2,
    `${profile.city}${profile.pinCode ? ' - ' + profile.pinCode : ''}`,
    profile.state,
    profile.country,
  ]
    .filter(Boolean)
    .join(', ');

  const showGstin = variant === 'Quotation' || variant === 'Invoice';
  const showContact = variant === 'Quotation' || variant === 'Invoice';
  const showRegistration = variant === 'Purchase Order';

  return (
    <div className="flex items-start gap-4">
      <div className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E1E6EF] bg-[#F8FAFC] p-1.5">
        {profile.logoUrl ? (
          <img src={profile.logoUrl} alt="Company logo" className="max-h-full max-w-full object-contain" />
        ) : (
          <Building2 className="h-6 w-6 text-[#003985]/50" />
        )}
      </div>
      <div className="min-w-0 text-xs leading-relaxed text-[#5C6B85]">
        <p className="text-sm font-bold text-[#003985]">
          {variant === 'Invoice' && profile.registeredName ? profile.registeredName : profile.companyName}
        </p>
        <p>{address}</p>
        {showGstin && profile.gstin && <p>GSTIN: {profile.gstin}</p>}
        {showRegistration && (profile.registrationNumber || profile.registrationType) && (
          <p>
            {profile.registrationType}
            {profile.registrationNumber ? ` · Reg. No: ${profile.registrationNumber}` : ''}
          </p>
        )}
        {showContact && (
          <p>
            {profile.primaryPhone}
            {profile.primaryEmail ? ` · ${profile.primaryEmail}` : ''}
          </p>
        )}
      </div>
    </div>
  );
}

/* ==========================================================================
   COMPANY DETAILS TAB
   ========================================================================== */

interface CompanyTabProps {
  profile: CompanyProfileData;
  draft: CompanyProfileData;
  setDraft: Dispatch<SetStateAction<CompanyProfileData>>;
  isEditing: boolean;
  isDirty: boolean;
  errors: Record<string, string>;
  setErrors: Dispatch<SetStateAction<Record<string, string>>>;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  notify: (text: string, tone?: 'success' | 'error') => void;
  live?: boolean;
  onLogoUpload?: (file: File) => void;
  onLogoRemove?: () => void;
}

function CompanyDetailsTab({
  profile,
  draft,
  setDraft,
  isEditing,
  errors,
  setErrors,
  onEdit,
  onSave,
  onCancel,
  notify,
  live = false,
  onLogoUpload,
  onLogoRemove,
}: CompanyTabProps) {
  const logoRef = useRef<HTMLInputElement>(null);
  const [docVariant, setDocVariant] = useState<DocumentVariant>('Quotation');
  const data = isEditing ? draft : profile;

  const set = (k: keyof CompanyProfileData, v: string) => {
    setDraft((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: '' }));
  };

  const handleLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (live) { onLogoUpload?.(file); return; }
    const okType = /^image\/(png|jpe?g|svg\+xml)$/.test(file.type) || /\.(png|jpe?g|svg)$/i.test(file.name);
    if (!okType) {
      notify('Unsupported file. Please upload a PNG, JPG, JPEG or SVG logo.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      notify('Logo is too large. Maximum size is 2 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setDraft((p) => ({ ...p, logoUrl: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const text = (
    k: keyof CompanyProfileData,
    label: string,
    opts: { required?: boolean; type?: string; mono?: boolean; placeholder?: string; hint?: string; upper?: boolean } = {},
  ) => (
    <Field label={label} required={isEditing && opts.required} error={errors[k]} hint={isEditing ? opts.hint : undefined}>
      {isEditing ? (
        <input
          type={opts.type ?? 'text'}
          value={String(draft[k] ?? '')}
          placeholder={opts.placeholder}
          onChange={(e) => set(k, opts.upper ? e.target.value.toUpperCase() : e.target.value)}
          className={`${inputCls(errors[k])} ${opts.mono ? 'font-mono' : ''}`}
        />
      ) : (
        <ViewValue mono={opts.mono}>{String(profile[k] ?? '')}</ViewValue>
      )}
    </Field>
  );

  const states = STATES_BY_COUNTRY[data.country] ?? [];
  const addressLine = [
    profile.addressLine1,
    profile.addressLine2,
    `${profile.city}${profile.pinCode ? ' - ' + profile.pinCode : ''}`,
    profile.state,
    profile.country,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div>
      <div className="space-y-5 p-5 md:p-6">
        {/* Identity block */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E1E6EF] bg-[#EEF3FA] p-2">
            {data.logoUrl ? (
              <img src={data.logoUrl} alt="Company logo" className="max-h-full max-w-full object-contain" />
            ) : (
              <Building2 className="h-10 w-10 text-[#003985]/35" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-[#003985]">{data.companyName || 'Company name'}</h2>
                {data.registeredName && data.registeredName !== data.companyName && (
                  <p className="text-xs text-[#5C6B85]">Registered as {data.registeredName}</p>
                )}
              </div>
              {!isEditing && (
                <button type="button" onClick={onEdit} className={btnOrange}>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
              )}
            </div>

            {isEditing ? (
              <div className="mt-3 space-y-1.5">
                <input
                  ref={logoRef}
                  type="file"
                  accept={live ? 'image/png,image/jpeg' : '.png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml'}
                  onChange={handleLogo}
                  className="hidden"
                />
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => logoRef.current?.click()} className={btnGhost}>
                    <CloudUpload className="h-4 w-4" />
                    {draft.logoUrl ? 'Change Logo' : 'Upload Logo'}
                  </button>
                  {draft.logoUrl && (
                    <button
                      type="button"
                      onClick={() => live ? onLogoRemove?.() : setDraft((p) => ({ ...p, logoUrl: undefined }))}
                      className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      Remove Logo
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  {live ? 'PNG or JPEG, up to 2 MiB.' : draft.logoUrl
                    ? 'Preview updated. Save changes to apply it across documents.'
                    : 'No logo uploaded. PNG, JPG, JPEG or SVG up to 2 MB.'}
                </p>
              </div>
            ) : (
              <ul className="mt-3 space-y-2 text-sm text-[#1F2A44]">
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-[#003985]" />
                  {profile.primaryEmail || '—'}
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-[#003985]" />
                  {[profile.primaryPhone, profile.alternatePhone].filter(Boolean).join('  /  ') || '—'}
                </li>
                {!live && <li className="flex items-center gap-2.5">
                  <Globe className="h-4 w-4 shrink-0 text-[#003985]" />
                  {profile.website ? (
                    <a href={profile.website} target="_blank" rel="noreferrer" className="text-[#0176D3] hover:underline">
                      {profile.website}
                    </a>
                  ) : (
                    '—'
                  )}
                </li>}
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#ED691D]" />
                  {addressLine || 'No address added'}
                </li>
              </ul>
            )}
          </div>
        </div>

        {/* 1. Company information */}
        <Card title="Company Information" icon={Building2}>
          {live ? <Field label="Company Name"><ViewValue>{profile.companyName}</ViewValue></Field> : <>
            {text('companyName', 'Company Name', { required: true })}
            {text('registeredName', 'Registered Company Name')}
            {text('website', 'Company Website', { type: 'url', placeholder: 'https://www.example.com' })}
          </>}
        </Card>

        {/* 2. Address */}
        <Card title="Company Address" icon={MapPin}>
          {text('addressLine1', live ? 'Address' : 'Address Line 1', { required: true })}
          {!live && <>{text('addressLine2', 'Address Line 2')}
          <Field label="Country" required={isEditing} error={errors.country}>
            {isEditing ? (
              <SearchSelect
                value={draft.country}
                options={COUNTRIES}
                placeholder="Select country"
                error={errors.country}
                onChange={(v) => {
                  setDraft((p) => ({ ...p, country: v, state: STATES_BY_COUNTRY[v]?.includes(p.state) ? p.state : '' }));
                  setErrors((p) => ({ ...p, country: '', state: '' }));
                }}
              />
            ) : (
              <ViewValue>{profile.country}</ViewValue>
            )}
          </Field>
          <Field label="State" required={isEditing} error={errors.state}>
            {isEditing ? (
              <SearchSelect
                value={draft.state}
                options={states}
                placeholder="Select state"
                error={errors.state}
                onChange={(v) => set('state', v)}
              />
            ) : (
              <ViewValue>{profile.state}</ViewValue>
            )}
          </Field>
          {text('city', 'City', { required: true })}
          {text('pinCode', 'PIN Code', { required: true, mono: true })}
          </>}
          {live && <Field label="Country"><ViewValue>{profile.country}</ViewValue></Field>}
        </Card>

        {/* 3. Tax & Registration */}
        <Card title="Tax & Registration Details" icon={FileText}>
          {live ? <Field label="GSTIN"><ViewValue>{profile.gstin}</ViewValue></Field> : <>{text('gstin', 'GSTIN', {
            mono: true,
            upper: true,
            placeholder: '27AABCP1234M1Z5',
            hint: '15 characters: state code, PAN, entity, Z, checksum.',
          })}
          {text('registrationNumber', 'Registration Number', { mono: true })}
          <Field label="Registration Type">
            {isEditing ? (
              <select
                value={draft.registrationType}
                onChange={(e) => set('registrationType', e.target.value)}
                className={inputCls()}
              >
                <option value="">Select type</option>
                {REGISTRATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            ) : (
              <ViewValue>{profile.registrationType}</ViewValue>
            )}
          </Field>
          </>}
        </Card>

        {/* 4. Contact */}
        <Card title="Contact Details" icon={Phone}>
          {text('primaryEmail', 'Primary Company Email', { required: true, type: 'email' })}
          {text('primaryPhone', 'Primary Contact Number', { required: true, type: 'tel' })}
          {!live && <>{text('alternatePhone', 'Alternate Contact Number', { type: 'tel' })}
          {text('supportEmail', 'Support Email Address', { type: 'email' })}</>}
        </Card>

        {/* Document usage preview */}
        {!live && !isEditing && (
          <section className="rounded-xl border border-[#E1E6EF] bg-white">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E6EF] px-5 py-3">
              <div>
                <h3 className="text-sm font-bold text-[#003985]">Document Preview</h3>
                <p className="text-xs text-[#5C6B85]">
                  This is how your saved profile appears on documents. No need to re-enter it.
                </p>
              </div>
              <div className="flex gap-1 rounded-lg bg-[#F1F4FA] p-1">
                {(['Quotation', 'Invoice', 'Purchase Order', 'Payslip'] as DocumentVariant[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setDocVariant(v)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${docVariant === v ? 'bg-[#003985] text-white' : 'text-[#003985] hover:bg-white'
                      }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </header>
            <div className="p-5">
              <div className="rounded-lg border border-dashed border-[#C9D3E4] bg-[#FAFBFE] p-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E1E6EF] pb-4">
                  <CompanyLetterhead profile={profile} variant={docVariant} />
                  <div className="text-right">
                    <p className="text-base font-bold uppercase tracking-wide text-[#ED691D]">{docVariant}</p>
                    <p className="text-xs text-slate-400">
                      {docVariant === 'Payslip' ? 'For the month of' : 'No.'} ———
                    </p>
                  </div>
                </div>
                <div className="space-y-2 pt-4">
                  <div className="h-2.5 w-2/3 rounded bg-slate-200" />
                  <div className="h-2.5 w-1/2 rounded bg-slate-200" />
                  <div className="h-2.5 w-3/4 rounded bg-slate-200" />
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      {isEditing && (
        <div className="sticky bottom-0 z-20 flex items-center gap-2 border-t border-[#E1E6EF] bg-white px-5 py-3 md:px-6">
          <button type="button" onClick={onSave} className={btnOrange}>
            Save Changes
          </button>
          <button type="button" onClick={onCancel} className={btnGhost}>
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   FINANCIAL YEAR TAB
   ========================================================================== */

interface FyDraft {
  type: 'standard' | 'custom';
  month: number;
  start: string;
  end: string;
}

function FinancialYearTab({
  profile,
  managing,
  fyDraft,
  setFyDraft,
  fyError,
  onManage,
  onSave,
  onCancel,
}: {
  profile: CompanyProfileData;
  managing: boolean;
  fyDraft: FyDraft;
  setFyDraft: Dispatch<SetStateAction<FyDraft>>;
  fyError: string;
  onManage: () => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const previewStart = fyDraft.type === 'standard' ? standardFY(fyDraft.month).start : fyDraft.start;
  const previewEnd = fyDraft.type === 'standard' ? standardFY(fyDraft.month).end : fyDraft.end;
  const startMonth = profile.fyStartDate ? parseIso(profile.fyStartDate).getMonth() : 3;

  if (managing) {
    return (
      <div>
        <div className="space-y-6 p-5 md:p-6">
          <h2 className="text-lg font-bold text-[#003985]">Manage Financial Year</h2>

          <div className="grid max-w-2xl grid-cols-1 items-center gap-3 sm:grid-cols-[180px_1fr]">
            <span className="text-sm font-semibold text-[#5C6B85]">Financial Year Type</span>
            <div className="flex flex-wrap gap-5">
              {(['standard', 'custom'] as const).map((t) => (
                <label key={t} className="flex cursor-pointer items-center gap-2 text-sm text-[#1F2A44]">
                  <input
                    type="radio"
                    name="fyType"
                    checked={fyDraft.type === t}
                    onChange={() => setFyDraft((p) => ({ ...p, type: t }))}
                    className="h-4 w-4 accent-[#003985]"
                  />
                  {t === 'standard' ? 'Standard Financial Year' : 'Custom Financial Year'}
                </label>
              ))}
            </div>

            {fyDraft.type === 'standard' ? (
              <>
                <span className="text-sm font-semibold text-[#5C6B85]">Financial Year begins in</span>
                <select
                  value={fyDraft.month}
                  onChange={(e) => setFyDraft((p) => ({ ...p, month: Number(e.target.value) }))}
                  className={`${inputCls()} max-w-sm`}
                >
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i}>
                      {m}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <span className="text-sm font-semibold text-[#5C6B85]">Start Date</span>
                <input
                  type="date"
                  value={fyDraft.start}
                  onChange={(e) => setFyDraft((p) => ({ ...p, start: e.target.value }))}
                  className={`${inputCls(fyError)} max-w-sm`}
                />
                <span className="text-sm font-semibold text-[#5C6B85]">End Date</span>
                <input
                  type="date"
                  value={fyDraft.end}
                  onChange={(e) => setFyDraft((p) => ({ ...p, end: e.target.value }))}
                  className={`${inputCls(fyError)} max-w-sm`}
                />
              </>
            )}
          </div>

          {fyError && (
            <p className="flex items-center gap-1.5 text-sm text-red-600">
              <AlertCircle className="h-4 w-4" />
              {fyError}
            </p>
          )}

          <div className="max-w-2xl rounded-lg border border-[#E1E6EF] bg-[#F8FAFD] p-4 text-sm">
            <p className="text-xs font-semibold text-[#5C6B85]">New financial year</p>
            <p className="mt-1 text-base font-bold text-[#003985]">{formatFYLabel(previewStart, previewEnd)}</p>
            <p className="text-[#5C6B85]">
              {fmtDate(previewStart)} to {fmtDate(previewEnd)}
            </p>
          </div>
        </div>

        <div className="sticky bottom-0 z-20 flex items-center gap-2 border-t border-[#E1E6EF] bg-white px-5 py-3 md:px-6">
          <button type="button" onClick={onSave} className={btnOrange}>
            Save
          </button>
          <button type="button" onClick={onCancel} className={btnGhost}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#003985]">Financial Year</h2>
          <p className="text-sm text-[#5C6B85]">
            A defined accounting period used to measure financial performance and reporting.
          </p>
        </div>
        <button type="button" onClick={onManage} className={btnBlue}>
          Manage Financial Year
        </button>
      </div>

      <div className="max-w-2xl rounded-xl border border-[#E1E6EF] bg-[#F8FAFD] p-5">
        <dl className="grid grid-cols-[180px_1fr] gap-y-3 text-sm">
          <dt className="text-[#5C6B85]">Financial Year Type</dt>
          <dd className="font-medium text-[#1F2A44]">
            {profile.fyType === 'custom' ? 'Custom Financial Year' : 'Standard Financial Year'}
          </dd>
          <dt className="text-[#5C6B85]">Financial Year begins in</dt>
          <dd className="font-medium text-[#1F2A44]">{MONTHS[startMonth]}</dd>
          <dt className="text-[#5C6B85]">Start Date</dt>
          <dd className="font-medium text-[#1F2A44]">{fmtDate(profile.fyStartDate)}</dd>
          <dt className="text-[#5C6B85]">End Date</dt>
          <dd className="font-medium text-[#1F2A44]">{fmtDate(profile.fyEndDate)}</dd>
          <dt className="text-[#5C6B85]">Current Financial Year</dt>
          <dd>
            <span className="rounded-full bg-[#003985] px-3 py-0.5 text-xs font-bold text-white">
              {formatFYLabel(profile.fyStartDate, profile.fyEndDate)}
            </span>
          </dd>
          <dt className="text-[#5C6B85]">Set by</dt>
          <dd className="font-medium text-[#1F2A44]">
            {profile.fySetBy || '—'}
            {profile.fySetOn ? ` on ${fmtDate(profile.fySetOn)}` : ''}
          </dd>
        </dl>
      </div>
    </div>
  );
}

/* ==========================================================================
   BUSINESS HOURS TAB
   ========================================================================== */

interface BusinessHours {
  id: string;
  name: string;
  days: boolean[];
  start: string;
  end: string;
}

function BusinessHoursTab({ notify }: { notify: (t: string, tone?: 'success' | 'error') => void }) {
  const [items, setItems] = usePersisted<BusinessHours[]>(HOURS_KEY, []);
  const [editing, setEditing] = useState<BusinessHours | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [err, setErr] = useState('');
  const [toDelete, setToDelete] = useState<BusinessHours | null>(null);

  const openNew = () => {
    setEditing({ id: uid(), name: '', days: [false, true, true, true, true, true, false], start: '09:30', end: '18:30' });
    setIsNew(true);
    setErr('');
  };

  const save = () => {
    if (!editing) return;
    if (!editing.name.trim()) return setErr('Enter a name for these business hours.');
    if (!editing.days.some(Boolean)) return setErr('Select at least one working day.');
    if (editing.end <= editing.start) return setErr('End time must be after start time.');
    setItems((prev) =>
      isNew ? [...prev, { ...editing, name: editing.name.trim() }] : prev.map((i) => (i.id === editing.id ? { ...editing, name: editing.name.trim() } : i)),
    );
    setEditing(null);
    notify(isNew ? 'Business hours created.' : 'Business hours updated.');
  };

  return (
    <div className="space-y-5 p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <h2 className="text-lg font-bold text-[#003985]">Business Hours</h2>
          <p className="text-sm text-[#5C6B85]">
            Business hours define the operating hours of your organization, so activities are planned within them.
          </p>
        </div>
        <button type="button" onClick={openNew} className={btnBlue}>
          <Plus className="h-4 w-4" />
          New Business Hours
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C9D3E4] py-14 text-center">
          <Clock className="mx-auto h-8 w-8 text-[#003985]/40" />
          <p className="mt-2 text-sm font-semibold text-[#003985]">No business hours yet</p>
          <p className="text-xs text-[#5C6B85]">Create your first set of working hours to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {items.map((h) => (
            <div key={h.id} className="rounded-xl border border-[#E1E6EF] bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#003985]">{h.name}</p>
                  <p className="text-xs text-[#5C6B85]">
                    {h.start} – {h.end}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    aria-label="Edit"
                    onClick={() => {
                      setEditing(h);
                      setIsNew(false);
                      setErr('');
                    }}
                    className="rounded p-1.5 text-[#003985] hover:bg-[#E6F1FB]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete"
                    onClick={() => setToDelete(h)}
                    className="rounded p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="mt-3 flex gap-1.5">
                {DAYS.map((d, i) => (
                  <span
                    key={d}
                    className={`rounded px-2 py-1 text-[11px] font-semibold ${h.days[i] ? 'bg-[#003985] text-white' : 'bg-slate-100 text-slate-400'
                      }`}
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <Modal
          title={isNew ? 'New Business Hours' : 'Edit Business Hours'}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button type="button" onClick={() => setEditing(null)} className={btnGhost}>
                Cancel
              </button>
              <button type="button" onClick={save} className={btnOrange}>
                Save
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <Field label="Name" required>
              <input
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="e.g. General Shift"
                className={inputCls()}
              />
            </Field>
            <Field label="Working days" required>
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map((d, i) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setEditing({ ...editing, days: editing.days.map((v, j) => (j === i ? !v : v)) })}
                    className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${editing.days[i]
                        ? 'border-[#003985] bg-[#003985] text-white'
                        : 'border-[#D4D4D4] bg-white text-[#5C6B85]'
                      }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Start time">
                <input type="time" value={editing.start} onChange={(e) => setEditing({ ...editing, start: e.target.value })} className={inputCls()} />
              </Field>
              <Field label="End time">
                <input type="time" value={editing.end} onChange={(e) => setEditing({ ...editing, end: e.target.value })} className={inputCls()} />
              </Field>
            </div>
            {err && (
              <p className="flex items-center gap-1 text-xs text-red-600">
                <AlertCircle className="h-3 w-3" />
                {err}
              </p>
            )}
          </div>
        </Modal>
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete business hours?"
          message={`"${toDelete.name}" will be removed permanently.`}
          confirmLabel="Delete"
          danger
          onCancel={() => setToDelete(null)}
          onConfirm={() => {
            setItems((p) => p.filter((i) => i.id !== toDelete.id));
            setToDelete(null);
            notify('Business hours deleted.');
          }}
        />
      )}
    </div>
  );
}

/* ==========================================================================
   HOLIDAYS TAB
   ========================================================================== */

interface Holiday {
  id: string;
  name: string;
  date: string;
}

function HolidaysTab({ notify }: { notify: (t: string, tone?: 'success' | 'error') => void }) {
  const [holidays, setHolidays] = usePersisted<Holiday[]>(HOLIDAYS_KEY, []);
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [draft, setDraft] = useState<Holiday[]>([]);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [err, setErr] = useState('');
  const [showSuggested, setShowSuggested] = useState(false);

  const years = [thisYear - 1, thisYear, thisYear + 1, thisYear + 2];
  const inYear = (list: Holiday[]) =>
    list.filter((h) => h.date.startsWith(String(year))).sort((a, b) => a.date.localeCompare(b.date));

  const suggested = [
    { name: 'Republic Day', date: `${year}-01-26` },
    { name: 'Maharashtra Day', date: `${year}-05-01` },
    { name: 'Independence Day', date: `${year}-08-15` },
    { name: 'Gandhi Jayanti', date: `${year}-10-02` },
    { name: 'Christmas', date: `${year}-12-25` },
  ];

  const addHoliday = (n: string, d: string) => {
    if (!n.trim()) return setErr('Enter a holiday name.');
    if (!d) return setErr('Select a holiday date.');
    if (!d.startsWith(String(year))) return setErr(`Date must fall in ${year}.`);
    if (draft.some((h) => h.date === d)) return setErr('A holiday already exists on this date.');
    setDraft((p) => [...p, { id: uid(), name: n.trim(), date: d }]);
    setName('');
    setDate('');
    setErr('');
  };

  const startEdit = () => {
    setDraft(holidays);
    setMode('edit');
    setErr('');
    setShowSuggested(false);
  };

  const list = mode === 'edit' ? inYear(draft) : inYear(holidays);

  if (mode === 'edit') {
    return (
      <div>
        <div className="space-y-5 p-5 md:p-6">
          <h2 className="text-lg font-bold text-[#003985]">Create Holiday List</h2>
          <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Note: Holidays added here will influence other CRM features such as attendance and leave.
          </p>

          <div className="grid max-w-md grid-cols-[100px_1fr] items-center gap-3">
            <span className="text-sm font-semibold text-[#5C6B85]">Select year</span>
            <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={inputCls()}>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-bold text-[#003985]">Holiday list</h3>
            <div className="max-w-2xl rounded-xl border border-[#E1E6EF] bg-[#F8FAFD] p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_190px_auto]">
                <Field label="Holiday name">
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Holiday name" className={inputCls()} />
                </Field>
                <Field label="Holiday date">
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls()} />
                </Field>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => addHoliday(name, date)}
                    aria-label="Add holiday"
                    className="flex h-10 w-10 items-center justify-center rounded-md bg-[#003985] text-white hover:bg-[#002d6b]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {err && (
                <p className="mt-2 flex items-center gap-1 text-xs text-red-600">
                  <AlertCircle className="h-3 w-3" />
                  {err}
                </p>
              )}

              {list.length > 0 && (
                <ul className="mt-4 divide-y divide-[#E1E6EF] rounded-lg border border-[#E1E6EF] bg-white">
                  {list.map((h) => (
                    <li key={h.id} className="flex items-center justify-between px-3 py-2 text-sm">
                      <span className="font-medium text-[#1F2A44]">{h.name}</span>
                      <span className="flex items-center gap-3 text-xs text-[#5C6B85]">
                        {fmtDate(h.date)}
                        <button
                          type="button"
                          aria-label="Remove holiday"
                          onClick={() => setDraft((p) => p.filter((x) => x.id !== h.id))}
                          className="rounded p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowSuggested((p) => !p)}
              className="mt-3 text-sm font-semibold text-[#0176D3] hover:underline"
            >
              {showSuggested ? 'Hide suggested holidays' : 'Suggested holidays'}
            </button>
            {showSuggested && (
              <div className="mt-2 flex max-w-2xl flex-wrap gap-2">
                {suggested.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => addHoliday(s.name, s.date)}
                    className="rounded-full border border-[#C9D3E4] bg-white px-3 py-1 text-xs font-semibold text-[#003985] hover:bg-[#E6F1FB]"
                  >
                    + {s.name} · {fmtDate(s.date)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="sticky bottom-0 z-20 flex items-center gap-2 border-t border-[#E1E6EF] bg-white px-5 py-3 md:px-6">
          <button
            type="button"
            onClick={() => {
              setHolidays(draft);
              setMode('view');
              notify('Holiday list saved.');
            }}
            className={btnOrange}
          >
            Save
          </button>
          <button type="button" onClick={() => setMode('view')} className={btnGhost}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#003985]">Holiday Details</h2>
          <p className="text-sm text-[#5C6B85]">Create a list of holidays for your organization.</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={`${inputCls()} w-28`}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button type="button" onClick={startEdit} className={btnBlue}>
            {holidays.length ? 'Edit Holiday List' : 'Create Holiday List'}
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C9D3E4] py-14 text-center">
          <CalendarDays className="mx-auto h-8 w-8 text-[#003985]/40" />
          <p className="mt-2 text-sm font-semibold text-[#003985]">No holidays for {year}</p>
          <p className="text-xs text-[#5C6B85]">Use Create Holiday List to add them.</p>
        </div>
      ) : (
        <div className="max-w-2xl overflow-hidden rounded-xl border border-[#E1E6EF]">
          <table className="w-full text-sm">
            <thead className="bg-[#F1F4FA] text-left text-xs font-semibold text-[#5C6B85]">
              <tr className="divide-x divide-[#D4D4D4]">
                <th className="px-4 py-2.5">Holiday name</th>
                <th className="px-4 py-2.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E6EF]">
              {list.map((h) => (
                <tr key={h.id}>
                  <td className="px-4 py-2.5 font-medium text-[#1F2A44]">{h.name}</td>
                  <td className="px-4 py-2.5 text-[#5C6B85]">{fmtDate(h.date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   CURRENCIES TAB
   ========================================================================== */

interface CurrencyItem {
  id: string;
  code: string;
  name: string;
  rate: number;
}

const CURRENCY_CATALOG = [
  { code: 'USD', name: 'US Dollar' },
  { code: 'EUR', name: 'Euro' },
  { code: 'GBP', name: 'British Pound' },
  { code: 'AED', name: 'UAE Dirham' },
  { code: 'SGD', name: 'Singapore Dollar' },
  { code: 'JPY', name: 'Japanese Yen' },
];

function CurrenciesTab({ notify }: { notify: (t: string, tone?: 'success' | 'error') => void }) {
  const [items, setItems] = usePersisted<CurrencyItem[]>(CURRENCIES_KEY, []);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [rate, setRate] = useState('');
  const [err, setErr] = useState('');
  const [toDelete, setToDelete] = useState<CurrencyItem | null>(null);

  const available = CURRENCY_CATALOG.filter((c) => !items.some((i) => i.code === c.code));

  const add = () => {
    const meta = CURRENCY_CATALOG.find((c) => c.code === code);
    const r = Number(rate);
    if (!meta) return setErr('Select a currency.');
    if (!rate || Number.isNaN(r) || r <= 0) return setErr('Enter an exchange rate greater than 0.');
    setItems((p) => [...p, { id: uid(), code: meta.code, name: meta.name, rate: r }]);
    setOpen(false);
    setCode('');
    setRate('');
    setErr('');
    notify(`${meta.code} added.`);
  };

  return (
    <div className="space-y-5 p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <h2 className="text-lg font-bold text-[#003985]">Currencies</h2>
          <p className="text-sm text-[#5C6B85]">
            Your home currency is Indian Rupee. Add other currencies with an exchange rate for foreign transactions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setErr('');
          }}
          disabled={available.length === 0}
          className={`${btnBlue} disabled:cursor-not-allowed disabled:opacity-50`}
        >
          <Plus className="h-4 w-4" />
          Add Currency
        </button>
      </div>

      <div className="max-w-3xl overflow-hidden rounded-xl border border-[#E1E6EF]">
        <table className="w-full text-sm">
          <thead className="bg-[#F1F4FA] text-left text-xs font-semibold text-[#5C6B85]">
            <tr className="divide-x divide-[#D4D4D4]">
              <th className="px-4 py-2.5">Currency</th>
              <th className="px-4 py-2.5">Code</th>
              <th className="px-4 py-2.5">Rate (1 unit in INR)</th>
              <th className="w-12 px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E1E6EF]">
            <tr className="bg-[#F8FAFD]">
              <td className="px-4 py-2.5 font-medium text-[#1F2A44]">
                Indian Rupee{' '}
                <span className="ml-1 rounded-full bg-[#ED691D]/15 px-2 py-0.5 text-[10px] font-bold text-[#ED691D]">
                  Home
                </span>
              </td>
              <td className="px-4 py-2.5 font-mono text-[#5C6B85]">INR</td>
              <td className="px-4 py-2.5 text-[#5C6B85]">1.00</td>
              <td />
            </tr>
            {items.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-2.5 font-medium text-[#1F2A44]">{c.name}</td>
                <td className="px-4 py-2.5 font-mono text-[#5C6B85]">{c.code}</td>
                <td className="px-4 py-2.5 text-[#5C6B85]">{c.rate.toFixed(2)}</td>
                <td className="px-4 py-2.5">
                  <button
                    type="button"
                    aria-label={`Remove ${c.code}`}
                    onClick={() => setToDelete(c)}
                    className="rounded p-1 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <Modal
          title="Add Currency"
          onClose={() => setOpen(false)}
          footer={
            <>
              <button type="button" onClick={() => setOpen(false)} className={btnGhost}>
                Cancel
              </button>
              <button type="button" onClick={add} className={btnOrange}>
                Add
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <Field label="Currency" required>
              <select value={code} onChange={(e) => setCode(e.target.value)} className={inputCls()}>
                <option value="">Select currency</option>
                {available.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Exchange rate (1 unit in INR)" required>
              <input
                type="number"
                min="0"
                step="0.01"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className={inputCls()}
              />
            </Field>
            {err && (
              <p className="flex items-center gap-1 text-xs text-red-600">
                <AlertCircle className="h-3 w-3" />
                {err}
              </p>
            )}
          </div>
        </Modal>
      )}

      {toDelete && (
        <ConfirmDialog
          title="Remove currency?"
          message={`${toDelete.code} will be removed from your currency list.`}
          confirmLabel="Remove"
          danger
          onCancel={() => setToDelete(null)}
          onConfirm={() => {
            setItems((p) => p.filter((i) => i.id !== toDelete.id));
            setToDelete(null);
            notify('Currency removed.');
          }}
        />
      )}
    </div>
  );
}

/* ==========================================================================
   SETTINGS SECTIONS (HUB + LEFT NAV)
   ========================================================================== */

type SectionId = 'Company Profile' | 'Dynamic RBAC' | 'Subscription' | 'Security' | 'Audit Logs';
type CompanyTab = 'Company Details' | 'Financial Year' | 'Business Hours' | 'Holidays' | 'Currencies';

const COMPANY_TABS: CompanyTab[] = [
  'Company Details',
  'Financial Year',
  'Business Hours',
  'Holidays',
  'Currencies',
];

const SETTINGS_OPTIONS: {
  id: SectionId;
  description: string;
  items: string[];
  Icon: typeof Building2;
}[] = [
    {
      id: 'Company Profile',
      description: 'Manage your company information, logo, address, GSTIN, and financial year.',
      items: COMPANY_TABS,
      Icon: Building2,
    },
    {
      id: 'Dynamic RBAC',
      description: 'Configure roles, permissions, and module-level access control.',
      items: ['Roles & Permissions', 'Module Access', 'Approval Matrices'],
      Icon: ShieldCheck,
    },
    {
      id: 'Subscription',
      description: 'Manage your Pixtron CRM plan, seats, billing cycle, and invoices.',
      items: ['Current Plan', 'User Licenses', 'Billing History'],
      Icon: CreditCard,
    },
    {
      id: 'Security',
      description: 'Password policies, two-factor authentication, and session controls.',
      items: ['Password Policy', 'Two-Factor Auth', 'Session Timeout'],
      Icon: Lock,
    },
    {
      id: 'Audit Logs',
      description: 'Track system-wide administrative actions and record changes.',
      items: ['User Activity', 'Data Changes', 'Export Logs'],
      Icon: FileText,
    },
  ];

/* ==========================================================================
   MAIN COMPONENT
   ========================================================================== */

interface SettingsProps {
  /** Called when the user leaves Settings (top-left back arrow). Wire this to your router. */
  onClose?: () => void;
  onLogout?: () => void;
  renewalOnly?: boolean;
}

function DemoSettings({ onClose, live = false }: SettingsProps & { live?: boolean }) {
  const [section, setSection] = useState<SectionId | 'hub'>('hub');
  const [tab, setTab] = useState<CompanyTab>('Company Details');
  const [hubSearch, setHubSearch] = useState('');
  const [liveRoles, setLiveRoles] = useState<string[] | null>(null);
  const [liveAccessError, setLiveAccessError] = useState('');
  const [liveAuditRead, setLiveAuditRead] = useState(false);
  const [liveSection, setLiveSection] = useState<LiveSection>('Security');
  const [selectedLiveItem, setSelectedLiveItem] = useState('');
  const [liveTenantId, setLiveTenantId] = useState<string | null>(null);
  const [liveCompanyLoaded, setLiveCompanyLoaded] = useState(false);
  const [liveCompanyError, setLiveCompanyError] = useState('');
  const logoObjectUrl = useRef<string | null>(null);
  const setLiveLogo = (next: string | null) => {
    if (logoObjectUrl.current) URL.revokeObjectURL(logoObjectUrl.current);
    logoObjectUrl.current = next;
    setProfile((current) => ({ ...current, logoUrl: next ?? undefined }));
    setDraft((current) => ({ ...current, logoUrl: next ?? undefined }));
  };
  const refreshLiveLogo = async (tenantId: string) => {
    try {
      const response = await apiRawRequest(`/companies/${tenantId}/logo`);
      setLiveLogo(URL.createObjectURL(await response.blob()));
    } catch {
      setLiveLogo(null);
    }
  };
  useEffect(() => () => { if (logoObjectUrl.current) URL.revokeObjectURL(logoObjectUrl.current); }, []);
  useEffect(() => {
    if (!live) return;
    let active = true;
    getCurrentUser().then((value) => {
      if (!active) return;
      const roles = Array.isArray(value.roles) ? value.roles.filter((role): role is string => typeof role === 'string') : [];
      setLiveRoles(roles);
      if (roles.includes('company_admin') && value.tenant_id) {
        const tenantId = String(value.tenant_id);
        setLiveTenantId(tenantId);
        void apiRequest<{ name: string; email: string; phone: string; address: string; country: string; gst_number: string | null }>(`/companies/${tenantId}`)
          .then((company) => {
            if (!active) return;
            const mapped: CompanyProfileData = {
              ...DEFAULT_COMPANY_PROFILE,
              companyName: company.name, registeredName: '', website: '', addressLine1: company.address,
              addressLine2: '', country: company.country, state: '', city: '', pinCode: '', gstin: company.gst_number ?? '',
              registrationNumber: '', registrationType: '', primaryEmail: company.email, primaryPhone: company.phone,
              alternatePhone: '', supportEmail: '', fyStartDate: '', fyEndDate: '',
            };
            setProfile(mapped); setDraft(mapped); setLiveCompanyLoaded(true);
            void refreshLiveLogo(tenantId);
          }).catch(() => { if (active) setLiveCompanyError('Could not load company profile.'); });
      }
      if (!roles.includes('super_admin') && !roles.includes('company_admin')) {
        void apiRequest<EffectivePermission[]>('/settings/me/permissions').then((grants) => {
          if (active) setLiveAuditRead(grants.some((grant) => grant.module === 'audit' && grant.feature === 'event' && grant.action === 'read' && grant.scope !== null));
        }).catch(() => { if (active) setLiveAuditRead(false); });
      }
    }).catch(() => { if (active) { setLiveRoles(null); setLiveAccessError('Could not verify your Settings access. Please sign in again.'); } });
    return () => { active = false; };
  }, [live]);
  const liveOptions = useMemo(() => {
    if (!live) return SETTINGS_OPTIONS;
    if (!liveRoles) return [];
    const platform = liveRoles.includes('super_admin');
    const admin = liveRoles.includes('company_admin');
    const items: Partial<Record<SectionId, string[]>> = platform ? {
      'Company Profile': ['Companies'],
      Subscription: ['Modules & Plans', 'Renewals'],
      Security: ['Security Policy', 'Password Change', 'My Sessions'],
      'Audit Logs': ['Audit Logs'],
    } : admin ? {
      'Company Profile': ['Company Details'],
      'Dynamic RBAC': ['Roles & Permissions'],
      Subscription: ['Current Plan', 'Billing History', 'Renewal Requests'],
      Security: ['Security Policy', 'Password Change', 'My Sessions', 'Company Sessions'],
      'Audit Logs': ['Audit Logs'],
    } : {
      Security: ['Security Policy', 'Password Change', 'My Sessions'],
      ...(liveAuditRead ? { 'Audit Logs': ['Audit Logs'] } : {}),
    };
    return SETTINGS_OPTIONS.filter((option) => items[option.id]?.length).map((option) => ({ ...option, items: items[option.id]! }));
  }, [live, liveRoles, liveAuditRead]);

  // Company profile state
  const [profile, setProfile] = useState<CompanyProfileData>(() => getSavedCompanyProfile());
  const [draft, setDraft] = useState<CompanyProfileData>(profile);
  const [isEditing, setIsEditing] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Financial year state
  const [fyManaging, setFyManaging] = useState(false);
  const [fyDraft, setFyDraft] = useState<FyDraft>({ type: 'standard', month: 3, start: '', end: '' });
  const [fyError, setFyError] = useState('');
  const [fyConfirm, setFyConfirm] = useState(false);

  // Guards + toast
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const notify = (text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 2800);
  };

  const companyDirty = isEditing && JSON.stringify(draft) !== JSON.stringify(profile);
  const fyDirty =
    fyManaging &&
    (() => {
      const cur = fyDraft.type === 'standard' ? standardFY(fyDraft.month) : { start: fyDraft.start, end: fyDraft.end };
      return cur.start !== profile.fyStartDate || cur.end !== profile.fyEndDate || fyDraft.type !== (profile.fyType ?? 'standard');
    })();

  const resetEditors = () => {
    setIsEditing(false);
    setDraft(profile);
    setErrors({});
    setFyManaging(false);
    setFyError('');
  };

  const guarded = (action: () => void) => {
    if (companyDirty || fyDirty) setPending(() => action);
    else {
      resetEditors();
      action();
    }
  };

  const persistProfile = (next: CompanyProfileData) => {
    setProfile(next);
    setDraft(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  // ---- Company details actions
  const saveCompany = () => {
    if (live) {
      if (!liveTenantId) return;
      if (!draft.primaryEmail.trim() || !draft.primaryPhone.trim() || !draft.addressLine1.trim()) {
        notify('Company email, phone and address are required.', 'error'); return;
      }
      void apiRequest(`/companies/${liveTenantId}`, { method: 'PATCH', body: {
        email: draft.primaryEmail.trim(), phone: draft.primaryPhone.trim(), address: draft.addressLine1.trim(),
      } }).then(() => {
        setProfile((current) => ({ ...current, primaryEmail: draft.primaryEmail.trim(), primaryPhone: draft.primaryPhone.trim(), addressLine1: draft.addressLine1.trim() }));
        setIsEditing(false); notify('Company profile updated.');
      }).catch(() => notify('Company profile update failed.', 'error'));
      return;
    }
    const errs = validateCompany(draft);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      notify('Please fix the highlighted fields before saving.', 'error');
      return;
    }
    persistProfile({
      ...draft,
      companyName: draft.companyName.trim(),
      registeredName: draft.registeredName.trim(),
      gstin: draft.gstin.trim().toUpperCase(),
    });
    setIsEditing(false);
    notify('Company profile updated successfully.');
  };

  const cancelCompany = () => {
    if (companyDirty) setPending(() => () => undefined);
    else resetEditors();
  };

  // ---- Financial year actions
  const startManageFy = () => {
    setFyDraft({
      type: profile.fyType ?? 'standard',
      month: profile.fyStartDate ? parseIso(profile.fyStartDate).getMonth() : 3,
      start: profile.fyStartDate,
      end: profile.fyEndDate,
    });
    setFyError('');
    setFyManaging(true);
  };

  const trySaveFy = () => {
    const range = fyDraft.type === 'standard' ? standardFY(fyDraft.month) : { start: fyDraft.start, end: fyDraft.end };
    if (!range.start || !range.end) return setFyError('Select both a start date and an end date.');
    const days = (parseIso(range.end).getTime() - parseIso(range.start).getTime()) / 86400000 + 1;
    if (days <= 0) return setFyError('End date must be after the start date.');
    if (days < 350 || days > 380) {
      return setFyError('A financial year must span about 12 months (350–380 days).');
    }
    setFyError('');
    const changed =
      range.start !== profile.fyStartDate ||
      range.end !== profile.fyEndDate ||
      fyDraft.type !== (profile.fyType ?? 'standard');
    if (!changed) {
      setFyManaging(false);
      return;
    }
    setFyConfirm(true);
  };

  const commitFy = () => {
    const range = fyDraft.type === 'standard' ? standardFY(fyDraft.month) : { start: fyDraft.start, end: fyDraft.end };
    const now = new Date();
    persistProfile({
      ...profile,
      fyType: fyDraft.type,
      fyStartDate: range.start,
      fyEndDate: range.end,
      fySetBy: 'Admin',
      fySetOn: toIso(now.getFullYear(), now.getMonth(), now.getDate()),
    });
    setFyConfirm(false);
    setFyManaging(false);
    notify(`Financial year updated to ${formatFYLabel(range.start, range.end)}.`);
  };

  const leave = () =>
    guarded(() => {
      if (live && section !== 'hub') { setSection('hub'); return; }
      if (onClose) onClose();
      else window.history.back();
    });

  const filteredHub = useMemo(() => {
    const q = hubSearch.trim().toLowerCase();
    if (!q) return liveOptions;
    return liveOptions.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.description.toLowerCase().includes(q) ||
        o.items.some((i) => i.toLowerCase().includes(q)),
    );
  }, [hubSearch, liveOptions]);

  const resolveLiveSection = (id: SectionId, item?: string): LiveSection => {
    if (id === 'Company Profile') return liveRoles?.includes('super_admin') ? 'Companies' : 'Company Profile';
    if (id === 'Dynamic RBAC') return 'Roles & Permissions';
    if (id === 'Subscription') return liveRoles?.includes('super_admin') ? item === 'Renewals' ? 'Renewals' : 'Modules & Plans' : 'Subscription';
    if (id === 'Audit Logs') return 'Audit Logs';
    if (item === 'Password Change') return 'Password';
    if (item === 'My Sessions' || item === 'Company Sessions') return item;
    return 'Security';
  };

  const openSection = (id: SectionId, itemTab?: string) => {
    guarded(() => {
      setSection(id);
      if (live) {
        const nextItem = itemTab ?? liveOptions.find((option) => option.id === id)?.items[0] ?? '';
        setSelectedLiveItem(nextItem);
        setLiveSection(resolveLiveSection(id, nextItem));
      }
      if (id === 'Company Profile') {
        setTab(COMPANY_TABS.includes(itemTab as CompanyTab) ? (itemTab as CompanyTab) : 'Company Details');
      }
    });
  };

  /* ---------------- render ---------------- */
  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#F1F4FA] text-[#1F2A44]">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[#E1E6EF] bg-white px-3 sm:px-5">
        <button
          type="button"
          onClick={leave}
          aria-label="Back to CRM"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E6F1FB] text-[#003985] transition hover:bg-[#d3e6f8]"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <nav className="flex min-w-0 items-center gap-1.5 text-sm">
          <button
            type="button"
            onClick={() => guarded(() => setSection('hub'))}
            className={`font-bold ${section === 'hub' ? 'text-[#003985]' : 'text-[#5C6B85] hover:text-[#003985]'}`}
          >
            Settings
          </button>
          {section !== 'hub' && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <span className="truncate font-bold text-[#003985]">{section}</span>
            </>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {section === 'hub' && (
            <div className="relative hidden w-72 sm:block">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={hubSearch}
                onChange={(e) => setHubSearch(e.target.value)}
                placeholder="Search settings"
                className="h-9 w-full rounded-lg border border-[#D4D4D4] bg-[#F8FAFD] pl-9 pr-3 text-sm focus:border-[#003985] focus:outline-none focus:ring-2 focus:ring-[#003985]/10"
              />
            </div>
          )}
        </div>
      </header>

      {/* Body */}
      {section === 'hub' ? (
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-[1400px]">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
              <h1 className="text-2xl font-bold text-[#003985]">Setup</h1>
              <div className="relative sm:hidden">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  value={hubSearch}
                  onChange={(e) => setHubSearch(e.target.value)}
                  placeholder="Search settings"
                  className="h-9 w-full rounded-lg border border-[#D4D4D4] bg-white pl-9 pr-3 text-sm focus:border-[#003985] focus:outline-none"
                />
              </div>
            </div>

            {live && liveAccessError && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{liveAccessError}</p>}
            {live && !liveRoles && !liveAccessError && <p className="py-8 text-sm text-[#5C6B85]">Loading your Settings access…</p>}
            {filteredHub.length === 0 && (!live || !!liveRoles) ? (
              <p className="py-16 text-center text-sm text-[#5C6B85]">No settings match “{hubSearch}”.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                {filteredHub.map((opt) => {
                  const Icon = opt.Icon;
                  return (
                    <div
                      key={opt.id}
                      className="rounded-2xl border border-[#E1E6EF] bg-white p-5 transition hover:border-[#003985]/40 hover:shadow-md"
                    >
                      <button
                        type="button"
                        onClick={() => openSection(opt.id)}
                        className="mb-3 flex w-full items-center gap-2.5 text-left"
                      >
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#003985] text-white">
                          <Icon className="h-5 w-5" />
                        </span>
                        <h2 className="text-base font-bold text-[#003985]">{opt.id}</h2>
                      </button>
                      <ul className="space-y-0.5 text-sm">
                        {opt.items.map((item) => (
                          <li key={item}>
                            <button
                              type="button"
                              onClick={() => openSection(opt.id, item)}
                              className="w-full rounded px-2 py-1 text-left text-[#5C6B85] transition hover:bg-[#FDEBDD] hover:text-[#ED691D]"
                            >
                              {item}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Left nav */}
          <aside className="shrink-0 border-b border-[#E1E6EF] bg-white md:w-60 md:border-b-0 md:border-r">
            <ul className="flex gap-1 overflow-x-auto p-2 md:flex-col md:gap-0.5 md:p-3">
              {liveOptions.map((o) => {
                const active = section === o.id;
                const Icon = o.Icon;
                return (
                  <li key={o.id} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => openSection(o.id)}
                      className={`flex w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition ${active
                          ? 'bg-[#003985] text-white'
                          : 'text-[#003985] hover:bg-[#E6F1FB]'
                        }`}
                    >
                      <Icon className={`h-4 w-4 ${active ? 'text-[#ED691D]' : ''}`} />
                      {o.id}
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          {/* Content */}
          <main className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
            {live ? <div className="mx-auto max-w-5xl space-y-4">
              <h1 className="px-1 text-xl font-bold text-[#003985]">{section}</h1>
              {section !== 'Security' && !(section === 'Subscription' && liveRoles?.includes('company_admin')) && <div className="flex gap-1 overflow-x-auto rounded-xl border border-[#E1E6EF] bg-white px-2 sm:px-4">
                {liveOptions.find((option) => option.id === section)?.items.map((item) => {
                  const target = resolveLiveSection(section as SectionId, item);
                  return <button key={item} type="button" onClick={() => { setSelectedLiveItem(item); setLiveSection(target); }} className={`relative shrink-0 px-3 py-3.5 text-sm transition ${selectedLiveItem === item ? 'font-bold text-[#003985]' : 'font-medium text-[#5C6B85] hover:text-[#003985]'}`}>{item}{selectedLiveItem === item && <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t bg-[#ED691D]" />}</button>;
                })}
              </div>}
              {liveSection === 'Company Profile' && liveTenantId ? <div className="overflow-hidden rounded-xl border border-[#E1E6EF] bg-white">
                {!liveCompanyLoaded && !liveCompanyError && <p className="p-5 text-sm text-[#5C6B85]">Loading company profile…</p>}
                {liveCompanyError && <p role="alert" className="p-5 text-sm text-red-700">{liveCompanyError}</p>}
                {liveCompanyLoaded && <CompanyDetailsTab
                  live profile={profile} draft={draft} setDraft={setDraft} isEditing={isEditing} isDirty={companyDirty}
                  errors={errors} setErrors={setErrors} onEdit={() => { setDraft(profile); setErrors({}); setIsEditing(true); }}
                  onSave={saveCompany} onCancel={cancelCompany} notify={notify}
                  onLogoUpload={(file) => {
                    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024) {
                      notify('Use a PNG or JPEG logo up to 2 MiB.', 'error'); return;
                    }
                    void apiRawRequest(`/companies/${liveTenantId}/logo`, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file })
                      .then(() => refreshLiveLogo(liveTenantId)).then(() => notify('Company logo updated.'))
                      .catch(() => notify('Logo upload failed.', 'error'));
                  }}
                  onLogoRemove={() => {
                    if (!window.confirm('Remove the company logo?')) return;
                    void apiRawRequest(`/companies/${liveTenantId}/logo`, { method: 'DELETE' })
                      .then(() => { setLiveLogo(null); notify('Company logo removed.'); })
                      .catch(() => notify('Logo removal failed.', 'error'));
                  }}
                />}
              </div> : <LiveSettingsPanel section={liveSection} view={selectedLiveItem} />}
            </div> : <>
            {section === 'Company Profile' && (
              <div className="mx-auto max-w-5xl">
                <div className="mb-3 px-1">
                  <h1 className="text-xl font-bold text-[#003985]">Company Profile</h1>
                  <p className="text-sm text-[#5C6B85]">Manage your company information and business details.</p>
                </div>

                <div className="overflow-hidden rounded-xl border border-[#E1E6EF] bg-white">
                  {/* Tabs */}
                  <div className="flex overflow-x-auto border-b border-[#E1E6EF] px-2 sm:px-4">
                    {COMPANY_TABS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => t !== tab && guarded(() => setTab(t))}
                        className={`relative shrink-0 px-3 py-3.5 text-sm transition sm:px-4 ${tab === t ? 'font-bold text-[#003985]' : 'font-medium text-[#5C6B85] hover:text-[#003985]'
                          }`}
                      >
                        {t}
                        {tab === t && <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t bg-[#ED691D]" />}
                      </button>
                    ))}
                  </div>

                  {tab === 'Company Details' && (
                    <CompanyDetailsTab
                      profile={profile}
                      draft={draft}
                      setDraft={setDraft}
                      isEditing={isEditing}
                      isDirty={companyDirty}
                      errors={errors}
                      setErrors={setErrors}
                      onEdit={() => {
                        setDraft(profile);
                        setErrors({});
                        setIsEditing(true);
                      }}
                      onSave={saveCompany}
                      onCancel={cancelCompany}
                      notify={notify}
                    />
                  )}
                  {tab === 'Financial Year' && (
                    <FinancialYearTab
                      profile={profile}
                      managing={fyManaging}
                      fyDraft={fyDraft}
                      setFyDraft={setFyDraft}
                      fyError={fyError}
                      onManage={startManageFy}
                      onSave={trySaveFy}
                      onCancel={() => (fyDirty ? setPending(() => () => undefined) : setFyManaging(false))}
                    />
                  )}
                  {tab === 'Business Hours' && <BusinessHoursTab notify={notify} />}
                  {tab === 'Holidays' && <HolidaysTab notify={notify} />}
                  {tab === 'Currencies' && <CurrenciesTab notify={notify} />}
                </div>
              </div>
            )}
            {section === 'Dynamic RBAC' && <DynamicRbac />}
            {section === 'Subscription' && <Subscription company={profile} />}
            {section === 'Security' && <Security />}
            {section === 'Audit Logs' && <AuditLogs />}
            </>}
          </main>
        </div>
      )}

      {/* Financial year confirmation */}
      {fyConfirm && (
        <ConfirmDialog
          title="Change financial year?"
          message={
            <>
              Changing the financial year to{' '}
              <strong className="text-[#003985]">
                {fyDraft.type === 'standard'
                  ? formatFYLabel(standardFY(fyDraft.month).start, standardFY(fyDraft.month).end)
                  : formatFYLabel(fyDraft.start, fyDraft.end)}
              </strong>{' '}
              may affect existing financial records and reporting periods. Do you want to continue?
            </>
          }
          confirmLabel="Confirm & Save"
          onCancel={() => setFyConfirm(false)}
          onConfirm={commitFy}
        />
      )}

      {/* Discard confirmation */}
      {pending && (
        <ConfirmDialog
          title="Discard unsaved changes?"
          message="You have unsaved changes. If you continue, they will be lost."
          confirmLabel="Discard"
          cancelLabel="Keep editing"
          danger
          onCancel={() => setPending(null)}
          onConfirm={() => {
            const run = pending;
            setPending(null);
            resetEditors();
            run();
          }}
        />
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-[130] flex max-w-sm items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-lg ${toast.tone === 'error' ? 'bg-red-600' : 'bg-[#003985]'
            }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#ED691D]" />
          )}
          {toast.text}
        </div>
      )}
    </div>
  );
}

export function Settings(props: SettingsProps) {
  if (import.meta.env.VITE_AUTH_MODE !== 'demo') {
    return props.renewalOnly ? <LiveSettings {...props} /> : <DemoSettings {...props} live />;
  }
  return <DemoSettings {...props} />;
}

export default Settings;
