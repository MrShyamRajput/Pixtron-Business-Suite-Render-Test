import pixtronFavicon from "../assets/pixtron-favicon.png";

const css = `
@import url('https://fonts.googleapis.com/css2?family=Ubuntu:wght@400;500;700&display=swap');
.si-root{position:relative;width:100%;min-height:100vh;overflow:hidden;box-sizing:border-box;background:#fff;color:#0B2A4A;font-family:Ubuntu,'Segoe UI',Roboto,sans-serif}
.si-grid{position:absolute;inset:0;background-image:radial-gradient(rgba(6,96,127,.12) 1px,transparent 1px);background-size:22px 22px}
.si-stage{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.si-logo{border-radius:18px;box-shadow:0 10px 30px rgba(6,96,127,.2);animation:si-logo 1.6s ease-in-out infinite}
.si-dots{display:flex;gap:10px;margin-top:36px;height:20px;align-items:flex-end}
.si-dot{width:12px;height:12px;border-radius:50%;background:#06607F;animation:si-bounce 1.1s ease-in-out infinite}
.si-dot:nth-child(2){animation-delay:.15s}
.si-dot:nth-child(3){animation-delay:.3s;background:#F5A800}
.si-text{margin:18px 0 0;font-size:16px;font-weight:500}
@keyframes si-bounce{0%,80%,100%{transform:translateY(0);opacity:.35}40%{transform:translateY(-12px);opacity:1}}
@keyframes si-logo{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
@media (prefers-reduced-motion:reduce){.si-logo,.si-dot{animation:none}}
`;

export interface SignInLoaderProps {
  /** Text shown under the dots */
  message?: string;
}

export default function SignInLoader({ message = "Signing in…" }: SignInLoaderProps) {
  return (
    <div className="si-root">
      <style>{css}</style>
      <div className="si-grid" aria-hidden="true" />
      <div className="si-stage" role="status" aria-live="polite">
        <img
          src={pixtronFavicon}
          alt="Pixtron CRM"
          className="si-logo"
          width={72}
          height={72}
          style={{ objectFit: "contain", background: "#fff", padding: 6 }}
        />
        <div className="si-dots" aria-hidden="true">
          <i className="si-dot" />
          <i className="si-dot" />
          <i className="si-dot" />
        </div>
        <p className="si-text">{message}</p>
      </div>
    </div>
  );
}
