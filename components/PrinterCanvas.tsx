import React, { useRef, useState, useEffect, useMemo } from 'react';
import { Canvas, useFrame, ThreeElements } from '@react-three/fiber';
import { OrbitControls, Grid, Environment, CubicBezierLine } from '@react-three/drei';
import * as THREE from 'three';
import { PrinterState, ModelType, FilamentSpool, PrinterModel } from '../types';
import { MIX_RECIPES } from '../App';

// Fix for JSX Intrinsic Elements missing types
declare global {
  namespace JSX {
    interface IntrinsicElements extends ThreeElements {}
  }
}

interface PrinterCanvasProps {
  printerState: PrinterState;
}

// --- Helper Components ---

const Enclosure = ({ model }: { model: PrinterModel }) => {
  const isOpenFrame = model === PrinterModel.ENDER || model === PrinterModel.ANYCUBIC;
  const isFlashforge = model === PrinterModel.FLASHFORGE;

  if (isOpenFrame) {
      return (
          <group>
              {/* Vertical Aluminium Profiles */}
              <mesh position={[-14, 15, -12]}>
                <boxGeometry args={[1, 32, 1]} />
                <meshStandardMaterial color="#0f172a" metalness={0.8} />
              </mesh>
              <mesh position={[14, 15, -12]}>
                <boxGeometry args={[1, 32, 1]} />
                <meshStandardMaterial color="#0f172a" metalness={0.8} />
              </mesh>
              {/* Top Bar */}
              <mesh position={[0, 31, -12]}>
                <boxGeometry args={[30, 1, 1]} />
                <meshStandardMaterial color="#0f172a" metalness={0.8} />
              </mesh>
              {/* Base */}
              <mesh position={[0, -1, 0]}>
                <boxGeometry args={[28, 2, 28]} />
                <meshStandardMaterial color="#1e293b" />
              </mesh>
              {/* Screen sticking out */}
              <mesh position={[12, -1, 15]} rotation={[-0.5, 0, 0]}>
                  <boxGeometry args={[6, 4, 1]} />
                  <meshStandardMaterial color="#334155" />
              </mesh>
          </group>
      )
  }

  // Enclosed Printers (Bambu / Flashforge)
  const chassisColor = isFlashforge ? "#cbd5e1" : "#1e293b"; // White/Grey for AD5M, Dark for Bambu

  return (
    <group>
      {/* Frame / Chassis */}
      <mesh position={[0, 15, -15]} receiveShadow>
        <boxGeometry args={[32, 32, 2]} />
        <meshStandardMaterial color={chassisColor} roughness={0.5} />
      </mesh>
      <mesh position={[-16, 15, 0]}>
        <boxGeometry args={[2, 32, 32]} />
        <meshStandardMaterial color={chassisColor} roughness={0.5} />
      </mesh>
      <mesh position={[16, 15, 0]}>
        <boxGeometry args={[2, 32, 32]} />
        <meshStandardMaterial color={chassisColor} roughness={0.5} />
      </mesh>
      <mesh position={[0, 31, 0]}>
        <boxGeometry args={[34, 2, 32]} />
        <meshStandardMaterial color={isFlashforge ? "#94a3b8" : "#0f172a"} roughness={0.5} />
      </mesh>
      <mesh position={[0, -1, 0]}>
        <boxGeometry args={[34, 2, 32]} />
        <meshStandardMaterial color={isFlashforge ? "#94a3b8" : "#0f172a"} roughness={0.5} />
      </mesh>

      {/* Front Door (Glass) */}
      <mesh position={[0, 15, 16]}>
        <boxGeometry args={[30, 30, 0.5]} />
        <meshPhysicalMaterial 
            color={isFlashforge ? "#ffffff" : "#a5f3fc"}
            transmission={0.9} 
            opacity={0.3} 
            transparent 
            roughness={0} 
            thickness={0.5} 
        />
      </mesh>
    </group>
  );
};

const SpoolMesh = ({ color, remaining, active }: { color: string, remaining: number, active: boolean }) => {
    const meshRef = useRef<THREE.Group>(null);
    const [mounted, setMounted] = useState(false);
    
    useEffect(() => {
        setMounted(true);
    }, []);

    useFrame((state, delta) => {
        if (meshRef.current) {
            const targetScale = mounted ? 1 : 0;
            meshRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), delta * 8);
            
            if (active) {
               meshRef.current.rotation.x += delta * 0.2;
            }
        }
    });

    const filamentRadius = 1.6 + (1.2 * (remaining / 100));

    return (
        <group ref={meshRef} rotation={[0, 0, Math.PI/2]}>
             {/* Spool Flanges */}
            <mesh>
                <cylinderGeometry args={[3, 3, 1.5, 32]} />
                <meshStandardMaterial color="#0f172a" />
            </mesh>
            {/* Filament Volume */}
            <mesh>
                <cylinderGeometry args={[filamentRadius, filamentRadius, 1.4, 32]} />
                <meshStandardMaterial color={color} />
            </mesh>
             {/* Spool Label/Sticker */}
            <mesh position={[0, 1.51, 0]} rotation={[Math.PI/2, 0, 0]}>
                <circleGeometry args={[1.4, 32]} />
                <meshStandardMaterial color="#cbd5e1" />
            </mesh>
            {/* Active Indicator LED */}
            {active && (
                 <mesh position={[0, 0, 1.6]}>
                     <sphereGeometry args={[0.15, 16, 16]} />
                     <meshBasicMaterial color="#10b981" toneMapped={false} />
                     <pointLight intensity={0.5} distance={1} color="#10b981" />
                 </mesh>
            )}
        </group>
    );
};

const AMSUnit = ({ slots, activeSlotIndex, activeMix, showCase }: { slots: (FilamentSpool | null)[], activeSlotIndex: number, activeMix: string | null, showCase: boolean }) => {
    
    const isSlotActive = (index: number, slot: FilamentSpool | null) => {
        if (!slot) return false;
        if (activeMix) {
            const recipe = MIX_RECIPES[activeMix];
            return recipe && recipe.ingredients.includes(slot.color);
        }
        return index === activeSlotIndex;
    };

    return (
        <group position={[0, 34, -5]}>
            {/* AMS Base Box - Only show for Bambu */}
            {showCase && (
                <>
                    <mesh position={[0, 2, 0]}>
                        <boxGeometry args={[28, 4, 12]} />
                        <meshStandardMaterial color="#334155" roughness={0.3} />
                    </mesh>
                    {/* AMS Lid (Glass) */}
                    <mesh position={[0, 4.1, 0]} rotation={[-Math.PI/12, 0, 0]}>
                        <boxGeometry args={[27, 0.5, 11]} />
                        <meshPhysicalMaterial color="#ffffff" transmission={0.7} opacity={0.4} transparent />
                    </mesh>
                </>
            )}
            
            {/* Spools - if not showcase (Open printer), maybe move them? Keeping same pos for simplicity but removing box */}
            {slots.map((spool, i) => {
                const xPos = -9 + (i * 6); 
                return (
                    <group key={i} position={[xPos, 3, 0]}>
                        <mesh position={[0, -2, 0]} rotation={[0,0,Math.PI/2]}>
                             <cylinderGeometry args={[0.5, 0.5, 4, 16]} />
                             <meshStandardMaterial color="#1e293b" />
                         </mesh>

                        {spool && (
                            <SpoolMesh 
                                color={spool.color} 
                                remaining={spool.remaining} 
                                active={isSlotActive(i, spool)} 
                            />
                        )}
                    </group>
                )
            })}
        </group>
    )
}

const PrintHeadGeometry = ({ color }: { color?: string }) => (
  <group>
    <mesh position={[0, 1.5, 0]}>
       <boxGeometry args={[3.5, 3, 3.5]} />
       <meshStandardMaterial color="#1e293b" />
    </mesh>
    <mesh position={[0, 1.5, 1.8]}>
       <boxGeometry args={[2.5, 2.5, 0.5]} />
       <meshStandardMaterial color="#0f172a" />
    </mesh>
    <mesh position={[0, 1.5, 2.1]}>
       <circleGeometry args={[1, 32]} />
       <meshStandardMaterial color="#334155" />
    </mesh>
    <mesh position={[0, -0.5, 0]} rotation={[Math.PI, 0, 0]}>
       <coneGeometry args={[0.2, 1, 16]} />
       <meshStandardMaterial color="#eab308" metalness={0.8} />
    </mesh>
    {color && (
      <mesh position={[0, 3.5, 0]}>
         <cylinderGeometry args={[0.1, 0.1, 1]} />
         <meshBasicMaterial color={color} />
      </mesh>
    )}
  </group>
);

const MotionSystem = ({ position, color }: { position: { x: number; y: number; z: number }, color?: string }) => {
  const gantryRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  
  useFrame((state, delta) => {
    if (gantryRef.current) {
        gantryRef.current.position.z = THREE.MathUtils.damp(gantryRef.current.position.z, position.y, 12, delta);
        gantryRef.current.position.y = THREE.MathUtils.damp(gantryRef.current.position.y, position.z, 12, delta);
    }
    
    if (headRef.current) {
        headRef.current.position.x = THREE.MathUtils.damp(headRef.current.position.x, position.x, 15, delta);
    }
  });

  return (
      <group>
        <group ref={gantryRef}>
             <mesh position={[0, 2, 0]}>
                 <boxGeometry args={[30, 0.8, 0.8]} />
                 <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.4} />
             </mesh>
             
             <mesh position={[-14, 2, 0]}>
                 <boxGeometry args={[2, 1.5, 4]} />
                 <meshStandardMaterial color="#1e293b" />
             </mesh>
             <mesh position={[14, 2, 0]}>
                 <boxGeometry args={[2, 1.5, 4]} />
                 <meshStandardMaterial color="#1e293b" />
             </mesh>

             <group ref={headRef}>
                 <PrintHeadGeometry color={color} />
             </group>
        </group>
      </group>
  );
};

const FilamentGuideTube = ({ targetPosition, slotIndex, color }: { targetPosition: {x:number, y:number, z:number}, slotIndex: number, color: string }) => {
    const headVisualPos = useRef(new THREE.Vector3(0, 0, 0));
    const [curvePath, setCurvePath] = useState<THREE.Vector3[]>([]);
    
    useFrame((state, delta) => {
        headVisualPos.current.x = THREE.MathUtils.damp(headVisualPos.current.x, targetPosition.x, 15, delta);
        headVisualPos.current.y = THREE.MathUtils.damp(headVisualPos.current.y, targetPosition.z, 12, delta);
        headVisualPos.current.z = THREE.MathUtils.damp(headVisualPos.current.z, targetPosition.y, 12, delta);

        const slotX = -9 + (slotIndex * 6);
        const start = new THREE.Vector3(slotX, 35, -5);
        
        const end = new THREE.Vector3(
            headVisualPos.current.x, 
            headVisualPos.current.y + 5, 
            headVisualPos.current.z
        );

        // Control Points
        const c1 = new THREE.Vector3(start.x, start.y + 10, start.z + 5); 
        const c2 = new THREE.Vector3(end.x, end.y + 15, end.z); 

        setCurvePath([start, c1, c2, end]);
    });

    if (curvePath.length < 4) return null;

    return (
        <CubicBezierLine 
            start={curvePath[0]}
            end={curvePath[3]}
            midA={curvePath[1]}
            midB={curvePath[2]}
            color={color}
            lineWidth={3}
            dashed={false}
        />
    );
}

const PrintedModel = ({ progress, modelType, useSupports, color }: { progress: number, modelType: ModelType, useSupports: boolean, color: string }) => {
    if (progress <= 0) return null;
    
    const scale = progress / 100;
    
    let Geometry = <boxGeometry args={[5, 5, 5]} />;
    let height = 5;

    if (modelType === ModelType.SPHERE) {
        Geometry = <sphereGeometry args={[3, 32, 32]} />;
        height = 6;
    } else if (modelType === ModelType.BENCHY) {
        height = 8;
    }

    return (
        <group>
            {modelType === ModelType.BENCHY ? (
                <group position={[0, (height * scale) / 2, 0]} scale={[scale, scale, scale]}>
                    <mesh position={[0, 0, 0]}>
                         <boxGeometry args={[3, 2, 6]} />
                         <meshStandardMaterial color={color} />
                    </mesh>
                    <mesh position={[0, 2, -1]}>
                         <boxGeometry args={[2, 2, 2]} />
                         <meshStandardMaterial color={color} />
                    </mesh>
                </group>
            ) : (
                <mesh position={[0, (height * scale) / 2, 0]} scale={[scale, scale, scale]} castShadow>
                    {Geometry}
                    <meshStandardMaterial color={color} />
                </mesh>
            )}

            {useSupports && (
                <group scale={[1, scale, 1]}>
                    {[ [3,3], [-3,3], [3,-3], [-3,-3] ].map((pos, i) => (
                        <mesh key={i} position={[pos[0], height/2, pos[1]]}>
                            <cylinderGeometry args={[0.2, 0.2, height, 8]} />
                            <meshStandardMaterial color={color} opacity={0.3} transparent />
                        </mesh>
                    ))}
                </group>
            )}
        </group>
    );
};

const PrinterCanvas: React.FC<PrinterCanvasProps> = ({ printerState }) => {
  // Determine actual output color
  let outputColor = '#334155';
  let activeSlots: number[] = [];
  
  if (printerState.activeMix) {
      outputColor = MIX_RECIPES[printerState.activeMix].result;
      const recipe = MIX_RECIPES[printerState.activeMix];
      printerState.amsSlots.forEach((slot, index) => {
          if (slot && recipe.ingredients.includes(slot.color)) {
              activeSlots.push(index);
          }
      });
  } else {
      const activeSpool = printerState.amsSlots[printerState.activeSlotIndex];
      if (activeSpool) {
          outputColor = activeSpool.color;
          activeSlots.push(printerState.activeSlotIndex);
      }
  }

  const hasFilament = activeSlots.length > 0;
  const isBambu = printerState.activePrinter === PrinterModel.BAMBU;

  return (
    <div className="w-full h-full bg-slate-950 relative overflow-hidden cursor-none">
      {/* HUD */}
      <div className="absolute top-4 left-4 z-10 space-y-1 pointer-events-none">
        <div className="bg-slate-900/80 p-2 rounded text-xs font-mono text-cyan-400 backdrop-blur-sm border border-slate-700">
            <div className="text-white font-bold mb-1">{printerState.activePrinter}</div>
            <div>POS X: {printerState.position.x.toFixed(1)}</div>
            <div>POS Y: {printerState.position.y.toFixed(1)}</div>
            <div>POS Z: {printerState.position.z.toFixed(1)}</div>
            <div className="text-emerald-400 mt-1">
                {printerState.activeMix 
                    ? `MODE: MIX (${printerState.activeMix})` 
                    : `AMS SLOT: ${['A','B','C','D'][printerState.activeSlotIndex]}`
                }
            </div>
        </div>
      </div>

      <Canvas shadows camera={{ position: [40, 45, 45], fov: 40 }}>
        <fog attach="fog" args={['#020617', 40, 120]} />
        <ambientLight intensity={0.4} />
        <pointLight position={[10, 25, 10]} intensity={0.8} color="#ffffff" castShadow />
        <pointLight position={[0, 20, 0]} intensity={0.5} color="#06b6d4" distance={20} />
        
        <Environment preset="night" />

        <group position={[0, -10, 0]}>
            <Enclosure model={printerState.activePrinter} />
            
            {/* Logic: Even open printers in this sim have spools, but we only show the 'case' for Bambu */}
            <AMSUnit 
                slots={printerState.amsSlots} 
                activeSlotIndex={printerState.activeSlotIndex} 
                activeMix={printerState.activeMix}
                showCase={isBambu}
            />

            {/* Build Plate */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]} receiveShadow>
                <boxGeometry args={[26, 26, 0.5]} />
                <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.2} />
            </mesh>
            <Grid position={[0, 0.5, 0]} args={[26, 26]} cellColor="#1e293b" sectionColor="#0ea5e9" fadeDistance={40} />

            <MotionSystem position={printerState.position} color={hasFilament ? outputColor : undefined} />
            
            {/* Render multiple tubes if mixing */}
            {activeSlots.map(slotIndex => {
                const spool = printerState.amsSlots[slotIndex];
                if (!spool) return null;
                return (
                    <FilamentGuideTube 
                        key={slotIndex}
                        targetPosition={printerState.position} 
                        slotIndex={slotIndex}
                        color={spool.color}
                    />
                );
            })}
            
            <PrintedModel 
                progress={printerState.progress} 
                modelType={printerState.selectedModel}
                useSupports={printerState.useSupports}
                color={outputColor}
            />
        </group>

        <OrbitControls minPolarAngle={0} maxPolarAngle={Math.PI / 2} maxDistance={80} minDistance={20} />
      </Canvas>
    </div>
  );
};

export default PrinterCanvas;
