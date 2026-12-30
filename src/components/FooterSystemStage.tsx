import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Server,
  Database,
  Zap,
  Globe,
  HardDrive,
  Activity,
  RotateCcw,
  Terminal,
} from "lucide-react";

type StagePhase = "thinking" | "sprinting" | "coding";

interface NodeMeta {
  id: string;
  label: string;
  sub: string;
  metric: string;
}

const NODE_DETAILS: Record<string, NodeMeta> = {
  lb: {
    id: "lb",
    label: "API Gateway / LB",
    sub: "Nginx • Round-Robin",
    metric: "1.4k req/s • 3ms",
  },
  srvA: {
    id: "srvA",
    label: "Node Worker A",
    sub: "Express • Stateless",
    metric: "CPU 28% • Healthy",
  },
  srvB: {
    id: "srvB",
    label: "Node Worker B",
    sub: "Express • Stateless",
    metric: "CPU 31% • Healthy",
  },
  redis: {
    id: "redis",
    label: "Redis Cache",
    sub: "In-Memory Store",
    metric: "Hit Rate 96.4% • 0.8ms",
  },
  mongo: {
    id: "mongo",
    label: "MongoDB Atlas",
    sub: "Replica Set Cluster",
    metric: "IOPS Normal • 4.2ms",
  },
};

export const FooterSystemStage: React.FC = () => {
  const [phase, setPhase] = useState<StagePhase>("thinking");
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [offlineWorkers, setOfflineWorkers] = useState<Record<string, boolean>>({});
  const [manualLock, setManualLock] = useState(false);

  // Automatic narrative loop: Thinking (3s) -> Sprinting (1.4s) -> Coding & Live System (6.5s)
  useEffect(() => {
    if (manualLock) return;

    let timer: ReturnType<typeof setTimeout>;
    if (phase === "thinking") {
      timer = setTimeout(() => setPhase("sprinting"), 3000);
    } else if (phase === "sprinting") {
      timer = setTimeout(() => setPhase("coding"), 1400);
    } else {
      timer = setTimeout(() => setPhase("thinking"), 6500);
    }
    return () => clearTimeout(timer);
  }, [phase, manualLock]);

  const isCoding = phase === "coding";

  const toggleWorker = (id: string) => {
    if (!isCoding) return;
    setOfflineWorkers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <footer className="relative w-full overflow-hidden border-t border-zinc-800/80 bg-[#09090B] text-zinc-100">
      {/* Subtle tactical dot grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.18) 1px, transparent 0)",
          backgroundSize: "24px 24px",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        {/* Top Status Header */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className={`h-2.5 w-2.5 rounded-full transition-colors duration-300 ${
                isCoding
                  ? "bg-emerald-400 shadow-[0_0_12px_#34d399]"
                  : "bg-amber-400 shadow-[0_0_10px_#fbbf24]"
              }`}
            />
            <span className="font-mono text-xs uppercase tracking-widest text-zinc-400">
              Pipeline State:{" "}
              <strong className="text-zinc-100">
                {phase === "thinking" && "01 // SYSTEM ARCHITECTURE DESIGN"}
                {phase === "sprinting" && "02 // MOVING TO WORKSTATION"}
                {phase === "coding" && "03 // LIVE DEPLOY & CLUSTER IGNITION"}
              </strong>
            </span>
          </div>

          {/* Manual Phase Controls */}
          <div className="flex items-center gap-2">
            {(["thinking", "sprinting", "coding"] as StagePhase[]).map((p) => (
              <button
                key={p}
                onClick={() => {
                  setManualLock(true);
                  setPhase(p);
                }}
                className={`rounded-md border px-2.5 py-1 font-mono text-[11px] uppercase transition ${
                  phase === p
                    ? "border-red-500/80 bg-red-500/15 text-red-300"
                    : "border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                }`}
              >
                {p}
              </button>
            ))}
            {manualLock && (
              <button
                onClick={() => setManualLock(false)}
                title="Resume Auto Loop"
                className="rounded-md border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Main 3-Part Interactive Animation Stage */}
        <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* LEFT + CENTER: Character Scene (Whiteboard -> Sprint -> Desk) */}
          <div className="relative flex min-h-[300px] items-end justify-between rounded-2xl border border-zinc-800/80 bg-zinc-950/60 p-4 backdrop-blur-sm lg:col-span-6">
            {/* Whiteboard Character (Active in Thinking Phase) */}
            <motion.div
              animate={{
                opacity: phase === "thinking" ? 1 : 0.35,
                scale: phase === "thinking" ? 1 : 0.96,
              }}
              transition={{ duration: 0.45 }}
              className="relative w-[46%] select-none"
            >
              <img
                src="/images/coder-board.png"
                alt="System architecture planning on whiteboard"
                className="h-auto w-full object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.7)]"
              />
              <AnimatePresence>
                {phase === "thinking" && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] text-amber-300"
                  >
                    <Zap className="h-3 w-3" /> Blueprint Ready
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {/* Sprint Indicator */}
            <AnimatePresence>
              {phase === "sprinting" && (
                <motion.div
                  initial={{ opacity: 0, x: -24 }}
                  animate={{ opacity: 1, x: 16 }}
                  exit={{ opacity: 0, x: 36 }}
                  transition={{ duration: 0.6 }}
                  className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-red-500/50 bg-zinc-900/95 px-3 py-1 font-mono text-[11px] text-red-400 shadow-lg"
                >
                  Compiling →
                </motion.div>
              )}
            </AnimatePresence>

            {/* Coding Workstation (Active in Coding Phase) */}
            <motion.div
              animate={{
                opacity: isCoding ? 1 : 0.45,
                scale: isCoding ? 1.03 : 0.97,
              }}
              transition={{ duration: 0.45 }}
              className="relative w-[52%] select-none"
            >
              {/* Monitor Screen Glow synced to Coding State */}
              <motion.div
                animate={{
                  opacity: isCoding ? [0.35, 0.7, 0.35] : 0,
                }}
                transition={{ duration: 2.2, repeat: Infinity }}
                className="pointer-events-none absolute right-6 top-6 h-24 w-28 rounded-full bg-red-500/30 blur-2xl"
              />
              <img
                src="/images/coder-desk.png"
                alt="Developer coding at dual-screen workstation"
                className="relative z-10 h-auto w-full object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.85)]"
              />
              {isCoding && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="mt-2 flex justify-end"
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/10 px-2.5 py-0.5 font-mono text-[10px] text-red-300">
                    <Terminal className="h-3 w-3" /> Pushing to Prod...
                  </span>
                </motion.div>
              )}
            </motion.div>
          </div>

          {/* CENTER TETHER LINE (Desktop Horizontal / Mobile Vertical) */}
          <div className="relative flex h-12 items-center justify-center lg:col-span-1 lg:h-full">
            <svg
              viewBox="0 0 120 160"
              className="h-12 w-24 rotate-90 overflow-visible lg:h-40 lg:w-full lg:rotate-0"
            >
              {/* Base dim track */}
              <path
                d="M 0 110 C 45 110, 65 45, 120 45"
                fill="none"
                stroke="#27272A"
                strokeWidth="2"
                strokeDasharray="4 4"
              />
              {/* Animated Power Beam from Monitor -> Floating Diagram */}
              <motion.path
                d="M 0 110 C 45 110, 65 45, 120 45"
                fill="none"
                stroke="url(#tetherGradient)"
                strokeWidth="3"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{
                  pathLength: isCoding ? 1 : 0,
                  opacity: isCoding ? 1 : 0,
                }}
                transition={{ duration: 0.65, ease: "easeOut" }}
              />
              <defs>
                <linearGradient id="tetherGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#EF4444" />
                  <stop offset="55%" stopColor="#F59E0B" />
                  <stop offset="100%" stopColor="#10B981" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          {/* RIGHT: Floating System Design Diagram */}
          <motion.div
            animate={{
              y: isCoding ? [-4, 4, -4] : 0,
              borderColor: isCoding
                ? "rgba(239, 68, 68, 0.45)"
                : "rgba(39, 39, 42, 0.8)",
            }}
            transition={{
              y: { duration: 4, repeat: Infinity, ease: "easeInOut" },
              borderColor: { duration: 0.5 },
            }}
            className="relative rounded-2xl border bg-zinc-950/90 p-5 shadow-2xl lg:col-span-5"
          >
            {/* Floating Diagram Header */}
            <div className="mb-4 flex items-center justify-between border-b border-zinc-800/80 pb-3">
              <div className="flex items-center gap-2">
                <Activity
                  className={`h-4 w-4 ${
                    isCoding ? "text-emerald-400" : "text-zinc-600"
                  }`}
                />
                <span className="font-mono text-xs font-semibold tracking-wider text-zinc-200">
                  LIVE SYSTEM TOPOLOGY
                </span>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
                  isCoding
                    ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40"
                    : "bg-zinc-900 text-zinc-500 ring-1 ring-zinc-800"
                }`}
              >
                {isCoding ? "SYSTEM ONLINE" : "STANDBY"}
              </span>
            </div>

            {/* Cascading Node Architecture */}
            <div className="space-y-4">
              {/* Tier 1: Load Balancer (Ignites at +0.45s) */}
              <motion.div
                animate={{
                  opacity: isCoding ? 1 : 0.3,
                  scale: isCoding ? 1 : 0.98,
                }}
                transition={{ delay: isCoding ? 0.45 : 0, duration: 0.35 }}
                onMouseEnter={() => setHoveredNode("lb")}
                onMouseLeave={() => setHoveredNode(null)}
                className={`flex items-center justify-between rounded-xl border p-3 transition ${
                  isCoding
                    ? "border-amber-500/50 bg-amber-500/10 shadow-[0_0_20px_rgba(245,158,11,0.12)]"
                    : "border-zinc-800 bg-zinc-900/40"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Globe
                    className={`h-5 w-5 ${
                      isCoding ? "text-amber-400" : "text-zinc-600"
                    }`}
                  />
                  <div>
                    <p className="text-xs font-semibold text-zinc-100">
                      API Gateway & Load Balancer
                    </p>
                    <p className="font-mono text-[10px] text-zinc-400">
                      Nginx Reverse Proxy • Round-Robin
                    </p>
                  </div>
                </div>
                <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                  {isCoding ? "ROUTING" : "IDLE"}
                </span>
              </motion.div>

              {/* Animated Connector Pulse Bar */}
              <div className="relative mx-auto h-4 w-0.5 bg-zinc-800">
                {isCoding && (
                  <motion.span
                    animate={{ y: [0, 14], opacity: [0, 1, 0] }}
                    transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
                    className="absolute -left-[3px] top-0 h-2 w-2 rounded-full bg-emerald-400"
                  />
                )}
              </div>

              {/* Tier 2: Stateless App Workers (Ignites at +0.65s, clickable to test failover) */}
              <motion.div
                animate={{
                  opacity: isCoding ? 1 : 0.3,
                }}
                transition={{ delay: isCoding ? 0.65 : 0, duration: 0.35 }}
                className="grid grid-cols-2 gap-3"
              >
                {(["srvA", "srvB"] as const).map((key) => {
                  const isDown = Boolean(offlineWorkers[key]);
                  const active = isCoding && !isDown;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleWorker(key)}
                      onMouseEnter={() => setHoveredNode(key)}
                      onMouseLeave={() => setHoveredNode(null)}
                      className={`rounded-xl border p-3 text-left transition ${
                        active
                          ? "border-sky-500/50 bg-sky-500/10 shadow-[0_0_18px_rgba(14,165,233,0.12)]"
                          : isDown
                          ? "border-red-500/50 bg-red-950/30 opacity-60"
                          : "border-zinc-800 bg-zinc-900/40"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Server
                          className={`h-4 w-4 ${
                            active
                              ? "text-sky-400"
                              : isDown
                              ? "text-red-400"
                              : "text-zinc-600"
                          }`}
                        />
                        <span className="font-mono text-[9px] uppercase text-zinc-400">
                          {isDown ? "OFFLINE" : active ? "STATELESS" : "OFF"}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs font-semibold text-zinc-100">
                        {NODE_DETAILS[key].label}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-400">
                        {isCoding ? "Click to toggle node" : "Standby"}
                      </p>
                    </button>
                  );
                })}
              </motion.div>

              {/* Animated Connector Pulse Bar */}
              <div className="relative mx-auto h-4 w-0.5 bg-zinc-800">
                {isCoding && (
                  <motion.span
                    animate={{ y: [0, 14], opacity: [0, 1, 0] }}
                    transition={{
                      duration: 0.9,
                      delay: 0.35,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                    className="absolute -left-[3px] top-0 h-2 w-2 rounded-full bg-red-400"
                  />
                )}
              </div>

              {/* Tier 3: Cache & Primary Database (Ignites at +0.85s) */}
              <motion.div
                animate={{
                  opacity: isCoding ? 1 : 0.3,
                }}
                transition={{ delay: isCoding ? 0.85 : 0, duration: 0.35 }}
                className="grid grid-cols-2 gap-3"
              >
                <div
                  onMouseEnter={() => setHoveredNode("redis")}
                  onMouseLeave={() => setHoveredNode(null)}
                  className={`rounded-xl border p-3 transition ${
                    isCoding
                      ? "border-red-500/50 bg-red-500/10"
                      : "border-zinc-800 bg-zinc-900/40"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <HardDrive
                      className={`h-4 w-4 ${
                        isCoding ? "text-red-400" : "text-zinc-600"
                      }`}
                    />
                    <span className="text-xs font-semibold text-zinc-100">
                      Redis Cache
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-zinc-400">
                    {isCoding ? "96% Hit • 0.8ms" : "Standby"}
                  </p>
                </div>

                <div
                  onMouseEnter={() => setHoveredNode("mongo")}
                  onMouseLeave={() => setHoveredNode(null)}
                  className={`rounded-xl border p-3 transition ${
                    isCoding
                      ? "border-emerald-500/50 bg-emerald-500/10"
                      : "border-zinc-800 bg-zinc-900/40"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Database
                      className={`h-4 w-4 ${
                        isCoding ? "text-emerald-400" : "text-zinc-600"
                      }`}
                    />
                    <span className="text-xs font-semibold text-zinc-100">
                      MongoDB Atlas
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-zinc-400">
                    {isCoding ? "Replica Set Synced" : "Standby"}
                  </p>
                </div>
              </motion.div>
            </div>

            {/* Live Hover Telemetry Readout */}
            <div className="mt-4 flex items-center justify-between rounded-lg border border-zinc-800/90 bg-zinc-900/80 px-3 py-2 font-mono text-[11px]">
              <span className="text-zinc-400">
                {hoveredNode
                  ? NODE_DETAILS[hoveredNode].label
                  : "Hover node for telemetry"}
              </span>
              <span className="text-emerald-400">
                {hoveredNode
                  ? NODE_DETAILS[hoveredNode].metric
                  : isCoding
                  ? "All Systems Nominal"
                  : "Awaiting Build"}
              </span>
            </div>
          </motion.div>
        </div>

      </div>
    </footer>
  );
};
