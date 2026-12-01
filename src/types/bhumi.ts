export type MarlaStandard = 272.25 | 225;

export type FolderId =
  | 'folderKhet'
  | 'folderPlot'
  | 'folderMakan'
  | 'folderSatDocs'
  | 'folderConverter';

export type KhetAction =
  | 'measure'
  | 'bantwara'
  | 'cut_plots'
  | 'chaturbhuj'
  | 'multi_corner';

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

export interface ChaturbhujState {
  mode: 'quad' | 'triangle';
  unit: BatwaraUnit;
  east: number; // पूर्व
  west: number; // पश्चिम
  north: number; // उत्तर
  south: number; // दक्षिण
  diagonal: number; // optional तिरछी नाप / कर्ण (NW <-> SE)
}

export interface MultiCornerState {
  corners: number; // 3..8
  sides: number[]; // length = corners (in feet)
  diagonals: number[]; // length = corners - 3 (from vertex 0 to vertex 2, 3, ..., corners-2)
}

export type BatwaraUnit = 'karam' | 'ft' | 'gaj';

export type BatwaraCutDirection = 'deduct_length' | 'deduct_width' | 'center_road';

export type BatwaraLayoutMode = 'front_parallel' | 'center_spine' | 'l_access';

export type BatwaraKhalPosition =
  | 'parallel_with_road'
  | 'width_edge'
  | 'length_edge'
  | 'opposite_edge';

export type BatwaraSplitMode = 'equal' | 'custom_ratio' | 'custom_km';

export interface CustomKanalMarla {
  kanal: number;
  marla: number;
}

export interface BatwaraChauhaddi {
  north: string;
  south: string;
  east: string;
  west: string;
}

export interface KhetState {
  lengthFt: number;
  widthFt: number;
  action: KhetAction;
  roadFt: number;
  khalFt: number;
  plotGaj: number;
  shares: number; // For bantwara (2..50 brothers/heirs)
  dimUnit?: BatwaraUnit;
  roadUnit?: BatwaraUnit;
  khalUnit?: BatwaraUnit;
  sideRoadEnabled?: boolean;
  sideRoadFt?: number;
  sideRoadUnit?: BatwaraUnit;
  batwaraCutDir?: BatwaraCutDirection;
  batwaraLayoutMode?: BatwaraLayoutMode;
  khalPosition?: BatwaraKhalPosition;
  batwaraSplitMode?: BatwaraSplitMode;
  customRatios?: number[];
  customKanalMarla?: CustomKanalMarla[];
  brotherNames?: string[];
  killaKhasraNo?: string;
  chauhaddi?: BatwaraChauhaddi;
  chaturbhuj?: ChaturbhujState;
  multiCorner: MultiCornerState;
}

export type VastuDirection =
  | 'north'
  | 'north_east'
  | 'east'
  | 'south_east'
  | 'south'
  | 'south_west'
  | 'west'
  | 'north_west';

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
  setbackGaliFt?: number; // optional front gali / setback deduction in feet
  sideSetbackFt?: number; // optional side setback deduction (each side) in feet
  roadWidthFt?: number; // adjacent road / gali width in feet (display + access planning)
  vastuDirection?: VastuDirection; // preferred plot facing / entrance direction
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
  rearSetbackFt?: number;
  sideSetbackFt?: number;
  galiDeductionFt?: number;
  hasMumty: boolean;
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export type SatMapLayer = 'google_hybrid' | 'esri_hd' | 'street';

export interface SatMapState {
  points: LatLngPoint[];
  mapLayer: SatMapLayer;
  center: LatLngPoint;
  zoom: number;
}

export interface BatwaraHandoffShare {
  name: string;
  numerator: number;
  denominator: number;
  percent: number;
}

/** One-tap payload used by the Map/Fard tools to seed the Khet 3D Batwara planner. */
export interface BatwaraHandoffPayload {
  source: string;
  areaSqFt: number;
  lengthFt?: number;
  widthFt?: number;
  shares: BatwaraHandoffShare[];
  killaKhasraNo?: string;
  note?: string;
  /** Exact measured boundary corners, when the handoff came from the satellite map. */
  points?: LatLngPoint[];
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
  killaKhasraNo?: string;
  reportText?: string;
  autoSaved?: boolean;
}

export interface Stage3DConfig {
  folder: FolderId;
  marlaStd: MarlaStandard;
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
  compassRotationDeg?: number;
}
