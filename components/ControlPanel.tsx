import React from 'react';
import { Play, Pause, Square, Box, ChevronDown, Disc, X, Palette, Printer } from 'lucide-react';
import { PrinterState, PrinterStatus, FilamentSpool, ModelType, MixType, PrinterModel } from '../types';
import { AreaChart, Area, ResponsiveContainer } from 'recharts';
import { MIX_RECIPES } from '../App';

interface ControlPanelProps {
  printerState: PrinterState;
  tempHistory: any[];
  inventory: FilamentSpool[];
  heldSpoolId: string | null;
  setTargetTemp: (type: 'bed' | 'nozzle', temp: number) => void;
  jog: (axis: 'x' | 'y' | 'z', dir: 1 | -1) => void;
  setModel: (model: ModelType) => void;
  setPrinter: (model: PrinterModel) => void;
  toggleSupports: () => void;
  startPrint: () => void;
  pausePrint: () => void;
  stopPrint: () => void;
  handleSpoolSelect: (id: string) => void;
  handleSlotClick: (index: number) => void;
  unloadSlot: (index: number) => void;
  handleMixSelect: (mix: MixType) => void;
}

const ControlPanel: React.FC<ControlPanelProps> = ({
  printerState,
  tempHistory,
  inventory,
  heldSpoolId,
  setTargetTemp,
  jog,
  setModel,
  setPrinter,
  toggleSupports,
  startPrint,
  pausePrint,
  stopPrint,
  handleSpoolSelect,
  handleSlotClick,
  unloadSlot,
  handleMixSelect
}) => {
  
  const getStatusColor = () => {
    if (printerState.status.includes('ERROR')) return 'bg-red-500 text-white animate-pulse';
    if (printerState.status === PrinterStatus.FINISHED) return 'bg-emerald-500 text-white';
    if (printerState.status === PrinterStatus.PRINTING) return 'bg-blue-500 text-white';
    return 'bg-slate-700 text-slate-300';
  };

  const getAvailableMixes = () => {
      const colorsPresent = new Set(printerState.amsSlots.filter(s => s !== null).map(s => s!.color));
      const available: MixType[] = [];
      
      Object.entries(MIX_RECIPES).forEach(([mixName, data]) => {
          if (data.ingredients.every(c => colorsPresent.has(c))) {
              available.push(mixName as MixType);
          }
      });
      return available;
  };

  const availableMixes = getAvailableMixes();

  return (
    <div className="flex flex-col gap-3 h-full overflow-y-auto pr-1">
      
      {/* Status & Progress */}
      <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
        <div className="flex justify-between items-center mb-2">
          <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${getStatusColor()}`}>
            {printerState.status.replace('ERROR_', 'ERR: ')}
          </span>
          <span className="text-xs text-slate-400">
            {printerState.progress.toFixed(0)}%
          </span>
        </div>
        <div className="w-full bg-slate-700 h-1.5 rounded-full overflow-hidden">
          <div 
            className={`h-full transition-all duration-300 ${printerState.status.includes('ERROR') ? 'bg-red-500' : 'bg-blue-500'}`} 
            style={{ width: `${printerState.progress}%` }}
          />
        </div>
      </div>

       {/* Printer Selection */}
       <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
          <h2 className="text-xs uppercase text-slate-400 font-bold tracking-wider mb-2 flex items-center gap-2">
            <Printer size={14} /> Impresora Activa
          </h2>
          <div className="relative">
             <select 
                value={printerState.activePrinter}
                onChange={(e) => setPrinter(e.target.value as PrinterModel)}
                disabled={printerState.status !== 'IDLE'}
                className="w-full bg-slate-900 border border-slate-600 text-xs text-white rounded p-1.5 appearance-none focus:border-cyan-500 outline-none cursor-pointer"
             >
                {Object.values(PrinterModel).map(m => <option key={m} value={m}>{m}</option>)}
             </select>
             <ChevronDown className="absolute right-2 top-2 text-slate-500 pointer-events-none" size={12} />
          </div>
       </div>

      {/* AMS System */}
      <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
         <h2 className="text-xs uppercase text-slate-400 font-bold tracking-wider mb-2 flex items-center gap-2">
           <Disc size={14} /> Sistema AMS (Multicolor)
         </h2>
         
         {/* AMS Slots */}
         <div className="grid grid-cols-4 gap-2 mb-3">
             {printerState.amsSlots.map((slot, index) => {
                 // Check if this slot contributes to active mix
                 let isContributingToMix = false;
                 if (printerState.activeMix && slot) {
                     const recipe = MIX_RECIPES[printerState.activeMix];
                     if (recipe.ingredients.includes(slot.color)) {
                         isContributingToMix = true;
                     }
                 }
                 
                 const isActive = (printerState.activeSlotIndex === index && !printerState.activeMix) || isContributingToMix;

                 return (
                 <div key={index} className="flex flex-col gap-1">
                     <div 
                        onClick={() => handleSlotClick(index)}
                        className={`
                            relative h-20 rounded border-2 flex flex-col items-center justify-center cursor-pointer transition-all
                            ${isActive ? 'border-cyan-400 bg-slate-700 ring-2 ring-cyan-500/20' : 'border-slate-600 bg-slate-900 hover:bg-slate-800'}
                            ${heldSpoolId && !slot ? 'animate-pulse border-emerald-500/50' : ''}
                        `}
                     >
                         <span className="absolute top-1 left-1 text-[8px] text-slate-500 font-mono">
                             {['A','B','C','D'][index]}
                         </span>
                         
                         {slot ? (
                             <>
                                <div className="w-8 h-8 rounded-full border border-white/20 shadow-sm" style={{ backgroundColor: slot.color }} />
                                <span className="text-[9px] mt-1 font-bold text-slate-300">{slot.type}</span>
                                <div className="w-8 h-1 bg-slate-800 mt-1 rounded-full overflow-hidden">
                                    <div className="h-full bg-white/50" style={{ width: `${slot.remaining}%` }} />
                                </div>
                                {printerState.status === 'IDLE' && (
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); unloadSlot(index); }}
                                        className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 hover:bg-red-600 z-10"
                                    >
                                        <X size={10} />
                                    </button>
                                )}
                             </>
                         ) : (
                             <span className="text-[9px] text-slate-600">Vacío</span>
                         )}
                     </div>
                 </div>
             )})}
         </div>

         {/* Mixing Controls */}
         {availableMixes.length > 0 && (
            <div className="mb-3 p-2 bg-slate-900 rounded border border-slate-700">
                <div className="text-[10px] text-slate-400 mb-2 flex items-center gap-1">
                    <Palette size={10} /> Mezclas Disponibles
                </div>
                <div className="flex flex-wrap gap-2">
                    {availableMixes.map(mix => (
                        <button
                            key={mix}
                            onClick={() => handleMixSelect(mix)}
                            className={`
                                flex-1 px-2 py-1.5 rounded text-[10px] font-bold uppercase tracking-wide transition-all border
                                ${printerState.activeMix === mix 
                                    ? 'border-white ring-1 ring-white shadow-lg scale-105' 
                                    : 'border-transparent opacity-80 hover:opacity-100 hover:scale-105'}
                            `}
                            style={{ 
                                backgroundColor: MIX_RECIPES[mix!].result,
                                color: mix === 'ORANGE' || mix === 'GREEN' ? '#000' : '#fff'
                            }}
                        >
                            {mix}
                        </button>
                    ))}
                </div>
            </div>
         )}

         {/* Inventory Grid */}
         <div className="bg-slate-900 p-2 rounded border border-slate-800">
            <div className="text-[10px] text-slate-400 mb-2">Inventario de Filamentos</div>
            <div className="grid grid-cols-5 gap-2">
                {inventory.map(spool => (
                    <button 
                        key={spool.id}
                        onClick={() => handleSpoolSelect(spool.id)}
                        className={`relative w-8 h-8 rounded-full border-2 transition-all hover:scale-110 ${heldSpoolId === spool.id ? 'ring-2 ring-emerald-400 border-white opacity-50' : 'border-slate-600'}`}
                        style={{ backgroundColor: spool.color }}
                        title={`${spool.type}`}
                    />
                ))}
            </div>
            {inventory.length === 0 && <p className="text-[9px] text-slate-600 text-center py-2">Sin stock</p>}
         </div>
      </div>

      {/* Model & Settings */}
      <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
        <h2 className="text-xs uppercase text-slate-400 font-bold tracking-wider mb-2 flex items-center gap-2">
            <Box size={14} /> Configuración
        </h2>
        
        <div className="space-y-2">
            <div>
                <label className="text-[10px] text-slate-400 block mb-1">Modelo 3D</label>
                <div className="relative">
                    <select 
                        value={printerState.selectedModel}
                        onChange={(e) => setModel(e.target.value as ModelType)}
                        disabled={printerState.status !== 'IDLE'}
                        className="w-full bg-slate-900 border border-slate-600 text-xs text-white rounded p-1.5 appearance-none focus:border-cyan-500 outline-none cursor-pointer"
                    >
                        {Object.values(ModelType).map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                    <ChevronDown className="absolute right-2 top-2 text-slate-500 pointer-events-none" size={12} />
                </div>
            </div>

            <div className="flex items-center justify-between bg-slate-900 p-2 rounded border border-slate-600">
                <span className="text-xs text-slate-300">Generar Soportes</span>
                <button 
                    onClick={toggleSupports}
                    disabled={printerState.status !== 'IDLE'}
                    className={`w-8 h-4 rounded-full relative transition-colors ${printerState.useSupports ? 'bg-cyan-600' : 'bg-slate-600'}`}
                >
                    <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-transform ${printerState.useSupports ? 'left-4.5 translate-x-1' : 'left-0.5'}`} />
                </button>
            </div>
        </div>
      </div>

      {/* Temperature */}
      <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
        <div className="grid grid-cols-2 gap-2 mb-2">
            <div className="bg-slate-900 p-2 rounded border border-slate-700 relative overflow-hidden">
                <div className="text-[10px] text-slate-400">Nozzle</div>
                <div className="text-lg font-mono text-red-400 leading-none mt-1">{printerState.nozzleTemp.toFixed(0)}°</div>
                <input 
                    type="range" min="0" max="280" 
                    value={printerState.targetNozzleTemp} 
                    onChange={(e) => setTargetTemp('nozzle', parseInt(e.target.value))}
                    className="w-full mt-2 h-1 accent-red-500 bg-slate-700 rounded cursor-pointer"
                />
            </div>
            <div className="bg-slate-900 p-2 rounded border border-slate-700 relative overflow-hidden">
                <div className="text-[10px] text-slate-400">Bed</div>
                <div className="text-lg font-mono text-blue-400 leading-none mt-1">{printerState.bedTemp.toFixed(0)}°</div>
                <input 
                    type="range" min="0" max="110" 
                    value={printerState.targetBedTemp} 
                    onChange={(e) => setTargetTemp('bed', parseInt(e.target.value))}
                    className="w-full mt-2 h-1 accent-blue-500 bg-slate-700 rounded cursor-pointer"
                />
            </div>
        </div>
        <div className="h-16 w-full opacity-50">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={tempHistory}>
                    <defs>
                        <linearGradient id="colorN" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.8}/>
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                        </linearGradient>
                    </defs>
                    <Area type="monotone" dataKey="nozzle" stroke="#ef4444" fill="url(#colorN)" strokeWidth={2} isAnimationActive={false} />
                </AreaChart>
            </ResponsiveContainer>
        </div>
      </div>

      {/* Main Actions */}
      <div className="mt-auto grid grid-cols-2 gap-2">
          {printerState.status === PrinterStatus.PRINTING ? (
                 <button onClick={pausePrint} className="bg-amber-600 hover:bg-amber-500 text-white py-3 rounded flex items-center justify-center gap-2 transition-all active:scale-95">
                    <Pause size={18} /> <span className="text-xs font-bold">PAUSAR</span>
                 </button>
            ) : (
                <button 
                    onClick={startPrint} 
                    disabled={printerState.status.includes('ERROR') || (printerState.status !== 'IDLE' && printerState.status !== 'PAUSED')}
                    className="bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-700 disabled:opacity-50 text-white py-3 rounded flex items-center justify-center gap-2 transition-all active:scale-95"
                >
                    <Play size={18} /> <span className="text-xs font-bold">IMPRIMIR</span>
                </button>
            )}
            
            <button 
                onClick={stopPrint}
                className="bg-slate-700 hover:bg-red-600/80 text-white py-3 rounded flex items-center justify-center gap-2 transition-all active:scale-95"
            >
                <Square size={18} /> <span className="text-xs font-bold">STOP</span>
            </button>
      </div>

    </div>
  );
};

export default ControlPanel;
