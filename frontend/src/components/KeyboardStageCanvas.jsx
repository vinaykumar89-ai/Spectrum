import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import KeyboardAssembly from './KeyboardAssembly';
import { CHAPTERS } from '../data/keyboardLayout';

function smoothstep(edge0, edge1, x) {
    if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
}

function computeChapterOpacity(progress, thresholds, isFirst, isLast) {
    const [fadeIn, peak, fadeOut] = thresholds;
    if (isFirst && progress <= peak) return 1;
    if (isLast && progress >= peak) return 1;
    if (progress <= fadeIn || progress >= fadeOut) return 0;

    const plateauHalf = 0.035;
    if (Math.abs(progress - peak) <= plateauHalf) return 1;
    if (progress < peak) {
        return smoothstep(fadeIn, peak - plateauHalf, progress);
    }
    return 1 - smoothstep(peak + plateauHalf, fadeOut, progress);
}

function CameraController({
    targetProgress,
    currentProgress,
    overlayRefs,
    counterRef,
    progressBarRef,
    railBtnRefs,
}) {
    const { size } = useThree();
    const camPosVec = useRef(new THREE.Vector3());
    const lookVec = useRef(new THREE.Vector3());
    const lastCounter = useRef('');
    const lastActive = useRef(-1);
    const lastOpacities = useRef(CHAPTERS.map((_, i) => (i === 0 ? 1 : 0)));

    const { cameraPath, lookAtPath } = useMemo(() => {
        const camSpline = new THREE.CatmullRomCurve3(
            [
                // Chapter 01: Three-quarter studio hero angle
                new THREE.Vector3(3.6, 3.1, 6.1),
                new THREE.Vector3(1.8, 2.4, 5.2),
                // Chapter 02: Low macro tilt sweep across keycap rows
                new THREE.Vector3(-3.4, 1.32, 3.65),
                new THREE.Vector3(0.45, 1.15, 3.05),
                // Chapter 03: Side-angled exploded technical view
                new THREE.Vector3(4.35, 2.15, 4.1),
                new THREE.Vector3(2.9, 2.85, 4.6),
                // Chapter 04: Clean top-angled command view
                new THREE.Vector3(0.15, 5.05, 4.25),
                new THREE.Vector3(0.0, 5.25, 3.95),
            ],
            false,
            'catmullrom',
            0.45
        );

        const targetSpline = new THREE.CatmullRomCurve3(
            [
                new THREE.Vector3(0.0, -0.05, 0.0),
                new THREE.Vector3(-0.2, 0.05, 0.0),
                new THREE.Vector3(-0.35, 0.18, -0.15),
                new THREE.Vector3(0.35, 0.16, -0.1),
                new THREE.Vector3(0.0, 0.24, 0.0),
                new THREE.Vector3(0.0, 0.2, 0.0),
                new THREE.Vector3(0.0, 0.05, 0.15),
                new THREE.Vector3(0.0, 0.0, 0.15),
            ],
            false,
            'catmullrom',
            0.45
        );

        return { cameraPath: camSpline, lookAtPath: targetSpline };
    }, []);

    useFrame((state, delta) => {
        const dt = Math.min(delta, 0.05);
        const alpha = 1 - Math.exp(-8 * dt);
        currentProgress.current +=
            (targetProgress.current - currentProgress.current) * alpha;

        const t = THREE.MathUtils.clamp(currentProgress.current, 0, 1);

        cameraPath.getPointAt(t, camPosVec.current);
        lookAtPath.getPointAt(t, lookVec.current);

        state.camera.position.copy(camPosVec.current);
        state.camera.lookAt(lookVec.current);

        const desiredFov = size.width < 768 ? 54 : 40;
        if (state.camera.fov !== desiredFov) {
            state.camera.fov = desiredFov;
            state.camera.updateProjectionMatrix();
        }

        let activeIdx = 0;
        let maxOp = -1;

        for (let i = 0; i < CHAPTERS.length; i++) {
            const ch = CHAPTERS[i];
            const el = overlayRefs.current[i];
            const rawOp = computeChapterOpacity(
                t,
                ch.thresholds,
                i === 0,
                i === CHAPTERS.length - 1
            );
            const op = rawOp < 0.002 ? 0 : rawOp > 0.998 ? 1 : rawOp;

            if (op > maxOp) {
                maxOp = op;
                activeIdx = i;
            }

            if (el) {
                const isActive = op > 0.5;
                if (op === 0 && lastOpacities.current[i] === 0) {
                    continue;
                }
                lastOpacities.current[i] = op;
                const [, peak] = ch.thresholds;
                const dir = t < peak ? 1 : -1;
                const translateY = (1 - op) * 20 * dir;
                el.setAttribute('data-active', isActive ? 'true' : 'false');
                el.style.opacity = op.toFixed(3);
                el.style.visibility = op > 0.01 ? 'visible' : 'hidden';
                el.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0)`;
            }
        }

        if (counterRef.current) {
            const label = `${String(activeIdx + 1).padStart(2, '0')} / ${String(
                CHAPTERS.length
            ).padStart(2, '0')}`;
            if (lastCounter.current !== label) {
                counterRef.current.textContent = label;
                lastCounter.current = label;
            }
        }

        if (lastActive.current !== activeIdx && railBtnRefs.current) {
            lastActive.current = activeIdx;
            for (let i = 0; i < CHAPTERS.length; i++) {
                const btn = railBtnRefs.current[i];
                if (btn) {
                    btn.setAttribute('aria-current', i === activeIdx ? 'true' : 'false');
                }
            }
        }

        if (progressBarRef.current) {
            progressBarRef.current.style.transform = `scaleY(${t.toFixed(4)})`;
        }
    });

    return null;
}

function StudioLighting({ currentProgress }) {
    const rimSweepRef = useRef(null);

    useFrame((state) => {
        const elapsed = state.clock.getElapsedTime();
        const prog = THREE.MathUtils.clamp(currentProgress.current, 0, 1);
        if (rimSweepRef.current) {
            rimSweepRef.current.position.x =
                Math.sin(elapsed * 0.4 + prog * Math.PI * 2) * 5.2;
        }
    });

    return (
        <>
            <directionalLight
                position={[6, 8, 5]}
                intensity={2.2}
                color="#fff3e6"
                castShadow
                shadow-mapSize={[2048, 2048]}
                shadow-camera-near={1}
                shadow-camera-far={22}
                shadow-camera-left={-7}
                shadow-camera-right={7}
                shadow-camera-top={5}
                shadow-camera-bottom={-5}
                shadow-bias={-0.0004}
                shadow-normalBias={0.03}
            />
            <spotLight
                position={[-6, 5, -4]}
                angle={0.55}
                penumbra={0.85}
                intensity={3.6}
                color="#93c5fd"
            />
            <pointLight
                ref={rimSweepRef}
                position={[0, -0.55, 2.4]}
                intensity={1.35}
                color="#e0231c"
                distance={9}
            />
            <ambientLight intensity={0.28} color="#cbd5e1" />

            <Environment resolution={512}>
                <Lightformer
                    form="rect"
                    intensity={3.4}
                    color="#93c5fd"
                    position={[-7, 4, -5]}
                    rotation={[0, Math.PI / 3, 0]}
                    scale={[8, 6, 1]}
                />
                <Lightformer
                    form="rect"
                    intensity={3.0}
                    color="#ffe4cc"
                    position={[7, 3, 6]}
                    rotation={[0, -Math.PI / 3.5, 0]}
                    scale={[8, 6, 1]}
                />
                <Lightformer
                    form="rect"
                    intensity={2.2}
                    color="#f8fafc"
                    position={[0, 7, 0]}
                    rotation={[Math.PI / 2, 0, 0]}
                    scale={[12, 8, 1]}
                />
                <Lightformer
                    form="ring"
                    intensity={1.2}
                    color="#e0231c"
                    position={[0, -4, 0]}
                    rotation={[-Math.PI / 2, 0, 0]}
                    scale={10}
                />
            </Environment>
        </>
    );
}

export default function KeyboardStageCanvas({
    targetProgress,
    currentProgress,
    overlayRefs,
    counterRef,
    progressBarRef,
    railBtnRefs,
    triggerKeyPressRef,
    onKeyAction,
    onReady,
}) {
    const fontsReadyRef = useRef(false);
    const meshReadyRef = useRef(false);
    const pointerTargetRef = useRef({ x: 0, y: 0 });

    useEffect(() => {
        const handlePointerMove = (e) => {
            pointerTargetRef.current.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
            pointerTargetRef.current.y = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
        };
        window.addEventListener('pointermove', handlePointerMove, { passive: true });
        return () => window.removeEventListener('pointermove', handlePointerMove);
    }, []);

    useEffect(() => {
        Promise.resolve(document.fonts?.ready)
            .catch(() => {})
            .finally(() => {
                fontsReadyRef.current = true;
                if (meshReadyRef.current && onReady) onReady();
            });
    }, [onReady]);

    const handleAssemblyReady = useCallback(() => {
        meshReadyRef.current = true;
        if (fontsReadyRef.current && onReady) onReady();
    }, [onReady]);

    return (
        <Canvas
            dpr={[1, 2]}
            shadows
            camera={{ fov: 40, near: 0.18, far: 50 }}
            gl={{
                antialias: true,
                powerPreference: 'high-performance',
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1.15,
            }}
            style={{ touchAction: 'pan-y' }}
            className="h-full w-full"
        >
            <color attach="background" args={['#070809']} />
            <fog attach="fog" args={['#070809', 10, 26]} />

            <StudioLighting currentProgress={currentProgress} />

            <KeyboardAssembly
                currentProgress={currentProgress}
                pointerTargetRef={pointerTargetRef}
                triggerKeyPressRef={triggerKeyPressRef}
                onKeyAction={onKeyAction}
                onReady={handleAssemblyReady}
            />

            <ContactShadows
                resolution={512}
                scale={16}
                blur={2.4}
                opacity={0.45}
                far={6}
                frames={1}
                position={[0, -0.62, 0]}
            />

            <CameraController
                targetProgress={targetProgress}
                currentProgress={currentProgress}
                overlayRefs={overlayRefs}
                counterRef={counterRef}
                progressBarRef={progressBarRef}
                railBtnRefs={railBtnRefs}
            />
        </Canvas>
    );
}
