import { useEffect, useRef } from "react";
import pixtronFavicon from "../assets/pixtron-favicon.png";

export interface NetworkBannerProps {
  userName: string;
  label?: string;
  subtitle?: string;
  linkText?: string;
  linkHref?: string;
  onLinkClick?: () => void;
  /** Up to two small floating chips shown over the animation */
  chips?: [string, string?];
  /** Banner gradient start / end colour */
  colorFrom?: string;
  colorTo?: string;
  /** Colour for the link and the gold data packets */
  accent?: string;
  className?: string;
}

interface Orbit {
  rx: number;
  ry: number;
  t: number;
  sp: number;
  n: number;
}

interface NetNode {
  o: number;
  a0: number;
  type: number;
  flash: number;
  pk: { t: number; dir: 1 | -1; sp: number; gold: boolean };
  x: number;
  y: number;
  z: number;
  d: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  a: number;
}

const ORBITS: Orbit[] = [
  { rx: 92, ry: 38, t: -0.12, sp: 0.55, n: 2 },
  { rx: 148, ry: 56, t: 0.26, sp: -0.36, n: 3 },
  { rx: 200, ry: 68, t: -0.22, sp: 0.24, n: 3 },
];

const hexToRgb = (hex: string): string => {
  const h = hex.replace("#", "");
  const f = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(f, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
};

export default function NetworkBanner({
  userName,
  label = "Accounts",
  subtitle = "Check out these suggestions to kick off your day.",
  linkText = "View All Cards",
  linkHref = "#",
  onLinkClick,
  chips = ["Report ready", "Sync complete"],
  colorFrom = "#369fa0",
  colorTo = "#2b8586",
  accent = "#ffc20e",
  className = "",
}: NetworkBannerProps) {
  const bannerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const banner = bannerRef.current;
    const cv = canvasRef.current;
    if (!banner || !cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const GOLD_RGB = hexToRgb(accent);
    const hubImg = new Image();
    hubImg.src = pixtronFavicon;
    let W = 0;
    let H = 0;
    let s = 1;
    let T = reduce ? 4 : 0;
    let tx = 0;
    let ty = 0;
    let gx = 0;
    let gy = 0;
    let visible = true;
    let last = 0;
    let lastRing = -9;
    let rings: number[] = [];
    let hubFlash = 0;
    let raf = 0;

    const nodes: NetNode[] = [];
    let k = 0;
    ORBITS.forEach((o, i) => {
      for (let j = 0; j < o.n; j++) {
        nodes.push({
          o: i,
          a0: (j / o.n) * Math.PI * 2 + i * 0.9,
          type: k++ % 5,
          flash: 0,
          pk: {
            t: Math.random(),
            dir: 1,
            sp: 0.22 + Math.random() * 0.28,
            gold: Math.random() < 0.4,
          },
          x: 0,
          y: 0,
          z: 0,
          d: 0,
        });
      }
    });

    const parts: Particle[] = Array.from({ length: 30 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.012,
      vy: (Math.random() - 0.5) * 0.012,
      r: 0.6 + Math.random() * 1.3,
      a: 0.15 + Math.random() * 0.3,
    }));

    const glyph = (type: number, x: number, y: number, r: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(r / 10, r / 10);
      ctx.strokeStyle = colorTo;
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      if (type === 0) {
        ctx.moveTo(-4, 4); ctx.lineTo(-4, 0);
        ctx.moveTo(0, 4); ctx.lineTo(0, -4);
        ctx.moveTo(4, 4); ctx.lineTo(4, -1);
      } else if (type === 1) {
        ctx.arc(0, -2, 2.4, 0, Math.PI * 2);
        ctx.moveTo(-4.5, 5);
        ctx.quadraticCurveTo(0, -1, 4.5, 5);
      } else if (type === 2) {
        ctx.rect(-3.5, -4.5, 7, 9);
        ctx.moveTo(-1.5, -1); ctx.lineTo(1.5, -1);
        ctx.moveTo(-1.5, 2); ctx.lineTo(1.5, 2);
      } else if (type === 3) {
        ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
        ctx.moveTo(0, -2.4); ctx.lineTo(0, 0); ctx.lineTo(2, 1.4);
      } else {
        ctx.rect(-4.5, -3.5, 9, 6.5);
        ctx.moveTo(-1.5, 3); ctx.lineTo(-3, 5.2); ctx.lineTo(1, 3);
      }
      ctx.stroke();
      ctx.restore();
    };

    const glow = (x: number, y: number, r: number, a: number, rgb: string) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${rgb},${a})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };

    const frame = (dt: number) => {
      T += dt;
      tx += (gx - tx) * Math.min(1, dt * 3);
      ty += (gy - ty) * Math.min(1, dt * 3);
      ctx.clearRect(0, 0, W, H);
      const cx = W * 0.58 + tx * 9;
      const cy = H * 0.5 + ty * 5;
      const tilt = ty * 0.08 + tx * 0.03;

      // ambient particles
      parts.forEach((p) => {
        p.x = (p.x + p.vx * dt + 1) % 1;
        p.y = (p.y + p.vy * dt + 1) % 1;
        ctx.fillStyle = `rgba(255,255,255,${p.a})`;
        ctx.beginPath();
        ctx.arc(p.x * W, p.y * H, p.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // node positions (3D-ish orbit)
      nodes.forEach((n) => {
        const o = ORBITS[n.o];
        const a = n.a0 + o.sp * T;
        const ex = o.rx * s * Math.cos(a);
        const ey = o.ry * s * Math.sin(a);
        const R = o.t + tilt;
        const c = Math.cos(R);
        const sn = Math.sin(R);
        n.x = cx + ex * c - ey * sn;
        n.y = cy + ex * sn + ey * c;
        n.z = Math.sin(a);
        n.d = (n.z + 1) / 2;
        n.flash = Math.max(0, n.flash - dt * 1.6);
      });

      // faint orbit paths
      ORBITS.forEach((o) => {
        ctx.strokeStyle = "rgba(255,255,255,.14)";
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 7]);
        ctx.beginPath();
        ctx.ellipse(cx, cy, o.rx * s, o.ry * s, o.t + tilt, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      });

      // node-to-node links
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 80 * s) {
            ctx.strokeStyle = `rgba(255,255,255,${0.22 * (1 - d / (80 * s))})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // hub links + data packets
      nodes.forEach((n) => {
        ctx.strokeStyle = `rgba(255,255,255,${0.12 + 0.2 * n.d})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(n.x, n.y);
        ctx.stroke();

        const p = n.pk;
        if (!reduce) p.t += dt * p.sp;
        if (p.t >= 1) {
          p.t = 0;
          if (p.dir > 0) n.flash = 1;
          else hubFlash = 1;
          p.dir = Math.random() < 0.5 ? 1 : -1;
          p.gold = Math.random() < 0.4;
        }
        for (let q = 7; q >= 0; q--) {
          const pp = p.t - q * 0.035;
          if (pp < 0) continue;
          const u = p.dir > 0 ? pp : 1 - pp;
          const px = cx + (n.x - cx) * u;
          const py = cy + (n.y - cy) * u;
          const al = (1 - q / 8) * (p.t < 0.08 ? p.t / 0.08 : 1);
          const rgb = p.gold ? GOLD_RGB : "255,255,255";
          ctx.fillStyle = `rgba(${rgb},${al * 0.85})`;
          ctx.beginPath();
          ctx.arc(px, py, (q ? 1.3 : 2.6) * Math.max(0.8, s), 0, Math.PI * 2);
          ctx.fill();
          if (!q) glow(px, py, 10 * s, 0.35 * al, rgb);
        }
      });

      // pulse rings from hub
      if (T - lastRing > 2.6) {
        rings.push(T);
        lastRing = T;
      }
      rings = rings.filter((t0) => T - t0 < 2.6);
      rings.forEach((t0) => {
        const u = (T - t0) / 2.6;
        ctx.strokeStyle = `rgba(255,255,255,${0.4 * (1 - u)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, (24 + u * 120) * s, 0, Math.PI * 2);
        ctx.stroke();
      });
      hubFlash = Math.max(0, hubFlash - dt * 2);

      const drawNode = (n: NetNode) => {
        const r = (8 + 5 * n.d) * s;
        const al = 0.5 + 0.45 * n.d;
        if (n.flash > 0) {
          glow(n.x, n.y, r * 3, 0.5 * n.flash, "255,255,255");
          ctx.strokeStyle = `rgba(255,255,255,${0.7 * n.flash})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(n.x, n.y, r * (1 + (1 - n.flash) * 1.2), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(255,255,255,${al})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
        ctx.fill();
        glyph(n.type, n.x, n.y, r * 0.9);
      };

      const sorted = nodes.slice().sort((a, b) => a.z - b.z);
      sorted.filter((n) => n.z < 0).forEach(drawNode);

      // hub
      const br = 1 + Math.sin(T * 2.2) * 0.04 + hubFlash * 0.12;
      glow(cx, cy, 70 * s, 0.45 + hubFlash * 0.3, "255,255,255");
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(cx, cy, 24 * s * br, 0, Math.PI * 2);
      ctx.fill();
      if (hubImg.complete && hubImg.naturalWidth > 0) {
        const imgSize = 26 * s * br;
        ctx.drawImage(hubImg, cx - imgSize / 2, cy - imgSize / 2, imgSize, imgSize);
      }
      ctx.globalAlpha = 1;

      sorted.filter((n) => n.z >= 0).forEach(drawNode);
    };

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = W * dpr;
      cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      s = Math.max(0.5, Math.min(H / 200, W / 640));
      if (reduce) frame(0);
    };

    const loop = (now: number) => {
      if (!visible || document.hidden) {
        last = 0;
        raf = 0;
        return;
      }
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      frame(dt);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (reduce || raf) return;
      last = 0;
      raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      const r = banner.getBoundingClientRect();
      gx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      gy = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    const onLeave = () => {
      gx = 0;
      gy = 0;
    };
    const onVisibility = () => {
      if (!document.hidden) start();
    };

    const ro = new ResizeObserver(size);
    ro.observe(cv);
    size();

    banner.addEventListener("pointermove", onMove);
    banner.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);

    const io = new IntersectionObserver((en) => {
      visible = en[0].isIntersecting;
      if (visible) start();
    });
    io.observe(banner);

    if (reduce) frame(0);
    else start();

    return () => {
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      io.disconnect();
      banner.removeEventListener("pointermove", onMove);
      banner.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [colorTo, accent]);

  const mask = "linear-gradient(90deg, transparent, #000 22%)";

  return (
    <div
      ref={bannerRef}
      className={`relative min-h-[200px] overflow-hidden rounded-[18px] px-6 py-5 text-white shadow-md ${className}`}
      style={{
        background: `radial-gradient(ellipse at 75% 50%, rgba(255,255,255,.14) 0%, transparent 55%), linear-gradient(110deg, ${colorFrom} 35%, ${colorTo})`,
      }}
    >
      <style>{`@keyframes nb-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
@media (prefers-reduced-motion: reduce){.nb-chip{animation:none!important}}`}</style>

      <div className="relative z-10 max-w-full md:max-w-[40%]">
        <div className="mb-1.5 grid h-[34px] w-[34px] place-items-center rounded-lg border border-white/40 bg-white/20">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="4" y="3" width="11" height="18" rx="1" />
            <path d="M15 9h5v12h-5M8 7h3M8 11h3M8 15h3" />
          </svg>
        </div>
        <div className="text-[11px] font-medium">{label}</div>
        <h1 className="mb-3 mt-3.5 text-[26px] font-normal leading-tight">Welcome, {userName}</h1>
        <p className="mb-4 text-[12.5px]">{subtitle}</p>
        <a
          href={linkHref}
          onClick={onLinkClick}
          className="text-[12.5px] font-medium no-underline hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          style={{ color: accent }}
        >
          {linkText}
        </a>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 top-0 w-full opacity-40 md:w-[62%] md:opacity-100"
        style={{ WebkitMaskImage: mask, maskImage: mask }}
      >
        <canvas ref={canvasRef} className="block h-full w-full" />
        {chips[0] && (
          <div
            className="nb-chip absolute right-[4%] top-[14%] hidden whitespace-nowrap rounded-[10px] bg-white/95 px-2.5 py-1.5 text-[11px] font-medium text-slate-800 shadow-lg md:block"
            style={{ animation: "nb-bob 5.5s ease-in-out infinite" }}
          >
            <i className="mr-1.5 inline-block h-[7px] w-[7px] rounded-full bg-emerald-700" />
            {chips[0]}
          </div>
        )}
        {chips[1] && (
          <div
            className="nb-chip absolute bottom-[12%] left-[20%] hidden whitespace-nowrap rounded-[10px] bg-white/95 px-2.5 py-1.5 text-[11px] font-medium text-slate-800 shadow-lg md:block"
            style={{ animation: "nb-bob 5.5s ease-in-out -2.7s infinite" }}
          >
            <i className="mr-1.5 inline-block h-[7px] w-[7px] rounded-full bg-emerald-700" />
            {chips[1]}
          </div>
        )}
      </div>
    </div>
  );
}
