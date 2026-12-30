import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Edges, Float, Html, Line, RoundedBox } from '@react-three/drei';
import { motion, useReducedMotion } from 'motion/react';
import * as THREE from 'three';

type V3 = [number, number, number];
type Shape = 'user' | 'cdn' | 'lb' | 'api' | 'ram' | 'db' | 'queue' | 'chip';

// Screen-style coordinates (right, down) projected onto the isometric floor
const at = (u: number, v: number, y = 0): V3 => [
    (u + v) * Math.SQRT1_2,
    y,
    (v - u) * Math.SQRT1_2,
];

interface NodeDef {
    u: number;
    v: number;
    slab: [number, number];
    slabLabel: string;
    shape: Shape;
    label: string;
    num: string;
    badge: string;
    anchorY: number;
    stemPx: number;
    shiftX?: number;
    role: string;
    detail: string;
    apiIndex?: number;
    toggleable?: boolean;
}

const NODES = {
    user: {
        u: -7.5,
        v: 5.0,
        slab: [2.75, 2.3],
        slabLabel: 'Client',
        shape: 'user',
        label: 'User',
        num: '1',
        badge: '#998678',
        anchorY: 1.48,
        stemPx: 34,
        shiftX: -8,
        role: 'Browser & mobile clients',
        detail: 'Initiates HTTPS page loads, API reads, and mutations across the public edge boundary.',
    },
    cdn: {
        u: -6.7,
        v: -3.2,
        slab: [2.5, 2.2],
        slabLabel: 'Edge CDN',
        shape: 'cdn',
        label: 'CDN',
        num: '2',
        badge: '#6F93B8',
        anchorY: 1.98,
        stemPx: 26,
        role: 'Global static asset edge',
        detail: 'Caches compiled bundles, images, and fonts close to users so origin servers stay idle during page loads.',
    },
    lb: {
        u: -3.2,
        v: 0.7,
        slab: [2.75, 2.65],
        slabLabel: 'Gateway',
        shape: 'lb',
        label: 'Load balancer',
        num: '3',
        badge: '#F29266',
        anchorY: 1.24,
        stemPx: 38,
        shiftX: -6,
        role: 'Reverse proxy & health checks',
        detail: 'Terminates TLS, enforces firewall rules, and instantly removes unhealthy API nodes from rotation.',
    },
    api1: {
        u: 0.9,
        v: -4.2,
        slab: [2.45, 2.1],
        slabLabel: 'Node 01',
        shape: 'api',
        label: 'API server 1',
        num: '4',
        badge: '#6F93B8',
        anchorY: 1.66,
        stemPx: 28,
        role: 'Stateless application node',
        detail: 'Handles request validation, authentication, business logic, and cache-aside lookups in parallel.',
        apiIndex: 1,
        toggleable: true,
    },
    api2: {
        u: 1.0,
        v: 0.7,
        slab: [2.45, 2.1],
        slabLabel: 'Node 02',
        shape: 'api',
        label: 'API server 2',
        num: '4',
        badge: '#6F93B8',
        anchorY: 1.66,
        stemPx: 22,
        role: 'Stateless application node',
        detail: 'Click directly in the diagram to simulate a crash or maintenance drain and watch traffic reroute.',
        apiIndex: 2,
        toggleable: true,
    },
    api3: {
        u: 0.9,
        v: 5.5,
        slab: [2.45, 2.1],
        slabLabel: 'Node 03',
        shape: 'api',
        label: 'API server 3',
        num: '4',
        badge: '#6F93B8',
        anchorY: 1.66,
        stemPx: 22,
        role: 'Stateless application node',
        detail: 'Shares active load evenly across healthy cluster instances for predictable tail latency.',
        apiIndex: 3,
        toggleable: true,
    },
    cache: {
        u: 5.5,
        v: -3.7,
        slab: [2.85, 2.25],
        slabLabel: 'Memory',
        shape: 'ram',
        label: 'Redis cache',
        num: '5',
        badge: '#7F9975',
        anchorY: 1.42,
        stemPx: 28,
        role: 'In-memory key-value layer',
        detail: 'Serves hot reads in sub-millisecond memory lookups and shields the primary database from read spikes.',
    },
    db: {
        u: 8.9,
        v: 0.5,
        slab: [2.85, 2.55],
        slabLabel: 'Storage',
        shape: 'db',
        label: 'MongoDB',
        num: '6',
        badge: '#E78A62',
        anchorY: 1.6,
        stemPx: 30,
        role: 'Durable document store',
        detail: 'Persists canonical application records on disk and backs cache misses and durable write operations.',
    },
    queue: {
        u: 5.4,
        v: 4.3,
        slab: [2.8, 2.0],
        slabLabel: 'Queue',
        shape: 'queue',
        label: 'Job queue',
        num: '7',
        badge: '#CB8652',
        anchorY: 0.88,
        stemPx: 28,
        role: 'Durable async message broker',
        detail: 'Buffers slow side effects like emails, webhooks, and indexing so API writes return immediately.',
    },
    worker: {
        u: 8.9,
        v: 6.2,
        slab: [2.55, 2.55],
        slabLabel: 'Compute',
        shape: 'chip',
        label: 'Worker',
        num: '8',
        badge: '#7F9975',
        anchorY: 0.82,
        stemPx: 28,
        role: 'Background compute processor',
        detail: 'Consumes queued tasks independently with retries and dead-letter protection.',
    },
} satisfies Record<string, NodeDef>;

type Id = keyof typeof NODES;
const NODE_IDS = Object.keys(NODES) as Id[];
const APIS: Id[] = ['api1', 'api2', 'api3'];
const pos = (id: Id) => at(NODES[id].u, NODES[id].v);

interface FlowDef {
    label: string;
    summary: string;
    detail: string;
    typicalLatency: string;
    cacheState: string;
}

const FLOWS = {
    page: {
        label: 'Load a page',
        summary: 'Edge delivery bypasses origin servers',
        detail: 'The request passes the firewall, and the CDN serves static files directly from the edge.',
        typicalLatency: '18 ms',
        cacheState: 'Edge hit',
    },
    read: {
        label: 'Read data',
        summary: 'Balanced reads with memory-first lookup',
        detail: 'The load balancer picks a healthy server. Redis answers hot reads first, with MongoDB behind it.',
        typicalLatency: '42 ms',
        cacheState: 'Redis active',
    },
    write: {
        label: 'Save data',
        summary: 'Fast writes with background offloading',
        detail: 'The write reaches MongoDB, and slow follow-up work flows through the job queue to a worker.',
        typicalLatency: '64 ms',
        cacheState: 'Write-through',
    },
} satisfies Record<string, FlowDef>;
type Flow = keyof typeof FLOWS;

function plan(flow: Flow, apis: Id[]): { routes: Id[][]; jobs: Id[][] } {
    if (flow === 'page') return { routes: [['user', 'lb', 'cdn']], jobs: [] };
    const routes = apis.map((a): Id[] => ['user', 'lb', a, 'cache', 'db']);
    return {
        routes,
        jobs: flow === 'write' ? [...apis.map((a): Id[] => [a, 'queue', 'worker']), ['queue', 'db']] : [],
    };
}

// Original pastel palette preserved
const INK = '#998678';
const INK_SOFT = '#B2A194';
const CREAM = '#FFF7EF';
const SLAB = '#FCE7DC';
const SLAB_SELECTED = '#F9D6C2';
const SLAB_DEAD = '#F6C3B4';
const SAND = '#FCE7DC';
const ORANGE = '#F29266';
const ORANGE_DEEP = '#D96C52';
const JOB_COLOR = '#CB8652';
const BUTTER = '#F3D29C';
const MINT = '#A9BFA0';
const SKY = '#C9D9E8';
const SKY_ACCENT = '#9FB6CF';
const LILAC = '#EAE6E4';
const STEEL = '#D9D5CE';
const DEAD_BLADE = '#F4B8A8';
const DEAD_ACCENT = '#D96C52';
const IDLE_LINE = '#CDBBAE';

// --- Procedural CanvasTexture helpers (zero external assets) ---

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d')!];
}

function toTex(c: HTMLCanvasElement): THREE.CanvasTexture {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
}

function makeSlabLabelTex(text: string) {
    const [c, ctx] = makeCanvas(512, 96);
    ctx.clearRect(0, 0, 512, 96);
    ctx.fillStyle = '#444444';
    ctx.font = '700 42px "Inter", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 24, 52);
    return toTex(c);
}

function makeLbTopTex() {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#FFF7EF';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(17,17,17,0.18)';
    ctx.lineWidth = 8;
    ctx.strokeRect(36, 36, 440, 440);
    ctx.fillStyle = '#111111';
    ctx.font = '800 185px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LB', 256, 266);
    ctx.fillStyle = ORANGE;
    ctx.fillRect(216, 86, 80, 14);
    ctx.fillStyle = '#111111';
    ctx.fillRect(216, 412, 80, 14);
    return toTex(c);
}

function makeCoreStripeTex(text: string) {
    const [c, ctx] = makeCanvas(512, 80);
    ctx.clearRect(0, 0, 512, 80);
    ctx.fillStyle = '#111111';
    ctx.font = '700 34px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 42);
    return toTex(c);
}

function makeWorkerTex() {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#FFF7EF';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(17,17,17,0.2)';
    ctx.lineWidth = 10;
    ctx.strokeRect(32, 32, 448, 448);
    ctx.fillStyle = '#7F9975';
    ctx.beginPath();
    ctx.arc(82, 82, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.font = '800 94px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WORK', 256, 224);
    ctx.font = '700 58px "JetBrains Mono", monospace';
    ctx.fillStyle = '#7F9975';
    ctx.fillText('CPU', 256, 316);
    return toTex(c);
}

function makeQueueTex(label: string, bg: string) {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(17,17,17,0.15)';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, 220, 220);
    ctx.fillStyle = '#111111';
    ctx.font = '800 96px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 134);
    return toTex(c);
}

function makeApiCapTex(num: number, offline: boolean) {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = offline ? '#F4B8A8' : '#FFF7EF';
    ctx.fillRect(0, 0, 256, 256);
    if (offline) {
        ctx.strokeStyle = 'rgba(168,56,42,0.32)';
        ctx.lineWidth = 14;
        for (let i = -256; i < 512; i += 44) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i + 256, 256);
            ctx.stroke();
        }
        ctx.fillStyle = '#A8382A';
        ctx.font = '800 54px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('OFF', 128, 132);
    } else {
        ctx.fillStyle = '#9FB6CF';
        ctx.fillRect(24, 34, 208, 22);
        ctx.fillStyle = '#111111';
        ctx.font = '800 84px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`0${num}`, 128, 152);
    }
    return toTex(c);
}

function makeScreenTex(variant: 'browser' | 'laptop' | 'mongo') {
    const [c, ctx] = makeCanvas(384, 256);
    if (variant === 'mongo') {
        ctx.fillStyle = '#E6EEF5';
        ctx.fillRect(0, 0, 384, 256);
        ctx.fillStyle = '#9FB6CF';
        ctx.fillRect(0, 0, 384, 42);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 22px ui-monospace, monospace';
        ctx.fillText('{ docs }', 20, 28);
        [
            [24, 120, ORANGE],
            [48, 220, '#8FA5BA'],
            [48, 170, MINT],
            [48, 250, '#8FA5BA'],
            [24, 110, ORANGE],
            [48, 195, '#B4A7C7'],
            [48, 150, '#8FA5BA'],
        ].forEach(([x, w, col], i) => {
            ctx.fillStyle = col as string;
            ctx.fillRect(x as number, 66 + i * 24, w as number, 12);
        });
    } else if (variant === 'browser') {
        ctx.fillStyle = '#FFF7EF';
        ctx.fillRect(0, 0, 384, 256);
        ctx.fillStyle = SKY;
        ctx.fillRect(0, 0, 384, 40);
        [ORANGE, BUTTER, MINT].forEach((col, i) => {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(24 + i * 20, 20, 6, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.fillStyle = '#9FB6CF';
        ctx.fillRect(24, 60, 150, 110);
        ctx.fillStyle = '#4A3A31';
        ctx.fillRect(198, 66, 156, 18);
        ctx.fillStyle = '#CDBBAE';
        ctx.fillRect(198, 100, 134, 12);
        ctx.fillRect(198, 124, 110, 12);
        ctx.fillStyle = ORANGE;
        ctx.fillRect(198, 152, 76, 18);
        ctx.fillStyle = LILAC;
        [24, 141, 258].forEach((x) => ctx.fillRect(x, 188, 102, 46));
    } else {
        ctx.fillStyle = '#4B4542';
        ctx.fillRect(0, 0, 384, 256);
        [
            [38, 140, ORANGE],
            [66, 220, SKY],
            [94, 190, MINT],
            [122, 255, '#D5CBEA'],
            [150, 165, SKY],
            [178, 210, BUTTER],
        ].forEach(([y, w, col]) => {
            ctx.fillStyle = col as string;
            ctx.fillRect(34, y as number, w as number, 12);
        });
    }
    return toTex(c);
}

// --- Primitive Helpers (Lambert shading keeps pastel hex colors crisp & exact) ---

function B({
    s,
    p,
    c = CREAM,
    r,
    edges = true,
}: {
    s: V3;
    p: V3;
    c?: string;
    r?: number;
    edges?: boolean;
}) {
    return (
        <RoundedBox
            castShadow
            receiveShadow
            args={s}
            position={p}
            radius={r ?? Math.max(0.015, Math.min(...s) * 0.14)}
            smoothness={3}
        >
            <meshLambertMaterial color={c} />
            {edges && <Edges threshold={24} color={INK} />}
        </RoundedBox>
    );
}

function C({
    r,
    h,
    p,
    c = CREAM,
    seg = 36,
    edges = true,
}: {
    r: number;
    h: number;
    p: V3;
    c?: string;
    seg?: number;
    edges?: boolean;
}) {
    return (
        <mesh castShadow receiveShadow position={p}>
            <cylinderGeometry args={[r, r, h, seg]} />
            <meshLambertMaterial color={c} />
            {edges && <Edges threshold={30} color={INK} />}
        </mesh>
    );
}

function Decal({
    size,
    p,
    rot = [0, 0, 0],
    map,
}: {
    size: [number, number];
    p: V3;
    rot?: V3;
    map: THREE.CanvasTexture;
}) {
    return (
        <mesh position={p} rotation={rot} receiveShadow>
            <planeGeometry args={size} />
            <meshLambertMaterial
                map={map}
                transparent
                polygonOffset
                polygonOffsetFactor={-1}
                polygonOffsetUnits={-1}
            />
        </mesh>
    );
}

interface TexSet {
    lbTop: THREE.CanvasTexture;
    lbCore: THREE.CanvasTexture;
    worker: THREE.CanvasTexture;
    browser: THREE.CanvasTexture;
    laptop: THREE.CanvasTexture;
    mongo: THREE.CanvasTexture;
    q1: THREE.CanvasTexture;
    q2: THREE.CanvasTexture;
    q3: THREE.CanvasTexture;
    apiCaps: Record<number, { on: THREE.CanvasTexture; off: THREE.CanvasTexture }>;
    slabLabels: Record<Id, THREE.CanvasTexture>;
}

const TOP_Y = 0.15;

function Device({
    shape,
    id,
    dead,
    active,
    still,
    tex,
}: {
    shape: Shape;
    id: Id;
    dead: boolean;
    active: boolean;
    still: boolean;
    tex: TexSet;
}): ReactNode {
    const waveRefs = useRef<(THREE.Mesh | null)[]>([]);
    const qRefs = useRef<(THREE.Group | null)[]>([]);

    useFrame(({ clock }) => {
        if (still) return;
        const t = clock.getElapsedTime();
        if (shape === 'cdn') {
            waveRefs.current.forEach((m, i) => {
                if (!m) return;
                const mat = m.material as THREE.MeshLambertMaterial;
                mat.opacity = active ? 0.45 + 0.5 * Math.max(0, Math.sin(t * 3.8 - i * 0.85)) : 0.42;
            });
        }
        if (shape === 'queue') {
            qRefs.current.forEach((g, i) => {
                if (!g) return;
                const hop = active ? Math.max(0, Math.sin(t * 3.4 - i * 0.9)) * 0.08 : 0;
                g.position.y = TOP_Y + 0.45 + hop;
            });
        }
    });

    switch (shape) {
        case 'cdn':
            return (
                <>
                    {[SKY, MINT, CREAM].map((col, i) => {
                        const y = TOP_Y + 0.16 + i * 0.29;
                        return (
                            <group key={y}>
                                <B s={[1.58, 0.24, 1.38]} p={[0, y, 0]} c={col} r={0.05} />
                                {[-0.45, -0.25, -0.05].map((lx) => (
                                    <B key={lx} s={[0.11, 0.05, 0.04]} p={[lx, y, 0.7]} c={i === 2 ? ORANGE : CREAM} r={0.01} edges={false} />
                                ))}
                            </group>
                        );
                    })}
                    <C r={0.075} h={0.64} p={[0, TOP_Y + 1.24, 0]} c={STEEL} />
                    <C r={0.11} h={0.1} p={[0, TOP_Y + 1.56, 0]} c={ORANGE} />
                    {[0.24, 0.42, 0.6].map((radius, idx) => (
                        <mesh
                            key={radius}
                            ref={(el) => { waveRefs.current[idx] = el; }}
                            position={[0, TOP_Y + 1.62, 0]}
                            rotation={[0, Math.PI / 4, 0]}
                        >
                            <torusGeometry args={[radius, 0.032, 10, 28, Math.PI]} />
                            <meshLambertMaterial color={SKY_ACCENT} transparent opacity={0.9} />
                        </mesh>
                    ))}
                </>
            );

        case 'lb':
            return (
                <>
                    <B s={[1.94, 0.36, 1.94]} p={[0, TOP_Y + 0.18, 0]} c={CREAM} r={0.06} />
                    <B s={[1.82, 0.24, 1.82]} p={[0, TOP_Y + 0.48, 0]} c={ORANGE} r={0.04} />
                    <Decal size={[1.38, 0.2]} p={[0, TOP_Y + 0.48, 0.916]} map={tex.lbCore} />
                    <Decal size={[1.38, 0.2]} p={[0.916, TOP_Y + 0.48, 0]} rot={[0, Math.PI / 2, 0]} map={tex.lbCore} />
                    <B s={[1.94, 0.34, 1.94]} p={[0, TOP_Y + 0.77, 0]} c={CREAM} r={0.06} />
                    <Decal size={[1.66, 1.66]} p={[0, TOP_Y + 0.945, 0]} rot={[-Math.PI / 2, 0, 0]} map={tex.lbTop} />
                </>
            );

        case 'api': {
            const apiIdx = id === 'api1' ? 1 : id === 'api2' ? 2 : 3;
            const tints = [CREAM, SKY, SAND];
            return (
                <>
                    {[-0.58, 0, 0.58].map((bx, i) => (
                        <group key={bx} position={[bx, 0, 0]}>
                            <B s={[0.46, 1.38, 1.24]} p={[0, TOP_Y + 0.7, 0]} c={dead ? DEAD_BLADE : tints[i]} r={0.05} />
                            {[0.32, 0.46, 0.6].map((vy) => (
                                <B key={vy} s={[0.3, 0.045, 0.04]} p={[0, TOP_Y + vy, 0.625]} c={INK_SOFT} r={0.01} edges={false} />
                            ))}
                            <B
                                s={[0.11, 0.24, 0.05]}
                                p={[0, TOP_Y + 1.06, 0.625]}
                                c={dead ? DEAD_ACCENT : active ? ORANGE : SKY_ACCENT}
                                r={0.015}
                                edges={false}
                            />
                        </group>
                    ))}
                    <Decal
                        size={[0.42, 0.42]}
                        p={[0, TOP_Y + 1.395, 0.12]}
                        rot={[-Math.PI / 2, 0, 0]}
                        map={dead ? tex.apiCaps[apiIdx].off : tex.apiCaps[apiIdx].on}
                    />
                </>
            );
        }

        case 'ram':
            return (
                <>
                    <B s={[2.26, 0.14, 0.24]} p={[0, TOP_Y + 0.07, -0.44]} c={BUTTER} r={0.025} />
                    <B s={[2.38, 0.94, 0.16]} p={[0, TOP_Y + 0.61, -0.44]} c={MINT} r={0.04} />
                    {[-0.76, -0.26, 0.24, 0.74].map((cx) => (
                        <group key={cx}>
                            <B s={[0.36, 0.56, 0.09]} p={[cx, TOP_Y + 0.63, -0.32]} c={LILAC} r={0.02} />
                            <B s={[0.24, 0.06, 0.02]} p={[cx, TOP_Y + 0.79, -0.27]} c={STEEL} r={0.005} edges={false} />
                        </group>
                    ))}
                    <B s={[0.68, 0.16, 0.68]} p={[-0.46, TOP_Y + 0.08, 0.46]} c={LILAC} r={0.03} />
                    <B s={[0.36, 0.06, 0.36]} p={[-0.46, TOP_Y + 0.18, 0.46]} c={STEEL} r={0.015} />
                    {[-0.28, 0, 0.28].map((kx) => (
                        <group key={kx}>
                            <C r={0.125} h={0.36} p={[0.66 + kx * 1.15, TOP_Y + 0.18, 0.48]} c={SKY} />
                            <C r={0.1} h={0.04} p={[0.66 + kx * 1.15, TOP_Y + 0.37, 0.48]} c={STEEL} edges={false} />
                        </group>
                    ))}
                </>
            );

        case 'db':
            return (
                <>
                    <group position={[-0.48, 0, 0.25]}>
                        {[0.24, 0.66, 1.08].map((cy) => <C key={cy} r={0.66} h={0.34} p={[0, TOP_Y + cy, 0]} seg={40} />)}
                        {[0.45, 0.87].map((cy) => <C key={cy} r={0.675} h={0.09} p={[0, TOP_Y + cy, 0]} c={LILAC} seg={40} />)}
                        <C r={0.46} h={0.05} p={[0, TOP_Y + 1.26, 0]} c={SAND} seg={32} edges={false} />
                    </group>
                    <B s={[1.16, 1.04, 0.11]} p={[0.64, TOP_Y + 0.74, -0.58]} c={CREAM} r={0.04} />
                    <Decal size={[0.98, 0.68]} p={[0.64, TOP_Y + 0.76, -0.518]} map={tex.mongo} />
                    <B s={[0.22, 0.28, 0.12]} p={[0.64, TOP_Y + 0.14, -0.6]} c={STEEL} r={0.02} />
                    <C r={0.38} h={0.14} p={[0.7, TOP_Y + 0.07, 0.58]} c={SAND} seg={32} />
                    <C r={0.11} h={0.16} p={[0.7, TOP_Y + 0.08, 0.58]} c={STEEL} seg={18} />
                </>
            );

        case 'queue': {
            const blocks: [number, string, THREE.CanvasTexture][] = [
                [-0.7, SAND, tex.q1],
                [0, BUTTER, tex.q2],
                [0.7, CREAM, tex.q3],
            ];
            return (
                <>
                    <B s={[2.38, 0.22, 1.24]} p={[0, TOP_Y + 0.11, 0]} c={MINT} r={0.05} />
                    <B s={[2.24, 0.08, 0.96]} p={[0, TOP_Y + 0.23, 0]} c={STEEL} r={0.02} edges={false} />
                    {blocks.map(([bx, col, btex], i) => (
                        <group key={bx} ref={(el) => { qRefs.current[i] = el; }} position={[bx, TOP_Y + 0.45, 0]}>
                            <B s={[0.56, 0.36, 0.72]} p={[0, 0, 0]} c={col} r={0.045} />
                            <Decal size={[0.48, 0.48]} p={[0, 0.185, 0]} rot={[-Math.PI / 2, 0, 0]} map={btex} />
                        </group>
                    ))}
                </>
            );
        }

        case 'chip': {
            const pins = [-0.72, -0.43, -0.14, 0.14, 0.43, 0.72];
            return (
                <>
                    {pins.flatMap((pv) => [
                        <B key={`x${pv}`} s={[2.24, 0.065, 0.1]} p={[0, TOP_Y + 0.13, pv]} c={BUTTER} r={0.015} />,
                        <B key={`z${pv}`} s={[0.1, 0.065, 2.24]} p={[pv, TOP_Y + 0.13, 0]} c={BUTTER} r={0.015} />,
                        <B key={`xp${pv}`} s={[0.1, 0.14, 0.1]} p={[1.11, TOP_Y + 0.07, pv]} c={STEEL} r={0.01} edges={false} />,
                        <B key={`xn${pv}`} s={[0.1, 0.14, 0.1]} p={[-1.11, TOP_Y + 0.07, pv]} c={STEEL} r={0.01} edges={false} />,
                        <B key={`zp${pv}`} s={[0.1, 0.14, 0.1]} p={[pv, TOP_Y + 0.07, 1.11]} c={STEEL} r={0.01} edges={false} />,
                        <B key={`zn${pv}`} s={[0.1, 0.14, 0.1]} p={[pv, TOP_Y + 0.07, -1.11]} c={STEEL} r={0.01} edges={false} />,
                    ])}
                    <B s={[1.88, 0.28, 1.88]} p={[0, TOP_Y + 0.24, 0]} c={SAND} r={0.05} />
                    <B s={[1.52, 0.16, 1.52]} p={[0, TOP_Y + 0.44, 0]} c={CREAM} r={0.045} />
                    <Decal size={[1.38, 1.38]} p={[0, TOP_Y + 0.526, 0]} rot={[-Math.PI / 2, 0, 0]} map={tex.worker} />
                </>
            );
        }

        default:
            return (
                <>
                    <B s={[1.42, 0.98, 0.11]} p={[0.38, TOP_Y + 0.78, -0.45]} c={CREAM} r={0.04} />
                    <Decal size={[1.22, 0.78]} p={[0.38, TOP_Y + 0.78, -0.388]} map={tex.browser} />
                    <B s={[0.22, 0.34, 0.14]} p={[0.38, TOP_Y + 0.18, -0.48]} c={SAND} r={0.02} />
                    <B s={[0.68, 0.06, 0.44]} p={[0.38, TOP_Y + 0.03, -0.45]} c={STEEL} r={0.02} />
                    <B s={[0.95, 0.065, 0.36]} p={[0.48, TOP_Y + 0.032, 0.48]} c={CREAM} r={0.02} />
                    <B s={[0.8, 0.025, 0.22]} p={[0.48, TOP_Y + 0.07, 0.48]} c={SAND} r={0.01} edges={false} />
                    <B s={[0.92, 0.065, 0.68]} p={[-0.68, TOP_Y + 0.032, 0.36]} c={SAND} r={0.02} />
                    <group position={[-0.68, TOP_Y + 0.065, 0.04]} rotation={[-0.22, 0, 0]}>
                        <B s={[0.92, 0.62, 0.06]} p={[0, 0.31, 0]} c={CREAM} r={0.025} />
                        <Decal size={[0.78, 0.49]} p={[0, 0.31, 0.035]} map={tex.laptop} />
                    </group>
                </>
            );
    }
}

function Firewall() {
    return (
        <group position={[0, -0.21, 5.75]}>
            {[-8.6, -7.25, -5.9, -4.55, 0.15, 1.5, 2.85, 4.2, 5.55].map((x) => (
                <B key={x} s={[1.25, 0.52, 0.26]} p={[x, 0.26, 0]} c={SAND} r={0.04} />
            ))}
            {[-3.4, -2.55, -1.7, -0.85].map((bx) => (
                <group key={bx} position={[bx, 0, 0]}>
                    <B s={[0.24, 0.68, 0.24]} p={[0, 0.34, 0]} c={ORANGE} r={0.04} />
                    <C r={0.11} h={0.12} p={[0, 0.72, 0]} c={ORANGE_DEEP} seg={20} />
                </group>
            ))}
        </group>
    );
}

// Build orthogonal rounded-elbow conduit curve between two nodes
function buildCurve(aId: Id, bId: Id): { curve: THREE.CurvePath<THREE.Vector3>; points: THREE.Vector3[] } {
    const [ax, , az] = pos(aId);
    const [bx, , bz] = pos(bId);
    const y = -0.14;
    const pA = new THREE.Vector3(ax, y, az);
    const pC = new THREE.Vector3(bx, y, az);
    const pB = new THREE.Vector3(bx, y, bz);
    const d1 = pA.distanceTo(pC);
    const d2 = pC.distanceTo(pB);
    const path = new THREE.CurvePath<THREE.Vector3>();
    if (d1 < 0.05 || d2 < 0.05) {
        const l = new THREE.LineCurve3(pA, pB);
        path.add(l);
        return { curve: path, points: l.getPoints(16) };
    }
    const r = Math.min(0.85, d1 * 0.42, d2 * 0.42);
    const s = pC.clone().add(pA.clone().sub(pC).setLength(r));
    const e = pC.clone().add(pB.clone().sub(pC).setLength(r));
    const l1 = new THREE.LineCurve3(pA, s);
    const q = new THREE.QuadraticBezierCurve3(s, pC, e);
    const l2 = new THREE.LineCurve3(e, pB);
    path.add(l1);
    path.add(q);
    path.add(l2);
    return {
        curve: path,
        points: [...l1.getPoints(4), ...q.getPoints(10).slice(1), ...l2.getPoints(4).slice(1)],
    };
}

function Conduit({
    a,
    b,
    mode,
    still,
    speed,
}: {
    a: Id;
    b: Id;
    mode: 'idle' | 'route' | 'job';
    still: boolean;
    speed: number;
}) {
    const { curve, points } = useMemo(() => buildCurve(a, b), [a, b]);
    const tubeGeo = useMemo(() => new THREE.TubeGeometry(curve, 32, mode === 'route' ? 0.045 : 0.04, 8, false), [curve, mode]);
    const p0 = useRef<THREE.Mesh | null>(null);
    const p1 = useRef<THREE.Mesh | null>(null);
    const scratch = useMemo(() => new THREE.Vector3(), []);

    useEffect(() => () => tubeGeo.dispose(), [tubeGeo]);

    useFrame(({ clock }) => {
        if (mode === 'idle') return;
        const t = still ? 0.25 : clock.getElapsedTime();
        [p0.current, p1.current].forEach((m, i) => {
            if (!m) return;
            const u = ((t * speed + i * 0.5) % 1 + 1) % 1;
            curve.getPointAt(u, scratch);
            m.position.set(scratch.x, scratch.y + 0.065, scratch.z);
        });
    });

    if (mode === 'idle') {
        return <Line points={points} color={IDLE_LINE} lineWidth={1.3} dashed dashSize={0.24} gapSize={0.22} transparent opacity={0.6} />;
    }

    const isRoute = mode === 'route';
    const color = isRoute ? ORANGE : JOB_COLOR;
    return (
        <group>
            <mesh geometry={tubeGeo} receiveShadow>
                <meshLambertMaterial color={color} />
            </mesh>
            {[p0, p1].map((ref, idx) => (
                <mesh key={idx} ref={ref} castShadow>
                    {isRoute ? <sphereGeometry args={[0.115, 16, 14]} /> : <boxGeometry args={[0.17, 0.13, 0.17]} />}
                    <meshLambertMaterial color={CREAM} emissive={color} emissiveIntensity={0.55} />
                </mesh>
            ))}
        </group>
    );
}

function Fit() {
    const { camera, size } = useThree();
    useFrame(() => {
        const zoom = Math.min(size.width / 23.2, size.height / 13.0);
        if (Math.abs(camera.zoom - zoom) > 0.01) {
            camera.zoom = zoom;
            camera.updateProjectionMatrix();
        }
    });
    return null;
}

function Scene({
    flow,
    down,
    still,
    selected,
    onSelect,
    onToggleDown,
}: {
    flow: Flow;
    down: boolean;
    still: boolean;
    selected: Id | null;
    onSelect: (id: Id) => void;
    onToggleDown: () => void;
}) {
    const alive = down ? APIS.filter((a) => a !== 'api2') : APIS;
    const { routes, jobs } = plan(flow, alive);
    const all = [...plan('page', APIS).routes, ...plan('write', APIS).routes, ...plan('write', APIS).jobs];
    const links = useMemo(
        () => [...new Map(all.flatMap((r) => r.slice(1).map((b, i): [string, [Id, Id]] => [`${r[i]}-${b}`, [r[i], b]]))).entries()],
        [],
    );
    const live = new Set([...routes, ...jobs].flat());

    const tex = useMemo<TexSet>(() => ({
        lbTop: makeLbTopTex(),
        lbCore: makeCoreStripeTex('ROUTER'),
        worker: makeWorkerTex(),
        browser: makeScreenTex('browser'),
        laptop: makeScreenTex('laptop'),
        mongo: makeScreenTex('mongo'),
        q1: makeQueueTex('Q1', SAND),
        q2: makeQueueTex('Q2', BUTTER),
        q3: makeQueueTex('Q3', CREAM),
        apiCaps: {
            1: { on: makeApiCapTex(1, false), off: makeApiCapTex(1, true) },
            2: { on: makeApiCapTex(2, false), off: makeApiCapTex(2, true) },
            3: { on: makeApiCapTex(3, false), off: makeApiCapTex(3, true) },
        },
        slabLabels: Object.fromEntries(NODE_IDS.map((id) => [id, makeSlabLabelTex(NODES[id].slabLabel)])) as Record<Id, THREE.CanvasTexture>,
    }), []);

    useEffect(() => {
        return () => {
            Object.values(tex.slabLabels).forEach((t) => t.dispose());
            Object.values(tex.apiCaps).forEach((pair) => {
                pair.on.dispose();
                pair.off.dispose();
            });
            [tex.lbTop, tex.lbCore, tex.worker, tex.browser, tex.laptop, tex.mongo, tex.q1, tex.q2, tex.q3].forEach((t) => t.dispose());
        };
    }, [tex]);

    return (
        <>
            <Fit />
            {/* Neutral lighting preserves your exact pastel hex palette */}
            <hemisphereLight args={['#FFFFFF', '#F5EFE8', 1.65]} />
            <directionalLight
                castShadow
                position={[-10, 22, 16]}
                intensity={0.95}
                color="#FFFFFF"
                shadow-mapSize={[2048, 2048]}
                shadow-radius={4}
                shadow-bias={-0.0005}
                shadow-normalBias={0.025}
                shadow-camera-left={-19}
                shadow-camera-right={19}
                shadow-camera-top={19}
                shadow-camera-bottom={-19}
            />

            <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.24, 0]}>
                <planeGeometry args={[72, 72]} />
                <shadowMaterial color="#111111" opacity={0.12} />
            </mesh>
            <Firewall />

            {links.map(([k, [a, b]]) => {
                const isRoute = routes.some((r) => r.join('>').includes(`${a}>${b}`));
                const isJob = jobs.some((r) => r.join('>').includes(`${a}>${b}`));
                const mode = isRoute ? 'route' : isJob ? 'job' : 'idle';
                const speed = flow === 'page' ? 0.56 : isJob ? 0.34 : 0.42;
                return <Conduit key={k} a={a} b={b} mode={mode} still={still} speed={speed} />;
            })}

            {NODE_IDS.map((id) => {
                const n = NODES[id];
                const [sw, sd] = n.slab;
                const dead = down && id === 'api2';
                const active = live.has(id);
                const isSelected = selected === id;
                return (
                    <group
                        key={id}
                        position={pos(id)}
                        onClick={(e) => {
                            e.stopPropagation();
                            onSelect(id);
                        }}
                        onDoubleClick={(e) => {
                            if (id === 'api2') {
                                e.stopPropagation();
                                onToggleDown();
                            }
                        }}
                    >
                        <Float
                            speed={still || dead ? 0 : 1.3}
                            rotationIntensity={0}
                            floatIntensity={dead ? 0 : 0.2}
                            floatingRange={[-0.04, 0.04]}
                        >
                            <group position={[0, dead ? -0.09 : isSelected ? 0.12 : 0, 0]}>
                                <B s={[sw, 0.34, sd]} p={[0, -0.02, 0]} c={dead ? SLAB_DEAD : isSelected ? SLAB_SELECTED : SLAB} r={0.065} />
                                <Decal size={[Math.min(sw * 0.88, 2.2), 0.32]} p={[-sw * 0.04, -0.015, sd / 2 + 0.008]} map={tex.slabLabels[id]} />
                                {[-1, 1].flatMap((sx) =>
                                    [-1, 1].map((sz) => (
                                        <C key={`${sx}${sz}`} r={0.055} h={0.045} p={[sx * (sw / 2 - 0.19), 0.165, sz * (sd / 2 - 0.19)]} seg={16} edges={false} />
                                    )),
                                )}

                                <Device shape={n.shape} id={id} dead={dead} active={active} still={still} tex={tex} />

                                {/* Clean vertical drafting leader line + clickable callout label */}
                                <Html position={[0, n.anchorY, 0]} center zIndexRange={[5, 0]}>
                                    <div
                                        className={`flex flex-col items-center transition-opacity ${dead || active || isSelected ? 'opacity-100' : 'opacity-65'}`}
                                        style={{ transform: `translate(${'shiftX' in n ? (n.shiftX ?? 0) : 0}px, -50%)` }}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => onSelect(id)}
                                            className={`pointer-events-auto flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-wider transition-colors ${dead
                                                ? 'border-[#A8382A]/30 bg-[#FCE3DE] text-[#A8382A]'
                                                : isSelected
                                                    ? 'border-[#111111] bg-[#111111] text-white'
                                                    : 'border-[#111111]/15 bg-[#F0EEE8]/90 text-[#111111] hover:border-[#111111]'
                                                }`}
                                        >
                                            {dead ? `${n.label} · Offline` : n.label}
                                        </button>
                                        <span className={`pointer-events-none w-px ${dead ? 'bg-[#A8382A]/60' : isSelected ? 'bg-[#111111]' : 'bg-[#111111]/30'}`} style={{ height: n.stemPx }} />
                                        <span className={`pointer-events-none size-1.5 rounded-full ${dead ? 'bg-[#A8382A]' : isSelected ? 'bg-[#111111]' : 'bg-[#111111]/50'}`} />
                                    </div>
                                </Html>
                            </group>
                        </Float>
                    </group>
                );
            })}
        </>
    );
}

export default function SystemsSection() {
    const [flow, setFlow] = useState<Flow>('read');
    const [down, setDown] = useState(true);
    const [paused, setPaused] = useState(false);
    const [selected, setSelected] = useState<Id | null>(null);
    const reduced = useReducedMotion();
    const target = at(0.55, 0.5, 0.55);

    const activeFlow = FLOWS[flow];
    const aliveApis = down ? APIS.filter((a) => a !== 'api2') : APIS;
    const activeRouteNodes = useMemo(() => {
        const { routes, jobs } = plan(flow, aliveApis);
        return new Set([...routes, ...jobs].flat());
    }, [flow, down]);

    const inspected = selected ? NODES[selected] : null;
    const inspectedDead = selected === 'api2' && down;
    const inspectedLive = selected ? activeRouteNodes.has(selected) : false;

    const tabClass = (on: boolean) =>
        `whitespace-nowrap rounded-full px-3.5 py-2 font-mono text-[11px] uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${on
            ? 'bg-[#1A1A1A] text-white'
            : 'text-[#444444] hover:text-[#111111]'
        }`;
    const pillClass = 'rounded-full border px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2';

    return (
        <section id="systems" className="relative bg-[#F0EEE8] px-6 pt-8 pb-24 text-[#111111] md:px-12 md:pt-12 md:pb-32">
            <div className="mx-auto max-w-7xl">
                <motion.h2
                    initial={reduced ? false : 'hidden'}
                    whileInView="visible"
                    viewport={{ once: true }}
                    variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }}
                    className="flex flex-wrap gap-x-4 gap-y-1 font-display text-5xl font-black uppercase leading-[0.88] tracking-tight text-[#111111] sm:text-6xl md:gap-x-6 md:text-7xl lg:text-8xl"
                >
                    {['I', 'build', 'systems', 'that', 'scale'].map((word) => (
                        <span key={word} className="overflow-hidden">
                            <motion.span
                                className="block"
                                variants={{
                                    hidden: { y: '110%' },
                                    visible: { y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } },
                                }}
                            >
                                {word}
                            </motion.span>
                        </span>
                    ))}
                </motion.h2>

                <p className="mt-6 max-w-2xl font-sans text-lg font-normal leading-relaxed text-[#444444] md:mt-8 md:text-xl">
                    Follow a request through the architecture, then take a server down and watch traffic reroute live.
                </p>

                <div className="mt-10 grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
                    {/* Left controls + readout */}
                    <div className="lg:col-span-4">
                        {/* Segmented Flow Selector */}
                        <div className="inline-flex w-full max-w-sm rounded-full border border-[#111111]/10 bg-[#E8E6DF] p-1" role="tablist">
                            {(Object.keys(FLOWS) as Flow[]).map((f) => (
                                <button key={f} type="button" role="tab" aria-selected={flow === f} className={`flex-1 ${tabClass(flow === f)}`} onClick={() => setFlow(f)}>
                                    {FLOWS[f].label}
                                </button>
                            ))}
                        </div>

                        {/* Failover & Playback */}
                        <div className="mt-3 flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => setDown((d) => !d)}
                                className={`${pillClass} ${down
                                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-white hover:border-[#333333] hover:bg-[#333333]'
                                    : 'border-[#111111]/15 text-[#111111] hover:border-[#111111]'
                                    }`}
                            >
                                {down ? 'Restore server 2' : 'Take down server 2'}
                            </button>
                            {!reduced && (
                                <button
                                    type="button"
                                    onClick={() => setPaused((p) => !p)}
                                    className={`${pillClass} border-[#111111]/15 text-[#111111] hover:border-[#111111]`}
                                >
                                    {paused ? 'Play' : 'Pause'}
                                </button>
                            )}
                        </div>

                        {/* Active Flow Summary or Selected Node Inspector */}
                        <div className="mt-7 border-t border-[#111111]/10 pt-5" aria-live="polite">
                            {inspected && selected ? (
                                <div>
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="font-mono text-[10px] uppercase tracking-widest text-[#888888] md:text-xs">
                                                {inspectedDead ? 'Offline' : inspectedLive ? 'In active flow' : 'Standby'}
                                            </p>
                                            <h3 className="mt-1 font-display text-xl font-bold tracking-tight text-[#111111]">{inspected.label}</h3>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setSelected(null)}
                                            className="rounded-full border border-[#111111]/15 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-[#888888] transition-colors hover:border-[#111111] hover:text-[#111111]"
                                        >
                                            Close
                                        </button>
                                    </div>
                                    <p className="mt-2 text-sm leading-relaxed text-[#444444]">{inspected.detail}</p>
                                    {selected === 'api2' && (
                                        <button
                                            type="button"
                                            onClick={() => setDown((d) => !d)}
                                            className="mt-3 font-mono text-[10px] uppercase tracking-wider text-[#A8382A] hover:underline"
                                        >
                                            {down ? 'Bring API server 2 back online' : 'Take API server 2 offline'}
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div>
                                    <p className="font-mono text-[10px] uppercase tracking-widest text-[#111111] md:text-xs">{activeFlow.summary}</p>
                                    <p className="mt-2 text-sm leading-relaxed text-[#444444]">{activeFlow.detail}</p>
                                </div>
                            )}

                            <dl className="mt-5 grid grid-cols-3 gap-4 border-t border-[#111111]/10 pt-4">
                                <div>
                                    <dt className="font-mono text-[10px] uppercase tracking-widest text-[#888888]">API online</dt>
                                    <dd className="mt-1 font-mono text-xl font-bold tracking-tight tabular-nums text-[#111111]">
                                        {down ? '2 / 3' : '3 / 3'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="font-mono text-[10px] uppercase tracking-widest text-[#888888]">Est. latency</dt>
                                    <dd className="mt-1 font-mono text-xl font-bold tracking-tight tabular-nums text-[#111111]">
                                        {activeFlow.typicalLatency}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="font-mono text-[10px] uppercase tracking-widest text-[#888888]">Cache path</dt>
                                    <dd className="mt-1 font-mono text-sm font-bold leading-7 tracking-tight text-[#111111]">
                                        {activeFlow.cacheState}
                                    </dd>
                                </div>
                            </dl>
                        </div>
                    </div>

                    {/* Right full isometric 3D canvas */}
                    <div className="lg:col-span-8">
                        <div
                            className="aspect-[16/10] w-full min-h-[420px] lg:min-h-[540px]"
                            role="img"
                            aria-label={`3D system architecture. ${activeFlow.detail}`}
                        >
                            <Canvas
                                flat
                                shadows="percentage"
                                orthographic
                                dpr={[1, 2]}
                                gl={{ alpha: true, antialias: true }}
                                camera={{ position: [target[0] + 24, 19.5, target[2] + 24], zoom: 48, near: 0.1, far: 140 }}
                                onCreated={({ camera }) => camera.lookAt(target[0], target[1], target[2])}
                            >
                                <Scene
                                    flow={flow}
                                    down={down}
                                    still={paused || !!reduced}
                                    selected={selected}
                                    onSelect={(id) => setSelected((prev) => (prev === id ? null : id))}
                                    onToggleDown={() => setDown((d) => !d)}
                                />
                            </Canvas>
                        </div>

                        {/* Quiet legend */}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-[#111111]/10 pt-3 font-mono text-[10px] uppercase tracking-wider text-[#888888]">
                            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                                <span className="inline-flex items-center gap-2">
                                    <span className="h-[3px] w-4 rounded-full bg-[#F29266]" aria-hidden="true" />
                                    <span>Primary request</span>
                                </span>
                                <span className="inline-flex items-center gap-2">
                                    <span className="h-[3px] w-4 rounded-full bg-[#CB8652]" aria-hidden="true" />
                                    <span>Async job queue</span>
                                </span>
                                <span className="inline-flex items-center gap-2">
                                    <span className="h-[2px] w-4 border-t border-dashed border-[#CDBBAE]" aria-hidden="true" />
                                    <span>Standby path</span>
                                </span>
                            </div>
                            <span>Click any node to inspect · Double-click server 2 to toggle</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}