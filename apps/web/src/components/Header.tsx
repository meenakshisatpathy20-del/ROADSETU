import { useEffect, useState, type ReactNode } from "react";
import { navigate } from "../App";

function Link({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
export { Link };

export function Logo({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#0B3D91" />
      <path d="M10 44 Q32 18 54 44" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <rect x="29" y="16" width="6" height="30" rx="2" fill="#fff" />
      <circle cx="32" cy="22" r="2.6" fill="#D92D20" />
      <circle cx="32" cy="30" r="2.6" fill="#F2B705" />
      <circle cx="32" cy="38" r="2.6" fill="#15803D" />
      {/* a snow cap on the signal mast */}
      <path d="M27 16 q5 -5 10 0 q-1 2 -2 1 q-1 2 -3 0 q-2 2 -3 0 q-1 1 -2 -1z" fill="#fff" />
      <rect x="8" y="50" width="48" height="3" fill="#fff" opacity=".6" />
    </svg>
  );
}

const NAV = [
  ["/", "Home"],
  ["/control", "Setu Control"],
  ["/cab", "Setu Cab"],
  ["/reporter", "Setu Reporter"],
  ["/feed", "Setu Feed"],
  ["/method", "How it works"],
];

export function Header({ right }: { right?: ReactNode }) {
  const path = location.pathname;
  const q = location.search;
  return (
    <>
      <div className="tri" />
      <header className="site-header">
        <Link to={"/" + q} className="brand">
          <Logo />
          <span>
            <b>RoadSetu</b>
            <small className="deva">जहाँ नज़र रुके, वहाँ सेतु देखे।</small>
          </span>
        </Link>
        <nav className="site-nav" aria-label="Screens">
          {NAV.map(([to, label]) => (
            <Link key={to} to={to + (to === "/" || to === "/method" ? "" : q)} className={(to === "/" ? path === "/" : path.startsWith(to)) ? "on" : ""}>
              {label}
            </Link>
          ))}
        </nav>
        <span className="grow" />
        <ModelBadge />
        {right}
      </header>
    </>
  );
}

/** Shows when the language model on this server is answering (the Setu agent and voice understanding). */
function ModelBadge() {
  const [m, setM] = useState<{ reachable: boolean; model: string } | null>(null);
  useEffect(() => {
    fetch("/api/status").then((r) => r.json()).then((s) => setM(s.model)).catch(() => {});
  }, []);
  if (!m?.reachable) return null;
  return (
    <span className="pill model-badge" title={`Language model on this server: ${m.model}`}>
      🧠 {m.model}
    </span>
  );
}
