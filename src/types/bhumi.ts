export type MarlaStandard = 272.25 | 225;

export type FolderId =
  | 'folderKhet'
  | 'folderPlot'
  | 'folderMakan'
  | 'folderSatDocs'
  | 'folderConverter';

export type KhetAction = 'measure' | 'bantwara' | 'cut_plots' | 'multi_corner';

export type LengthUnit = 'ft' | 'gaj' | 'karam' | 'm';

export type HouseQuality = 'standard' | 'medium' | 'luxury';

export type CameraPreset = '3d' | 'top' | 'front' | 'reset';

export interface AreaBreakdown {
  sqFt: number;
  sqGaj: number;
  sqMeter: number;
  acres: number; // Killa
  kanalsTotal: number;
  marlasTotal: number;
  // Decomposed Patwari format: X Killa, Y Kanal, Z Marla, W Sarsahi
  killaPart: number;
  kanalPart: number;
  marlaPart: number;
  sarsahiPart: number;
  puccaBigha: number;
  kachchaBigha: number;
  hectare: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface MultiCornerState {
  corners: number; // 3..8
  sides: number[]; // length = corners (in feet)
  diagonals: number[]; // length = corners - 3 (from vertex 0 to vertex 2, 3, ..., corners-2)
}

export interface KhetState {
  lengthFt: number;
  widthFt: number;
  action: KhetAction;
  roadFt: number;
  khalFt: number;
  plotGaj: number;
  shares: number; // For bantwara (2..10 brothers/heirs)
  multiCorner: MultiCornerState;
}

export interface PlotState {
  shape: 'rect' | 'rudi';
  unit: LengthUnit;
  length: number;
  width: number;
  // Irregular 4-side Rudi measurements
  north: number;
  south: number;
  east: number;
  west: number;
  diagonal: number; // optional exact diagonal (NW to SE)
  ratePerGaj: number;
  buyerType: 'female' | 'male' | 'joint';
  isUrban: boolean;
  wallHeightFt: number;
  wallThicknessIn: 4.5 | 9;
  showWall3D: boolean;
}

export interface MakanState {
  plotLengthFt: number;
  plotWidthFt: number;
  floors: number; // 1..4
  coveragePct: number; // 55..100
  quality: HouseQuality;
  frontSetbackFt: number;
  hasMumty: boolean;
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface SatMapState {
  points: LatLngPoint[];
  mapLayer: 'satellite' | 'street';
  center: LatLngPoint;
  zoom: number;
}

export interface SolutionSummary {
  headline: string;
  subline: string;
  speechText: string;
  area: AreaBreakdown;
  extraMetrics: Array<{ label: string; value: string; accent?: 'emerald' | 'sky' | 'amber' }>;
  shareReportText: string;
}

export interface SavedRecord {
  id: string;
  title: string;
  folder: FolderId;
  timestamp: string;
  headline: string;
  subline: string;
  sqFt: number;
  sqGaj: number;
  marlaStd: MarlaStandard;
}

export interface Stage3DConfig {
  folder: FolderId;
  khet: KhetState;
  plot: PlotState;
  makan: MakanState;
  multiCornerPoints: Point2D[];
  plotComputedFt: {
    lengthFt: number;
    widthFt: number;
    northFt: number;
    southFt: number;
    eastFt: number;
    westFt: number;
  };
  khetPlotGrid: {
    totalPlots: number;
    cols: number;
    rows: number;
    plotWidthFt: number;
    plotDepthFt: number;
  };
  hudTitle: string;
  hudDims: string;
}
