import React, { useState, useMemo } from "react";
import {
  Search, MapPin, Clock, ChevronLeft, Check, AlertTriangle,
  WifiOff, Wifi, Send, Users, Activity, Package, TrendingUp,
  Stethoscope, LayoutDashboard, Smartphone, ArrowUpRight, X
} from "lucide-react";

// ---------- Design tokens ----------
const T = {
  bg: "#F6F7F5",
  panel: "#FFFFFF",
  ink: "#16241F",
  inkSoft: "#5B6B63",
  teal: "#0E4C46",
  tealSoft: "#E4EEEC",
  marigold: "#E4972B",
  marigoldSoft: "#FBEBD3",
  good: "#2E8B57",
  goodSoft: "#E4F3EA",
  warn: "#D98A1F",
  warnSoft: "#FCF0DA",
  bad: "#C05B45",
  badSoft: "#F8E7E2",
  line: "#E4E7E2",
};

// ---------- Mock data ----------
const MEDICINES = [
  "Paracetamol 500mg",
  "ORS Sachets",
  "Amoxicillin 250mg",
  "Iron Folic Acid Tablets",
  "Insulin (Human, 40IU)",
  "Zinc + ORS (Pediatric)",
];

const FACILITIES = [
  { id: "f1", name: "Sonari PHC", type: "Government (Free)", dist: 1.2 },
  { id: "f2", name: "Jan Aushadhi Kendra, Sonari", type: "Subsidized", dist: 1.8 },
  { id: "f3", name: "Ramesh Medical Store", type: "Private", dist: 2.4 },
  { id: "f4", name: "Bishnupur Sub-Centre", type: "Government (Free)", dist: 3.6 },
  { id: "f5", name: "Apna Pharmacy", type: "Private", dist: 4.1 },
];

// deterministic mock stock generator so results feel consistent per medicine
function stockFor(medIdx, facIdx) {
  const seed = (medIdx * 7 + facIdx * 13) % 10;
  if (seed < 4) return { status: "in", label: "In stock", qty: 20 + seed * 8 };
  if (seed < 7) return { status: "low", label: "Low stock", qty: 3 + (seed % 3) };
  return { status: "out", label: "Out of stock", qty: 0 };
}
function priceFor(medIdx, facType) {
  if (facType.startsWith("Government")) return "Free";
  if (facType === "Subsidized") return `₹${8 + medIdx * 3}`;
  return `₹${22 + medIdx * 7}`;
}
function updatedFor(medIdx, facIdx, offline) {
  if (offline) return { text: "cached · 6h ago", fresh: "stale" };
  const seed = (medIdx + facIdx) % 3;
  if (seed === 0) return { text: "updated 12 min ago", fresh: "live" };
  if (seed === 1) return { text: "updated 3 hrs ago", fresh: "recent" };
  return { text: "updated yesterday", fresh: "stale" };
}

const freshColor = { live: T.good, recent: T.warn, stale: T.inkSoft };

const SHORTAGES = [
  { med: "Insulin (Human, 40IU)", sites: 6, trend: "up" },
  { med: "Amoxicillin 250mg", sites: 4, trend: "up" },
  { med: "Zinc + ORS (Pediatric)", sites: 3, trend: "flat" },
  { med: "Iron Folic Acid Tablets", sites: 2, trend: "down" },
  { med: "ORS Sachets", sites: 1, trend: "flat" },
];
const MAX_SITES = Math.max(...SHORTAGES.map((s) => s.sites));

const REQUESTS = [
  { med: "Insulin (Human, 40IU)", area: "Bishnupur", status: "Pending", time: "8 min ago" },
  { med: "Amoxicillin 250mg", area: "Sonari", status: "Routed", time: "41 min ago" },
  { med: "Zinc + ORS (Pediatric)", area: "Kandra", status: "Fulfilled", time: "2 hrs ago" },
  { med: "Insulin (Human, 40IU)", area: "Sonari", status: "Routed", time: "3 hrs ago" },
  { med: "ORS Sachets", area: "Bishnupur", status: "Fulfilled", time: "5 hrs ago" },
];
const statusColor = {
  Pending: { fg: T.bad, bg: T.badSoft },
  Routed: { fg: T.warn, bg: T.warnSoft },
  Fulfilled: { fg: T.good, bg: T.goodSoft },
};

// ---------- Small UI atoms ----------
function Badge({ status, label }) {
  const map = {
    in: { fg: T.good, bg: T.goodSoft },
    low: { fg: T.warn, bg: T.warnSoft },
    out: { fg: T.bad, bg: T.badSoft },
  };
  const c = map[status];
  return (
    <span
      className="text-xs font-semibold px-2 py-1 rounded-full"
      style={{ color: c.fg, background: c.bg }}
    >
      {label}
    </span>
  );
}

function KPI({ icon: Icon, label, value, sub }) {
  return (
    <div className="rounded-xl p-4 flex-1 min-w-[150px]" style={{ background: T.panel, border: `1px solid ${T.line}` }}>
      <div className="flex items-center gap-2 mb-2" style={{ color: T.inkSoft }}>
        <Icon size={16} />
        <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
      </div>
      <div className="text-2xl font-bold" style={{ color: T.ink, fontFamily: "'IBM Plex Mono', monospace" }}>{value}</div>
      {sub && <div className="text-xs mt-1" style={{ color: T.inkSoft }}>{sub}</div>}
    </div>
  );
}

// ---------- Patient App (phone mockup) ----------
function PatientApp() {
  const [offline, setOffline] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [sortBy, setSortBy] = useState("distance");
  const [requested, setRequested] = useState(false);

  const filtered = MEDICINES.filter((m) =>
    m.toLowerCase().includes(query.toLowerCase())
  );

  const results = useMemo(() => {
    if (selectedIdx === null) return [];
    return FACILITIES.map((f, fi) => ({
      facility: f,
      stock: stockFor(selectedIdx, fi),
      price: priceFor(selectedIdx, f.type),
      updated: updatedFor(selectedIdx, fi, offline),
    })).sort((a, b) =>
      sortBy === "distance"
        ? a.facility.dist - b.facility.dist
        : (a.price === "Free" ? 0 : parseInt(a.price.slice(1) || 999)) -
          (b.price === "Free" ? 0 : parseInt(b.price.slice(1) || 999))
    );
  }, [selectedIdx, sortBy, offline]);

  const allOut = results.length > 0 && results.every((r) => r.stock.status === "out");

  return (
    <div className="flex flex-col items-center">
      {/* offline toggle */}
      <button
        onClick={() => setOffline((o) => !o)}
        className="mb-3 flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full transition-colors"
        style={{
          background: offline ? T.badSoft : T.tealSoft,
          color: offline ? T.bad : T.teal,
        }}
      >
        {offline ? <WifiOff size={13} /> : <Wifi size={13} />}
        {offline ? "Offline mode — showing cached data" : "Online — tap to simulate offline"}
      </button>

      {/* phone frame */}
      <div
        className="rounded-[2.2rem] p-2 shadow-xl"
        style={{ background: T.ink, width: 340 }}
      >
        <div
          className="rounded-[1.7rem] overflow-hidden flex flex-col"
          style={{ background: T.bg, height: 640 }}
        >
          {/* status bar */}
          <div className="px-5 pt-3 pb-2 flex items-center justify-between" style={{ background: T.teal }}>
            <span className="text-xs font-semibold" style={{ color: "#fff" }}>MedNear</span>
            <span className="text-[10px]" style={{ color: T.tealSoft }}>Sonari, Jharkhand</span>
          </div>

          {selectedIdx === null ? (
            <div className="flex-1 flex flex-col px-4 pt-4 overflow-y-auto">
              <p className="text-sm font-semibold mb-1" style={{ color: T.ink }}>
                What medicine do you need?
              </p>
              <div className="relative mb-3">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: T.inkSoft }} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search medicine name"
                  className="w-full text-sm rounded-lg pl-9 pr-3 py-2.5 outline-none"
                  style={{ border: `1px solid ${T.line}`, background: T.panel, color: T.ink }}
                />
              </div>
              <div className="flex flex-col gap-2">
                {filtered.map((m) => {
                  const idx = MEDICINES.indexOf(m);
                  return (
                    <button
                      key={m}
                      onClick={() => { setSelectedIdx(idx); setRequested(false); }}
                      className="flex items-center justify-between text-left px-3 py-3 rounded-xl"
                      style={{ background: T.panel, border: `1px solid ${T.line}` }}
                    >
                      <span className="text-sm font-medium" style={{ color: T.ink }}>{m}</span>
                      <ArrowUpRight size={15} style={{ color: T.inkSoft }} />
                    </button>
                  );
                })}
                {filtered.length === 0 && (
                  <p className="text-xs mt-2" style={{ color: T.inkSoft }}>No matches. Try a shorter name.</p>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col overflow-y-auto">
              <div className="px-4 pt-3 pb-2 flex items-center gap-2" style={{ background: T.panel, borderBottom: `1px solid ${T.line}` }}>
                <button onClick={() => setSelectedIdx(null)}>
                  <ChevronLeft size={18} style={{ color: T.ink }} />
                </button>
                <div className="flex-1">
                  <p className="text-sm font-semibold" style={{ color: T.ink }}>{MEDICINES[selectedIdx]}</p>
                  <p className="text-[11px]" style={{ color: T.inkSoft }}>{results.length} sources nearby</p>
                </div>
              </div>

              <div className="flex gap-2 px-4 py-2">
                {["distance", "price"].map((s) => (
                  <button
                    key={s}
                    onClick={() => setSortBy(s)}
                    className="text-[11px] font-semibold px-2.5 py-1 rounded-full capitalize"
                    style={{
                      background: sortBy === s ? T.teal : T.tealSoft,
                      color: sortBy === s ? "#fff" : T.teal,
                    }}
                  >
                    Sort by {s}
                  </button>
                ))}
              </div>

              <div className="px-4 flex flex-col gap-2 pb-3">
                {results.map((r) => (
                  <div key={r.facility.id} className="rounded-xl p-3" style={{ background: T.panel, border: `1px solid ${T.line}` }}>
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-semibold" style={{ color: T.ink }}>{r.facility.name}</p>
                        <p className="text-[11px]" style={{ color: T.inkSoft }}>{r.facility.type}</p>
                      </div>
                      <Badge status={r.stock.status} label={r.stock.label} />
                    </div>
                    <div className="flex items-center gap-3 mt-2 text-[11px]" style={{ color: T.inkSoft }}>
                      <span className="flex items-center gap-1"><MapPin size={11} />{r.facility.dist} km</span>
                      <span className="font-semibold" style={{ color: T.teal }}>{r.price}</span>
                      <span className="flex items-center gap-1" style={{ color: freshColor[r.updated.fresh] }}>
                        <Clock size={11} />{r.updated.text}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="px-4 pb-4 mt-auto">
                {!requested ? (
                  <button
                    onClick={() => setRequested(true)}
                    className="w-full flex items-center justify-center gap-2 text-sm font-semibold py-3 rounded-xl"
                    style={{ background: allOut ? T.marigold : T.tealSoft, color: allOut ? "#fff" : T.teal }}
                  >
                    <Send size={14} />
                    {allOut ? "Raise a request — nothing found nearby" : "Not what you need? Raise a request"}
                  </button>
                ) : (
                  <div className="rounded-xl p-3 flex items-start gap-2" style={{ background: T.goodSoft }}>
                    <Check size={16} style={{ color: T.good, marginTop: 2 }} />
                    <div>
                      <p className="text-xs font-semibold" style={{ color: T.good }}>
                        Request saved{offline ? " — queued offline" : ""}
                      </p>
                      <p className="text-[11px] mt-0.5" style={{ color: T.inkSoft }}>
                        {offline
                          ? "Will sync to the nearest PHC automatically once you're back online."
                          : "Nearest ASHA worker for your area has been notified."}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      <p className="text-[11px] mt-3 max-w-[300px] text-center" style={{ color: T.inkSoft }}>
        Demo data — illustrates the search → compare → request flow from the pitch.
      </p>
    </div>
  );
}

// ---------- Admin Dashboard ----------
function AdminDashboard() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: T.ink }}>Sonari Block — District Overview</h2>
          <p className="text-xs" style={{ color: T.inkSoft }}>Live signal from patient searches across 5 participating sources</p>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full" style={{ background: T.tealSoft, color: T.teal }}>
          MVP boundary: 1 district
        </span>
      </div>

      <div className="flex flex-wrap gap-3">
        <KPI icon={Users} label="Fulfilled requests" value="61%" sub="of this week's requests" />
        <KPI icon={Activity} label="Avg. search time" value="↓ 38%" sub="vs. manual phone-call baseline" />
        <KPI icon={AlertTriangle} label="Active shortage alerts" value="5" sub="medicines flagged this week" />
        <KPI icon={Package} label="Stock visibility" value="83%" sub="of nearby sources reporting" />
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {/* shortage table */}
        <div className="rounded-xl p-4" style={{ background: T.panel, border: `1px solid ${T.line}` }}>
          <p className="text-sm font-semibold mb-3" style={{ color: T.ink }}>Shortage signal by medicine</p>
          <div className="flex flex-col gap-3">
            {SHORTAGES.map((s) => (
              <div key={s.med}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium" style={{ color: T.ink }}>{s.med}</span>
                  <span style={{ color: T.inkSoft }}>{s.sites} sites reporting</span>
                </div>
                <div className="w-full h-2 rounded-full" style={{ background: T.line }}>
                  <div
                    className="h-2 rounded-full"
                    style={{
                      width: `${(s.sites / MAX_SITES) * 100}%`,
                      background: s.sites >= 4 ? T.bad : s.sites >= 2 ? T.warn : T.good,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* recent requests feed */}
        <div className="rounded-xl p-4" style={{ background: T.panel, border: `1px solid ${T.line}` }}>
          <p className="text-sm font-semibold mb-3" style={{ color: T.ink }}>Recent citizen requests</p>
          <div className="flex flex-col gap-2">
            {REQUESTS.map((r, i) => {
              const c = statusColor[r.status];
              return (
                <div key={i} className="flex items-center justify-between py-2" style={{ borderBottom: i < REQUESTS.length - 1 ? `1px solid ${T.line}` : "none" }}>
                  <div>
                    <p className="text-xs font-medium" style={{ color: T.ink }}>{r.med}</p>
                    <p className="text-[11px]" style={{ color: T.inkSoft }}>{r.area} · {r.time}</p>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: c.bg, color: c.fg }}>
                    {r.status}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: T.marigoldSoft }}>
        <TrendingUp size={18} style={{ color: T.marigold, marginTop: 2 }} />
        <p className="text-xs" style={{ color: T.ink }}>
          <span className="font-semibold">Insight:</span> Insulin shortage signals have risen across 6 sites this week —
          the same pattern individual patients experience as "not available nearby" becomes a routing decision here.
        </p>
      </div>
    </div>
  );
}

// ---------- Root ----------
export default function App() {
  const [tab, setTab] = useState("patient");
  return (
    <div className="min-h-screen w-full flex flex-col items-center py-8 px-4" style={{ background: T.bg, fontFamily: "'Inter', system-ui, sans-serif" }}>
      <div className="w-full max-w-5xl">
        <div className="flex items-center gap-2 mb-1">
          <Stethoscope size={20} style={{ color: T.teal }} />
          <h1 className="text-xl font-bold" style={{ color: T.ink }}>Rural Medicine Access & Availability Intelligence</h1>
        </div>
        <p className="text-sm mb-5" style={{ color: T.inkSoft }}>Prototype walkthrough — NirmanX · SIH 2026</p>

        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setTab("patient")}
            className="flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-lg"
            style={{ background: tab === "patient" ? T.teal : T.panel, color: tab === "patient" ? "#fff" : T.ink, border: `1px solid ${tab === "patient" ? T.teal : T.line}` }}
          >
            <Smartphone size={15} /> Patient App
          </button>
          <button
            onClick={() => setTab("admin")}
            className="flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-lg"
            style={{ background: tab === "admin" ? T.teal : T.panel, color: tab === "admin" ? "#fff" : T.ink, border: `1px solid ${tab === "admin" ? T.teal : T.line}` }}
          >
            <LayoutDashboard size={15} /> PHC Admin Dashboard
          </button>
        </div>

        {tab === "patient" ? <PatientApp /> : <AdminDashboard />}
      </div>
    </div>
  );
}
