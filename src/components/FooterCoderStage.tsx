import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';

type Phase = 'thinking' | 'eureka' | 'runningRight' | 'coding' | 'walkingLeft';
type PoseKey = 'think' | 'run' | 'code';
type AssetKey = PoseKey | 'board' | 'workstation';

const PHASE_DURATION: Record<Phase, number> = {
  thinking: 4000,
  eureka: 1500,
  runningRight: 1800,
  coding: 2000,
  walkingLeft: 2200,
};

const NEXT_PHASE: Record<Phase, Phase> = {
  thinking: 'eureka',
  eureka: 'runningRight',
  runningRight: 'coding',
  coding: 'walkingLeft',
  walkingLeft: 'thinking',
};

const POSE_FOR_PHASE: Record<Phase, PoseKey> = {
  thinking: 'think',
  eureka: 'think',
  runningRight: 'run',
  coding: 'think',
  walkingLeft: 'run',
};

const ASSET_SRC: Record<AssetKey, string> = {
  think: '/images/footer/coder-think.png',
  run: '/images/footer/coder-run.png',
  code: '/images/footer/coder-code.png',
  board: '/images/footer/design-board.png',
  workstation: '/images/footer/workstation.png',
};

const THOUGHTS = ['🤔 scaling architecture...', 'O(n log n)?'];
const THOUGHT_INTERVAL = Math.max(1200, Math.round(PHASE_DURATION.thinking / THOUGHTS.length));

const BoardFallback = () => (
  <svg viewBox="0 0 316 550" className="block h-24 w-auto sm:h-36" fill="none" aria-hidden="true">
    <rect x="30" y="26" width="212" height="340" rx="10" fill="#FBFAF7" stroke="#171717" strokeOpacity="0.8" strokeWidth="7" />
    <rect x="80" y="66" width="52" height="32" rx="6" stroke="#171717" strokeOpacity="0.65" strokeWidth="5" />
    <rect x="150" y="118" width="56" height="36" rx="6" stroke="#171717" strokeOpacity="0.4" strokeWidth="5" />
    <rect x="82" y="172" width="56" height="36" rx="6" stroke="#171717" strokeOpacity="0.65" strokeWidth="5" />
    <rect x="150" y="230" width="56" height="36" rx="6" stroke="#171717" strokeOpacity="0.4" strokeWidth="5" />
    <path d="M132 82 H150 M178 154 V172 M110 208 V230 M138 190 H150 M178 136 V154" stroke="#171717" strokeOpacity="0.35" strokeWidth="5" strokeLinecap="round" />
    <path d="M162 306 l12 12 l24 -28" stroke="#171717" strokeOpacity="0.6" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M52 372 H232" stroke="#171717" strokeOpacity="0.55" strokeWidth="11" strokeLinecap="round" />
    <path d="M88 372 L56 528 M214 372 L258 528 M150 372 L146 500" stroke="#171717" strokeOpacity="0.45" strokeWidth="12" strokeLinecap="round" />
    <path d="M34 530 H84 M230 530 H282" stroke="#171717" strokeOpacity="0.45" strokeWidth="12" strokeLinecap="round" />
  </svg>
);

const WorkstationFallback = () => (
  <svg viewBox="0 0 508 494" className="block h-24 w-auto sm:h-40" fill="none" aria-hidden="true">
    <rect x="168" y="14" width="248" height="140" rx="12" fill="#FBFAF7" stroke="#171717" strokeOpacity="0.8" strokeWidth="8" />
    <path d="M292 154 V186 M250 186 H334" stroke="#171717" strokeOpacity="0.6" strokeWidth="8" strokeLinecap="round" />
    <path d="M192 44 H312 M192 66 H282 M192 88 H328 M192 110 H260" stroke="#171717" strokeOpacity="0.35" strokeWidth="6" strokeLinecap="round" />
    <rect x="208" y="132" width="140" height="84" rx="8" fill="#FBFAF7" stroke="#171717" strokeOpacity="0.7" strokeWidth="8" />
    <path d="M190 216 H366" stroke="#171717" strokeOpacity="0.7" strokeWidth="8" strokeLinecap="round" />
    <path d="M36 250 L472 214 L480 238 L48 276 Z" fill="#FBFAF7" stroke="#171717" strokeOpacity="0.75" strokeWidth="8" strokeLinejoin="round" />
    <path d="M72 278 V432 M444 244 V410" stroke="#171717" strokeOpacity="0.55" strokeWidth="10" strokeLinecap="round" />
    <rect x="384" y="164" width="36" height="40" rx="8" fill="#FBFAF7" stroke="#171717" strokeOpacity="0.65" strokeWidth="7" />
    <path d="M420 176 q18 6 0 20" stroke="#171717" strokeOpacity="0.65" strokeWidth="7" strokeLinecap="round" />
    <path d="M96 306 h84 a14 14 0 0 1 14 14 v44 a14 14 0 0 1 -14 14 h-84 a14 14 0 0 1 -14 -14 v-44 a14 14 0 0 1 14 -14 z" fill="#FBFAF7" stroke="#171717" strokeOpacity="0.7" strokeWidth="8" />
    <path d="M132 378 V432 M86 456 L132 432 L178 456" stroke="#171717" strokeOpacity="0.55" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const CharacterFallback = () => (
  <svg viewBox="0 0 196 586" className="block h-28 w-auto sm:h-44" fill="none" aria-hidden="true">
    <circle cx="98" cy="92" r="50" fill="#FBFAF7" stroke="#171717" strokeOpacity="0.8" strokeWidth="8" />
    <path d="M56 78 q10 -40 46 -38 q36 2 40 42" stroke="#171717" strokeOpacity="0.8" strokeWidth="8" strokeLinecap="round" />
    <rect x="64" y="84" width="28" height="22" rx="8" stroke="#171717" strokeOpacity="0.75" strokeWidth="6" />
    <rect x="106" y="84" width="28" height="22" rx="8" stroke="#171717" strokeOpacity="0.75" strokeWidth="6" />
    <path d="M92 94 H106" stroke="#171717" strokeOpacity="0.75" strokeWidth="6" />
    <path d="M84 130 q14 10 28 0" stroke="#171717" strokeOpacity="0.6" strokeWidth="6" strokeLinecap="round" />
    <path d="M58 170 q40 -22 80 0 l14 196 q-54 18 -108 0 z" fill="#FBFAF7" stroke="#171717" strokeOpacity="0.8" strokeWidth="8" strokeLinejoin="round" />
    <path d="M60 190 q-6 78 2 148 M138 190 q10 62 4 132" stroke="#171717" strokeOpacity="0.55" strokeWidth="8" strokeLinecap="round" />
    <path d="M132 182 Q148 150 116 132" stroke="#171717" strokeOpacity="0.75" strokeWidth="8" strokeLinecap="round" />
    <path d="M70 372 L66 540 M126 372 L130 540" stroke="#171717" strokeOpacity="0.8" strokeWidth="10" strokeLinecap="round" />
    <path d="M44 548 q22 -14 44 0 z M110 548 q22 -14 44 0 z" fill="#FBFAF7" stroke="#171717" strokeOpacity="0.8" strokeWidth="7" strokeLinejoin="round" />
  </svg>
);

export const FooterCoderStage = () => {
  const stageRef = useRef<HTMLDivElement>(null);
  const workstationRef = useRef<HTMLDivElement>(null);
  const characterRef = useRef<HTMLDivElement>(null);
  const inView = useInView(stageRef, { amount: 0.2 });
  const reducedMotion = useReducedMotion();
  const active = !reducedMotion && inView;

  const [phase, setPhase] = useState<Phase>('thinking');
  const [thoughtIndex, setThoughtIndex] = useState(0);
  const [broken, setBroken] = useState<Partial<Record<AssetKey, boolean>>>({});
  const [size, setSize] = useState({ stage: 0, workstation: 0, character: 0 });

  const displayPhase: Phase = active ? phase : 'thinking';

  useEffect(() => {
    if (!active) return;
    const id = window.setTimeout(() => {
      setPhase((prev) => NEXT_PHASE[prev]);
    }, PHASE_DURATION[phase]);
    return () => window.clearTimeout(id);
  }, [active, phase]);

  useEffect(() => {
    if (!active || phase !== 'thinking') return;
    setThoughtIndex(0);
    const id = window.setInterval(() => {
      setThoughtIndex((i) => (i + 1) % THOUGHTS.length);
    }, THOUGHT_INTERVAL);
    return () => window.clearInterval(id);
  }, [active, phase]);

  useEffect(() => {
    if (!inView) return;
    const preload = new Image();
    preload.src = ASSET_SRC.run;
  }, [inView]);

  useLayoutEffect(() => {
    const measure = () => {
      const stage = stageRef.current?.clientWidth ?? 0;
      const workstation = workstationRef.current?.offsetWidth ?? 0;
      const character = characterRef.current?.offsetWidth ?? 0;
      setSize((prev) =>
        prev.stage === stage && prev.workstation === workstation && prev.character === character
          ? prev
          : { stage, workstation, character },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    [stageRef, workstationRef, characterRef].forEach((ref) => {
      if (ref.current) observer.observe(ref.current);
    });
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const poseKey = POSE_FOR_PHASE[displayPhase];
  const seatedScene = displayPhase === 'coding' && !broken.code;
  const rightX = Math.max(0, size.stage - size.workstation + size.workstation * 0.26 - size.character / 2);
  const targetX = displayPhase === 'runningRight' || displayPhase === 'coding' ? rightX : 0;

  const xTransition = useMemo(() => {
    if (displayPhase === 'runningRight') {
      return { duration: PHASE_DURATION.runningRight / 1000, ease: 'easeInOut' as const };
    }
    if (displayPhase === 'walkingLeft') {
      return { duration: PHASE_DURATION.walkingLeft / 1000, ease: 'easeInOut' as const };
    }
    return { duration: 0.2, ease: 'easeOut' as const };
  }, [displayPhase]);

  const bodyAnimate = useMemo(() => {
    const opacity = seatedScene ? 0 : 1;
    if (!active) return { y: 0, scaleX: 1, opacity: 1 };
    switch (displayPhase) {
      case 'runningRight':
        return { y: [0, -7, 0], scaleX: 1, opacity: 1 };
      case 'coding':
        return { y: [0, -1.5, 0], scaleX: 1, opacity };
      case 'walkingLeft':
        return { y: [0, -3, 0], scaleX: -1, opacity: 1 };
      default:
        return { y: [0, -2, 0], scaleX: 1, opacity: 1 };
    }
  }, [active, displayPhase, seatedScene]);

  const bodyTransition = useMemo(() => {
    if (!active) return { duration: 0.2 };
    const opacity = { duration: 0.18, ease: 'easeOut' as const };
    switch (displayPhase) {
      case 'runningRight':
        return {
          y: { duration: 0.36, repeat: Infinity, ease: 'easeInOut' as const },
          scaleX: { duration: 0.16, ease: 'easeInOut' as const },
          opacity,
        };
      case 'coding':
        return {
          y: { duration: 0.16, repeat: Infinity, ease: 'easeInOut' as const },
          scaleX: { duration: 0.16, ease: 'easeInOut' as const },
          opacity,
        };
      case 'walkingLeft':
        return {
          y: { duration: 0.45, repeat: Infinity, ease: 'easeInOut' as const },
          scaleX: { duration: 0.16, ease: 'easeInOut' as const },
          opacity,
        };
      default:
        return {
          y: { duration: 3, repeat: Infinity, ease: 'easeInOut' as const },
          scaleX: { duration: 0.16, ease: 'easeInOut' as const },
          opacity,
        };
    }
  }, [active, displayPhase]);

  const markBroken = (key: AssetKey) => {
    setBroken((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const showSpeedLines = displayPhase === 'runningRight' || displayPhase === 'walkingLeft';

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="pointer-events-none relative mx-auto h-40 w-full max-w-7xl select-none overflow-hidden sm:h-60"
    >
      <div className="absolute inset-x-0 bottom-0 z-0 border-t border-dashed border-[#111111]/10" />

      <div className="absolute bottom-0 left-[44px] z-10 sm:left-[67px]">
        {broken.board ? (
          <BoardFallback />
        ) : (
          <img
            src={ASSET_SRC.board}
            alt=""
            width={316}
            height={550}
            draggable={false}
            loading="lazy"
            decoding="async"
            className="block h-24 w-auto select-none sm:h-36"
            onError={() => markBroken('board')}
          />
        )}
      </div>

      <div ref={workstationRef} className="absolute bottom-0 right-0 z-10">
        <div className="relative h-24 sm:h-40">
          {broken.workstation ? (
            <WorkstationFallback />
          ) : (
            <motion.img
              src={ASSET_SRC.workstation}
              alt=""
              width={508}
              height={494}
              draggable={false}
              loading="lazy"
              decoding="async"
              className="block h-24 w-auto select-none sm:h-40"
              initial={false}
              animate={{ opacity: seatedScene ? 0 : 1 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              onError={() => markBroken('workstation')}
            />
          )}
          {!broken.code && (
            <motion.img
              src={ASSET_SRC.code}
              alt=""
              width={490}
              height={481}
              draggable={false}
              loading="lazy"
              decoding="async"
              className="absolute bottom-0 right-0 block h-24 w-auto select-none sm:h-40"
              initial={false}
              animate={{ opacity: seatedScene ? 1 : 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              onError={() => markBroken('code')}
            />
          )}
          <AnimatePresence>
            {displayPhase === 'coding' && (
              <motion.div
                key="screen-glow"
                className="pointer-events-none absolute left-[34%] top-[0%] h-[42%] w-[54%]"
                style={{
                  background:
                    'radial-gradient(ellipse at 55% 45%, rgba(16,185,129,0.65) 0%, rgba(16,185,129,0.28) 38%, rgba(16,185,129,0) 72%)',
                  filter: 'blur(5px)',
                }}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.35, 0.85, 0.35] }}
                exit={{ opacity: 0, transition: { duration: 0.15, ease: 'easeOut' } }}
                transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      <motion.div
        className="pointer-events-none absolute bottom-0 left-0 z-20"
        animate={{ x: targetX }}
        transition={xTransition}
      >
        <div className="absolute bottom-full left-0 mb-1 flex w-max flex-col items-start">
          <AnimatePresence mode="wait" initial={false}>
            {displayPhase === 'thinking' ? (
              <motion.div
                key={`thought-${thoughtIndex}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="whitespace-nowrap rounded-full border border-[#171717]/10 bg-white/80 px-2.5 py-1 font-mono text-[10px] leading-none text-[#171717] shadow-[0_2px_10px_rgba(17,17,17,0.06)] backdrop-blur-sm"
              >
                {THOUGHTS[thoughtIndex]}
              </motion.div>
            ) : displayPhase === 'eureka' ? (
              <motion.div
                key="eureka"
                className="relative flex items-center justify-center"
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: [0.5, 1.2, 1], opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={{ duration: 0.7, times: [0, 0.55, 1], ease: ['easeOut', 'easeInOut'] }}
              >
                <motion.span
                  className="absolute h-9 w-9 rounded-full bg-amber-300/45 blur-md"
                  animate={{ scale: [0.9, 1.25, 0.9], opacity: [0.45, 0.85, 0.45] }}
                  transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
                />
                <span className="relative text-2xl leading-none drop-shadow-[0_0_10px_rgba(251,191,36,0.85)]">💡</span>
              </motion.div>
            ) : displayPhase === 'coding' ? (
              <motion.div
                key="shipping"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="whitespace-nowrap rounded-full border border-emerald-600/20 bg-white/85 px-2.5 py-1 font-mono text-[10px] font-medium leading-none text-emerald-700 shadow-[0_2px_10px_rgba(17,17,17,0.06)] backdrop-blur-sm"
              >
                {'<shipping />'}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {showSpeedLines && (
            <motion.div
              key="speed-lines"
              className={`absolute top-[40%] flex flex-col gap-1.5 ${
                displayPhase === 'runningRight' ? 'right-full mr-1.5 items-end' : 'left-full ml-1.5 items-start'
              }`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="block h-px rounded-full bg-[#171717]/35"
                  style={{ width: `${16 - i * 4}px` }}
                  animate={{
                    opacity: [0.15, 0.7, 0.15],
                    x: displayPhase === 'runningRight' ? [0, -5, 0] : [0, 5, 0],
                  }}
                  transition={{ duration: 0.3, repeat: Infinity, delay: i * 0.07, ease: 'easeInOut' }}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div
          ref={characterRef}
          className="relative flex h-28 origin-bottom items-end will-change-transform sm:h-44"
          animate={bodyAnimate}
          transition={bodyTransition}
        >
          {broken[poseKey] ? (
            <CharacterFallback />
          ) : (
            <AnimatePresence initial={false} mode="popLayout">
              <motion.img
                key={poseKey}
                src={ASSET_SRC[poseKey]}
                alt=""
                width={196}
                height={586}
                draggable={false}
                decoding="async"
                className="block h-28 w-auto select-none sm:h-44"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                onError={() => markBroken(poseKey)}
              />
            </AnimatePresence>
          )}
        </motion.div>
      </motion.div>
    </div>
  );
};
