export enum PrinterStatus {
  IDLE = 'IDLE',
  HEATING = 'HEATING',
  PRINTING = 'PRINTING',
  COOLING = 'COOLING',
  PAUSED = 'PAUSED',
  FINISHED = 'FINISHED',
  ERROR_THERMAL = 'ERROR_THERMAL',
  ERROR_NO_FILAMENT = 'ERROR_NO_FILAMENT',
  ERROR_GENERIC = 'ERROR_GENERIC'
}

export enum FilamentType {
  PLA = 'PLA',
  PETG = 'PETG',
  ABS = 'ABS',
  TPU = 'TPU'
}

export enum ModelType {
  CUBE = 'Cubo de Calibración',
  SPHERE = 'Esfera Voronoi',
  BENCHY = 'Barco de Prueba'
}

export enum PrinterModel {
  ENDER = 'Ender-3 (Abierta)',
  BAMBU = 'Bambu Lab X1C (AMS)',
  ANYCUBIC = 'Anycubic Kobra (Falla)',
  FLASHFORGE = 'Flashforge AD5M (Cerrada)'
}

export interface FilamentSpool {
  id: string;
  type: FilamentType;
  color: string;
  remaining: number; // 0 to 100
}

export type MixType = 'ORANGE' | 'GREEN' | 'PURPLE' | null;

export interface PrinterState {
  status: PrinterStatus;
  activePrinter: PrinterModel;
  nozzleTemp: number;
  targetNozzleTemp: number;
  bedTemp: number;
  targetBedTemp: number;
  position: { x: number; y: number; z: number };
  progress: number; // 0 to 100
  layer: number;
  totalLayers: number;
  
  // AMS System (4 Slots)
  amsSlots: (FilamentSpool | null)[]; // Array of 4
  activeSlotIndex: number; // 0-3
  activeMix: MixType; // If set, overrides activeSlotIndex logic for color/consumption

  selectedModel: ModelType;
  useSupports: boolean;
  errorMessage: string | null;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
}

export interface TempDataPoint {
  time: string;
  nozzle: number;
  bed: number;
  targetNozzle: number;
  targetBed: number;
}
