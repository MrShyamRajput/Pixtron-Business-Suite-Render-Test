import { useState, type FormEvent } from "react";
import pixtronFavicon from "../../assets/pixtron-favicon.png";
import { QRCodeSVG } from "qrcode.react";

export interface LoginValues {
  username: string;
  password: string;
  remember: boolean;
}

interface LoginTransition {
  next_step?: string;
  challenge_id?: string;
  provisioning_uri?: string;
}

interface LoginProps {
  onSubmit?: (values: LoginValues) => Promise<LoginTransition | void> | LoginTransition | void;
  /** Backend: is email par password reset link bhejo. */
  onForgotPassword?: (email: string) => Promise<void> | void;
  /** Server par MFA code verify karo; galat code par Error throw karo. */
  onVerifyMfa?: (values: { username: string; challengeId: string; code: string; remember: boolean }) => Promise<void> | void;
  onSetupPassword?: (token: string, password: string) => Promise<void>;
  onResetPassword?: (token: string, password: string) => Promise<void>;
  /** MFA pass hone ke baad agli screen / route. */
  onSuccess?: () => void;
}

/* ---------- saved accounts: sirf email yahan, password browser ke password manager mein ---------- */
const STORE_KEY = "pixtron.savedAccounts";

function readAccounts(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(STORE_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeAccounts(list: string[]) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(list));
  } catch {
    /* storage blocked: saved list skip */
  }
}

/* ---------- animation styles (Idea 4: live dashboard preview + entry loader---------- */
const css = `
@import url('https://fonts.googleapis.com/css2?family=Ubuntu:wght@400;500;700&display=swap');
input:-webkit-autofill,
input:-webkit-autofill:hover,
input:-webkit-autofill:focus {
  -webkit-box-shadow: 0 0 0 1000px #ffffff inset !important;
  -webkit-text-fill-color: #0B2A4A !important;
  transition: background-color 5000s ease-in-out 0s;
}
@keyframes px-draw{0%{stroke-dashoffset:1}30%,95%{stroke-dashoffset:0}100%{stroke-dashoffset:1}}
@keyframes px-grow{0%{transform:scaleY(0)}30%,95%{transform:scaleY(1)}100%{transform:scaleY(0)}}
@keyframes px-ring{0%{stroke-dasharray:0 176}35%,95%{stroke-dasharray:144 176}100%{stroke-dasharray:0 176}}
@keyframes px-row{0%,10%{opacity:0;transform:translateX(16px)}25%,92%{opacity:1;transform:translateX(0)}100%{opacity:0;transform:translateX(16px)}}
@keyframes px-toast{0%,40%{opacity:0;transform:translateY(14pxscale(.95)}50%,85%{opacity:1;transform:translateY(0) scale(1)}95%,100%{opacity:0;transform:translateY(-6pxscale(.98)}}
@keyframes px-tilt{0%,100%{transform:perspective(1400pxrotateY(-9deg) rotateX(4deg) translateY(0)}50%{transform:perspective(1400px) rotateY(-9degrotateX(4degtranslateY(-10px)}}
.px-spark{stroke-dasharray:1;stroke-dashoffset:1;animation:px-draw 8s ease-in-out infinite}
.px-bar{transform-origin:50% 100%;animation:px-grow 8s cubic-bezier(.2,.7,.2,1infinite}
.px-donut{animation:px-ring 8s ease-in-out infinite}
.px-row{animation:px-row 8s ease-out infinite}
.px-toast{animation:px-toast 8s ease-in-out infinite}
.px-win{animation:px-tilt 9s ease-in-out infinite}
@keyframes px-fade{from{opacity:0}to{opacity:1}}
@keyframes px-fill{0%{width:0}100%{width:92%}}
@keyframes px-ripple{0%{transform:scale(1);opacity:.5}100%{transform:scale(2.4);opacity:0}}
@keyframes px-step{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
@keyframes px-orbit{to{transform:rotate(360deg)}}
.px-loader{animation:px-fade .35s ease-out both}
.px-fill{animation:px-fill 2.2s cubic-bezier(.4,0,.2,1) forwards}
.px-ripple{animation:px-ripple 2s ease-out infinite}
.px-step{opacity:0;animation:px-step .4s ease-out forwards}
.px-orbit{animation:px-orbit 1.2s linear infinite}
@media (prefers-reduced-motion:reduce){
  .px-loader,.px-ripple,.px-orbit{animation:none}
  .px-fill{animation:none;width:92%}
  .px-step{animation:none;opacity:1}
  .px-spark{animation:none;stroke-dashoffset:0}
  .px-bar,.px-win{animation:none}
  .px-donut{animation:none;stroke-dasharray:144 176}
  .px-row,.px-toast{animation:none;opacity:1}
}
`;

/* ---------- mock dashboard data (decorative only---------- */
const KPIS = [
  { label: "Total leads", value: "1,248", color: "#B7791F", d: "M0,24 L15,20 L30,22 L45,14 L60,16 L75,8 L100,4", delay: "0s" },
  { label: "Sales", value: "?4.82 Cr", color: "#1D6FD1", d: "M0,26 L15,22 L30,23 L45,16 L60,12 L75,10 L100,3", delay: "0.2s" },
  { label: "Revenue", value: "?5.26 Cr", color: "#06607F", d: "M0,25 L15,24 L30,18 L45,19 L60,12 L75,9 L100,5", delay: "0.4s" },
];

const BARS = [38, 52, 46, 64, 58, 78, 100];

const ROWS = [
  { name: "Rohan Kulkarni", company: "Shree Steel", tag: "Qualified", tagCls: "bg-amber-100 text-amber-900" },
  { name: "Priya Deshmukh", company: "Apex Tools", tag: "Negotiation", tagCls: "bg-green-100 text-green-900" },
  { name: "Amit Joshi", company: "Nova Pumps", tag: "New", tagCls: "bg-blue-100 text-blue-900" },
];

/* ---------- left panel ---------- */
function DashboardPreview() {
  return (
    <div className="relative w-full max-w-[620px]" aria-hidden="true">
      <div className="px-toast absolute -top-6 right-2 z-10 flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[13px] font-medium text-[#0B2A4A] shadow-[0_10px_26px_rgba(0,40,60,0.3)]">
        <span className="h-2 w-2 rounded-full bg-[#1E8E4E]" />
        Invoice INV-2087 paid
      </div>

      <div className="px-win overflow-hidden rounded-[18px] bg-[#F4F8FA] text-[#0B2A4A] shadow-[0_30px_70px_rgba(0,30,45,0.4)]">
        {/* window bar */}
        <div className="flex items-center gap-[7px] border-b border-[#E1EAEE] bg-white px-4 py-3">
          <i className="h-2.5 w-2.5 rounded-full bg-[#F26B6B]" />
          <i className="h-2.5 w-2.5 rounded-full bg-[#F5C04A]" />
          <i className="h-2.5 w-2.5 rounded-full bg-[#52C27A]" />
          <span className="ml-2.5 text-[13px] font-medium text-[#06607F]">Business overview</span>
        </div>

        <div className="p-4">
          {/* KPI cards */}
          <div className="grid grid-cols-3 gap-3">
            {KPIS.map((k) => (
              <div key={k.label} className="rounded-xl border border-[#E1EAEE] bg-white p-3">
                <div className="text-xs text-[#5E6E82]">{k.label}</div>
                <div className="mt-0.5 text-[20px] font-bold leading-tight xl:text-[22px]">{k.value}</div>
                <svg viewBox="0 0 100 30" width="100%" height="30">
                  <path className="px-spark" pathLength={1} style={{ animationDelay: k.delay }} d={k.d} fill="none" stroke={k.color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            ))}
          </div>

          {/* bars + donut */}
          <div className="mt-3 grid grid-cols-[1.5fr_1fr] gap-3">
            <div className="rounded-xl border border-[#E1EAEE] bg-white p-3.5">
              <div className="text-xs text-[#5E6E82]">Monthly sales</div>
              <div className="mt-2.5 flex h-[110px] items-end gap-2">
                {BARS.map((h, i) => (
                  <i
                    key={i}
                    className="px-bar flex-1 rounded-[3px]"
                    style={{ height: `${h}%`, animationDelay: `${i * 0.08}s`, background: i === BARS.length - 1 ? "#06607F" : "#9CCAD6" }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-col items-center rounded-xl border border-[#E1EAEE] bg-white p-3.5">
              <div className="self-start text-xs text-[#5E6E82]">Projects on track</div>
              <svg viewBox="0 0 72 72" width="96" height="96" className="mt-2">
                <circle cx="36" cy="36" r="28" fill="none" stroke="#DDE5EA" strokeWidth="8" />
                <circle className="px-donut" cx="36" cy="36" r="28" fill="none" stroke="#06607F" strokeWidth="8" strokeLinecap="round" strokeDasharray="0 176" transform="rotate(-90 36 36)" />
                <text x="36" y="41" textAnchor="middle" fontSize="15" fontWeight="700" fill="#0B2A4A">82%</text>
              </svg>
            </div>
          </div>

          {/* lead rows */}
          <div className="mt-3 rounded-xl border border-[#E1EAEE] bg-white px-3.5 py-2.5 text-[13px]">
            {ROWS.map((r, i) => (
              <div
                key={r.name}
                className={`px-row flex items-center justify-between py-1.5 ${i < ROWS.length - 1 ? "border-b border-[#EEF3F5]" : ""}`}
                style={{ animationDelay: `${i * 0.25}s` }}
              >
                <span>
                  <b className="font-medium">{r.name}</b> <span className="text-[#5E6E82]">{r.company}</span>
                </span>
                <span className={`rounded-[10px] px-2.5 py-px text-xs font-medium ${r.tagCls}`}>{r.tag}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section
      className="relative hidden h-screen flex-[1_1_55%] flex-col overflow-hidden bg-gradient-to-br from-[#05566F] via-[#0B6F80] to-[#1B7F86] px-12 py-6 text-white lg:flex"
      aria-hidden="true"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.10) 1px, transparent 1px)", backgroundSize: "22px 22px" }}
      />

      <div className="relative flex items-center gap-3">
        <img src={pixtronFavicon} alt="" className="h-10 w-10 rounded-[11px] bg-white object-contain p-1" />
        <span className="text-xl font-bold">Pixtron CRM</span>
      </div>

      <div className="relative mt-6 max-w-[540px]">
        <h2 className="m-0 text-[36px] font-bold leading-[1.15]">See your whole business at a glance.</h2>
        <p className="mt-2 text-[15px] leading-[1.5] text-white/90">Live numbers from sales, projects and finance, the moment you sign in.</p>
      </div>

      <div className="relative flex flex-1 items-center justify-center pb-2 pt-6">
        <DashboardPreview />
      </div>
    </section>
  );
}

/* ---------- icons ---------- */
const iconProps = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "#5E6E82", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
const UserIcon = () => (<svg {...iconProps}><circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-6 8-6s8 2 8 6" /></svg>);
const LockIcon = () => (<svg {...iconProps}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>);

const fieldWrap =
  "mb-[18px] flex h-12 items-center gap-2.5 rounded-[10px] border border-[#7E98A4] bg-white px-3.5 focus-within:border-[#06607F] focus-within:ring-[3px] focus-within:ring-[#06607F]/20";
const fieldInput = "min-w-0 flex-1 border-0 bg-transparent text-[15px] text-[#0B2A4A] outline-none placeholder:text-[#667587]";

/* ---------- page ---------- */
export function Login({ onSubmit, onForgotPassword, onVerifyMfa, onSetupPassword, onResetPassword, onSuccess }: LoginProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [accounts, setAccounts] = useState<string[]>(readAccounts);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"password" | "mfa" | "done" | "forgot" | "setup" | "reset">("password");
  const [setupToken, setSetupToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [resetPasswordValue, setResetPasswordValue] = useState("");
  const [resetConfirmation, setResetConfirmation] = useState("");
  const [code, setCode] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [provisioningUri, setProvisioningUri] = useState("");

  const pickAccount = async (email: string) => {
    setUsername(email);
    setPassword("");
    setError("");
    setOpen(false);
    // Chrome/Edge: password browser se aata hai. Baaki browsers mein unka autofill kaam karega.
    if ("PasswordCredential" in window) {
      try {
        const cred = (await navigator.credentials.get({ password: true, mediation: "optional" } as CredentialRequestOptions)) as
          | (Credential & { password?: string })
          | null;
        if (cred?.password) {
          setUsername(cred.id);
          setPassword(cred.password);
          return;
        }
      } catch {
        /* user ne cancel kiya */
      }
    }
    document.getElementById("password")?.focus();
  };

  const removeAccount = (email: string) => {
    const next = accounts.filter((a) => a !== email);
    setAccounts(next);
    writeAccounts(next);
  };

  const rememberAccount = async () => {
    if (!remember) return;
    const id = username.trim();
    const next = [id, ...accounts.filter((a) => a !== id)].slice(0, 5);
    setAccounts(next);
    writeAccounts(next);
    const PC = (window as unknown as { PasswordCredential?: new (d: { id: string; password: string }) => Credential }).PasswordCredential;
    if (PC) {
      try {
        await navigator.credentials.store(new PC({ id, password }));
      } catch {
        /* browser ne save nahi kiya */
      }
    }
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return setError("Enter the 6-digit code.");
    setError("");
    setLoading(true);
    try {
      if (onVerifyMfa) {
        await onVerifyMfa({ username: username.trim(), challengeId, code, remember });
      } else {
        await onSubmit?.({ username: username.trim(), password, remember });
      }
      await rememberAccount();
      setPassword("");
      setCode("");
      setStep("done");
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: FormEvent) => {
    e.preventDefault();
    setMessage("");
    const email = username.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");
    setError("");
    setLoading(true);
    try {
      await onForgotPassword?.(email);
      setMessage(onForgotPassword ? "If an account exists for this email, a reset link has been sent." : "Demo only: no email was sent. Connect a backend to send reset links.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the link. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault();
    if (!setupToken.trim()) return setError("Enter the invitation token from your email.");
    if (!newPassword || newPassword !== confirmPassword) return setError("Passwords must match.");
    setError(""); setLoading(true);
    try {
      const pasted = setupToken.trim();
      const fragment = pasted.includes('#') ? pasted.slice(pasted.indexOf('#') + 1) : '';
      const token = fragment ? new URLSearchParams(fragment).get('token') : pasted;
      if (!token) {
        setError("Paste the invitation link or token from your email.");
        return;
      }
      await onSetupPassword?.(token, newPassword);
      setSetupToken(""); setNewPassword(""); setConfirmPassword("");
      setStep("password");
      setMessage("Password setup complete. Sign in and set up MFA.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Password setup failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetToken.trim()) return setError("Enter the reset token from your email.");
    if (!resetPasswordValue || resetPasswordValue !== resetConfirmation) return setError("Passwords must match.");
    setError(""); setLoading(true);
    try {
      await onResetPassword?.(resetToken.trim(), resetPasswordValue);
      setResetToken(""); setResetPasswordValue(""); setResetConfirmation("");
      setStep("password");
      setMessage("Password reset complete. Sign in again and verify MFA.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Password reset failed.");
    } finally {
      setLoading(false);
    }
  };

  const backToLogin = () => {
    setMessage("");
    setStep("password");
    setPassword("");
    setCode("");
    setError("");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage("");
    if (!username.trim()) return setError("Enter your username or email.");
    if (!password) return setError("Enter your password.");
    setError("");
    if (!onVerifyMfa) {
      setStep("mfa");
      return;
    }
    setLoading(true);
    try {
      const result = await onSubmit?.({ username: username.trim(), password, remember });
      if (!result?.challenge_id || !["mfa_enrollment", "mfa_verification"].includes(result.next_step ?? "")) {
        throw new Error("A valid MFA challenge is required to sign in.");
      }
      setChallengeId(result.challenge_id);
      setProvisioningUri(result.provisioning_uri ?? "");
      setStep("mfa");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-white text-[#0B2A4A] lg:h-screen lg:overflow-hidden" style={{ fontFamily: "Ubuntu, 'Segoe UI', Roboto, sans-serif" }}>
      <style>{css}</style>

      <Hero />

      {/* sign-in pane */}
      <section className="flex min-w-0 flex-[1_1_45%] flex-col bg-white lg:h-screen lg:overflow-hidden">
        <div className="flex flex-1 items-center justify-center p-6">
          {step === "mfa" && (
            <form onSubmit={handleVerify} noValidate className="w-full max-w-[400px]">
              <h1 className="m-0 text-[30px] font-bold leading-tight">Enter MFA code</h1>
              {provisioningUri && <div className="mb-4 rounded border p-3 text-sm">
                <p className="mb-3">Scan this QR code with your authenticator app:</p>
                <div className="flex justify-center rounded bg-white p-3">
                  <QRCodeSVG value={provisioningUri} size={192} level="M" marginSize={2} role="img" aria-label="Authenticator setup QR code" />
                </div>
                <p className="mt-3 mb-1">Cannot scan? Enter this setup key manually:</p>
                <code className="break-all select-all">{new URL(provisioningUri).searchParams.get('secret')}</code>
              </div>}
              <p className="mb-7 mt-2 text-[15px] leading-normal text-[#5E6E82]">Enter the 6-digit code for {username.trim()}.</p>
              <label htmlFor="mfa" className="mb-2 block text-sm font-medium">MFA code</label>
              <div className={fieldWrap}>
                <LockIcon />
                <input
                  id="mfa"
                  autoFocus
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  value={code}
                  onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }}
                  className={`${fieldInput} tracking-[0.4em]`}
                />
              </div>
              <div role="alert" className="mb-3 min-h-[20px] text-[13px] text-[#C62828]">{error}</div>
              <button type="submit" disabled={loading} className="flex h-12 w-full items-center justify-center rounded-[10px] bg-[#06607F] text-base font-medium text-white hover:bg-[#054F69] disabled:opacity-80">
                {loading ? "Verifying..." : "Verify"}
              </button>
              <button type="button" onClick={backToLogin} disabled={loading} className="mt-4 w-full text-sm font-medium text-[#06607F] hover:underline">Back to sign in</button>
            </form>
          )}

          {step === "forgot" && (
            <form onSubmit={handleForgot} noValidate className="w-full max-w-[400px]">
              <h1 className="m-0 text-[30px] font-bold leading-tight">Reset password</h1>
              <p className="mb-7 mt-2 text-[15px] leading-normal text-[#5E6E82]">Enter your account email to get a reset link.</p>
              <label htmlFor="reset-email" className="mb-2 block text-sm font-medium">Email</label>
              <div className={fieldWrap}>
                <UserIcon />
                <input id="reset-email" type="email" autoFocus autoComplete="email" placeholder="you@company.com" value={username} onChange={(e) => { setUsername(e.target.value); setError(""); setMessage(""); }} className={fieldInput} />
              </div>
              <div role="alert" className="mb-3 min-h-[20px] text-[13px] text-[#C62828]">{error}</div>
              <button type="submit" disabled={loading} className="flex h-12 w-full items-center justify-center rounded-[10px] bg-[#06607F] text-base font-medium text-white hover:bg-[#054F69] disabled:opacity-80">
                {loading ? "Sending..." : "Send reset link"}
              </button>
              <div aria-live="polite" className="mt-3 min-h-[20px] text-center text-[13px] text-[#5E6E82]">{message}</div>
              {onResetPassword && <button type="button" onClick={() => { setError(""); setMessage(""); setStep("reset"); }} className="mt-2 w-full text-sm font-medium text-[#06607F] hover:underline">Have a reset token? Set new password</button>}
              <button type="button" onClick={backToLogin} disabled={loading} className="mt-2 w-full text-sm font-medium text-[#06607F] hover:underline">Back to sign in</button>
            </form>
          )}

          {step === "setup" && (
            <form onSubmit={handleSetup} className="w-full max-w-[400px]">
              <h1 className="mb-3 text-[30px] font-bold">Set up your account</h1>
              <p className="mb-5 text-sm text-[#5E6E82]">Paste the invitation link or token from your email. It is single-use and expires after 24 hours.</p>
              <label htmlFor="setup-token" className="mb-2 block text-sm font-medium">Invitation token</label>
              <input id="setup-token" type="password" autoComplete="off" className={fieldWrap + " w-full"} value={setupToken} onChange={(e) => setSetupToken(e.target.value)} />
              <label htmlFor="new-password" className="mb-2 block text-sm font-medium">New password</label>
              <input id="new-password" type="password" autoComplete="new-password" className={fieldWrap + " w-full"} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              <label htmlFor="confirm-password" className="mb-2 block text-sm font-medium">Confirm password</label>
              <input id="confirm-password" type="password" autoComplete="new-password" className={fieldWrap + " w-full"} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              <div role="alert" className="my-3 min-h-[20px] text-sm text-red-700">{error}</div>
              <button className="h-12 w-full rounded-lg bg-[#06607F] font-medium text-white disabled:opacity-60" disabled={loading || !onSetupPassword}>{loading ? "Setting up..." : "Set password"}</button>
              <button type="button" onClick={backToLogin} className="mt-4 w-full text-sm text-[#06607F]">Back to sign in</button>
            </form>
          )}

          {step === "reset" && (
            <form onSubmit={handleReset} className="w-full max-w-[400px]">
              <h1 className="mb-3 text-[30px] font-bold">Reset your password</h1>
              <p className="mb-5 text-sm text-[#5E6E82]">Use the reset token from your email within 15 minutes. Invitation tokens are not accepted here.</p>
              <label htmlFor="reset-token" className="mb-2 block text-sm font-medium">Reset token</label>
              <input id="reset-token" type="password" autoComplete="off" className={fieldWrap + " w-full"} value={resetToken} onChange={(e) => setResetToken(e.target.value)} />
              <label htmlFor="reset-new-password" className="mb-2 block text-sm font-medium">New password</label>
              <input id="reset-new-password" type="password" autoComplete="new-password" className={fieldWrap + " w-full"} value={resetPasswordValue} onChange={(e) => setResetPasswordValue(e.target.value)} />
              <label htmlFor="reset-confirm-password" className="mb-2 block text-sm font-medium">Confirm password</label>
              <input id="reset-confirm-password" type="password" autoComplete="new-password" className={fieldWrap + " w-full"} value={resetConfirmation} onChange={(e) => setResetConfirmation(e.target.value)} />
              <div role="alert" className="my-3 min-h-[20px] text-sm text-red-700">{error}</div>
              <button className="h-12 w-full rounded-lg bg-[#06607F] font-medium text-white disabled:opacity-60" disabled={loading || !onResetPassword}>{loading ? "Resetting..." : "Reset password"}</button>
              <button type="button" onClick={backToLogin} className="mt-4 w-full text-sm text-[#06607F]">Back to sign in</button>
            </form>
          )}

          {step === "done" && (
            <div role="status" className="w-full max-w-[400px] text-center">
              <h1 className="m-0 text-[30px] font-bold leading-tight">You're signed in</h1>
              <p className="mt-2 text-[15px] text-[#5E6E82]">Verification complete for {username.trim()}.</p>
            </div>
          )}

          {step === "password" && (
            <form onSubmit={handleSubmit} noValidate className="w-full max-w-[400px]">
              <div className="mb-6 flex items-center gap-2.5 lg:hidden">
                <img src={pixtronFavicon} alt="Pixtron Systems" className="h-9 w-9 object-contain" />
                <b className="text-lg font-bold text-[#06607F]">Pixtron CRM</b>
              </div>

              <h1 className="m-0 text-[30px] font-bold leading-tight">Welcome back</h1>
              <p className="mb-7 mt-2 text-[15px] leading-normal text-[#5E6E82]">Sign in to manage sales, projects, finance and more.</p>

              <label htmlFor="username" className="mb-2 block text-sm font-medium">Username or email</label>
              <div
                className="relative mb-[18px]"
                onMouseEnter={() => setOpen(true)}
                onMouseLeave={() => setOpen(false)}
                onFocus={() => setOpen(true)}
                onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
                onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
              >
                <div className={`${fieldWrap} !mb-0`}>
                  <UserIcon />
                  <input
                    id="username"
                    type="text"
                    autoComplete="username"
                    placeholder="Enter your username"
                    aria-invalid={!!error && !username.trim()}
                    value={username}
                    onChange={(e) => { setUsername(e.target.value); setError(""); }}
                    className={fieldInput}
                  />
                </div>
                {open && accounts.length > 0 && (
                  <ul className="absolute left-0 right-0 top-full z-20 m-0 list-none overflow-hidden rounded-[10px] border border-[#E1EAEE] bg-white p-0 shadow-[0_12px_30px_rgba(0,40,60,0.18)]">
                    {accounts.map((a) => (
                      <li key={a} className="flex items-center hover:bg-[#F4F8FA]">
                        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pickAccount(a)} className="min-w-0 flex-1 px-3.5 py-2.5 text-left">
                          <span className="block truncate text-sm font-medium">{a}</span>
                          <span className="block text-xs text-[#5E6E82]">Saved account</span>
                        </button>
                        <button type="button" onClick={() => removeAccount(a)} aria-label={`Remove ${a}`} className="px-3.5 py-2 text-lg text-[#5E6E82]">Remove</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <label htmlFor="password" className="mb-2 block text-sm font-medium">Password</label>
              <div className={`${fieldWrap} !mb-4`}>
                <LockIcon />
                <input
                  id="password"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  aria-invalid={!!error && !password}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(""); }}
                  className={fieldInput}
                />
                <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="px-1 py-1.5 text-sm font-medium text-[#06607F]">
                  {show ? "Hide" : "Show"}
                </button>
              </div>

              <div className="mb-4 flex items-center justify-between text-sm">
                <label className="flex cursor-pointer items-center gap-2 text-[#4A5A6E]">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-[18px] w-[18px] accent-[#06607F]" />
                  Remember me
                </label>
                <button type="button" onClick={() => { setError(""); setMessage(""); setStep("forgot"); }} className="font-medium text-[#06607F] hover:underline">Forgot password?</button>
              </div>

              <div role="alert" className="mb-3 min-h-[20px] text-[13px] text-[#C62828]">{error}</div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-12 w-full items-center justify-center rounded-[10px] bg-[#06607F] text-base font-medium text-white hover:bg-[#054F69] disabled:opacity-80"
              >
                {loading ? (
                  <>
                    <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Signing in...
                  </>
                ) : (
                  "Sign in"
                )}
              </button>

              <div aria-live="polite" className="mt-3 min-h-[20px] text-center text-[13px] text-[#5E6E82]">{message}</div>
              {onSetupPassword && <button type="button" onClick={() => { setError(""); setMessage(""); setStep("setup"); }} className="mt-3 w-full text-sm font-medium text-[#06607F] hover:underline">Have an invitation? Set up password</button>}

              <p className="mt-5 text-center text-[13px] leading-normal text-[#5E6E82]">
                By continuing you agree to our <a href="/terms" className="text-[#06607F] underline">Terms</a> and <a href="/privacy" className="text-[#06607F] underline">Privacy Policy</a>
              </p>
            </form>
          )}
        </div>

        <div className="px-6 pb-6 text-center text-[13px] text-[#5E6E82]">Copyright 2026 Pixtron Systems. All rights reserved.</div>
      </section>
    </div>
  );
}

export default Login;
