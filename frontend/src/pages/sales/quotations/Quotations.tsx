import { useMemo, useState } from 'react';
import { ArrowLeft, Check, Eye, FileText, Pencil, PenLine, Plus, Printer, Search, Send, Trash2 } from 'lucide-react';
import EmptyBoxIllustration from '../../../components/EmptyBoxIllustration';


/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */
type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'AED' | 'GBP' | 'SGD';
type QuotationStatus = 'Draft' | 'Pending Approval' | 'Approved';
type FormView = 'form' | 'template';

interface ListItem {
  id: string;
  text: string;
}
interface PairRow {
  id: string;
  label: string;
  value: string;
}
interface PriceRow {
  id: string;
  description: string;
  quantity: string;
  price: string; // kept as string so the field can stay empty (shows "-")
}

interface CoverImage {
  src: string;
  name: string;
}

interface QuotationDoc {
  // header
  title: string;
  place: string;
  date: string; // ISO
  currency: CurrencyCode;
  // addressee
  toCompany: string;
  toAddress: string;
  attention: string;
  referenceNo: string;
  revision: string;
  subject: string;
  intro: ListItem[];
  // sign-off  ({{company}} in any text = PIXTRON.name)
  signatory: string;
  designation: string;
  phone: string;
  email: string;
  // front page: only these change per customer (letterhead is constant, see PIXTRON)
  showCover: boolean;
  coverImage: CoverImage | null; // machine / product photo
  customerLogo: CoverImage | null; // customer company logo
  // offer summary
  summaryTitle: string;
  summary: PairRow[];
  summaryNote: string;
  // scope
  scopeTitle: string;
  scope: ListItem[];
  basisTitle: string;
  basis: PairRow[];
  inputsTitle: string;
  inputs: ListItem[];
  precedenceLabel: string;
  precedenceText: string;
  // commercial
  commercialTitle: string;
  priceRows: PriceRow[];
  priceNote: string;
  showTax: boolean;
  gstPct: number;
  notesTitle: string;
  notes: ListItem[];
  // terms
  termsTitle: string;
  terms: PairRow[];
  generalTitle: string;
  general: ListItem[];
  // MSME
  showMsme: boolean;
  msmeTitle: string;
  msmeIntro: string;
  msmePoints: ListItem[];
  msmeClosing: string;
}

interface QuotationRecord {
  id: string;
  status: QuotationStatus;
  doc: QuotationDoc;
}

/* ------------------------------------------------------------------ */
/* Constants & helpers                                                 */
/* ------------------------------------------------------------------ */
const CURRENCIES: { code: CurrencyCode; symbol: string; locale: string }[] = [
  { code: 'INR', symbol: '₹', locale: 'en-IN' },
  { code: 'USD', symbol: '$', locale: 'en-US' },
  { code: 'EUR', symbol: '€', locale: 'de-DE' },
  { code: 'AED', symbol: 'AED ', locale: 'en-AE' },
  { code: 'GBP', symbol: '£', locale: 'en-GB' },
  { code: 'SGD', symbol: 'S$', locale: 'en-SG' },
];

/**
 * CONSTANT LETTERHEAD (appears at the top of every page after the front page).
 * It is not editable per quotation. Change it once here if the company details change.
 */
const PIXTRON = {
  name: 'Pixtron Systems',
  addressLines: ['[Address Line 1]', 'Pune, Maharashtra, India'],
  email: 'sales@pixtron.in',
  website: 'www.pixtron.in',
  phone: '+91 XXXXX XXXXX',
};

/** Document colours (taken from the Pixtron logo). */
const C = { navy: '#003985', accent: '#FBB814', tint: '#F4F6FB', line: '#D5D8E6' };
const TODAY_ISO = new Date().toISOString().slice(0, 10);
const uid = () => Math.random().toString(36).slice(2, 10);
const mkList = (arr: string[]): ListItem[] => arr.map((text) => ({ id: uid(), text }));
const mkPairs = (arr: [string, string][]): PairRow[] =>
  arr.map(([label, value]) => ({ id: uid(), label, value }));

const parseNum = (s: string) => {
  const n = parseFloat((s || '').replace(/,/g, ''));
  return Number.isNaN(n) ? 0 : n;
};

const getCurrency = (code: CurrencyCode) => CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];

function formatMoney(amount: number, currency: CurrencyCode): string {
  const cfg = getCurrency(currency);
  return `${cfg.symbol}${amount.toLocaleString(cfg.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatLongDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: '2-digit',
    year: 'numeric',
  });
}

function computeTotals(doc: QuotationDoc) {
  const basic = doc.priceRows.reduce((sum, r) => sum + parseNum(r.price), 0);
  const gst = basic * (Math.max(0, doc.gstPct) / 100);
  return { basic, gst, grand: basic + gst };
}

/* ------------------------------------------------------------------ */
/* Default (blank) quotation content - no real names / numbers         */
/* ------------------------------------------------------------------ */
type Signoff = Pick<QuotationDoc, 'signatory' | 'designation' | 'phone' | 'email'>;

const DEFAULT_SIGNOFF: Signoff = {
  signatory: 'Authorized Signatory',
  designation: 'Designation',
  phone: '+91 XXXXX XXXXX',
  email: PIXTRON.email,
};

function makeDoc(referenceNo: string, signoff: Signoff = DEFAULT_SIGNOFF): QuotationDoc {
  return {
    title: 'MACHINE / PRODUCT NAME',
    place: 'City, Country',
    date: TODAY_ISO,
    currency: 'INR',
    toCompany: 'Customer Company Name',
    toAddress: 'Customer Address Line 1,\nCity, State, Country.',
    attention: 'Contact Person Name',
    referenceNo,
    revision: 'Revision 1.0',
    subject: 'Commercial Offer for [Machine / Product Description]',
    intro: mkList([
      'Thank you for your interest in our solutions.',
      'We refer to the approved User Requirement Specification [URS Reference], Version [00]. We hereby submit our commercial offer for the approved machine configuration.',
      'This commercial offer shall be read together with the above URS. The technical scope, qualifications, deviations, customer responsibilities and exclusions stated in that document remain applicable and form an integral part of this offer. [Add any additional exception or customer email reference here.]',
    ]),
    ...signoff,
    showCover: true,
    coverImage: null,
    customerLogo: null,

    summaryTitle: 'Offer Summary',
    summary: mkPairs([
      ['Machine', '[Machine name / type]'],
      ['Application', '[Application and product details]'],
      ['Rated output', '[Rated speed / output], subject to approved FAT conditions'],
      ['Operating Modes', '[Operating modes]'],
      ['Technical reference', '[Approved technical bid / URS reference / email reference]'],
    ]),
    summaryNote: 'Note: Product details are considered in consultation with customer.',

    scopeTitle: 'Scope at a Glance',
    scope: mkList([
      '[Main machine / sub-system 1 with quantity]',
      '[Main machine / sub-system 2 with quantity]',
      '[Inspection / control / software scope]',
      'Design review, FAT, installation, SAT support, training, manuals, drawings and qualification documentation as stated in the approved technical bid.',
    ]),

    basisTitle: 'Major Technical Basis',
    basis: mkPairs([
      ['Product', '[Product / pack details and size]'],
      ['Consumables', '[Customer-supplied consumables / materials]'],
      ['Arrangement', '[Machine arrangement / configuration]'],
      ['Product flow', '[Left to right / Right to left]'],
      ['Construction', '[Material of construction, subject to approved detailed design]'],
      ['Vision', '[Vision system make / approved alternative]'],
      ['Controls', '[PLC / HMI make / approved alternatives]'],
    ]),

    inputsTitle: 'Customer Inputs and Scope',
    inputs: mkList([
      'Representative samples, defect/challenge samples and sufficient consumables for design trials, internal testing and FAT.',
      'Approved layout, utilities, upstream/downstream interface details, network access and customer IT information.',
      'Customer-side enterprise systems, servers, licenses and related engineering, if applicable.',
      'Utility connections up to the machine, unloading, safe installation access, operators and production-line availability.',
    ]),
    precedenceLabel: 'Technical precedence:',
    precedenceText:
      'In the event of ambiguity, the approved technical bid and mutually approved design documents shall govern the technical scope.',

    commercialTitle: 'Commercial Offer: [Machine Name / Model]',
    priceRows: [
      {
        id: uid(),
        description: '[Main machine description and complete scope of supply]',
        quantity: '1 Set',
        price: '',
      },
      {
        id: uid(),
        description:
          'Integration with pre and post machines. Final configuration and performance are subject to approved samples and trials.',
        quantity: '1 Set',
        price: '',
      },
      { id: uid(), description: 'DQ, IQ, OQ', quantity: '1 Set', price: '' },
      { id: uid(), description: '21CFR Part 11 Compliance', quantity: '1 Set', price: '' },
      {
        id: uid(),
        description: 'Installation, Commissioning and Documentation for a period of 15 days',
        quantity: '1 Set',
        price: '',
      },
    ],
    priceNote: 'Note: Above mentioned prices are basic prices; Taxes are extra as applicable.',
    showTax: false,
    gstPct: 18,

    notesTitle: 'Commercial Notes',
    notes: mkList([
      'Applicable GST and statutory levies will be charged additionally at the time of delivery.',
      'The price excludes customer-scope items and technical exclusions stated in the approved technical bid.',
      'All required dummy trial material in sufficient quantity shall be arranged by the purchaser at its own cost and delivered to {{company}}, [City]. Material sufficient for approximately [24] hours of machine trials shall be provided for machine design, internal trials, individual station testing and final FAT trial of maximum [2-3] hours.',
      'Recommended wear-and-tear spares will be finalized during detailed engineering and may be added to the commercial price schedule before order release.',
    ]),

    termsTitle: 'Terms and Conditions',
    terms: mkPairs([
      ['PRICE', 'Ex-works “{{company}}, [City]”'],
      [
        'WARRANTY',
        'One year from the date of dispatch for part manufacturing defects only. Warranty does not cover spares such as gaskets, seals, filters, electrical bought-out items, etc. It covers only supply of replacement of damaged parts.',
      ],
      [
        'FAT CALL AT [CITY]',
        '[8-10] months after receipt of purchase order, advance and sufficient trial material, whichever is later, without penalty terms. FAT will be conducted at [City], India.',
      ],
      [
        'PAYMENT TERMS',
        '1. 25% advance against confirmed purchase order.\n2. 25% against GA approval.\n3. 40% against proforma invoice after FAT and before dispatch, payable within maximum two weeks from successful FAT completion.\n4. 100% GST clearance before dispatch, if applicable.\n5. 10% within one month after installation and commissioning or within three months of dispatch, whichever is earlier.',
      ],
      ['TAXES', 'GST @18% or Extra as applicable at the time of dispatch.'],
      ['VALIDITY', '30 days.'],
      ['INSURANCE', "In buyer's scope."],
      ['INTEREST', 'Interest at 18% per annum will be charged after the due date.'],
      [
        'UNLOADING',
        'Material dispatched from our end will be unloaded by the customer at its expense at the FOB point.',
      ],
      ['JURISDICTION', 'Any dispute shall be subject to [City] Courts jurisdiction only.'],
      [
        'DEMURRAGE',
        'If the buyer is unable to take delivery of the machine for any reason within the agreed delivery period, demurrage at 2% of the order value per week will be paid by the buyer. No amount shall be returned in case of cancellation of the order.',
      ],
      [
        'TRAVEL, BOARDING AND LODGING FOR INSTALLATION',
        'All to-and-fro air travel expenses, lodging, boarding and local transport for the installation team of maximum three persons shall be arranged by the customer. If installation exceeds 15 days, an additional charge of USD [625] per day, excluding taxes, shall be charged.',
      ],
    ]),

    generalTitle: 'General Conditions',
    general: mkList([
      'Alterations requested after manufacturing or delivery will be charged to the customer and shall be subject to technical feasibility and the force majeure clause.',
      'Any change in product, label, speed, inspection criteria, electronic-record workflow, IT architecture or line interface after design freeze may require technical and commercial revision.',
      'The purchase order must reference this commercial offer and the approved technical bid. Any conflicting purchase-order condition will apply only when expressly accepted in writing by {{company}}.',
    ]),

    showMsme: true,
    msmeTitle: 'MSME Declaration',
    msmeIntro:
      'We wish to inform you that we, {{company}} are registered under the Micro, Small and Medium Enterprises Development Act, 2006 ("MSMED Act, 2006") and we would like to draw your attention to some of the significant provision of MSMED Act, 2006 which are as follows:',
    msmePoints: mkList([
      'Section 15 of the MSMED Act 2006, provides that any buyer who buys goods or avail services from a MSMED registered enterprise is required to make payments within 45 days of the said transaction.',
      'In the event of any delay in payments as per Section 16 of MSMED Act, 2006, buyer shall be liable for payment of compound interest at three times the bank rate notified by Reserve Bank of India.',
      'As per Section 22 of MSMED Act, 2006, buyer is required to explicitly disclose in its books of accounts the amount due to a MSMED registered entity along with the interest payable thereto.',
    ]),
    msmeClosing:
      'As per Section 23 of MSMED Act, 2006, the amount of interest paid or payable by buyer shall not be allowed as deduction for the purpose of computation of income under Income tax Act, 1961.',
  };
}

const INITIAL_QUOTATIONS: QuotationRecord[] = [
  { id: 'qt-1', status: 'Draft', doc: makeDoc('QT-2026-1001') },
];

const PRINT_CSS = `
/* ---- Word-format look (Calibri; 11pt body, 16pt headings) ---- */
.qt-sheet { font-family: Calibri, Carlito, 'Segoe UI', Arial, sans-serif; font-size: 11pt; line-height: 1.35; color: #000; }
.qt-h { color: ${C.navy}; border-bottom: 2px solid ${C.accent}; font-size: 16pt; font-weight: 700; line-height: 1.2;
        margin: 22px 0 10px; padding-bottom: 3px; break-after: avoid; page-break-after: avoid; }
.qt-data { width: 100%; border-collapse: collapse; border-top: 1pt solid ${C.navy}; border-bottom: 1pt solid ${C.navy}; }
.qt-data th { background: ${C.navy}; color: #fff; font-weight: 700; text-align: left; padding: 6px 7px; border: .5pt solid ${C.line}; }
.qt-data td { padding: 6px 7px; border: .5pt solid ${C.line}; vertical-align: top; }
.qt-data td.qt-lbl { background: ${C.tint}; color: ${C.navy}; font-weight: 700; width: 25%; }
.qt-data tr.qt-total td { background: ${C.tint}; font-weight: 700; }
.qt-data th:first-child, .qt-data td:first-child { border-left: none; }
.qt-data th:last-child, .qt-data td:last-child { border-right: none; }
.qt-bullet { color: ${C.accent}; font-size: 8.5pt; line-height: 1.9; flex-shrink: 0; }
.qt-outer { width: 100%; border-collapse: collapse; }
.qt-outer > thead > tr > td, .qt-outer > tbody > tr > td { padding: 0; border: none; }

@media print {
  body * { visibility: hidden !important; }
  #quotation-print-area, #quotation-print-area * { visibility: visible !important; }
  #quotation-print-area {
    position: absolute !important; left: 0; top: 0;
    width: 100% !important; max-width: none !important; min-width: 0 !important;
    margin: 0 !important; box-shadow: none !important; border: none !important;
  }
  #quotation-print-area .qt-data tr, #quotation-print-area .qt-avoid-break { break-inside: avoid; page-break-inside: avoid; }
  .qt-outer > thead { display: table-header-group; }   /* letterhead repeats on every page */
  .qt-screen-only { display: none !important; }
  .qt-pagebreak { break-before: page; page-break-before: always; }
  .qt-cover { break-after: page; page-break-after: always; height: 280mm !important; aspect-ratio: auto !important; }
  .qt-inline-field { border: none !important; background: transparent !important; box-shadow: none !important; }
  @page { size: A4; margin: 0 0 16mm 0;
          @bottom-center { content: "Page " counter(page) " of " counter(pages); font: 9pt Calibri, Carlito, Arial, sans-serif; color: #444; } }
}
`;

/* ------------------------------------------------------------------ */
/* Form building blocks (module level so inputs never lose focus)      */
/* ------------------------------------------------------------------ */
const inputCls =
  'w-full rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs focus:border-[#003985] focus:outline-none';

function Field({
  label,
  children,
  className = '',
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="mb-1 block text-xs font-semibold text-[#003985]">{label}</label>
      {children}
    </div>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={inputCls}
    />
  );
}

function TextArea({
  value,
  onChange,
  rows = 3,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <textarea
      rows={rows}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`${inputCls} resize-y`}
    />
  );
}

function SectionCard({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-[#D4D4D4] bg-white p-5 shadow-xs">
      <div className="mb-4 border-b border-[#E2E8F0] pb-2">
        <h2 className="text-sm font-bold text-[#003985]">{title}</h2>
        {hint && <p className="mt-0.5 text-[11px] text-[#5C5C5C]">{hint}</p>}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

const AddButton = ({ onClick, label }: { onClick: () => void; label: string }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-[#ED691D] px-3 py-1.5 text-xs font-semibold text-[#ED691D] hover:bg-[#ED691D]/5"
  >
    <Plus size={13} /> {label}
  </button>
);

const RemoveButton = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    title="Remove"
    onClick={onClick}
    className="mt-1 shrink-0 rounded p-1.5 text-red-500 hover:bg-red-50"
  >
    <Trash2 size={14} />
  </button>
);

function ListEditor({
  items,
  onChange,
  addLabel = 'Add point',
  multiline = true,
}: {
  items: ListItem[];
  onChange: (items: ListItem[]) => void;
  addLabel?: string;
  multiline?: boolean;
}) {
  return (
    <div className="space-y-2">
      {items.map((it, idx) => (
        <div key={it.id} className="flex items-start gap-2">
          <span className="mt-2 w-5 shrink-0 text-center text-[11px] text-slate-400">{idx + 1}</span>
          {multiline ? (
            <TextArea
              rows={2}
              value={it.text}
              onChange={(v) => onChange(items.map((x) => (x.id === it.id ? { ...x, text: v } : x)))}
            />
          ) : (
            <TextInput
              value={it.text}
              onChange={(v) => onChange(items.map((x) => (x.id === it.id ? { ...x, text: v } : x)))}
            />
          )}
          <RemoveButton onClick={() => onChange(items.filter((x) => x.id !== it.id))} />
        </div>
      ))}
      <AddButton onClick={() => onChange([...items, { id: uid(), text: '' }])} label={addLabel} />
    </div>
  );
}

function PairEditor({
  rows,
  onChange,
  addLabel = 'Add row',
}: {
  rows: PairRow[];
  onChange: (rows: PairRow[]) => void;
  addLabel?: string;
}) {
  const update = (id: string, patch: Partial<PairRow>) =>
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.id} className="flex items-start gap-2">
          <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-[1fr_2fr]">
            <TextArea rows={2} value={r.label} onChange={(v) => update(r.id, { label: v })} placeholder="Label" />
            <TextArea rows={2} value={r.value} onChange={(v) => update(r.id, { value: v })} placeholder="Details" />
          </div>
          <RemoveButton onClick={() => onChange(rows.filter((x) => x.id !== r.id))} />
        </div>
      ))}
      <AddButton onClick={() => onChange([...rows, { id: uid(), label: '', value: '' }])} label={addLabel} />
    </div>
  );
}

function ImageUpload({
  image,
  onChange,
  hint,
}: {
  image: CoverImage | null;
  onChange: (img: CoverImage | null) => void;
  hint: string;
}) {
  const onFile = (file?: File | null) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => onChange({ src: String(reader.result), name: file.name });
    reader.readAsDataURL(file);
  };
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-24 w-40 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#D4D4D4] bg-[#F8FAFC]">
        {image ? (
          <img src={image.src} alt={image.name} className="h-full w-full object-contain" />
        ) : (
          <span className="px-2 text-center text-[11px] text-[#5C5C5C]">{hint}</span>
        )}
      </div>
      <div className="flex flex-col items-start gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-dashed border-[#ED691D] px-3 py-1.5 text-xs font-semibold text-[#ED691D] hover:bg-[#ED691D]/5">
          <Plus size={13} /> {image ? 'Replace image' : 'Upload image'}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              onFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {image && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-500 hover:underline"
          >
            <Trash2 size={12} /> Remove
          </button>
        )}
        {image && <span className="max-w-[220px] truncate text-[11px] text-[#5C5C5C]">{image.name}</span>}
      </div>
    </div>
  );
}

function PriceEditor({ rows, onChange }: { rows: PriceRow[]; onChange: (rows: PriceRow[]) => void }) {
  const update = (id: string, patch: Partial<PriceRow>) =>
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  return (
    <div className="space-y-2">
      {rows.map((r, idx) => (
        <div key={r.id} className="flex items-start gap-2">
          <span className="mt-2 w-5 shrink-0 text-center text-[11px] font-semibold text-slate-500">{idx + 1}</span>
          <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-[3fr_1fr_1.2fr]">
            <TextArea
              rows={2}
              value={r.description}
              onChange={(v) => update(r.id, { description: v })}
              placeholder="Description"
            />
            <TextInput value={r.quantity} onChange={(v) => update(r.id, { quantity: v })} placeholder="Qty (e.g. 1 Set)" />
            <TextInput
              type="number"
              value={r.price}
              onChange={(v) => update(r.id, { price: v })}
              placeholder="Basic price"
            />
          </div>
          <RemoveButton onClick={() => onChange(rows.filter((x) => x.id !== r.id))} />
        </div>
      ))}
      <AddButton
        onClick={() => onChange([...rows, { id: uid(), description: '', quantity: '1 Set', price: '' }])}
        label="Add price row"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */
export function Quotations() {
  const [quotations, setQuotations] = useState<QuotationRecord[]>(INITIAL_QUOTATIONS);
  const [mode, setMode] = useState<'list' | 'form'>('list');
  const [formView, setFormView] = useState<FormView>('form');
  const [inlineEdit, setInlineEdit] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState('');
  const [doc, setDoc] = useState<QuotationDoc>(() => makeDoc('QT-2026-1001'));
  const [toast, setToast] = useState<string | null>(null);

  const set = <K extends keyof QuotationDoc>(key: K, value: QuotationDoc[K]) =>
    setDoc((p) => ({ ...p, [key]: value }));

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? null : p)), 2800);
  };

  const totals = useMemo(() => computeTotals(doc), [doc]);

  // {{company}} -> actual company name
  const sub = (s: string) => s.replace(/\{\{company\}\}/g, PIXTRON.name);

  const startNewQuotation = () => {
    const last = quotations[0]?.doc;
    const signoff: Signoff = last
      ? {
        signatory: last.signatory,
        designation: last.designation,
        phone: last.phone,
        email: last.email,
      }
      : DEFAULT_SIGNOFF;
    setEditingId(null);
    setDoc(makeDoc(`QT-${new Date().getFullYear()}-${1001 + quotations.length}`, signoff));
    setInlineEdit(false);
    setFormView('form');
    setMode('form');
  };

  const startEditQuotation = (q: QuotationRecord, view: FormView = 'template') => {
    setEditingId(q.id);
    setDoc(q.doc);
    setInlineEdit(false);
    setFormView(view);
    setMode('form');
  };

  const saveQuotation = (status: QuotationStatus) => {
    if (doc.priceRows.length === 0) {
      notify('Add at least one price row before saving.');
      return;
    }
    if (editingId) {
      setQuotations((prev) => prev.map((q) => (q.id === editingId ? { ...q, status, doc } : q)));
      notify('Quotation updated successfully.');
    } else {
      setQuotations((prev) => [{ id: `qt-${Date.now()}`, status, doc }, ...prev]);
      notify(status === 'Draft' ? 'Quotation saved as Draft.' : 'Quotation submitted for approval.');
    }
    setMode('list');
  };

  const handlePrint = () => {
    setInlineEdit(false);
    setTimeout(() => window.print(), 80);
  };

  // Inline editable text: plain text normally, input/textarea when inline editing is ON
  const inlineText = (
    value: string,
    onChange: (v: string) => void,
    opts: { className?: string; multiline?: boolean; placeholder?: string } = {}
  ) => {
    const { className = '', multiline = false, placeholder = '' } = opts;
    if (!inlineEdit) {
      return <span className={`whitespace-pre-line ${className}`}>{value ? sub(value) : '\u00A0'}</span>;
    }
    const base = `qt-inline-field w-full rounded border border-dashed border-[#ED691D] bg-[#FFF8F3] px-1.5 py-0.5 outline-none focus:border-solid ${className}`;
    return multiline ? (
      <textarea
        rows={Math.min(8, Math.max(2, value.split('\n').length + Math.floor(value.length / 90)))}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={base}
        style={{ color: '#1E293B' }}
      />
    ) : (
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={base}
        style={{ color: '#1E293B' }}
      />
    );
  };

  // list-item helpers for template
  const updateList = (key: 'intro' | 'scope' | 'inputs' | 'notes' | 'general' | 'msmePoints', id: string, text: string) =>
    set(key, doc[key].map((i) => (i.id === id ? { ...i, text } : i)));
  const updatePair = (key: 'summary' | 'basis' | 'terms', id: string, patch: Partial<PairRow>) =>
    set(key, doc[key].map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const updatePrice = (id: string, patch: Partial<PriceRow>) =>
    set('priceRows', doc.priceRows.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  /* ==================== LIST VIEW ==================== */
  if (mode === 'list') {
    const filteredList = quotations.filter((q) =>
      `${q.doc.referenceNo} ${q.doc.toCompany} ${q.doc.attention} ${q.doc.title} ${q.status}`
        .toLowerCase()
        .includes(listSearch.toLowerCase())
    );

    return (
      <div className="space-y-3 font-['Ubuntu',sans-serif] text-[#1E293B]">
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
            <Check size={14} />
            <span>{toast}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#003985]">Quotations</h1>
              <p className="text-xs text-[#5C5C5C]">{filteredList.length} quotations</p>
            </div>
          </div>
          <button
            type="button"
            onClick={startNewQuotation}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15]"
          >
            <Plus size={14} />
            New Quotation
          </button>
        </div>

        <div className="rounded-lg border border-[#D4D4D4] bg-white px-4 py-3 shadow-sm">
          <div className="relative max-w-md">
            <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              placeholder="Search quotations by number, customer, machine, status..."
              className="w-full rounded-md border border-[#D4D4D4] py-2 pl-9 pr-3 text-xs focus:border-[#003985] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-hidden rounded-[8px] border border-[#D4D4D4] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#C9C9C9] bg-[#F3F3F3] text-[11px] font-semibold text-[#444444]">
                <tr className="divide-x divide-[#D4D4D4]">
                  <th className="px-4 py-2.5">Quotation No.</th>
                  <th className="px-4 py-2.5">Customer / Account</th>
                  <th className="px-4 py-2.5">Machine / Product</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Total Basic Price</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D4D4D4]">
                {filteredList.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="bg-[#F8FAFC] px-6 py-12 text-center">
                      <div className="mx-auto flex max-w-xs flex-col items-center">
                        <EmptyBoxIllustration size={88} />
                        <p className="mt-2 text-sm font-bold text-[#003985]">No items available.</p>
                        <button
                          type="button"
                          onClick={startNewQuotation}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-4 py-2 text-xs font-semibold text-white"
                        >
                          <Plus size={14} /> Create Quotation
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredList.map((q) => {
                    const t = computeTotals(q.doc);
                    return (
                      <tr key={q.id} className="transition-colors hover:bg-[#F4F6F9]">
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => startEditQuotation(q, 'template')}
                            className="inline-flex items-center gap-1.5 font-semibold text-[#0176D3] hover:underline"
                          >
                            <Pencil size={12} />
                            {q.doc.referenceNo}
                          </button>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">{q.doc.toCompany}</td>
                        <td className="px-4 py-3 text-slate-600">{q.doc.title}</td>
                        <td className="px-4 py-3 text-slate-600">{q.doc.date}</td>
                        <td className="px-4 py-3 font-bold text-[#003985]">
                          {t.basic > 0 ? formatMoney(t.basic, q.doc.currency) : '-'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${q.status === 'Pending Approval'
                              ? 'bg-amber-50 text-amber-800'
                              : q.status === 'Approved'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-700'
                              }`}
                          >
                            {q.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              title="View quotation template"
                              onClick={() => startEditQuotation(q, 'template')}
                              className="rounded p-1.5 text-[#003985] hover:bg-[#003985]/10"
                            >
                              <Eye size={14} />
                            </button>
                            <button
                              type="button"
                              title="Edit in form"
                              onClick={() => startEditQuotation(q, 'form')}
                              className="rounded p-1.5 text-[#ED691D] hover:bg-[#ED691D]/10"
                            >
                              <Pencil size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  /* ==================== CREATE / EDIT ==================== */
  const bottomButtons = (
    <div className="flex flex-wrap items-center justify-end gap-2.5 rounded-xl border border-[#D4D4D4] bg-white px-5 py-3.5 shadow-xs">
      <button
        type="button"
        onClick={() => setMode('list')}
        className="rounded-md border border-[#D4D4D4] bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F3F3F3]"
      >
        Cancel
      </button>
      <button
        type="button"
        onClick={() => saveQuotation('Draft')}
        className="rounded-md border border-[#003985] bg-white px-4 py-2 text-xs font-semibold text-[#003985] hover:bg-[#003985]/5"
      >
        Save as Draft
      </button>
      {formView === 'form' && (
        <button
          type="button"
          onClick={() => setFormView('template')}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-[#F3F3F3] px-4 py-2 text-xs font-semibold text-[#003985] hover:bg-slate-200"
        >
          <Eye size={14} />
          Preview Template
        </button>
      )}
      <button
        type="button"
        onClick={() => saveQuotation('Pending Approval')}
        className="inline-flex items-center gap-1.5 rounded-md bg-[#ED691D] px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#d65b15]"
      >
        <Send size={14} />
        {editingId ? 'Update Quotation' : 'Submit for Approval'}
      </button>
    </div>
  );

  /* ---------- Quotation template (A4 sheet, Word format) ---------- */
  const renderTemplate = () => {
    const sym = getCurrency(doc.currency).symbol.trim();
    const num = (v: number) =>
      v.toLocaleString(getCurrency(doc.currency).locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    const priceText = (s: string) => (s.trim() === '' ? '-' : num(parseNum(s)));

    const heading = (key: 'summaryTitle' | 'scopeTitle' | 'basisTitle' | 'inputsTitle' | 'commercialTitle' | 'notesTitle' | 'termsTitle' | 'generalTitle' | 'msmeTitle', extra = '') => (
      <h3 className={`qt-h ${extra}`}>{inlineText(doc[key], (v) => set(key, v))}</h3>
    );

    const bullets = (key: 'scope' | 'inputs' | 'notes' | 'general') => (
      <ul className="space-y-1.5">
        {doc[key].map((it) => (
          <li key={it.id} className="flex gap-2">
            <span className="qt-bullet">▪</span>
            <span className="flex-1">
              {inlineText(it.text, (v) => updateList(key, it.id, v), { multiline: true })}
            </span>
          </li>
        ))}
      </ul>
    );

    const pairTable = (key: 'summary' | 'basis' | 'terms', c1: string, c2: string) => (
      <table className="qt-data">
        <thead>
          <tr>
            <th>{c1}</th>
            <th>{c2}</th>
          </tr>
        </thead>
        <tbody>
          {doc[key].map((r) => (
            <tr key={r.id}>
              <td className="qt-lbl">{inlineText(r.label, (v) => updatePair(key, r.id, { label: v }))}</td>
              <td>{inlineText(r.value, (v) => updatePair(key, r.id, { value: v }), { multiline: true })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );

    /* Constant letterhead: Pixtron logo (left) + address block (right) */
    const letterhead = (
      <div className="flex items-start justify-between gap-6" style={{ padding: '30px 48px 6px' }}>
        <img src={"/"} alt={PIXTRON.name} style={{ height: 66, width: 'auto' }} />
        <div className="text-right font-bold leading-snug" style={{ color: C.navy, fontSize: '10.5pt' }}>
          <div>{PIXTRON.name}</div>
          {PIXTRON.addressLines.map((l) => (
            <div key={l}>{l}</div>
          ))}
          <div>{PIXTRON.email}</div>
          <div>{PIXTRON.website}</div>
          <div>{PIXTRON.phone}</div>
        </div>
      </div>
    );

    /* Front page: only the machine image and the customer logo change */
    const cover = doc.showCover && (
      <>
        <div
          className="qt-cover flex flex-col overflow-hidden bg-white"
          style={{ aspectRatio: '210 / 297' }}
        >
          <div className="flex items-center" style={{ padding: '34px 48px 22px' }}>
            <img src={"/"} alt={PIXTRON.name} style={{ height: 70, width: 'auto' }} />
          </div>
          <div className="px-12 py-5" style={{ background: C.navy }}>
            <div className="text-[20pt] font-bold uppercase leading-tight tracking-wide text-white">
              {sub(doc.title) || '\u00A0'}
            </div>
          </div>
          <div style={{ height: 8, background: C.accent }} />
          <div className="relative min-h-0 flex-1 bg-[#F4F6FB]">
            {doc.coverImage ? (
              <img src={doc.coverImage.src} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="qt-screen-only flex h-full items-center justify-center border-2 border-dashed border-[#9CA3AF] p-6 text-center text-xs text-[#5C5C5C]">
                Machine / product image. Upload from Form → Front Page.
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-6" style={{ padding: '22px 48px', borderTop: `8px solid ${C.navy}` }}>
            <div className="text-[11pt] font-bold uppercase tracking-wide" style={{ color: C.navy }}>
              Prepared for
              <div className="mt-0.5 text-[12pt] normal-case tracking-normal text-black">{sub(doc.toCompany)}</div>
            </div>
            {doc.customerLogo ? (
              <img src={doc.customerLogo.src} alt="" style={{ maxHeight: 78, maxWidth: 240, objectFit: 'contain' }} />
            ) : (
              <div className="qt-screen-only rounded border-2 border-dashed border-[#9CA3AF] px-4 py-3 text-center text-[11px] text-[#5C5C5C]">
                Customer logo (Form → Front Page)
              </div>
            )}
          </div>
        </div>
        <div className="qt-screen-only h-3 bg-[#E9EDF2]" />
      </>
    );

    const body = (
      <div style={{ padding: '0 96px 44px' }}>
        {/* Addressee */}
        <div className="mt-6 text-[14pt] font-bold leading-snug">
          <div>To,</div>
          <div>{inlineText(doc.toCompany, (v) => set('toCompany', v), { className: 'font-bold' })}</div>
          <div>{inlineText(doc.toAddress, (v) => set('toAddress', v), { className: 'font-bold', multiline: true })}</div>
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <div className="flex items-baseline gap-1.5 text-[14pt]">
            <span className="shrink-0">Kind Atten:</span>
            <span className="font-bold">{inlineText(doc.attention, (v) => set('attention', v), { className: 'font-bold' })}</span>
          </div>
          <div className="flex items-center gap-1 font-bold">
            {inlineText(doc.place, (v) => set('place', v), { className: 'font-bold' })}
            <span>;</span>
            {inlineEdit ? (
              <input
                type="date"
                value={doc.date}
                onChange={(e) => set('date', e.target.value)}
                className="qt-inline-field rounded border border-dashed border-[#ED691D] bg-[#FFF8F3] px-1.5 py-0.5"
                style={{ color: '#1E293B' }}
              />
            ) : (
              <span>{formatLongDate(doc.date)}</span>
            )}
          </div>
        </div>

        {/* Reference banner */}
        <div
          className="mt-3 flex flex-wrap items-center justify-center gap-x-1.5 px-3 py-2 text-center text-[12pt] font-bold text-white"
          style={{ background: C.navy }}
        >
          <span>Quotation Reference Number:</span>
          {inlineText(doc.referenceNo, (v) => set('referenceNo', v), { className: 'font-bold' })}
          {inlineText(doc.revision, (v) => set('revision', v), { className: 'font-bold' })}
        </div>

        {/* Subject + letter */}
        <div className="mt-5 flex gap-1.5 font-bold">
          <span className="shrink-0">Sub:</span>
          <span className="flex-1" style={{ color: C.navy }}>
            {inlineText(doc.subject, (v) => set('subject', v), { className: 'font-bold', multiline: true })}
          </span>
        </div>
        <p className="mt-3">Dear Sir/Madam,</p>
        <div className="mt-3 space-y-2.5">
          {doc.intro.map((p) => (
            <p key={p.id}>{inlineText(p.text, (v) => updateList('intro', p.id, v), { multiline: true })}</p>
          ))}
        </div>

        {/* Sign-off */}
        <div className="qt-avoid-break mt-6 font-bold">
          <div>Best regards,</div>
          <div className="mt-3">{inlineText(doc.signatory, (v) => set('signatory', v), { className: 'font-bold' })}</div>
          <div>{PIXTRON.name}</div>
          <div>{inlineText(doc.designation, (v) => set('designation', v), { className: 'font-bold' })}</div>
          <div className="mt-1 w-[230px] border-t border-black" />
          <div className="flex items-center gap-1 font-normal">
            <span>M:</span>
            {inlineText(doc.phone, (v) => set('phone', v))}
          </div>
          <div className="font-normal">{inlineText(doc.email, (v) => set('email', v))}</div>
          <div className="w-[230px] border-t border-black" />
        </div>

        {/* Offer summary */}
        {heading('summaryTitle')}
        {pairTable('summary', 'Particular', 'Offer basis')}
        <p className="mt-1.5 italic">{inlineText(doc.summaryNote, (v) => set('summaryNote', v))}</p>

        {/* Scope (starts on a new page, as in the Word format) */}
        <div className="qt-pagebreak">{heading('scopeTitle', '!mt-0')}</div>
        {bullets('scope')}

        {heading('basisTitle')}
        {pairTable('basis', 'Item', 'Approved basis')}

        {heading('inputsTitle')}
        {bullets('inputs')}

        <div
          className="qt-avoid-break mt-4 px-3 py-2"
          style={{ background: '#FEF7E0', borderLeft: `3px solid ${C.accent}` }}
        >
          <span className="font-bold" style={{ color: C.navy }}>
            {inlineText(doc.precedenceLabel, (v) => set('precedenceLabel', v), { className: 'font-bold' })}
          </span>{' '}
          {inlineText(doc.precedenceText, (v) => set('precedenceText', v), { multiline: true })}
        </div>

        {/* Commercial offer */}
        {heading('commercialTitle')}
        <table className="qt-data">
          <thead>
            <tr>
              <th style={{ width: '9%' }}>Sr. No.</th>
              <th>Description</th>
              <th style={{ width: '12%' }}>Quantity</th>
              <th style={{ width: '20%', textAlign: 'right' }}>Basic Price in {doc.currency}</th>
            </tr>
          </thead>
          <tbody>
            {doc.priceRows.map((r, idx) => (
              <tr key={r.id}>
                <td className="font-bold">{idx + 1}</td>
                <td>{inlineText(r.description, (v) => updatePrice(r.id, { description: v }), { multiline: true })}</td>
                <td className="font-bold">
                  {inlineText(r.quantity, (v) => updatePrice(r.id, { quantity: v }), { className: 'font-bold' })}
                </td>
                <td className="text-right font-bold">
                  {inlineEdit ? (
                    <input
                      type="number"
                      value={r.price}
                      onChange={(e) => updatePrice(r.id, { price: e.target.value })}
                      className="qt-inline-field w-full rounded border border-dashed border-[#ED691D] bg-[#FFF8F3] px-1.5 py-0.5 text-right outline-none"
                      style={{ color: '#1E293B' }}
                    />
                  ) : (
                    `${sym} ${priceText(r.price)}`
                  )}
                </td>
              </tr>
            ))}
            <tr className="qt-total">
              <td />
              <td className="text-right" colSpan={2}>
                Total Basic Price
              </td>
              <td className="text-right">
                {sym} {totals.basic > 0 ? num(totals.basic) : '-'}
              </td>
            </tr>
            {doc.showTax && (
              <>
                <tr>
                  <td />
                  <td className="text-right font-bold" colSpan={2}>
                    GST @ {doc.gstPct}%
                  </td>
                  <td className="text-right font-bold">
                    {sym} {totals.basic > 0 ? num(totals.gst) : '-'}
                  </td>
                </tr>
                <tr className="qt-total">
                  <td />
                  <td className="text-right" colSpan={2}>
                    Grand Total (incl. GST)
                  </td>
                  <td className="text-right">
                    {sym} {totals.basic > 0 ? num(totals.grand) : '-'}
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>
        <p className="mt-1.5 italic">{inlineText(doc.priceNote, (v) => set('priceNote', v))}</p>

        {heading('notesTitle')}
        {bullets('notes')}

        {/* Terms */}
        {heading('termsTitle')}
        {pairTable('terms', 'Term', 'Details')}

        {heading('generalTitle')}
        {bullets('general')}

        {/* MSME */}
        {doc.showMsme && (
          <div>
            {heading('msmeTitle')}
            <p>{inlineText(doc.msmeIntro, (v) => set('msmeIntro', v), { multiline: true })}</p>
            <ul className="mt-2 space-y-1.5">
              {doc.msmePoints.map((it) => (
                <li key={it.id} className="flex gap-2">
                  <span className="shrink-0">-</span>
                  <span className="flex-1">
                    {inlineText(it.text, (v) => updateList('msmePoints', it.id, v), { multiline: true })}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2">{inlineText(doc.msmeClosing, (v) => set('msmeClosing', v), { multiline: true })}</p>
          </div>
        )}
      </div>
    );

    return (
      <div className="overflow-x-auto rounded-xl bg-[#E9EDF2] p-3 sm:p-6">
        <div
          id="quotation-print-area"
          className="qt-sheet mx-auto w-full min-w-[794px] max-w-[794px] bg-white shadow-lg"
        >
          {cover}
          {/* the letterhead sits in <thead>, so it repeats at the top of every printed page */}
          <table className="qt-outer">
            <thead>
              <tr>
                <td>{letterhead}</td>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{body}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 font-['Ubuntu',sans-serif] text-[#1E293B]">
      <style>{PRINT_CSS}</style>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#003985] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          <Check size={14} />
          <span>{toast}</span>
        </div>
      )}

      {/* Breadcrumb navigation (same as Invoices) */}
      <div className="qt-screen-only flex flex-wrap items-center gap-1.5 px-1 text-xs text-slate-500">
        <button type="button" onClick={() => setMode('list')} className="hover:text-[#003985] hover:underline">Sales</button>
        <span>&gt;</span>
        <button type="button" onClick={() => setMode('list')} className="hover:text-[#003985] hover:underline">Quotations</button>
        <span>&gt;</span>
        <span className="font-semibold text-[#003985]">{editingId ? 'Edit Quotation' : 'Create Quotation'}</span>
      </div>

      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#005e85] text-white">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#003985]">
              {editingId ? `Edit Quotation (${doc.referenceNo})` : 'Create Quotation'}
            </h1>
            <p className="text-xs text-[#5C5C5C]">
              Every part of the quotation is editable from the form or directly on the template.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#D4D4D4] bg-white p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFormView('form')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 ${formView === 'form' ? 'bg-[#003985] text-white' : 'text-[#003985] hover:bg-[#F3F3F3]'
                }`}
            >
              <Pencil size={12} /> Form
            </button>
            <button
              type="button"
              onClick={() => setFormView('template')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 ${formView === 'template' ? 'bg-[#003985] text-white' : 'text-[#003985] hover:bg-[#F3F3F3]'
                }`}
            >
              <FileText size={12} /> Template Preview
            </button>
          </div>
          <button
            type="button"
            onClick={() => setMode('list')}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-semibold text-[#003985] transition-colors hover:bg-[#F4F6F9]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
        </div>
      </div>

      {/* ============ TEMPLATE VIEW ============ */}
      {formView === 'template' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4D4D4] bg-white px-4 py-3 text-xs shadow-xs">
            <p className="text-[#5C5C5C]">
              {inlineEdit
                ? 'Inline edit ON: orange dotted fields can be changed directly. To add or remove rows, use the Form.'
                : 'Live preview of the quotation. Turn on Inline Edit to change text directly on it.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setInlineEdit((p) => !p)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 font-semibold ${inlineEdit
                  ? 'border-[#ED691D] bg-[#ED691D] text-white'
                  : 'border-[#ED691D] bg-white text-[#ED691D] hover:bg-[#ED691D]/5'
                  }`}
              >
                <PenLine size={13} />
                {inlineEdit ? 'Done Editing' : 'Inline Edit'}
              </button>
              <button
                type="button"
                onClick={() => setFormView('form')}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4D4] bg-white px-3 py-1.5 font-semibold text-[#003985] hover:bg-[#F3F3F3]"
              >
                <Pencil size={13} /> Edit in Form
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#003985] px-3 py-1.5 font-semibold text-white hover:bg-[#002c66]"
              >
                <Printer size={13} /> Print / Save PDF
              </button>
            </div>
          </div>

          {renderTemplate()}
          {bottomButtons}
        </>
      )}

      {/* ============ FORM VIEW ============ */}
      {formView === 'form' && (
        <>
          <SectionCard
            title="Front Page"
            hint="Only the images change per customer. The Pixtron logo, title band and header are fixed. The title comes from 'Machine / Product Title' below."
          >
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#003985]">
              <input
                type="checkbox"
                checked={doc.showCover}
                onChange={(e) => set('showCover', e.target.checked)}
                className="h-4 w-4 accent-[#ED691D]"
              />
              Include front page
            </label>
            {doc.showCover && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <Field label="Machine / product image (large picture)">
                  <ImageUpload
                    image={doc.coverImage}
                    onChange={(img) => set('coverImage', img)}
                    hint="No image"
                  />
                </Field>
                <Field label="Customer company logo">
                  <ImageUpload
                    image={doc.customerLogo}
                    onChange={(img) => set('customerLogo', img)}
                    hint="No logo"
                  />
                </Field>
              </div>
            )}
          </SectionCard>

          <SectionCard title="1. Header & Reference">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Machine / Product Title" className="sm:col-span-2 lg:col-span-3">
                <TextInput value={doc.title} onChange={(v) => set('title', v)} />
              </Field>
              <Field label="Place">
                <TextInput value={doc.place} onChange={(v) => set('place', v)} />
              </Field>
              <Field label="Date">
                <TextInput type="date" value={doc.date} onChange={(v) => set('date', v)} />
              </Field>
              <Field label="Currency">
                <select
                  value={doc.currency}
                  onChange={(e) => set('currency', e.target.value as CurrencyCode)}
                  className={inputCls}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Quotation Reference Number">
                <TextInput value={doc.referenceNo} onChange={(v) => set('referenceNo', v)} />
              </Field>
              <Field label="Revision">
                <TextInput value={doc.revision} onChange={(v) => set('revision', v)} />
              </Field>
            </div>
          </SectionCard>

          <SectionCard title="2. Customer (To)">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Customer Company Name">
                <TextInput value={doc.toCompany} onChange={(v) => set('toCompany', v)} />
              </Field>
              <Field label="Kind Attention (Contact Person)">
                <TextInput value={doc.attention} onChange={(v) => set('attention', v)} />
              </Field>
              <Field label="Customer Address" className="sm:col-span-2">
                <TextArea value={doc.toAddress} onChange={(v) => set('toAddress', v)} />
              </Field>
            </div>
          </SectionCard>

          <SectionCard title="3. Subject & Covering Letter">
            <Field label="Subject">
              <TextInput value={doc.subject} onChange={(v) => set('subject', v)} />
            </Field>
            <Field label="Letter paragraphs (after “Dear Sir/Madam”)">
              <ListEditor items={doc.intro} onChange={(v) => set('intro', v)} addLabel="Add paragraph" />
            </Field>
          </SectionCard>

          <SectionCard
            title="4. Sign-off"
            hint="The letterhead (Pixtron logo and address) is constant on every page. Write {{company}} anywhere in the text and it becomes the Pixtron company name."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Signatory Name">
                <TextInput value={doc.signatory} onChange={(v) => set('signatory', v)} />
              </Field>
              <Field label="Designation">
                <TextInput value={doc.designation} onChange={(v) => set('designation', v)} />
              </Field>
              <Field label="Mobile">
                <TextInput value={doc.phone} onChange={(v) => set('phone', v)} />
              </Field>
              <Field label="Email">
                <TextInput value={doc.email} onChange={(v) => set('email', v)} />
              </Field>
            </div>
          </SectionCard>

          <SectionCard title="5. Offer Summary">
            <Field label="Section heading">
              <TextInput value={doc.summaryTitle} onChange={(v) => set('summaryTitle', v)} />
            </Field>
            <PairEditor rows={doc.summary} onChange={(v) => set('summary', v)} />
            <Field label="Note below table">
              <TextInput value={doc.summaryNote} onChange={(v) => set('summaryNote', v)} />
            </Field>
          </SectionCard>

          <SectionCard title="6. Scope at a Glance">
            <Field label="Section heading">
              <TextInput value={doc.scopeTitle} onChange={(v) => set('scopeTitle', v)} />
            </Field>
            <ListEditor items={doc.scope} onChange={(v) => set('scope', v)} />
          </SectionCard>

          <SectionCard title="7. Major Technical Basis">
            <Field label="Section heading">
              <TextInput value={doc.basisTitle} onChange={(v) => set('basisTitle', v)} />
            </Field>
            <PairEditor rows={doc.basis} onChange={(v) => set('basis', v)} />
          </SectionCard>

          <SectionCard title="8. Customer Inputs & Technical Precedence">
            <Field label="Section heading">
              <TextInput value={doc.inputsTitle} onChange={(v) => set('inputsTitle', v)} />
            </Field>
            <ListEditor items={doc.inputs} onChange={(v) => set('inputs', v)} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_3fr]">
              <Field label="Box label">
                <TextInput value={doc.precedenceLabel} onChange={(v) => set('precedenceLabel', v)} />
              </Field>
              <Field label="Box text">
                <TextArea rows={2} value={doc.precedenceText} onChange={(v) => set('precedenceText', v)} />
              </Field>
            </div>
          </SectionCard>

          <SectionCard title="9. Commercial Offer (Pricing)">
            <Field label="Section heading">
              <TextInput value={doc.commercialTitle} onChange={(v) => set('commercialTitle', v)} />
            </Field>
            <PriceEditor rows={doc.priceRows} onChange={(v) => set('priceRows', v)} />
            <div className="flex flex-wrap items-end gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#003985]">
                <input
                  type="checkbox"
                  checked={doc.showTax}
                  onChange={(e) => set('showTax', e.target.checked)}
                  className="h-4 w-4 accent-[#ED691D]"
                />
                Show GST and Grand Total
              </label>
              {doc.showTax && (
                <Field label="GST %">
                  <input
                    type="number"
                    value={doc.gstPct}
                    onChange={(e) => set('gstPct', parseNum(e.target.value))}
                    className={`${inputCls} w-24`}
                  />
                </Field>
              )}
              <div className="ml-auto rounded-md bg-[#F3F6FA] px-4 py-2 text-xs">
                <span className="text-[#5C5C5C]">Total Basic Price: </span>
                <span className="font-bold text-[#003985]">
                  {totals.basic > 0 ? formatMoney(totals.basic, doc.currency) : '-'}
                </span>
                {doc.showTax && totals.basic > 0 && (
                  <span className="ml-3 text-[#5C5C5C]">
                    Grand Total: <b className="text-[#003985]">{formatMoney(totals.grand, doc.currency)}</b>
                  </span>
                )}
              </div>
            </div>
            <Field label="Note below price table">
              <TextInput value={doc.priceNote} onChange={(v) => set('priceNote', v)} />
            </Field>
          </SectionCard>

          <SectionCard title="10. Commercial Notes">
            <Field label="Section heading">
              <TextInput value={doc.notesTitle} onChange={(v) => set('notesTitle', v)} />
            </Field>
            <ListEditor items={doc.notes} onChange={(v) => set('notes', v)} />
          </SectionCard>

          <SectionCard title="11. Terms and Conditions">
            <Field label="Section heading">
              <TextInput value={doc.termsTitle} onChange={(v) => set('termsTitle', v)} />
            </Field>
            <PairEditor rows={doc.terms} onChange={(v) => set('terms', v)} addLabel="Add term" />
          </SectionCard>

          <SectionCard title="12. General Conditions">
            <Field label="Section heading">
              <TextInput value={doc.generalTitle} onChange={(v) => set('generalTitle', v)} />
            </Field>
            <ListEditor items={doc.general} onChange={(v) => set('general', v)} />
          </SectionCard>

          <SectionCard title="13. MSME Declaration">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#003985]">
              <input
                type="checkbox"
                checked={doc.showMsme}
                onChange={(e) => set('showMsme', e.target.checked)}
                className="h-4 w-4 accent-[#ED691D]"
              />
              Include MSME Declaration in the quotation
            </label>
            {doc.showMsme && (
              <>
                <Field label="Section heading">
                  <TextInput value={doc.msmeTitle} onChange={(v) => set('msmeTitle', v)} />
                </Field>
                <Field label="Introduction">
                  <TextArea rows={4} value={doc.msmeIntro} onChange={(v) => set('msmeIntro', v)} />
                </Field>
                <ListEditor items={doc.msmePoints} onChange={(v) => set('msmePoints', v)} />
                <Field label="Closing paragraph">
                  <TextArea rows={3} value={doc.msmeClosing} onChange={(v) => set('msmeClosing', v)} />
                </Field>
              </>
            )}
          </SectionCard>

          {bottomButtons}
        </>
      )}
    </div>
  );
}

export default Quotations;