import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { KEY_MATRIX } from '../data/keyboardLayout';

const STIFFNESS = 420;
const DAMPING = 24;

function smoothstep(edge0, edge1, x) {
    if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
}

/**
 * Builds a beveled, tapered 3D keycap geometry with subtle concave top-dish curvature
 * and dedicated [0..1] UVs on the top face for crisp legend mapping.
 */
function createSculptedKeycapGeometry(w, d, h = 0.28) {
    const segX = 12;
    const segZ = 8;
    const topW = Math.max(0.18, w - 0.12);
    const topD = Math.max(0.18, d - 0.12);
    const dishDepth = 0.022;

    const geo = new THREE.BoxGeometry(w, h, d, segX, 4, segZ);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const halfH = h / 2;
    const halfBottomW = w / 2;
    const halfTopW = topW / 2;
    const halfBottomD = d / 2;
    const halfTopD = topD / 2;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);

        const ny = THREE.MathUtils.clamp((y + halfH) / h, 0, 1);
        const taper = Math.pow(ny, 0.85);

        const targetHalfX = THREE.MathUtils.lerp(halfBottomW, halfTopW, taper);
        const targetHalfZ = THREE.MathUtils.lerp(halfBottomD, halfTopD, taper);

        const nx = halfBottomW > 0 ? x / halfBottomW : 0;
        const nz = halfBottomD > 0 ? z / halfBottomD : 0;

        x = nx * targetHalfX;
        z = nz * targetHalfZ;

        if (ny > 0.72) {
            const dishFactor = (ny - 0.72) / 0.28;
            const cyl = Math.max(0, 1 - nx * nx * 0.9);
            const edgeBevel = Math.max(0, Math.abs(nx) + Math.abs(nz) - 1.45) * 0.014;
            y -= (cyl * dishDepth + edgeBevel) * dishFactor;
        }

        pos.setXYZ(i, x, y, z);

        if (ny > 0.96) {
            const u = x / Math.max(0.01, topW) + 0.5;
            const v = 1 - (z / Math.max(0.01, topD) + 0.5);
            uv.setXY(
                i,
                THREE.MathUtils.clamp(u, 0.02, 0.98),
                THREE.MathUtils.clamp(v, 0.02, 0.98)
            );
        } else {
            uv.setXY(i, 0.03, 0.03);
        }
    }

    pos.needsUpdate = true;
    uv.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
}

function createKeycapTexture(keyDef, maxAnisotropy) {
    const W = keyDef.w >= 4 ? 1024 : keyDef.w >= 1.5 ? 512 : 256;
    const H = 256;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    let bgTop = '#1c2028';
    let bgBot = '#12151b';
    let ink = '#f4f3f0';
    let subInk = '#8f9299';

    if (keyDef.variant === 'accent') {
        bgTop = '#e0231c';
        bgBot = '#a81813';
        ink = '#ffffff';
        subInk = 'rgba(255,255,255,0.78)';
    } else if (keyDef.variant === 'mod') {
        bgTop = '#252a34';
        bgBot = '#181c23';
        ink = '#dfe3ea';
        subInk = '#ff6a3d';
    } else if (keyDef.variant === 'space') {
        bgTop = '#191d24';
        bgBot = '#101318';
        ink = '#c9ccd4';
    }

    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, bgTop);
    grad.addColorStop(1, bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(255,255,255,0.02)';
    for (let i = 0; i < 180; i++) {
        ctx.fillRect((i * 73) % W, (i * 41) % H, 2, 2);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, W - 20, H - 20);

    if (keyDef.variant === 'space') {
        ctx.font = '600 34px "SF Mono", ui-monospace, Menlo, monospace';
        ctx.fillStyle = ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(keyDef.legend, W / 2, H / 2);

        ctx.fillStyle = '#e0231c';
        ctx.fillRect(W / 2 - 44, H - 36, 88, 4);
    } else {
        const isActionWord = keyDef.legend.length > 2;
        const fontSize = isActionWord ? (keyDef.w >= 1.5 ? 42 : 34) : 64;
        ctx.font = `600 ${fontSize}px "SF Mono", ui-monospace, Menlo, monospace`;
        ctx.fillStyle = ink;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(keyDef.legend, 28, 30);

        if (keyDef.sub) {
            ctx.font = '600 28px "SF Mono", ui-monospace, Menlo, monospace';
            ctx.fillStyle = subInk;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'bottom';
            ctx.fillText(keyDef.sub, W - 28, H - 26);
        } else if (keyDef.cluster) {
            ctx.fillStyle = '#e0231c';
            ctx.beginPath();
            ctx.arc(W - 36, H - 36, 8, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = Math.min(maxAnisotropy || 1, 16);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
}

function createPcbTexture(maxAnisotropy) {
    const W = 1024;
    const H = 512;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#07090d';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(224, 35, 28, 0.28)';
    ctx.lineWidth = 2;
    for (let y = 32; y < H; y += 44) {
        ctx.beginPath();
        ctx.moveTo(24, y);
        ctx.lineTo(W - 24, y);
        ctx.stroke();
    }
    for (let x = 40; x < W; x += 62) {
        ctx.beginPath();
        ctx.moveTo(x, 24);
        ctx.lineTo(x + 28, 84);
        ctx.lineTo(x + 28, H - 24);
        ctx.stroke();

        ctx.fillStyle = '#ff6a3d';
        ctx.beginPath();
        ctx.arc(x, 24, 3.5, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.font = '600 18px "SF Mono", ui-monospace, Menlo, monospace';
    ctx.fillStyle = 'rgba(244, 243, 240, 0.58)';
    ctx.fillText('DEVPILOT // ORCHESTRATOR_BUS', 42, 48);
    ctx.fillText('PLAYBOOK_ROM :: SQLITE_STATE', 42, H - 34);
    ctx.fillText('PROOF_CHECKLIST_GATE [ACTIVE]', W - 360, 48);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = Math.min(maxAnisotropy || 1, 16);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

export default function KeyboardAssembly({
    currentProgress,
    pointerTargetRef,
    triggerKeyPressRef,
    onKeyAction,
    onReady,
}) {
    const { gl } = useThree();
    const maxAniso = gl.capabilities.getMaxAnisotropy();

    const assemblyRef = useRef(null);
    const keycapsGroupRef = useRef(null);
    const topBezelRef = useRef(null);
    const plateRef = useRef(null);
    const switchesRef = useRef(null);
    const pcbRef = useRef(null);
    const pcbMatRef = useRef(null);
    const weightBarMatRef = useRef(null);
    const chassisTrimMatRef = useRef(null);
    const backdropGridRef = useRef(null);

    const keyMeshRefs = useRef([]);
    const glowMatRefs = useRef([]);
    const switchStemRef = useRef(null);
    const ledInstRef = useRef(null);

    const keyStatesRef = useRef(
        KEY_MATRIX.keys.map(() => ({
            y: 0,
            vy: 0,
            targetY: 0,
            pressGlow: 0,
            hovered: false,
            hoverHold: 0,
        }))
    );

    const tempMatrix = useMemo(() => new THREE.Matrix4(), []);
    const tempPos = useMemo(() => new THREE.Vector3(), []);
    const tempQuat = useMemo(() => new THREE.Quaternion(), []);
    const tempScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);

    // Pre-build sculpted keycap geometries, crisp textures & technical grid geometry
    const { geometries, textures, pcbTex, telemetryGridGeo } = useMemo(() => {
        const geoCache = new Map();
        const texList = [];

        KEY_MATRIX.keys.forEach((k) => {
            const key = `${k.width.toFixed(3)}x${k.depth.toFixed(3)}`;
            if (!geoCache.has(key)) {
                geoCache.set(key, createSculptedKeycapGeometry(k.width, k.depth, 0.28));
            }
            texList.push(createKeycapTexture(k, maxAniso));
        });

        const pcbTexture = createPcbTexture(maxAniso);

        // Minimal floating technical telemetry grid behind/below the keyboard
        const pts = [];
        const spanX = 12;
        const spanZ = 8;
        for (let x = -spanX; x <= spanX; x += 1.5) {
            pts.push(x, -1.15, -spanZ, x, -1.15, spanZ);
        }
        for (let z = -spanZ; z <= spanZ; z += 1.5) {
            pts.push(-spanX, -1.15, z, spanX, -1.15, z);
        }
        const gridGeo = new THREE.BufferGeometry();
        gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));

        return {
            geometries: geoCache,
            textures: texList,
            pcbTex: pcbTexture,
            telemetryGridGeo: gridGeo,
        };
    }, [maxAniso]);

    useEffect(() => {
        if (onReady) onReady();
        return () => {
            geometries.forEach((g) => g.dispose());
            textures.forEach((t) => t.dispose());
            pcbTex.dispose();
            telemetryGridGeo.dispose();
        };
    }, [geometries, textures, pcbTex, telemetryGridGeo, onReady]);

    // Initialize InstancedMesh switch stems & underglow SMD LEDs
    useEffect(() => {
        if (switchStemRef.current) {
            KEY_MATRIX.keys.forEach((k, idx) => {
                tempPos.set(k.x, 0.045, k.z);
                tempMatrix.compose(tempPos, tempQuat, tempScale);
                switchStemRef.current.setMatrixAt(idx, tempMatrix);
            });
            switchStemRef.current.instanceMatrix.needsUpdate = true;
        }
        if (ledInstRef.current) {
            KEY_MATRIX.keys.forEach((k, idx) => {
                tempPos.set(k.x, 0.018, k.z);
                tempMatrix.compose(tempPos, tempQuat, tempScale);
                ledInstRef.current.setMatrixAt(idx, tempMatrix);
            });
            ledInstRef.current.instanceMatrix.needsUpdate = true;
        }
    }, [tempMatrix, tempPos, tempQuat, tempScale]);

    // Imperative trigger from 2D UI tactile buttons (zero React state updates)
    useEffect(() => {
        if (!triggerKeyPressRef) return;
        triggerKeyPressRef.current = (selector) => {
            const keys = KEY_MATRIX.keys;
            let matched = false;
            for (let i = 0; i < keys.length; i++) {
                const k = keys[i];
                if (
                    k.id === selector ||
                    k.cluster === selector ||
                    (selector === 'any' && k.id === 'enter')
                ) {
                    const st = keyStatesRef.current[i];
                    st.vy = -1.65;
                    st.pressGlow = 1.0;
                    matched = true;
                }
            }
            if (!matched && keyStatesRef.current[0]) {
                keyStatesRef.current[0].vy = -1.5;
                keyStatesRef.current[0].pressGlow = 1.0;
            }
        };
    }, [triggerKeyPressRef]);

    const explodeSmoothRef = useRef(0);
    const pointerSmoothRef = useRef({ x: 0, y: 0 });
    const prevProgRef = useRef(0);
    const scrollActivityRef = useRef(0);

    useFrame((state, delta) => {
        const dt = Math.min(delta, 0.04);
        const elapsed = state.clock.getElapsedTime();
        const prog = THREE.MathUtils.clamp(currentProgress.current, 0, 1);
        const dampAlpha = 1 - Math.exp(-8 * dt);

        // Smooth pointer parallax target
        const px = pointerTargetRef?.current?.x || 0;
        const py = pointerTargetRef?.current?.y || 0;
        pointerSmoothRef.current.x += (px - pointerSmoothRef.current.x) * dampAlpha;
        pointerSmoothRef.current.y += (py - pointerSmoothRef.current.y) * dampAlpha;

        // Scroll velocity energy for scroll-driven key-wave ripple
        const progDelta = Math.abs(prog - prevProgRef.current);
        prevProgRef.current = prog;
        const targetScrollEnergy = THREE.MathUtils.clamp(progDelta * 55, 0, 1);
        scrollActivityRef.current +=
            (targetScrollEnergy - scrollActivityRef.current) * dampAlpha;

        // Chapter 01 idle orbital drift (±0.06 rad) + subtle pointer tilt
        const heroIdleWeight = 1 - smoothstep(0.18, 0.34, prog);
        if (assemblyRef.current) {
            assemblyRef.current.rotation.y =
                Math.sin(elapsed * 0.45) * 0.06 * (0.25 + 0.75 * heroIdleWeight) +
                pointerSmoothRef.current.x * 0.035;
            assemblyRef.current.rotation.x =
                0.14 + pointerSmoothRef.current.y * 0.025;
            assemblyRef.current.position.y = Math.sin(elapsed * 0.8) * 0.02;
        }

        if (backdropGridRef.current) {
            backdropGridRef.current.position.x = -pointerSmoothRef.current.x * 0.25;
            backdropGridRef.current.position.z = -prog * 1.4;
        }

        // Chapter 03 Exploded Technical Layer Separation (0.50 -> 0.74)
        const explodeTarget =
            smoothstep(0.46, 0.58, prog) * (1 - smoothstep(0.7, 0.82, prog));
        explodeSmoothRef.current +=
            (explodeTarget - explodeSmoothRef.current) * dampAlpha;
        const ex = explodeSmoothRef.current;

        if (keycapsGroupRef.current) keycapsGroupRef.current.position.y = ex * 0.78;
        if (topBezelRef.current) topBezelRef.current.position.y = 0.092 + ex * 0.48;
        if (plateRef.current) plateRef.current.position.y = -0.018 + ex * 0.18;
        if (switchesRef.current) switchesRef.current.position.y = ex * 0.06;
        if (pcbRef.current) pcbRef.current.position.y = -0.062 - ex * 0.22;

        if (pcbMatRef.current) {
            pcbMatRef.current.emissiveIntensity = 0.32 + ex * 1.45;
        }

        // Smooth dynamic rim & underglow shift across chapters
        const chapterGlow = 0.75 + Math.sin(prog * Math.PI) * 0.55 + ex * 0.35;
        if (weightBarMatRef.current) {
            weightBarMatRef.current.emissiveIntensity = chapterGlow;
        }
        if (chassisTrimMatRef.current) {
            chassisTrimMatRef.current.emissiveIntensity =
                0.08 + smoothstep(0.2, 0.45, prog) * (1 - smoothstep(0.65, 0.9, prog)) * 0.22;
        }

        // Chapter 02 sequential cluster illumination sweep (0.25 -> 0.49)
        const sweepWindow =
            smoothstep(0.2, 0.28, prog) * (1 - smoothstep(0.46, 0.54, prog));
        const sweepNorm = THREE.MathUtils.clamp((prog - 0.24) / 0.24, 0, 1);

        // Scroll-driven wave ripple center traveling across X & row Z
        const waveFront = (prog * 2.4) % 1;
        const halfW = KEY_MATRIX.totalW / 2;

        // Update 67 keycaps with spring-damper physics (stiffness: 420, damping: 24)
        const states = keyStatesRef.current;
        for (let i = 0; i < states.length; i++) {
            const st = states[i];
            const k = KEY_MATRIX.keys[i];

            // Hysteresis hold on pointer leave prevents edge chatter
            if (st.hovered) {
                st.hoverHold = 0.06;
            } else if (st.hoverHold > 0) {
                st.hoverHold = Math.max(0, st.hoverHold - dt);
            }

            const keyNormX = (k.x + halfW) / KEY_MATRIX.totalW;
            const waveDist = Math.abs(keyNormX - waveFront);
            const waveRipple =
                scrollActivityRef.current *
                Math.exp(-waveDist * waveDist * 28) *
                Math.sin(prog * Math.PI * 12 + k.row * 0.7) *
                0.032;

            const baseDip = st.hovered || st.hoverHold > 0 ? -0.048 : st.targetY;
            const targetY = THREE.MathUtils.clamp(baseDip - Math.abs(waveRipple), -0.068, 0.02);

            const force = -STIFFNESS * (st.y - targetY) - DAMPING * st.vy;
            st.vy += force * dt;
            st.y += st.vy * dt;
            st.pressGlow = Math.max(0, st.pressGlow - dt * 2.8);

            const mesh = keyMeshRefs.current[i];
            if (mesh) {
                // Rest center 0.235 -> skirt at +0.095, max dip stays >= +0.027 (above +0.018 glow plane)
                mesh.position.y = 0.235 + st.y;
            }

            const glowMat = glowMatRefs.current[i];
            if (glowMat) {
                const clusterPulse =
                    sweepWindow * Math.exp(-Math.pow((keyNormX - sweepNorm) * 4.2, 2));
                const waveGlow = scrollActivityRef.current * Math.exp(-waveDist * waveDist * 22) * 0.85;
                const baseGlow = k.variant === 'accent' ? 0.5 : k.cluster ? 0.18 : 0.04;
                const hoverGlow = st.hovered || st.hoverHold > 0 ? 0.8 : 0;
                const intensity =
                    baseGlow + clusterPulse * 1.3 + waveGlow + st.pressGlow * 1.65 + hoverGlow + ex * 0.45;
                glowMat.emissiveIntensity = intensity;
                glowMat.opacity = THREE.MathUtils.clamp(0.22 + intensity * 0.38, 0.14, 0.9);
            }
        }
    });

    const chassisW = KEY_MATRIX.totalW + 0.52;
    const chassisD = KEY_MATRIX.totalH + 0.52;
    const innerW = KEY_MATRIX.totalW + 0.08;
    const innerD = KEY_MATRIX.totalH + 0.08;
    const railThickness = (chassisW - innerW) / 2;
    const frontBackThickness = (chassisD - innerD) / 2;

    return (
        <>
            {/* Subtle Floating Technical Telemetry Grid */}
            <lineSegments ref={backdropGridRef} geometry={telemetryGridGeo}>
                <lineBasicMaterial
                    color="#ffffff"
                    transparent
                    opacity={0.055}
                    depthWrite={false}
                />
            </lineSegments>

            <group ref={assemblyRef} rotation={[0.14, 0, 0]}>
                {/* Lower CNC Anodized Aluminum Chassis: world y [-0.34, -0.10] */}
                <group position={[0, -0.22, 0]}>
                    <RoundedBox
                        args={[chassisW, 0.24, chassisD]}
                        radius={0.065}
                        smoothness={4}
                        castShadow
                        receiveShadow
                    >
                        <meshStandardMaterial
                            color="#101318"
                            metalness={0.88}
                            roughness={0.24}
                            envMapIntensity={1.25}
                        />
                    </RoundedBox>

                    {/* Brushed Metallic Accent Collar: cleanly seated above chassis top at y = -0.086 */}
                    <RoundedBox
                        args={[chassisW + 0.03, 0.018, chassisD + 0.03]}
                        radius={0.008}
                        smoothness={3}
                        position={[0, 0.134, 0]}
                    >
                        <meshStandardMaterial
                            ref={chassisTrimMatRef}
                            color="#3b424e"
                            emissive="#e0231c"
                            emissiveIntensity={0.08}
                            metalness={0.92}
                            roughness={0.18}
                            polygonOffset
                            polygonOffsetFactor={-1}
                            polygonOffsetUnits={-1}
                        />
                    </RoundedBox>

                    {/* Underside Crimson Weight Bar: cleanly below bottom face (-0.34) with clear clearance */}
                    <mesh position={[0, -0.134, 0]}>
                        <boxGeometry args={[chassisW * 0.52, 0.014, chassisD * 0.2]} />
                        <meshStandardMaterial
                            ref={weightBarMatRef}
                            color="#e0231c"
                            emissive="#e0231c"
                            emissiveIntensity={0.9}
                            polygonOffset
                            polygonOffsetFactor={-2}
                            polygonOffsetUnits={-2}
                        />
                    </mesh>
                </group>

                {/* Internal PCB / Glowing Switch-Matrix Circuit Layer: world y = -0.062 */}
                <group ref={pcbRef} position={[0, -0.062, 0]}>
                    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                        <planeGeometry args={[innerW, innerD]} />
                        <meshStandardMaterial
                            ref={pcbMatRef}
                            map={pcbTex}
                            emissiveMap={pcbTex}
                            emissive="#e0231c"
                            emissiveIntensity={0.35}
                            roughness={0.4}
                            metalness={0.5}
                            polygonOffset
                            polygonOffsetFactor={1}
                            polygonOffsetUnits={1}
                        />
                    </mesh>
                    {/* Per-Key SMD LED Underglow Sockets */}
                    <instancedMesh
                        ref={ledInstRef}
                        args={[null, null, KEY_MATRIX.keys.length]}
                    >
                        <boxGeometry args={[0.11, 0.02, 0.11]} />
                        <meshStandardMaterial
                            color="#ff6a3d"
                            emissive="#e0231c"
                            emissiveIntensity={2.0}
                            toneMapped={false}
                        />
                    </instancedMesh>
                </group>

                {/* Instanced Mechanical Switch Housings & Stems */}
                <group ref={switchesRef}>
                    <instancedMesh
                        ref={switchStemRef}
                        args={[null, null, KEY_MATRIX.keys.length]}
                    >
                        <boxGeometry args={[0.24, 0.13, 0.24]} />
                        <meshStandardMaterial
                            color="#e0231c"
                            emissive="#8a1410"
                            emissiveIntensity={0.45}
                            roughness={0.35}
                            metalness={0.2}
                        />
                    </instancedMesh>
                </group>

                {/* Recessed Brushed FR4 Switch Plate: world y [-0.034, -0.002] */}
                <group ref={plateRef} position={[0, -0.018, 0]}>
                    <RoundedBox
                        args={[innerW + 0.01, 0.032, innerD + 0.01]}
                        radius={0.012}
                        smoothness={2}
                        receiveShadow
                    >
                        <meshStandardMaterial
                            color="#171b22"
                            metalness={0.78}
                            roughness={0.32}
                        />
                    </RoundedBox>
                </group>

                {/* Elevating Top Anodized Aluminum Bezel Frame: world y [+0.012, +0.172] */}
                <group ref={topBezelRef} position={[0, 0.092, 0]}>
                    {/* North & South Bezel Rails */}
                    <RoundedBox
                        args={[chassisW, 0.16, frontBackThickness]}
                        radius={0.035}
                        smoothness={4}
                        position={[0, 0, -(innerD + frontBackThickness) / 2]}
                        castShadow
                    >
                        <meshStandardMaterial
                            color="#151920"
                            metalness={0.88}
                            roughness={0.24}
                        />
                    </RoundedBox>
                    <RoundedBox
                        args={[chassisW, 0.16, frontBackThickness]}
                        radius={0.035}
                        smoothness={4}
                        position={[0, 0, (innerD + frontBackThickness) / 2]}
                        castShadow
                    >
                        <meshStandardMaterial
                            color="#151920"
                            metalness={0.88}
                            roughness={0.24}
                        />
                    </RoundedBox>
                    {/* West & East Bezel Rails (0.012 corner clearance prevents Z-fighting seams) */}
                    <RoundedBox
                        args={[railThickness, 0.16, innerD - 0.012]}
                        radius={0.035}
                        smoothness={4}
                        position={[-(innerW + railThickness) / 2, 0, 0]}
                        castShadow
                    >
                        <meshStandardMaterial
                            color="#151920"
                            metalness={0.88}
                            roughness={0.24}
                        />
                    </RoundedBox>
                    <RoundedBox
                        args={[railThickness, 0.16, innerD - 0.012]}
                        radius={0.035}
                        smoothness={4}
                        position={[(innerW + railThickness) / 2, 0, 0]}
                        castShadow
                    >
                        <meshStandardMaterial
                            color="#151920"
                            metalness={0.88}
                            roughness={0.24}
                        />
                    </RoundedBox>
                </group>

                {/* Sculpted 3D Keycaps + Seated Per-Key Underglow Matrix */}
                <group ref={keycapsGroupRef}>
                    {KEY_MATRIX.keys.map((k, idx) => {
                        const geoKey = `${k.width.toFixed(3)}x${k.depth.toFixed(3)}`;
                        const geo = geometries.get(geoKey);
                        const tex = textures[idx];

                        return (
                            <group key={k.id} position={[k.x, 0, k.z]}>
                                {/* Seated Warm-Crimson LED Underglow Rim (y = 0.018, never touches keycap skirt) */}
                                <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                                    <planeGeometry args={[k.width - 0.02, k.depth - 0.02]} />
                                    <meshStandardMaterial
                                        ref={(el) => {
                                            glowMatRefs.current[idx] = el;
                                        }}
                                        color="#e0231c"
                                        emissive="#e0231c"
                                        emissiveIntensity={0.25}
                                        transparent
                                        opacity={0.32}
                                        depthWrite={false}
                                        polygonOffset
                                        polygonOffsetFactor={-1}
                                        polygonOffsetUnits={-1}
                                    />
                                </mesh>

                                {/* Tactile Beveled Keycap */}
                                <mesh
                                    ref={(el) => {
                                        keyMeshRefs.current[idx] = el;
                                    }}
                                    geometry={geo}
                                    position={[0, 0.235, 0]}
                                    castShadow
                                    receiveShadow
                                    onPointerOver={(e) => {
                                        e.stopPropagation();
                                        const st = keyStatesRef.current[idx];
                                        st.hovered = true;
                                        st.pressGlow = Math.max(st.pressGlow, 0.65);
                                        document.body.style.cursor = k.action ? 'pointer' : 'default';
                                    }}
                                    onPointerOut={(e) => {
                                        e.stopPropagation();
                                        keyStatesRef.current[idx].hovered = false;
                                        document.body.style.cursor = 'auto';
                                    }}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        const st = keyStatesRef.current[idx];
                                        st.vy = -1.85;
                                        st.pressGlow = 1.0;
                                        if (k.action && onKeyAction) {
                                            onKeyAction(k.action);
                                        }
                                    }}
                                >
                                    <meshStandardMaterial
                                        map={tex}
                                        roughness={k.variant === 'accent' ? 0.34 : 0.42}
                                        metalness={0.14}
                                        envMapIntensity={1.1}
                                    />
                                </mesh>
                            </group>
                        );
                    })}
                </group>
            </group>
        </>
    );
}
