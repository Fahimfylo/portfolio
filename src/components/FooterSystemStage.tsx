import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowRight, CheckCircle2, Lightbulb, Pause, Play, RotateCcw, Terminal, Volume2, VolumeX, Wrench } from "lucide-react";

export type StagePhase = "thinking" | "sprinting" | "coding";
export type ServerId = "srvA" | "srvB" | "srvC";
type NodeId = "client" | "lb" | ServerId | "storage";
type TokenTone = "keyword" | "fn" | "string" | "number" | "ident" | "punct" | "type";

interface CodeToken { text: string; tone: TokenTone }
interface BugFixIdea {
  id: string;
  issue: string;
  summary: string;
  file: string;
  packetLabel: string;
  bugLine: CodeToken[];
  fixLine: CodeToken[];
  thoughtNote: string;
}

interface TriggerGeom {
  path: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const ASSETS = {
  board: "/images/footer/design-board.png",
  think: "/images/footer/coder-think.png",
  workstation: "/images/footer/workstation.png",
  code: "/images/footer/coder-code.png",
} as const;

const TRIGGER_MS = 900;
const CHAIR_X = 0.27;
const MONITOR_X = 0.68;
const MONITOR_Y = 0.13;

const BUG_FIX_IDEAS: BugFixIdea[] = [
  {
    id: "null-safety",
    issue: "Null Safety",
    summary: "Guard missing user profile crash",
    file: "auth.ts",
    packetLabel: "fix(auth)",
    thoughtNote: "Null dereference on guest token...",
    bugLine: [
      { text: "return ", tone: "keyword" }, { text: "user", tone: "ident" }, { text: ".", tone: "punct" },
      { text: "profile", tone: "ident" }, { text: ".", tone: "punct" }, { text: "role", tone: "ident" }, { text: ";", tone: "punct" },
    ],
    fixLine: [
      { text: "return ", tone: "keyword" }, { text: "user", tone: "ident" }, { text: "?.", tone: "punct" },
      { text: "profile", tone: "ident" }, { text: "?.", tone: "punct" }, { text: "role", tone: "ident" },
      { text: " ?? ", tone: "punct" }, { text: '"guest"', tone: "string" }, { text: ";", tone: "punct" },
    ],
  },
  {
    id: "redis-ttl",
    issue: "Cache Leak",
    summary: "Set Redis expiry to stop memory growth",
    file: "cache.ts",
    packetLabel: "fix(cache)",
    thoughtNote: "Keys stay forever without TTL...",
    bugLine: [
      { text: "await ", tone: "keyword" }, { text: "redis", tone: "ident" }, { text: ".", tone: "punct" },
      { text: "set", tone: "fn" }, { text: "(", tone: "punct" }, { text: "key", tone: "ident" },
      { text: ", ", tone: "punct" }, { text: "payload", tone: "ident" }, { text: ");", tone: "punct" },
    ],
    fixLine: [
      { text: "await ", tone: "keyword" }, { text: "redis", tone: "ident" }, { text: ".", tone: "punct" },
      { text: "set", tone: "fn" }, { text: "(", tone: "punct" }, { text: "key", tone: "ident" },
      { text: ", ", tone: "punct" }, { text: "payload", tone: "ident" }, { text: ", ", tone: "punct" },
      { text: '"EX"', tone: "string" }, { text: ", ", tone: "punct" }, { text: "300", tone: "number" }, { text: ");", tone: "punct" },
    ],
  },
  {
    id: "retry-backoff",
    issue: "Timeout Bug",
    summary: "Add retry backoff for flaky upstream",
    file: "gateway.ts",
    packetLabel: "fix(retry)",
    thoughtNote: "Single spike drops the request...",
    bugLine: [
      { text: "const ", tone: "keyword" }, { text: "res", tone: "ident" }, { text: " = ", tone: "punct" },
      { text: "await ", tone: "keyword" }, { text: "fetch", tone: "fn" }, { text: "(", tone: "punct" },
      { text: "upstream", tone: "ident" }, { text: ");", tone: "punct" },
    ],
    fixLine: [
      { text: "const ", tone: "keyword" }, { text: "res", tone: "ident" }, { text: " = ", tone: "punct" },
      { text: "await ", tone: "keyword" }, { text: "withRetry", tone: "fn" }, { text: "(", tone: "punct" },
      { text: "upstream", tone: "ident" }, { text: ", ", tone: "punct" }, { text: "3", tone: "number" }, { text: ");", tone: "punct" },
    ],
  },
  {
    id: "pool-release",
    issue: "DB Pool",
    summary: "Release Atlas client in finally block",
    file: "store.ts",
    packetLabel: "fix(pool)",
    thoughtNote: "Connections leaking on thrown err...",
    bugLine: [
      { text: "return ", tone: "keyword" }, { text: "db", tone: "ident" }, { text: ".", tone: "punct" },
      { text: "query", tone: "fn" }, { text: "(", tone: "punct" }, { text: "sql", tone: "ident" },
      { text: ", ", tone: "punct" }, { text: "params", tone: "ident" }, { text: ");", tone: "punct" },
    ],
    fixLine: [
      { text: "return ", tone: "keyword" }, { text: "pool", tone: "ident" }, { text: ".", tone: "punct" },
      { text: "run", tone: "fn" }, { text: "(", tone: "punct" }, { text: "c", tone: "type" },
      { text: " => ", tone: "punct" }, { text: "c.query", tone: "fn" }, { text: "(", tone: "punct" },
      { text: "sql", tone: "ident" }, { text: "));", tone: "punct" },
    ],
  },
];

const TOKEN_COLORS: Record<TokenTone, string> = {
  keyword: "text-violet-700 font-semibold",
  fn: "text-blue-700 font-medium",
  string: "text-amber-700",
  number: "text-orange-600 font-semibold",
  ident: "text-slate-800",
  punct: "text-slate-500",
  type: "text-teal-700 font-medium",
};

const NODE_INFO: Record<NodeId, { title: string; detail: string }> = {
  client: { title: "Client (Fahim)", detail: "Sends HTTP requests & receives avatar response" },
  lb: { title: "Load Balancer", detail: "Round-robin distributor skipping offline servers" },
  srvA: { title: "Server A", detail: "Stateless worker · Click to toggle online/offline" },
  srvB: { title: "Server B", detail: "Stateless worker · Click to toggle online/offline" },
  srvC: { title: "Server C", detail: "Stateless worker · Click to toggle online/offline" },
  storage: { title: "Object Storage", detail: "Shared persistent store for avatar.png" },
};

const PATH_CLIENT_TO_LB = "M 108 190 L 146 168";
const PATH_LB_TO_A = "M 142 134 L 116 118 L 160 92";
const PATH_LB_TO_B = "M 192 138 L 222 122";
const PATH_LB_TO_C = "M 198 168 L 246 192 L 284 170";
const PATH_A_TO_STORE = "M 206 72 L 258 46 L 298 66";
const PATH_B_TO_STORE = "M 262 110 L 302 90";
const PATH_C_TO_STORE = "M 328 140 L 372 114 L 344 96";

let sharedAudioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
  return sharedAudioCtx;
}
function unlockAudio() {
  const ctx = getAudioCtx();
  if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
}
function playTone(ctx: AudioContext, freq: number, offset: number, duration: number, peak: number, type: OscillatorType = "sine") {
  const now = ctx.currentTime + offset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}
function playBugFixedChime() {
  const ctx = getAudioCtx();
  if (!ctx || ctx.state !== "running") return;
  playTone(ctx, 659.25, 0, 0.28, 0.09, "triangle");
  playTone(ctx, 830.61, 0.085, 0.3, 0.08, "sine");
  playTone(ctx, 987.77, 0.17, 0.36, 0.085, "sine");
  playTone(ctx, 1318.51, 0.255, 0.52, 0.065, "sine");
}
function playPipelineLaunch() {
  const ctx = getAudioCtx();
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(280, now);
  osc.frequency.exponentialRampToValueAtTime(620, now + 0.26);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.045, now + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.32);
}
function playNodeToggle(online: boolean) {
  const ctx = getAudioCtx();
  if (!ctx || ctx.state !== "running") return;
  if (online) { playTone(ctx, 523.25, 0, 0.12, 0.06, "triangle"); playTone(ctx, 698.46, 0.06, 0.16, 0.055, "sine"); }
  else { playTone(ctx, 392.0, 0, 0.14, 0.055, "triangle"); playTone(ctx, 293.66, 0.07, 0.2, 0.05, "sine"); }
}
function playSoftTick() {
  const ctx = getAudioCtx();
  if (!ctx || ctx.state !== "running") return;
  playTone(ctx, 880, 0, 0.055, 0.025, "sine");
}

const IsoCube: React.FC<{
  x: number; y: number; topFill: string; leftFill: string; rightFill: string;
  label: string; subBadge?: string; active: boolean; hovered: boolean; offline?: boolean;
  onClick?: () => void; onEnter: () => void; onLeave: () => void; kind: "lb" | "server";
}> = ({ x, y, topFill, leftFill, rightFill, label, subBadge, active, hovered, offline = false, onClick, onEnter, onLeave, kind }) => (
  <motion.g
    initial={false}
    animate={{ y: hovered ? -6 : 0, opacity: offline ? 0.55 : active ? 1 : 0.72 }}
    whileTap={onClick ? { scale: 0.97 } : undefined}
    transition={{ type: "spring", stiffness: 360, damping: 24 }}
    onMouseEnter={onEnter}
    onMouseLeave={onLeave}
    onClick={onClick}
    style={{ cursor: onClick ? "pointer" : "default" }}
  >
    <motion.polygon
      animate={{ opacity: hovered ? 0.22 : 0.12, scale: hovered ? 0.94 : 1 }}
      style={{ transformOrigin: `${x}px ${y + 38}px` }}
      points={`${x},${y + 52} ${x - 35},${y + 33} ${x},${y + 14} ${x + 35},${y + 33}`}
      fill="#1C1B18"
    />
    <path d={`M ${x - 34} ${y} L ${x} ${y + 18} L ${x} ${y + 42} Q ${x - 3} ${y + 43} ${x - 6} ${y + 41} L ${x - 30} ${y + 28} Q ${x - 34} ${y + 26} ${x - 34} ${y + 21} Z`}
      fill={offline ? "#D6D1C7" : leftFill} stroke={offline ? "#B91C1C" : "#2B2A26"} strokeWidth={hovered ? 1.9 : 1.4} strokeLinejoin="round" strokeDasharray={offline ? "3 2.5" : undefined} />
    <path d={`M ${x + 34} ${y} L ${x} ${y + 18} L ${x} ${y + 42} Q ${x + 3} ${y + 43} ${x + 6} ${y + 41} L ${x + 30} ${y + 28} Q ${x + 34} ${y + 26} ${x + 34} ${y + 21} Z`}
      fill={offline ? "#C8C2B8" : rightFill} stroke={offline ? "#B91C1C" : "#2B2A26"} strokeWidth={hovered ? 1.9 : 1.4} strokeLinejoin="round" strokeDasharray={offline ? "3 2.5" : undefined} />
    <path d={`M ${x} ${y - 19} Q ${x + 3} ${y - 20} ${x + 6} ${y - 18} L ${x + 31} ${y - 5} Q ${x + 36} ${y - 2} ${x + 31} ${y + 1} L ${x + 5} ${y + 15} Q ${x} ${y + 18} ${x - 5} ${y + 15} L ${x - 31} ${y + 1} Q ${x - 36} ${y - 2} ${x - 31} ${y - 5} L ${x - 6} ${y - 18} Q ${x - 3} ${y - 20} ${x} ${y - 19} Z`}
      fill={offline ? "#E8E3DA" : topFill} stroke={offline ? "#B91C1C" : "#2B2A26"} strokeWidth={hovered ? 1.9 : 1.4} strokeLinejoin="round" strokeDasharray={offline ? "3 2.5" : undefined} />
    {kind === "lb" ? (
      <g transform={`translate(${x}, ${y - 3})`} stroke="#2B2A26" strokeWidth="1.4" fill="none">
        <path d="M -8 0 L -1 0 M -1 0 L 6 -5 M -1 0 L 7 0 M -1 0 L 6 5" />
        <circle cx="-9" cy="0" r="1.8" fill="#2B2A26" />
        <circle cx="8" cy="-5" r="1.8" fill="#2B2A26" />
        <circle cx="9" cy="0" r="1.8" fill="#2B2A26" />
        <circle cx="8" cy="5" r="1.8" fill="#2B2A26" />
      </g>
    ) : (
      <g transform={`translate(${x}, ${y - 4})`} fill="none" stroke={offline ? "#991B1B" : "#2B2A26"} strokeWidth="1.2">
        <rect x="-8" y="-6" width="16" height="5" rx="1.2" fill={offline ? "#FEE2E2" : "#E5EEF9"} />
        <rect x="-8" y="1" width="16" height="5" rx="1.2" fill={offline ? "#FEE2E2" : "#E5EEF9"} />
        <circle cx="-4.5" cy="-3.5" r="0.9" fill={offline ? "#DC2626" : "#2B2A26"} />
        <circle cx="-4.5" cy="3.5" r="0.9" fill={offline ? "#DC2626" : "#2B2A26"} />
      </g>
    )}
    <g transform={`translate(${x}, ${y + 18})`}>
      <rect x={kind === "lb" ? -26 : -23} y="-7" width={kind === "lb" ? 52 : 46} height={kind === "lb" ? 18 : 13} rx="4" fill="#FAF8F2" fillOpacity="0.95" stroke={offline ? "#DC2626" : "#2B2A26"} strokeWidth="0.9" />
      {kind === "lb" ? (
        <>
          <text x="0" y="0.5" textAnchor="middle" fill="#1E1D1A" fontSize="6.6" fontFamily="JetBrains Mono, ui-monospace, monospace" fontWeight="600">Load</text>
          <text x="0" y="8" textAnchor="middle" fill="#1E1D1A" fontSize="6.6" fontFamily="JetBrains Mono, ui-monospace, monospace" fontWeight="600">Balancer</text>
        </>
      ) : (
        <text x="0" y="2.2" textAnchor="middle" fill={offline ? "#B91C1C" : "#1E1D1A"} fontSize="7" fontFamily="JetBrains Mono, ui-monospace, monospace" fontWeight="600">{offline ? "offline" : label}</text>
      )}
    </g>
    {subBadge && (
      <g transform={kind === "lb" ? `translate(${x + 2}, ${y + 54})` : `translate(${x + 4}, ${y - 29})`}>
        <rect x={kind === "lb" ? -28 : -22} y="-7" width={kind === "lb" ? 56 : 44} height="13" rx="6.5" fill="#FFFFFF" stroke="#2B2A26" strokeWidth="1" />
        <text x="0" y="2" textAnchor="middle" fill={offline ? "#B91C1C" : "#2B2A26"} fontSize="6.6" fontFamily="JetBrains Mono, ui-monospace, monospace" fontWeight="500">{offline ? "down" : subBadge}</text>
      </g>
    )}
  </motion.g>
);

export const FooterSystemStage: React.FC = () => {
  const [phase, setPhase] = useState<StagePhase>("thinking");
  const [offlineServers, setOfflineServers] = useState<Record<ServerId, boolean>>({ srvA: false, srvB: false, srvC: false });
  const [manualLock, setManualLock] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [fixIndex, setFixIndex] = useState(0);
  const [cloudHovered, setCloudHovered] = useState(false);
  const [hoveredNode, setHoveredNode] = useState<NodeId | null>(null);
  const [diagramPaused, setDiagramPaused] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [awakeKey, setAwakeKey] = useState(0);
  const [bugsFixedCount, setBugsFixedCount] = useState(0);
  const [lastFixTitle, setLastFixTitle] = useState<string | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [systemAwake, setSystemAwake] = useState(false);
  const [ideaReady, setIdeaReady] = useState(false);
  const [walkTargetX, setWalkTargetX] = useState(0);
  const [geom, setGeom] = useState<TriggerGeom | null>(null);

  const flowRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const deskRef = useRef<HTMLDivElement>(null);
  const walkerRef = useRef<HTMLDivElement>(null);
  const diagramRef = useRef<HTMLDivElement>(null);
  const prevPhaseRef = useRef<StagePhase>("thinking");
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const currentFix = BUG_FIX_IDEAS[fixIndex % BUG_FIX_IDEAS.length];
  const isCoding = phase === "coding";
  const systemActive = isCoding && systemAwake;
  const srvAUp = !offlineServers.srvA;
  const srvBUp = !offlineServers.srvB;
  const srvCUp = !offlineServers.srvC;
  const healthyCount = [srvAUp, srvBUp, srvCUp].filter(Boolean).length;
  const flowing = systemActive && !diagramPaused && healthyCount > 0;
  const survivesLabel = healthyCount >= 2 ? "yes" : healthyCount === 1 ? "at risk" : "no";

  const triggerBugFixedSignal = useCallback((fixTitle: string) => {
    setBurstKey((prev) => prev + 1);
    setBugsFixedCount((prev) => prev + 1);
    setLastFixTitle(`Fixed · ${fixTitle}`);
    if (soundEnabledRef.current) {
      playPipelineLaunch();
      window.setTimeout(() => { if (soundEnabledRef.current) playBugFixedChime(); }, 280);
    }
  }, []);

  useEffect(() => {
    if (manualLock) return;
    const delay = phase === "thinking" ? 4400 : phase === "sprinting" ? 1300 : 7000;
    const timer = window.setTimeout(() => {
      if (phase === "thinking") setPhase("sprinting");
      else if (phase === "sprinting") setPhase("coding");
      else { setFixIndex((prev) => (prev + 1) % BUG_FIX_IDEAS.length); setPhase("thinking"); }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [phase, manualLock]);

  useEffect(() => {
    if (phase !== "thinking" || cloudHovered) return;
    const subTimer = window.setInterval(() => setFixIndex((prev) => (prev + 1) % BUG_FIX_IDEAS.length), 3200);
    return () => window.clearInterval(subTimer);
  }, [phase, cloudHovered]);

  useEffect(() => {
    const previous = prevPhaseRef.current;
    prevPhaseRef.current = phase;
    if (phase === "coding" && previous !== "coding") {
      triggerBugFixedSignal(BUG_FIX_IDEAS[fixIndex % BUG_FIX_IDEAS.length].summary);
    }
  }, [phase, fixIndex, triggerBugFixedSignal]);

  useEffect(() => {
    if (phase !== "thinking") {
      setIdeaReady(false);
      return;
    }
    setIdeaReady(false);
    const timer = window.setTimeout(() => setIdeaReady(true), 1500);
    return () => window.clearTimeout(timer);
  }, [phase, fixIndex]);

  useEffect(() => {
    if (!isCoding) {
      setSystemAwake(false);
      return;
    }
    setSystemAwake(false);
    const timer = window.setTimeout(() => {
      setSystemAwake(true);
      setAwakeKey((prev) => prev + 1);
    }, TRIGGER_MS);
    return () => window.clearTimeout(timer);
  }, [isCoding, burstKey]);

  useLayoutEffect(() => {
    const measure = () => {
      const flow = flowRef.current;
      const panel = panelRef.current;
      const stage = stageRef.current;
      const desk = deskRef.current;
      const walker = walkerRef.current;
      if (!flow || !panel || !stage || !desk || !walker) return;
      const flowRect = flow.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const deskRect = desk.getBoundingClientRect();
      if (flowRect.width === 0 || panelRect.height === 0) return;

      const walkerWidth = walker.offsetWidth;
      const deskLeftInStage = deskRect.left - stageRect.left;
      const targetX = Math.max(0, deskLeftInStage + deskRect.width * CHAIR_X - walkerWidth / 2);
      setWalkTargetX((prev) => (Math.abs(prev - targetX) < 0.5 ? prev : targetX));

      const x1 = deskRect.left - flowRect.left + deskRect.width * MONITOR_X;
      const y1 = deskRect.top - flowRect.top + deskRect.height * MONITOR_Y;
      const x2 = panelRect.left - flowRect.left + panelRect.width / 2;
      const y2 = panelRect.bottom - flowRect.top + 2;
      const dx = x2 - x1;
      const dy = y1 - y2;
      const path = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx * 0.08).toFixed(1)} ${(y1 - dy * 0.5).toFixed(1)}, ${(x2 - dx * 0.12).toFixed(1)} ${(y2 + dy * 0.38).toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      setGeom((prev) => {
        if (prev && Math.abs(prev.x1 - x1) < 0.5 && Math.abs(prev.y1 - y1) < 0.5 && Math.abs(prev.x2 - x2) < 0.5 && Math.abs(prev.y2 - y2) < 0.5) return prev;
        return { path, x1, y1, x2, y2 };
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    [flowRef, panelRef, stageRef, deskRef, walkerRef].forEach((ref) => {
      if (ref.current) observer.observe(ref.current);
    });
    window.addEventListener("resize", measure);
    const raf = window.requestAnimationFrame(measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.cancelAnimationFrame(raf);
    };
  }, []);

  const handleToggleSound = useCallback(() => {
    unlockAudio();
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) window.setTimeout(() => playBugFixedChime(), 40);
      return next;
    });
  }, []);

  const handleSelectPhase = (nextPhase: StagePhase) => {
    unlockAudio();
    if (soundEnabled) playSoftTick();
    setManualLock(true);
    setPhase(nextPhase);
  };

  const handleCycleFix = () => {
    unlockAudio();
    if (soundEnabled) playSoftTick();
    setFixIndex((prev) => (prev + 1) % BUG_FIX_IDEAS.length);
  };

  const handleShipBugFixNow = useCallback(() => {
    unlockAudio();
    const nextIdx = (fixIndex + (isCoding ? 1 : 0)) % BUG_FIX_IDEAS.length;
    setFixIndex(nextIdx);
    const chosen = BUG_FIX_IDEAS[nextIdx];
    setManualLock(true);
    if (!isCoding) { prevPhaseRef.current = "coding"; setPhase("coding"); }
    triggerBugFixedSignal(chosen.summary);
  }, [fixIndex, isCoding, triggerBugFixedSignal]);

  const handleToggleServer = (id: ServerId) => {
    unlockAudio();
    setOfflineServers((prev) => {
      const nowOffline = !prev[id];
      if (soundEnabled) playNodeToggle(!nowOffline);
      return { ...prev, [id]: nowOffline };
    });
  };

  const handleResetServers = () => {
    unlockAudio();
    if (soundEnabled) playSoftTick();
    setOfflineServers({ srvA: false, srvB: false, srvC: false });
  };

  const handleDiagramMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = diagramRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setTilt({
      rx: -((e.clientY - rect.top) / rect.height - 0.5) * 4,
      ry: ((e.clientX - rect.left) / rect.width - 0.5) * 4.5,
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;
      if (e.key === "m" || e.key === "M") handleToggleSound();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleToggleSound]);

  return (
    <section className="relative w-full text-[#111111]" onClick={() => unlockAudio()}>
      {/* Controls Header */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#111111]/10 pb-5">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-[#111111] sm:text-xl">
            {phase === "thinking" && "01. Planning bug fixes on the board"}
            {phase === "sprinting" && "02. Moving patch to the workstation"}
            {phase === "coding" && "03. Streaming code to the floating system"}
          </h2>
          <p className="mt-0.5 text-xs text-[#666666]">
            <span>{currentFix.file}</span><span aria-hidden="true" className="mx-1.5 text-[#999999]">·</span><span>{currentFix.summary}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-[#111111]/15 bg-[#E8E6DF] p-1" role="group" aria-label="Animation stage">
            {(["thinking", "sprinting", "coding"] as StagePhase[]).map((p) => (
              <button key={p} type="button" onClick={() => handleSelectPhase(p)}
                className={`cursor-pointer whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium capitalize transition-colors ${phase === p ? "bg-white text-[#111111] shadow-sm" : "text-[#444444] hover:bg-white/60 hover:text-[#111111]"}`}>
                {p}
              </button>
            ))}
          </div>
          <motion.button type="button" onClick={handleShipBugFixNow} whileHover={{ scale: 1.025 }} whileTap={{ scale: 0.97 }}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-emerald-600/40 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-800 transition-colors hover:border-emerald-600 hover:bg-emerald-500/15">
            <CheckCircle2 className="h-3.5 w-3.5" />Ship bug fix
          </motion.button>
          <motion.button type="button" onClick={handleToggleSound} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} aria-pressed={soundEnabled}
            title={soundEnabled ? "Mute notification sound (M)" : "Enable notification sound (M)"}
            className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${soundEnabled ? "border-amber-600/40 bg-amber-400/15 text-amber-800 hover:border-amber-600/70" : "border-[#111111]/15 bg-white/60 text-[#666666] hover:text-[#111111]"}`}>
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{soundEnabled ? "Sound on" : "Muted"}</span>
          </motion.button>
          {manualLock && (
            <motion.button type="button" onClick={() => { unlockAudio(); if (soundEnabled) playSoftTick(); setManualLock(false); }}
              whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} title="Resume automatic loop" aria-label="Resume automatic loop"
              className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-[#111111]/15 bg-white/70 p-2 text-[#444444] transition-colors hover:border-[#111111]/35 hover:text-[#111111]">
              <RotateCcw className="h-3.5 w-3.5" />
            </motion.button>
          )}
        </div>
      </div>

      <div ref={flowRef} className="relative">
        {/* TOP CENTER: Floating Isometric System (powered by the trigger) */}
        <div ref={panelRef} className="relative z-20 mx-auto w-full max-w-[420px]">
          <AnimatePresence>
            {isCoding && lastFixTitle && (
              <motion.div key={`sig-${burstKey}`} initial={{ opacity: 0, y: 8, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 360, damping: 24 }}
                className="pointer-events-none absolute -top-7 left-1/2 z-30 flex w-max max-w-[calc(100%_-_8px)] -translate-x-1/2 items-center gap-2 rounded-full border border-emerald-600/35 bg-[#F7F5EF] px-3 py-1 text-[11px] text-emerald-900 shadow-[0_8px_22px_rgba(16,185,129,0.18)]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span className="truncate font-medium">{lastFixTitle}</span>
                <span className="shrink-0 font-mono text-[10px] tabular-nums text-emerald-700">#{bugsFixedCount} live</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div style={{ perspective: "1100px" }} className="w-full">
            <motion.div ref={diagramRef} onMouseMove={handleDiagramMouseMove} onMouseLeave={() => { setTilt({ rx: 0, ry: 0 }); setHoveredNode(null); }}
              animate={{ y: systemActive && !diagramPaused ? [-5, 5, -5] : 0, rotateX: tilt.rx, rotateY: tilt.ry, scale: systemActive ? 1 : 0.985, opacity: isCoding ? 1 : 0.95 }}
              transition={{ y: { duration: 4.5, repeat: Infinity, ease: "easeInOut" }, rotateX: { type: "spring", stiffness: 220, damping: 24 }, rotateY: { type: "spring", stiffness: 220, damping: 24 }, scale: { duration: 0.35 }, opacity: { duration: 0.35 } }}
              style={{ transformStyle: "preserve-3d" }}
              className={`relative overflow-hidden rounded-[22px] border-2 bg-[#16181D] transition-colors duration-300 ${
                isCoding && !systemAwake
                  ? "border-amber-400/60 shadow-[0_24px_54px_rgba(17,17,17,0.28),0_0_34px_rgba(245,158,11,0.22)]"
                  : systemActive
                    ? "border-[#2B2E36] shadow-[0_28px_64px_rgba(17,17,17,0.32),0_0_44px_rgba(235,185,138,0.24)]"
                    : "border-zinc-800/90 shadow-[0_22px_48px_rgba(17,17,17,0.24)]"
              }`}>
              <AnimatePresence>
                {systemActive && (
                  <motion.div key={`power-${awakeKey}`} initial={{ opacity: 0.55 }} animate={{ opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.65, ease: "easeOut" }}
                    className="pointer-events-none absolute inset-0 z-20 rounded-[20px] bg-gradient-to-b from-emerald-300/60 via-emerald-100/15 to-transparent" />
                )}
              </AnimatePresence>

              <div className="relative flex items-center justify-between gap-2 border-b border-zinc-800/90 bg-[#181A20] px-3 py-2.5 sm:px-4">
                <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F87171]" /><span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]" /><span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" />
                </div>
                <span className="min-w-0 truncate text-right font-mono text-[10px] text-zinc-400">
                  {!isCoding ? "floating system · awaiting code" : !systemAwake ? "receiving trigger…" : healthyCount === 0 ? "no healthy servers" : "live cluster · click server to toggle"}
                </span>
              </div>

              <div className="relative p-3 text-[#2B2A26] sm:p-4" style={{ backgroundColor: "#F2EFE5", backgroundImage: "linear-gradient(30deg, rgba(43,42,38,0.04) 1px, transparent 1px), linear-gradient(150deg, rgba(43,42,38,0.04) 1px, transparent 1px)", backgroundSize: "28px 28px" }}>
                <AnimatePresence>
                  {systemActive && (
                    <motion.div key={`intake-${awakeKey}`} initial={{ opacity: 0.65, scale: 0.3 }} animate={{ opacity: 0, scale: 2.6 }} exit={{ opacity: 0 }} transition={{ duration: 0.78, ease: "easeOut" }} className="pointer-events-none absolute -left-8 top-1/2 z-20 h-28 w-28 -translate-y-1/2 rounded-full bg-emerald-400/40 blur-xl" />
                  )}
                </AnimatePresence>

                <div className="mb-3 grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-[#CFCAC0] bg-[#ECE8DC]/90 px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
                    <p className="truncate font-mono text-[9px] uppercase tracking-wider text-[#6D695F]">Requests ok</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#23221F] sm:text-base">{healthyCount} / 3</p>
                  </div>
                  <div className="rounded-xl border border-[#CFCAC0] bg-[#ECE8DC]/90 px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
                    <p className="truncate font-mono text-[9px] uppercase tracking-wider text-[#6D695F]">Survives loss</p>
                    <p className={`mt-0.5 font-mono text-sm font-semibold sm:text-base ${healthyCount >= 2 ? "text-[#1E6B47]" : healthyCount === 1 ? "text-[#B45309]" : "text-[#B91C1C]"}`}>{survivesLabel}</p>
                  </div>
                  <div className="rounded-xl border border-[#CFCAC0] bg-[#ECE8DC]/90 px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
                    <p className="truncate font-mono text-[9px] uppercase tracking-wider text-[#6D695F]">Shared store</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-[#5B4578] sm:text-base">{systemActive ? "synced" : isCoding ? "linking" : "idle"}</p>
                  </div>
                </div>

                <div className="relative overflow-hidden rounded-xl border border-[#D7D2C6]/80 bg-[#F4F1E7]/60">
                  <svg viewBox="0 0 430 250" className="block h-auto w-full select-none" role="img" aria-label="Interactive isometric system architecture diagram">
                    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                      <path d={PATH_CLIENT_TO_LB} stroke="#2B2A26" strokeWidth={hoveredNode === "client" || hoveredNode === "lb" ? 2.1 : 1.4} />
                      <path d={PATH_LB_TO_A} stroke={srvAUp ? "#2B2A26" : "#B91C1C"} strokeOpacity={srvAUp ? 1 : 0.4} strokeDasharray={srvAUp ? undefined : "4 3"} strokeWidth={hoveredNode === "srvA" ? 2.1 : 1.4} />
                      <path d={PATH_LB_TO_B} stroke={srvBUp ? "#2B2A26" : "#B91C1C"} strokeOpacity={srvBUp ? 1 : 0.4} strokeDasharray={srvBUp ? undefined : "4 3"} strokeWidth={hoveredNode === "srvB" ? 2.1 : 1.4} />
                      <path d={PATH_LB_TO_C} stroke={srvCUp ? "#2B2A26" : "#B91C1C"} strokeOpacity={srvCUp ? 1 : 0.4} strokeDasharray={srvCUp ? undefined : "4 3"} strokeWidth={hoveredNode === "srvC" ? 2.1 : 1.4} />
                      <path d={PATH_A_TO_STORE} stroke={srvAUp ? "#2B2A26" : "#B91C1C"} strokeOpacity={srvAUp ? 0.9 : 0.3} strokeDasharray={srvAUp ? undefined : "4 3"} strokeWidth="1.3" />
                      <path d={PATH_B_TO_STORE} stroke={srvBUp ? "#2B2A26" : "#B91C1C"} strokeOpacity={srvBUp ? 0.9 : 0.3} strokeDasharray={srvBUp ? undefined : "4 3"} strokeWidth="1.3" />
                      <path d={PATH_C_TO_STORE} stroke={srvCUp ? "#2B2A26" : "#B91C1C"} strokeOpacity={srvCUp ? 0.9 : 0.3} strokeDasharray={srvCUp ? undefined : "4 3"} strokeWidth="1.3" />
                    </g>

                    {flowing && (
                      <g>
                        <motion.circle r="3.8" fill="#9B87D8" stroke="#2B2A26" strokeWidth="0.9" style={{ offsetPath: `path("${PATH_CLIENT_TO_LB}")` }} animate={{ offsetDistance: ["0%", "100%"], opacity: [0, 1, 1, 0] }} transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 0.45, ease: "linear" }} />
                        <motion.circle r="3.6" fill="#7CC38E" stroke="#2B2A26" strokeWidth="0.9" style={{ offsetPath: `path("${PATH_CLIENT_TO_LB}")` }} animate={{ offsetDistance: ["100%", "0%"], opacity: [0, 1, 1, 0] }} transition={{ duration: 0.95, delay: 0.65, repeat: Infinity, repeatDelay: 0.45, ease: "linear" }} />
                        {srvAUp && (<>
                          <motion.circle r="3.5" fill="#9B87D8" stroke="#2B2A26" strokeWidth="0.85" style={{ offsetPath: `path("${PATH_LB_TO_A}")` }} animate={{ offsetDistance: ["0%", "100%"], opacity: [0, 1, 0] }} transition={{ duration: 1.05, repeat: Infinity, repeatDelay: 0.7, ease: "linear" }} />
                          <motion.circle r="3.3" fill="#4B4843" stroke="#FAF8F2" strokeWidth="0.8" style={{ offsetPath: `path("${PATH_A_TO_STORE}")` }} animate={{ offsetDistance: ["0%", "100%"], opacity: [0, 1, 0] }} transition={{ duration: 1.15, delay: 0.45, repeat: Infinity, repeatDelay: 0.7, ease: "linear" }} />
                        </>)}
                        {srvBUp && (<>
                          <motion.circle r="3.5" fill="#9B87D8" stroke="#2B2A26" strokeWidth="0.85" style={{ offsetPath: `path("${PATH_LB_TO_B}")` }} animate={{ offsetDistance: ["0%", "100%"], opacity: [0, 1, 0] }} transition={{ duration: 0.85, delay: 0.35, repeat: Infinity, repeatDelay: 0.8, ease: "linear" }} />
                          <motion.circle r="3.3" fill="#4B4843" stroke="#FAF8F2" strokeWidth="0.8" style={{ offsetPath: `path("${PATH_B_TO_STORE}")` }} animate={{ offsetDistance: ["0%", "100%"], opacity: [0, 1, 0] }} transition={{ duration: 0.9, delay: 0.8, repeat: Infinity, repeatDelay: 0.8, ease: "linear" }} />
                        </>)}
                        {srvCUp && (<>
                          <motion.circle r="3.5" fill="#9B87D8" stroke="#2B2A26" strokeWidth="0.85" style={{ offsetPath: `path("${PATH_LB_TO_C}")` }} animate={{ offsetDistance: ["0%", "100%"], opacity: [0, 1, 0] }} transition={{ duration: 1.1, delay: 0.7, repeat: Infinity, repeatDelay: 0.65, ease: "linear" }} />
                          <motion.circle r="3.3" fill="#4B4843" stroke="#FAF8F2" strokeWidth="0.8" style={{ offsetPath: `path("${PATH_C_TO_STORE}")` }} animate={{ offsetDistance: ["0%", "100%"], opacity: [0, 1, 0] }} transition={{ duration: 1.2, delay: 1.15, repeat: Infinity, repeatDelay: 0.65, ease: "linear" }} />
                        </>)}
                      </g>
                    )}

                    {/* Object Storage */}
                    <motion.g animate={{ y: hoveredNode === "storage" ? -6 : 0, opacity: systemActive ? 1 : 0.78 }} transition={{ type: "spring", stiffness: 360, damping: 24 }} onMouseEnter={() => setHoveredNode("storage")} onMouseLeave={() => setHoveredNode(null)}>
                      <ellipse cx="322" cy="98" rx="28" ry="13" fill="#1C1B18" opacity="0.14" />
                      <path d="M 297 64 L 297 86 A 25 11 0 0 0 347 86 L 347 64 Z" fill="#C4B0DC" stroke="#2B2A26" strokeWidth={hoveredNode === "storage" ? 1.9 : 1.4} />
                      <ellipse cx="322" cy="64" rx="25" ry="11" fill="#DFD0EE" stroke="#2B2A26" strokeWidth={hoveredNode === "storage" ? 1.9 : 1.4} />
                      <g transform="translate(322, 83)" stroke="#2B2A26" strokeWidth="1" fill="#EDE5F5">
                        <polygon points="0,-5 5,-2.5 5,3 0,5.5 -5,3 -5,-2.5" /><path d="M 0 -5 L 0 5.5 M -5 -2.5 L 0 0 L 5 -2.5" fill="none" />
                      </g>
                      <g transform="translate(322, 41)">
                        <rect x="-29" y="-7" width="58" height="14" rx="7" fill="#DFD0EE" stroke="#2B2A26" strokeWidth="1" />
                        <text x="0" y="2.5" textAnchor="middle" fill="#2B2A26" fontSize="6.7" fontFamily="JetBrains Mono, ui-monospace, monospace" fontWeight="600">avatar.png</text>
                      </g>
                      <g transform="translate(382, 74)">
                        <rect x="-33" y="-7" width="66" height="14" rx="7" fill="#FFFFFF" stroke="#2B2A26" strokeWidth="1" />
                        <text x="0" y="2.5" textAnchor="middle" fill="#2B2A26" fontSize="6.5" fontFamily="JetBrains Mono, ui-monospace, monospace" fontWeight="500">object storage</text>
                      </g>
                    </motion.g>

                    <IsoCube x={186} y={74} topFill="#C4D6EC" leftFill="#A7C0DF" rightFill="#92AFD4" label="Server A" subBadge="stateless" kind="server" active={systemActive} hovered={hoveredNode === "srvA"} offline={!srvAUp} onClick={() => handleToggleServer("srvA")} onEnter={() => setHoveredNode("srvA")} onLeave={() => setHoveredNode(null)} />
                    <IsoCube x={244} y={108} topFill="#C4D6EC" leftFill="#A7C0DF" rightFill="#92AFD4" label="Server B" subBadge="stateless" kind="server" active={systemActive} hovered={hoveredNode === "srvB"} offline={!srvBUp} onClick={() => handleToggleServer("srvB")} onEnter={() => setHoveredNode("srvB")} onLeave={() => setHoveredNode(null)} />
                    <IsoCube x={306} y={142} topFill="#C4D6EC" leftFill="#A7C0DF" rightFill="#92AFD4" label="Server C" subBadge="stateless" kind="server" active={systemActive} hovered={hoveredNode === "srvC"} offline={!srvCUp} onClick={() => handleToggleServer("srvC")} onEnter={() => setHoveredNode("srvC")} onLeave={() => setHoveredNode(null)} />
                    <IsoCube x={168} y={148} topFill="#F0C59B" leftFill="#E1AA76" rightFill="#CF9560" label="Load Balancer" subBadge="round robin" kind="lb" active={systemActive} hovered={hoveredNode === "lb"} onEnter={() => setHoveredNode("lb")} onLeave={() => setHoveredNode(null)} />

                    {/* Client Laptop (Alice) */}
                    <motion.g animate={{ y: hoveredNode === "client" ? -5 : 0, opacity: systemActive ? 1 : 0.82 }} transition={{ type: "spring", stiffness: 360, damping: 24 }} onMouseEnter={() => setHoveredNode("client")} onMouseLeave={() => setHoveredNode(null)}>
                      <path d="M 76 180 L 116 200 Q 121 203 116 207 L 76 227 Q 71 230 66 227 L 28 207 Q 23 203 28 200 L 66 180 Q 71 177 76 180 Z" fill="#E4DFD4" stroke="#2B2A26" strokeWidth={hoveredNode === "client" ? 1.8 : 1.3} />
                      <polygon points="70,188 100,203 74,216 44,201" fill="#CFCAC0" stroke="#2B2A26" strokeWidth="1.2" />
                      <polygon points="44,200 44,172 74,158 74,186" fill="#FAF8F2" stroke="#2B2A26" strokeWidth="1.4" strokeLinejoin="round" />
                      <polygon points="48,195 48,175 70,164 70,184" fill={healthyCount > 0 ? "#E4DEEE" : "#FEE2E2"} />
                      <motion.g transform="translate(56, 146)" animate={flowing ? { y: [0, -3, 0], opacity: [0.92, 1, 0.92] } : { y: 0, opacity: 0.75 }} transition={{ duration: 1.9, repeat: Infinity, ease: "easeInOut" }}>
                        <rect x="-26" y="-7" width="52" height="14" rx="7" fill={healthyCount > 0 ? "#B8DFB9" : "#FECACA"} stroke="#2B2A26" strokeWidth="1" />
                        <text x="0" y="2.4" textAnchor="middle" fill="#1D2A1E" fontSize="6.7" fontFamily="JetBrains Mono, ui-monospace, monospace" fontWeight="600">{healthyCount > 0 ? "✓ avatar" : "× failed"}</text>
                      </motion.g>
                      <g transform="translate(72, 236)">
                        <rect x="-22" y="-7" width="44" height="13" rx="6.5" fill="#FFFFFF" stroke="#2B2A26" strokeWidth="1" />
                        <text x="0" y="2" textAnchor="middle" fill="#2B2A26" fontSize="6.8" fontFamily="JetBrains Mono, ui-monospace, monospace" fontWeight="600">Fahim</text>
                      </g>
                    </motion.g>
                  </svg>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#4A4740]">
                    {hoveredNode ? (
                      <span className="text-[#1F1E1A]"><strong>{NODE_INFO[hoveredNode].title}:</strong> {NODE_INFO[hoveredNode].detail}</span>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-[#2B2A26] bg-[#9B87D8]" />request</span>
                        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-[#2B2A26] bg-[#7CC38E]" />response</span>
                        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-[#2B2A26] bg-[#4B4843]" />write</span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <motion.button type="button" onClick={handleResetServers} whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.94 }} title="Reset all servers online" aria-label="Reset all servers online"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#2B2A26]/70 bg-[#FAF8F2] text-[#2B2A26] shadow-[0_2px_0_rgba(43,42,38,0.2)] transition-colors hover:bg-white">
                      <RotateCcw className="h-3.5 w-3.5" />
                    </motion.button>
                    <motion.button type="button" onClick={() => setDiagramPaused((p) => !p)} whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.94 }} title={diagramPaused ? "Resume diagram flow" : "Pause diagram flow"} aria-label={diagramPaused ? "Resume diagram flow" : "Pause diagram flow"}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#2B2A26]/70 bg-[#FAF8F2] text-[#2B2A26] shadow-[0_2px_0_rgba(43,42,38,0.2)] transition-colors hover:bg-white">
                      {diagramPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                    </motion.button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        {/* CHARACTER STAGE: think → walk → sit coding */}
        <div ref={stageRef} className="relative z-10 mx-auto mt-4 h-[276px] w-full max-w-[1100px] select-none sm:mt-5 sm:h-[360px] lg:mt-6 lg:h-[380px]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-dashed border-[#111111]/10" />

          {/* Scene 1 — design board */}
          <motion.button
            type="button"
            onClick={() => handleSelectPhase("thinking")}
            aria-label="Design board with the architecture sketch"
            initial={false}
            animate={{ opacity: phase === "thinking" ? 1 : 0.9 }}
            whileHover={{ y: -4 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-0 left-[28px] z-10 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 sm:left-[40px] lg:left-[58px]"
          >
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-1.5 left-1/2 h-3 w-[82%] -translate-x-1/2 rounded-[50%] bg-[#111111]/15 blur-[6px]" />
            <img src={ASSETS.board} alt="" width={316} height={550} draggable={false} loading="lazy" decoding="async" className="relative block h-[160px] w-auto max-w-none select-none drop-shadow-[0_14px_16px_rgba(17,17,17,0.16)] sm:h-[212px] lg:h-[280px]" />
          </motion.button>

          {/* Scene 1 — thinking developer */}
          <AnimatePresence>
            {phase === "thinking" && (
              <motion.button
                key="thinker"
                type="button"
                onClick={() => handleSelectPhase("thinking")}
                aria-label="Developer thinking beside the idea board"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 0, transition: { duration: 0.18, ease: "easeOut" } }}
                whileHover={{ y: -3 }}
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                className="absolute bottom-0 left-0 z-20 cursor-pointer origin-bottom focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <span aria-hidden="true" className="pointer-events-none absolute -bottom-1 left-1/2 h-2.5 w-[86%] -translate-x-1/2 rounded-[50%] bg-[#111111]/20 blur-[5px]" />
                <motion.span animate={{ y: [0, -3, 0] }} transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }} className="relative block">
                  <img src={ASSETS.think} alt="" width={196} height={586} draggable={false} decoding="async" className="block h-[168px] w-auto max-w-none select-none drop-shadow-[0_16px_22px_rgba(17,17,17,0.2)] sm:h-[224px] lg:h-[292px]" />
                </motion.span>
              </motion.button>
            )}
          </AnimatePresence>

          {/* Scene 1 — idea cloud + eureka lightbulb */}
          <AnimatePresence>
            {phase === "thinking" && (
              <motion.div
                key="thinking-cloud-root"
                initial={{ opacity: 0, scale: 0.72, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.82, y: -8, transition: { duration: 0.2 } }}
                transition={{ type: "spring", stiffness: 320, damping: 22 }}
                className="absolute left-0 top-0 z-30 w-[224px] sm:w-[240px] lg:-top-[69px] lg:w-[252px]"
              >
                <motion.button
                  type="button"
                  onClick={handleCycleFix}
                  onMouseEnter={() => setCloudHovered(true)}
                  onMouseLeave={() => setCloudHovered(false)}
                  aria-label="Idea cloud — click to preview the next bug fix"
                  animate={{ y: cloudHovered ? -5 : [0, -5, 0], scale: cloudHovered ? 1.03 : 1 }}
                  transition={cloudHovered ? { type: "spring", stiffness: 380, damping: 24 } : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
                  className="group relative block w-full cursor-pointer rounded-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <motion.span
                    aria-hidden="true"
                    animate={{ opacity: cloudHovered ? 0.85 : [0.5, 0.75, 0.5] }}
                    transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
                    className="pointer-events-none absolute -inset-3 rounded-full bg-white blur-xl"
                  />
                  <span className="pointer-events-none absolute inset-0" aria-hidden="true">
                    <span className="absolute -top-3.5 left-5 h-10 w-12 rounded-full bg-white" />
                    <span className="absolute -top-5 left-14 h-12 w-16 rounded-full bg-white" />
                    <span className="absolute -top-4 right-12 h-11 w-14 rounded-full bg-white" />
                    <span className="absolute -top-2.5 right-4 h-9 w-11 rounded-full bg-white" />
                    <span className="absolute -left-2.5 top-4 h-11 w-10 rounded-full bg-white" />
                    <span className="absolute -right-2.5 top-5 h-11 w-10 rounded-full bg-white" />
                    <span className="absolute -bottom-2 left-8 h-6 w-12 rounded-full bg-white" />
                    <span className="absolute -bottom-2 right-9 h-6 w-12 rounded-full bg-white" />
                  </span>
                  <div className="relative z-10 rounded-[26px] bg-white px-3 py-2 text-slate-900 shadow-[0_16px_34px_rgba(17,17,17,0.16),0_3px_10px_rgba(17,17,17,0.08)] ring-1 ring-slate-200/90 sm:py-2.5">
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px]">
                      <div className="flex min-w-0 items-center gap-1 font-medium text-slate-600">
                        <span className="shrink-0 font-semibold text-slate-900">Thinking</span>
                        <span className="inline-flex shrink-0 items-center gap-0.5" aria-hidden="true">
                          {[0, 1, 2].map((i) => (
                            <motion.span key={i} animate={{ opacity: [0.25, 1, 0.25], y: [0, -1.5, 0] }} transition={{ duration: 0.9, delay: i * 0.16, repeat: Infinity }} className="h-1 w-1 rounded-full bg-violet-600" />
                          ))}
                        </span>
                        <span aria-hidden="true" className="shrink-0 text-slate-300">·</span>
                        <span className="truncate font-mono font-medium text-indigo-700">{currentFix.file}</span>
                      </div>
                      {ideaReady ? (
                        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800">
                          <Lightbulb className="h-2.5 w-2.5" />Idea!
                        </span>
                      ) : (
                        <span className="shrink-0 whitespace-nowrap text-[10px] font-medium text-amber-700">{cloudHovered ? "Next fix" : currentFix.issue}</span>
                      )}
                    </div>
                    <AnimatePresence mode="wait">
                      <motion.div key={currentFix.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.24 }} className="space-y-1 font-mono text-[9.5px] leading-[1.35] sm:text-[10px]">
                        <div className="flex items-start gap-1 overflow-hidden rounded-md bg-rose-50 px-1.5 py-0.5 ring-1 ring-rose-200/70">
                          <span className="select-none font-bold text-rose-600">-</span>
                          <code className="truncate line-through decoration-rose-400/70">{currentFix.bugLine.map((t, i) => <span key={i} className={TOKEN_COLORS[t.tone]}>{t.text}</span>)}</code>
                        </div>
                        <motion.div initial={{ clipPath: "inset(0 100% 0 0)" }} animate={{ clipPath: "inset(0 0% 0 0)" }} transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }} className="flex items-start gap-1 overflow-hidden rounded-md bg-emerald-50 px-1.5 py-0.5 ring-1 ring-emerald-200/80">
                          <span className="select-none font-bold text-emerald-600">+</span>
                          <code className="truncate">{currentFix.fixLine.map((t, i) => <span key={i} className={TOKEN_COLORS[t.tone]}>{t.text}</span>)}</code>
                        </motion.div>
                        <p className="hidden truncate pt-0.5 font-sans text-[10px] text-slate-500 sm:block">{currentFix.thoughtNote}</p>
                      </motion.div>
                    </AnimatePresence>
                  </div>
                  <div className="pointer-events-none relative ml-4 mt-1 flex flex-col items-start gap-0.5 sm:ml-6 sm:mt-1.5 sm:gap-1">
                    <span className="h-3 w-3 rounded-full bg-white shadow-[0_3px_8px_rgba(17,17,17,0.14)] ring-1 ring-slate-200/80 sm:h-3.5 sm:w-3.5" />
                    <span className="ml-3 h-2 w-2 rounded-full bg-white shadow-[0_2px_6px_rgba(17,17,17,0.1)] ring-1 ring-slate-200/80 sm:h-2.5 sm:w-2.5" />
                    <span className="ml-6 h-1 w-1 rounded-full bg-white shadow-[0_1px_4px_rgba(17,17,17,0.1)] ring-1 ring-slate-200/70 sm:h-1.5 sm:w-1.5" />
                  </div>
                </motion.button>
                <AnimatePresence>
                  {ideaReady && (
                    <motion.div
                      key="idea-spark"
                      initial={{ scale: 0, opacity: 0, rotate: -20 }}
                      animate={{ scale: 1, opacity: 1, rotate: 0 }}
                      exit={{ scale: 0.4, opacity: 0, rotate: 15 }}
                      transition={{ type: "spring", stiffness: 430, damping: 18 }}
                      className="pointer-events-none absolute -right-2 -top-5 z-20"
                    >
                      <motion.span aria-hidden="true" animate={{ scale: [1, 1.14, 1], opacity: [0.5, 0.85, 0.5] }} transition={{ duration: 1.7, repeat: Infinity, ease: "easeInOut" }} className="absolute inset-0 rounded-full bg-amber-300/80 blur-md" />
                      <span className="relative flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/90 bg-gradient-to-br from-amber-100 to-amber-300 text-amber-800 shadow-[0_6px_16px_rgba(217,119,6,0.35)]">
                        <Lightbulb className="h-[18px] w-[18px]" />
                      </span>
                      {[[-10, 10], [86, -6], [102, 50], [16, 100], [-18, 58]].map(([left, top], i) => (
                        <motion.span key={i} aria-hidden="true" className="absolute h-1.5 w-1.5 rounded-full bg-amber-400" style={{ left: `${left}%`, top: `${top}%` }} animate={{ opacity: [0, 1, 0], scale: [0.4, 1.2, 0.4] }} transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.17, ease: "easeInOut" }} />
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Scene 2 & 3 — empty workstation, then seated coder */}
          <div ref={deskRef} className="absolute bottom-0 right-0 z-10">
            <button
              type="button"
              onClick={() => handleSelectPhase("coding")}
              aria-label={isCoding ? "Developer coding at the workstation" : "Empty workstation desk"}
              className="relative block cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
            >
              <span aria-hidden="true" className="pointer-events-none absolute -bottom-1 left-[6%] h-3.5 w-[86%] rounded-[50%] bg-[#111111]/15 blur-[7px]" />
              <span className="relative block aspect-[508/494] h-[152px] sm:h-[206px] lg:h-[276px]">
                <AnimatePresence initial={false}>
                  {!isCoding && (
                    <motion.img
                      key="empty-desk"
                      src={ASSETS.workstation}
                      alt=""
                      width={508}
                      height={494}
                      draggable={false}
                      loading="lazy"
                      decoding="async"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.32, ease: "easeOut" }}
                      className="absolute bottom-0 right-0 block h-full w-auto max-w-none select-none drop-shadow-[0_16px_20px_rgba(17,17,17,0.16)]"
                    />
                  )}
                </AnimatePresence>
                <AnimatePresence initial={false}>
                  {isCoding && (
                    <motion.img
                      key="coding-desk"
                      src={ASSETS.code}
                      alt=""
                      width={490}
                      height={481}
                      draggable={false}
                      loading="lazy"
                      decoding="async"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.34, ease: "easeOut" }}
                      className="absolute bottom-0 right-0 block h-full w-auto max-w-none select-none drop-shadow-[0_16px_20px_rgba(17,17,17,0.16)]"
                    />
                  )}
                </AnimatePresence>
                {isCoding && (
                  <motion.span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-[38%] top-[2%] h-[42%] w-[52%]"
                    style={{ background: "radial-gradient(ellipse at 55% 45%, rgba(16,185,129,0.5) 0%, rgba(16,185,129,0.2) 40%, rgba(16,185,129,0) 72%)", filter: "blur(5px)" }}
                    animate={{ opacity: [0.35, 0.85, 0.35] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}
              </span>
            </button>
            <AnimatePresence>
              {isCoding && (
                <motion.div
                  key="sending-chip"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.25 }}
                  className="pointer-events-none absolute -top-7 right-1 z-20 flex items-center gap-1.5 whitespace-nowrap rounded-md border border-emerald-600/30 bg-white/95 px-2.5 py-1 font-mono text-[10px] text-emerald-800 shadow-[0_8px_20px_rgba(17,17,17,0.1)]"
                >
                  <Terminal className="h-3 w-3 text-emerald-600" />
                  <span>{systemAwake ? `Synced ${currentFix.packetLabel}` : `Sending ${currentFix.packetLabel}`}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Scene 2 — developer walking from the board to the workstation chair */}
          <motion.div
            ref={walkerRef}
            initial={false}
            animate={{ x: phase === "thinking" ? 0 : walkTargetX, opacity: phase === "sprinting" ? 1 : 0 }}
            transition={{
              x: phase === "sprinting" ? { duration: 1.04, ease: [0.45, 0, 0.2, 1] } : phase === "thinking" ? { duration: 0 } : { duration: 0.25, ease: "easeOut" },
              opacity: phase === "thinking" ? { duration: 0 } : { duration: phase === "sprinting" ? 0.12 : 0.2, ease: "easeOut" },
            }}
            className="pointer-events-none absolute bottom-0 left-0 z-30 h-[168px] sm:h-[224px] lg:h-[292px]"
          >
            <motion.div
              className="relative h-full origin-bottom"
              animate={phase === "sprinting" ? { y: [0, -7, 0], rotate: [-2.5, 2.4, -2.5] } : { y: 0, rotate: 0 }}
              transition={phase === "sprinting" ? { duration: 0.36, repeat: Infinity, ease: "easeInOut" } : { duration: 0.2 }}
            >
              <span aria-hidden="true" className="pointer-events-none absolute -bottom-1 left-1/2 h-2.5 w-[80%] -translate-x-1/2 rounded-[50%] bg-[#111111]/20 blur-[5px]" />
              <img src={ASSETS.think} alt="" width={196} height={586} draggable={false} decoding="async" className="relative block h-full w-auto max-w-none select-none drop-shadow-[0_16px_22px_rgba(17,17,17,0.2)]" />
            </motion.div>
            {phase === "sprinting" && (
              <>
                <motion.div initial={{ opacity: 0, y: 8, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 360, damping: 22 }}
                  className="absolute -top-8 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-500/50 bg-white/95 px-2.5 py-1 font-mono text-[10px] font-medium text-amber-800 shadow-[0_8px_20px_rgba(17,17,17,0.12)]">
                  <Wrench className="h-3 w-3 text-amber-600" />
                  <span>{currentFix.packetLabel}</span>
                  <motion.span animate={{ x: [0, 3, 0] }} transition={{ duration: 0.55, repeat: Infinity, ease: "easeInOut" }}><ArrowRight className="h-3 w-3 text-emerald-600" /></motion.span>
                </motion.div>
                <div className="absolute right-full top-[42%] mr-1 flex flex-col items-end gap-1.5" aria-hidden="true">
                  {[0, 1, 2].map((i) => (
                    <motion.span key={i} className="block h-[2px] rounded-full bg-[#111111]/25" style={{ width: `${18 - i * 4}px` }} animate={{ opacity: [0.15, 0.75, 0.15], x: [0, -6, 0] }} transition={{ duration: 0.34, repeat: Infinity, delay: i * 0.07, ease: "easeInOut" }} />
                  ))}
                </div>
              </>
            )}
          </motion.div>
        </div>

        {/* Scene 3 — trigger beam from the workstation monitor up to the floating system */}
        <svg className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible" aria-hidden="true">
          <defs>
            <filter id="triggerGlow" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          {geom && (
            <>
              <AnimatePresence>
                {isCoding && !systemAwake && (
                  <motion.g key={`trigger-${burstKey}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                    <motion.path d={geom.path} fill="none" stroke="#10B981" strokeOpacity={0.75} strokeWidth={2} strokeLinecap="round" strokeDasharray="5 6" filter="url(#triggerGlow)"
                      initial={{ pathLength: 0, opacity: 0.2 }} animate={{ pathLength: 1, opacity: [0.2, 0.95, 0.95] }} transition={{ pathLength: { duration: TRIGGER_MS / 1000, ease: "easeInOut" }, opacity: { duration: 0.18 } }} />
                    <motion.circle r={5} fill="#34D399" stroke="#FFFFFF" strokeWidth={1.4} filter="url(#triggerGlow)"
                      style={{ offsetPath: `path("${geom.path}")` }}
                      initial={{ offsetDistance: "0%", opacity: 0 }} animate={{ offsetDistance: "100%", opacity: 1 }} transition={{ offsetDistance: { duration: TRIGGER_MS / 1000, ease: "easeInOut" }, opacity: { duration: 0.12 } }} />
                    <motion.circle r={3} fill="#FBBF24" style={{ offsetPath: `path("${geom.path}")` }}
                      initial={{ offsetDistance: "0%", opacity: 0 }} animate={{ offsetDistance: "100%", opacity: 0.9 }} transition={{ offsetDistance: { duration: TRIGGER_MS / 1000, ease: "easeInOut", delay: 0.12 }, opacity: { duration: 0.16, delay: 0.12 } }} />
                    <circle cx={geom.x1} cy={geom.y1} r={3.5} fill="#FBBF24" filter="url(#triggerGlow)" />
                  </motion.g>
                )}
              </AnimatePresence>
              <AnimatePresence>
                {isCoding && systemAwake && (
                  <motion.g key={`arrival-${awakeKey}`}>
                    <motion.circle cx={geom.x2} cy={geom.y2} fill="none" stroke="#10B981" strokeWidth={2} initial={{ r: 6, opacity: 0.9 }} animate={{ r: 44, opacity: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} />
                    <motion.circle cx={geom.x2} cy={geom.y2} fill="none" stroke="#FBBF24" strokeWidth={1.5} initial={{ r: 4, opacity: 0.9 }} animate={{ r: 26, opacity: 0 }} transition={{ duration: 0.55, ease: "easeOut", delay: 0.08 }} />
                  </motion.g>
                )}
              </AnimatePresence>
            </>
          )}
        </svg>
      </div>
    </section>
  );
};

export default FooterSystemStage;
