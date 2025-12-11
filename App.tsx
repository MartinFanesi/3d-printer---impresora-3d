import React, { useState, useEffect, useRef } from 'react';
import PrinterCanvas from './components/PrinterCanvas';
import ControlPanel from './components/ControlPanel';
import Assistant from './components/Assistant';
import { PrinterState, PrinterStatus, FilamentType, TempDataPoint, FilamentSpool, ModelType, MixType, PrinterModel } from './types';
import { Settings, Info, AlertTriangle } from 'lucide-react';

const INITIAL_STATE: PrinterState = {
  status: PrinterStatus.IDLE,
  activePrinter: PrinterModel.BAMBU,
  nozzleTemp: 24,
  targetNozzleTemp: 0,
  bedTemp: 24,
  targetBedTemp: 0,
  position: { x: 0, y: 0, z: 2 },
  progress: 0,
  layer: 0,
  totalLayers: 0,
  amsSlots: [null, null, null, null], // 4 Empty slots
  activeSlotIndex: 0,
  activeMix: null,
  selectedModel: ModelType.CUBE,
  useSupports: false,
  errorMessage: null
};

// Available Inventory
const INITIAL_INVENTORY: FilamentSpool[] = [
  { id: '1', type: FilamentType.PLA, color: '#ef4444', remaining: 100 }, // Red PLA
  { id: '2', type: FilamentType.PLA, color: '#3b82f6', remaining: 40 },  // Blue PLA
  { id: '3', type: FilamentType.PETG, color: '#10b981', remaining: 100 }, // Green PETG
  { id: '4', type: FilamentType.ABS, color: '#fbbf24', remaining: 100 },  // Yellow ABS
  { id: '5', type: FilamentType.PLA, color: '#ffffff', remaining: 5 },    // White PLA (Low)
  { id: '6', type: FilamentType.TPU, color: '#a855f7', remaining: 100 },  // Purple TPU
  { id: '7', type: FilamentType.PLA, color: '#f97316', remaining: 80 },   // Orange PLA
];

// Optimal Temps for Error Checking
const OPTIMAL_TEMPS: Record<FilamentType, { minN: number, maxN: number }> = {
  [FilamentType.PLA]: { minN: 185, maxN: 225 },
  [FilamentType.PETG]: { minN: 225, maxN: 255 },
  [FilamentType.ABS]: { minN: 230, maxN: 260 },
  [FilamentType.TPU]: { minN: 210, maxN: 235 },
};

// Color Definitions for Mixing
const COLORS = {
    RED: '#ef4444',
    BLUE: '#3b82f6',
    YELLOW: '#fbbf24'
};

export const MIX_RECIPES: Record<string, { result: string, ingredients: string[] }> = {
    'ORANGE': { result: '#f97316', ingredients: [COLORS.RED, COLORS.YELLOW] },
    'GREEN': { result: '#10b981', ingredients: [COLORS.BLUE, COLORS.YELLOW] },
    'PURPLE': { result: '#a855f7', ingredients: [COLORS.RED, COLORS.BLUE] }
};

const HEATING_RATE = 2.0;
const COOLING_RATE = 0.8;
const PRINT_SPEED = 0.4;

const App: React.FC = () => {
  const [printerState, setPrinterState] = useState<PrinterState>(INITIAL_STATE);
  const [tempHistory, setTempHistory] = useState<TempDataPoint[]>([]);
  const [showAssistant, setShowAssistant] = useState(true);
  
  // Inventory State
  const [inventory, setInventory] = useState<FilamentSpool[]>(INITIAL_INVENTORY);
  const [heldSpoolId, setHeldSpoolId] = useState<string | null>(null);

  // Mouse Hand State
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [isClicking, setIsClicking] = useState(false);

  const requestRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const printerStateRef = useRef(printerState);

  // Keep ref updated
  useEffect(() => {
    printerStateRef.current = printerState;
  }, [printerState]);

  // Mouse Tracking
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    const handleMouseDown = () => setIsClicking(true);
    const handleMouseUp = () => setIsClicking(false);

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const animate = (time: number) => {
    if (lastTimeRef.current === 0) lastTimeRef.current = time;
    const deltaTime = time - lastTimeRef.current;
    
    // Helper function for physics
    const updateTemp = (current: number, target: number) => {
      if (current < target) return Math.min(current + (Math.random() * HEATING_RATE), target);
      if (current > target) return Math.max(current - (Math.random() * COOLING_RATE), target);
      return current + (Math.random() - 0.5) * 0.2;
    };

    setPrinterState(prev => {
      const newState = { ...prev };

      newState.nozzleTemp = updateTemp(prev.nozzleTemp, prev.targetNozzleTemp);
      newState.bedTemp = updateTemp(prev.bedTemp, prev.targetBedTemp);

      // Determine active filament logic (Single or Mixed)
      let activeSpools: { spool: FilamentSpool, index: number }[] = [];

      if (prev.activeMix) {
          const recipe = MIX_RECIPES[prev.activeMix];
          recipe.ingredients.forEach(color => {
              const idx = prev.amsSlots.findIndex(s => s?.color === color);
              if (idx !== -1 && prev.amsSlots[idx]) {
                  activeSpools.push({ spool: prev.amsSlots[idx]!, index: idx });
              }
          });
      } else {
          const s = prev.amsSlots[prev.activeSlotIndex];
          if (s) activeSpools.push({ spool: s, index: prev.activeSlotIndex });
      }

      // 2. Error Checks
      if (newState.status === PrinterStatus.PRINTING || newState.status === PrinterStatus.HEATING) {
          
          // -- ANYCUBIC SPECIAL LOGIC: High failure rate --
          if (newState.activePrinter === PrinterModel.ANYCUBIC && newState.status === PrinterStatus.PRINTING) {
               // 1% chance per frame is too high, let's roughly calc based on progress chunks
               // Fail randomly between 20% and 80%
               if (newState.progress > 20 && Math.random() < 0.002) {
                    newState.status = PrinterStatus.ERROR_GENERIC;
                    newState.errorMessage = "Error Anycubic: Atasco en extrusor (Típico).";
                    newState.targetNozzleTemp = 0;
                    newState.targetBedTemp = 0;
               }
          }

          if (activeSpools.length === 0) {
              newState.status = PrinterStatus.ERROR_NO_FILAMENT;
              newState.errorMessage = prev.activeMix 
                  ? "Error: Faltan colores para la mezcla." 
                  : `Error: Ranura AMS ${prev.activeSlotIndex + 1} vacía.`;
              newState.targetNozzleTemp = 0;
              newState.targetBedTemp = 0;
          }
          else if (activeSpools.some(s => s.spool.remaining <= 0)) {
              newState.status = PrinterStatus.ERROR_NO_FILAMENT;
              newState.errorMessage = "Error: Uno de los filamentos se ha agotado.";
              newState.targetNozzleTemp = 0;
              newState.targetBedTemp = 0;
          }
          else if (newState.status === PrinterStatus.PRINTING && newState.progress > 5 && activeSpools[0]) {
              const optimal = OPTIMAL_TEMPS[activeSpools[0].spool.type];
              if (newState.nozzleTemp < optimal.minN - 10) {
                  if (Math.random() < 0.01) {
                      newState.status = PrinterStatus.ERROR_THERMAL;
                      newState.errorMessage = `Error Térmico: Muy frío para ${activeSpools[0].spool.type}.`;
                      newState.targetNozzleTemp = 0;
                      newState.targetBedTemp = 0;
                  }
              }
          }
      }

      // 3. Status Transition
      if (prev.status === PrinterStatus.HEATING) {
        const nozzleReady = Math.abs(newState.nozzleTemp - newState.targetNozzleTemp) < 2;
        const bedReady = Math.abs(newState.bedTemp - newState.targetBedTemp) < 2;
        
        if (nozzleReady && bedReady) {
          newState.status = PrinterStatus.PRINTING;
        }
      }

      // 4. Printing Logic
      if (newState.status === PrinterStatus.PRINTING) {
        newState.progress = Math.min(prev.progress + (PRINT_SPEED * 0.1), 100);
        newState.layer = Math.floor((newState.progress / 100) * prev.totalLayers);
        
        // Consume filament
        if (activeSpools.length > 0) {
            const newSlots = [...newState.amsSlots];
            const consumptionRate = 0.05 / activeSpools.length;
            
            activeSpools.forEach(({ index }) => {
                if (newSlots[index]) {
                    newSlots[index] = {
                        ...newSlots[index]!,
                        remaining: Math.max(0, newSlots[index]!.remaining - consumptionRate)
                    };
                }
            });
            newState.amsSlots = newSlots;
        }

        const t = time * 0.005;
        newState.position = {
            x: Math.sin(t) * 8, 
            y: Math.cos(t * 1.3) * 8,
            z: 2 + (newState.progress / 100) * 10 
        };

        if (newState.progress >= 100) {
            newState.status = PrinterStatus.FINISHED;
            newState.targetNozzleTemp = 0;
            newState.targetBedTemp = 0;
            newState.position = { x: 0, y: 0, z: 15 };
        }
      }

      return newState;
    });

    if (Math.floor(time / 1000) > Math.floor(lastTimeRef.current / 1000)) {
        setTempHistory(prev => {
            const currentObj = printerStateRef.current;
            const newPoint = {
                time: new Date().toLocaleTimeString(),
                nozzle: Math.floor(currentObj.nozzleTemp),
                bed: Math.floor(currentObj.bedTemp),
                targetNozzle: currentObj.targetNozzleTemp,
                targetBed: currentObj.targetBedTemp
            };
            const h = [...prev, newPoint];
            if (h.length > 30) h.shift();
            return h;
        });
    }

    lastTimeRef.current = time;
    requestRef.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    requestRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(requestRef.current!);
  }, []);

  // --- Actions ---

  const setTargetTemp = (type: 'bed' | 'nozzle', temp: number) => {
    setPrinterState(prev => ({
      ...prev,
      [type === 'bed' ? 'targetBedTemp' : 'targetNozzleTemp']: temp
    }));
  };

  const jog = (axis: 'x' | 'y' | 'z', dir: 1 | -1) => {
    if (printerState.status !== PrinterStatus.IDLE) return;
    setPrinterState(prev => {
        const newPos = { ...prev.position };
        newPos[axis] = Math.max(-10, Math.min(10, newPos[axis] + dir));
        if (axis === 'z') newPos.z = Math.max(0, Math.min(25, newPos.z + dir));
        return { ...prev, position: newPos };
    });
  };

  const setModel = (model: ModelType) => {
      setPrinterState(prev => ({ ...prev, selectedModel: model }));
  };
  
  const setPrinter = (model: PrinterModel) => {
      // Reset state when switching printers
      setPrinterState(prev => ({ 
          ...INITIAL_STATE, 
          amsSlots: prev.amsSlots, // Keep inventory
          activePrinter: model,
          // Flashforge/Bambu have closed loop, simpler ones don't? (Just keeping it simple)
      }));
  };

  const toggleSupports = () => {
      setPrinterState(prev => ({ ...prev, useSupports: !prev.useSupports }));
  };

  // --- AMS / Inventory Logic ---

  const handleSpoolSelect = (spoolId: string) => {
    if (heldSpoolId === spoolId) setHeldSpoolId(null);
    else setHeldSpoolId(spoolId);
  };

  const handleSlotClick = (slotIndex: number) => {
      const currentSlotContent = printerState.amsSlots[slotIndex];

      if (heldSpoolId && !currentSlotContent) {
          const spool = inventory.find(s => s.id === heldSpoolId);
          if (spool) {
            setPrinterState(prev => {
                const newSlots = [...prev.amsSlots];
                newSlots[slotIndex] = spool;
                return { ...prev, amsSlots: newSlots };
            });
            setInventory(prev => prev.filter(s => s.id !== heldSpoolId));
            setHeldSpoolId(null);
          }
      }
      else if (!heldSpoolId && currentSlotContent) {
          if (printerState.activeMix) {
              setPrinterState(prev => ({ ...prev, activeMix: null, activeSlotIndex: slotIndex }));
          } else {
             setPrinterState(prev => ({ ...prev, activeSlotIndex: slotIndex }));
          }
      }
  };

  const handleMixSelect = (mix: MixType) => {
      setPrinterState(prev => ({ ...prev, activeMix: mix }));
  };

  const unloadSlot = (slotIndex: number) => {
      const spool = printerState.amsSlots[slotIndex];
      if (!spool || printerState.status !== PrinterStatus.IDLE) return;

      setInventory(prev => [...prev, spool]);
      setPrinterState(prev => {
          const newSlots = [...prev.amsSlots];
          newSlots[slotIndex] = null;
          return { ...prev, amsSlots: newSlots };
      });
  };

  const startPrint = () => {
    setPrinterState(prev => ({
        ...prev,
        status: PrinterStatus.HEATING,
        errorMessage: null,
        progress: 0,
        layer: 0,
        totalLayers: 150
    }));
  };

  const stopPrint = () => {
    setPrinterState(prev => ({
        ...prev,
        status: PrinterStatus.IDLE,
        progress: 0,
        targetNozzleTemp: 0,
        targetBedTemp: 0,
        errorMessage: null
    }));
  };

  const heldSpool = heldSpoolId ? inventory.find(s => s.id === heldSpoolId) : null;

  return (
    <div className="flex flex-col h-screen bg-printer-bg text-white overflow-hidden cursor-none">
      
      {/* Custom Virtual Hand Cursor */}
      <div 
        className="fixed z-50 pointer-events-none transition-transform duration-75 flex items-center justify-center"
        style={{ 
            left: mousePos.x, 
            top: mousePos.y, 
            transform: `translate(-50%, -50%) scale(${isClicking ? 0.9 : 1})`
        }}
      >
         <div className="relative">
            <div className="text-4xl drop-shadow-lg filter">
                {heldSpool ? '✊' : '✋'}
            </div>
            {heldSpool && (
                <div 
                    className="absolute top-4 left-1 w-6 h-6 rounded-full border-2 border-white shadow-lg animate-bounce"
                    style={{ backgroundColor: heldSpool.color }}
                />
            )}
         </div>
      </div>

      {/* Header */}
      <header className="h-16 border-b border-slate-700 bg-slate-900 flex items-center justify-between px-6 shrink-0 z-20 relative cursor-auto">
        <div className="flex items-center gap-2">
            <div className="bg-gradient-to-tr from-cyan-500 to-blue-600 p-2 rounded-lg">
                <Settings className="text-white" size={24} />
            </div>
            <div>
                <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500">
                    Simulador 3D Pro
                </h1>
                <p className="text-xs text-slate-400">AMS Multicolor System - {printerState.activePrinter}</p>
            </div>
        </div>
        
        {printerState.errorMessage && (
            <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-2 bg-red-500/10 border border-red-500 text-red-400 px-4 py-2 rounded-lg animate-pulse">
                <AlertTriangle size={18} />
                <span className="text-sm font-bold">{printerState.errorMessage}</span>
            </div>
        )}

        <div className="flex items-center gap-4">
             <button 
                onClick={() => setShowAssistant(!showAssistant)}
                className={`p-2 rounded-full transition-colors cursor-none ${showAssistant ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-400'}`}
             >
                <Info size={20} />
             </button>
        </div>
      </header>

      {/* Main Grid */}
      <main className="flex-1 grid grid-cols-12 gap-0 overflow-hidden relative">
        <div className={`relative ${showAssistant ? 'col-span-12 lg:col-span-8 xl:col-span-9' : 'col-span-12'} bg-slate-950 transition-all duration-300 h-full flex flex-col`}>
            <div className="flex-1 relative">
                <PrinterCanvas printerState={printerState} />
            </div>
        </div>

        {showAssistant && (
            <div className="col-span-12 lg:col-span-4 xl:col-span-3 bg-slate-900 border-l border-slate-700 flex flex-col h-full z-10 shadow-xl cursor-none">
                <div className="h-3/5 border-b border-slate-700 p-2 overflow-hidden">
                     <ControlPanel 
                        printerState={printerState}
                        tempHistory={tempHistory}
                        inventory={inventory}
                        heldSpoolId={heldSpoolId}
                        setTargetTemp={setTargetTemp}
                        jog={jog}
                        setModel={setModel}
                        setPrinter={setPrinter}
                        toggleSupports={toggleSupports}
                        startPrint={startPrint}
                        pausePrint={() => setPrinterState(prev => ({...prev, status: prev.status === PrinterStatus.PAUSED ? PrinterStatus.PRINTING : PrinterStatus.PAUSED}))}
                        stopPrint={stopPrint}
                        handleSpoolSelect={handleSpoolSelect}
                        handleSlotClick={handleSlotClick}
                        unloadSlot={unloadSlot}
                        handleMixSelect={handleMixSelect}
                     />
                </div>
                <div className="h-2/5 overflow-hidden">
                    <Assistant />
                </div>
            </div>
        )}
      </main>
    </div>
  );
};

export default App;
