import * as THREE from 'three';

import {
  addPartMesh,
  BodyStation,
  CanopyStation,
  CarPartMaterials,
  createAirfoilGeo,
  createAutomotiveBodyGeo,
  createCamberedSplitterGeo,
  createSculptedGlassCanopyGeo,
  createSculptedTireGeo,
  createSharedAutomotiveKit,
  mergeStaticGroupByMaterial,
  WheelWellSpec,
} from './carParts3D';
import { CarModelId, ChassisTrimStyleId, WheelStyleId } from './types';

export interface CarBuildMaterials {
  paintMat: THREE.Material;
  stripeMat: THREE.Material;
  carbonMat: THREE.Material;
  glassMat: THREE.Material;
  alloyMat: THREE.Material;
  darkAlloyMat: THREE.Material;
  tireMat: THREE.Material;
  headlightMat: THREE.Material;
  brakeLightMat: THREE.Material;
  grilleMat?: THREE.Material;
  rotorMat?: THREE.Material;
  chromeMat?: THREE.Material;
}

export interface ProceduralWheelUnit {
  steerPivot: THREE.Group;
  spinPivot: THREE.Group;
  radius: number;
  isFront: boolean;
}

export interface CarAnchorProfile {
  noseZ: number;
  tailZ: number;
  sillY: number;
  widthScale: number;
  skirtX: number;
  skirtZScale: number;
  midZ: number;
  frontWheelX: number;
  frontWheelZ: number;
  frontWheelY: number;
  frontWheelR: number;
  rearWheelZ: number;
  rearWheelY: number;
  rearWheelR: number;
  archX: number;
  openWheel?: boolean;
  hasRoof: boolean;
  roofY: number;
  roofZ: number;
  hasHood: boolean;
  hoodY: number;
  hoodZ: number;
  hoodPitch?: number;
  deckY: number;
  wingZ: number;
  wingSpanScale: number;
  wingHeightScale: number;
  hasBuiltInWing?: boolean;
}

export const CAR_ANCHOR_PROFILES: Record<CarModelId, CarAnchorProfile> = {
  octane: {
    noseZ: 2.08, tailZ: -2.06, sillY: 0.24, widthScale: 0.94, skirtX: 0.94, skirtZScale: 0.94, midZ: 0.0,
    frontWheelX: 0.98, frontWheelZ: 1.32, frontWheelY: 0.44, frontWheelR: 0.44,
    rearWheelZ: -1.32, rearWheelY: 0.48, rearWheelR: 0.48, archX: 0.99,
    hasRoof: true, roofY: 1.35, roofZ: -0.22, hasHood: true, hoodY: 0.74, hoodZ: 1.46, hoodPitch: -0.1,
    deckY: 0.92, wingZ: -2.04, wingSpanScale: 0.94, wingHeightScale: 1.05, hasBuiltInWing: true,
  },
  dominus: {
    noseZ: 2.38, tailZ: -2.28, sillY: 0.20, widthScale: 1.0, skirtX: 1.01, skirtZScale: 1.08, midZ: 0.04,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.02,
    hasRoof: true, roofY: 1.14, roofZ: -0.38, hasHood: true, hoodY: 0.69, hoodZ: 1.54, hoodPitch: -0.06,
    deckY: 0.78, wingZ: -2.24, wingSpanScale: 1.02, wingHeightScale: 0.96,
  },
  fennec: {
    noseZ: 2.12, tailZ: -2.06, sillY: 0.22, widthScale: 0.99, skirtX: 0.99, skirtZScale: 0.96, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.04,
    hasRoof: true, roofY: 1.40, roofZ: -0.58, hasHood: true, hoodY: 0.78, hoodZ: 1.48, hoodPitch: -0.1,
    deckY: 1.36, wingZ: -2.04, wingSpanScale: 0.94, wingHeightScale: 0.46,
  },
  cyclone: {
    noseZ: 2.38, tailZ: -2.26, sillY: 0.19, widthScale: 1.01, skirtX: 1.01, skirtZScale: 1.08, midZ: 0.05,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.02,
    hasRoof: true, roofY: 1.10, roofZ: -0.35, hasHood: true, hoodY: 0.61, hoodZ: 1.54, hoodPitch: -0.1,
    deckY: 0.78, wingZ: -2.22, wingSpanScale: 1.04, wingHeightScale: 1.0,
  },
  veneno: {
    noseZ: 2.44, tailZ: -2.32, sillY: 0.18, widthScale: 1.03, skirtX: 1.02, skirtZScale: 1.10, midZ: 0.05,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.04,
    hasRoof: true, roofY: 1.10, roofZ: -0.35, hasHood: true, hoodY: 0.61, hoodZ: 1.54, hoodPitch: -0.09,
    deckY: 0.84, wingZ: -2.28, wingSpanScale: 1.06, wingHeightScale: 1.12, hasBuiltInWing: true,
  },
  breakout: {
    noseZ: 2.38, tailZ: -2.30, sillY: 0.20, widthScale: 0.99, skirtX: 0.99, skirtZScale: 1.08, midZ: 0.03,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.01,
    hasRoof: true, roofY: 1.08, roofZ: -0.35, hasHood: true, hoodY: 0.61, hoodZ: 1.54, hoodPitch: -0.08,
    deckY: 0.76, wingZ: -2.24, wingSpanScale: 1.0, wingHeightScale: 0.92, hasBuiltInWing: true,
  },
  merc: {
    noseZ: 2.18, tailZ: -2.22, sillY: 0.28, widthScale: 1.03, skirtX: 1.04, skirtZScale: 1.02, midZ: -0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.44, frontWheelR: 0.44,
    rearWheelZ: -1.34, rearWheelY: 0.48, rearWheelR: 0.48, archX: 1.04,
    hasRoof: true, roofY: 1.68, roofZ: -0.60, hasHood: true, hoodY: 0.99, hoodZ: 1.52, hoodPitch: -0.1,
    deckY: 1.62, wingZ: -2.14, wingSpanScale: 0.96, wingHeightScale: 0.42, hasBuiltInWing: true,
  },
  takumi: {
    noseZ: 2.24, tailZ: -2.18, sillY: 0.20, widthScale: 0.98, skirtX: 0.98, skirtZScale: 1.02, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.02,
    hasRoof: true, roofY: 1.22, roofZ: -0.35, hasHood: true, hoodY: 0.70, hoodZ: 1.50, hoodPitch: -0.08,
    deckY: 0.84, wingZ: -2.14, wingSpanScale: 0.98, wingHeightScale: 0.96, hasBuiltInWing: true,
  },
  scarab: {
    noseZ: 1.78, tailZ: -1.78, sillY: 0.24, widthScale: 0.96, skirtX: 0.96, skirtZScale: 0.80, midZ: 0.0,
    frontWheelX: 0.98, frontWheelZ: 1.14, frontWheelY: 0.44, frontWheelR: 0.44,
    rearWheelZ: -1.14, rearWheelY: 0.48, rearWheelR: 0.48, archX: 0.98,
    hasRoof: true, roofY: 1.48, roofZ: -0.05, hasHood: true, hoodY: 0.84, hoodZ: 1.22, hoodPitch: -0.14,
    deckY: 0.86, wingZ: -1.74, wingSpanScale: 0.90, wingHeightScale: 0.88,
  },
  jager: {
    noseZ: 2.34, tailZ: -2.26, sillY: 0.20, widthScale: 0.99, skirtX: 0.99, skirtZScale: 1.06, midZ: 0.03,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.01,
    hasRoof: true, roofY: 1.13, roofZ: -0.45, hasHood: true, hoodY: 0.67, hoodZ: 1.52, hoodPitch: -0.08,
    deckY: 0.82, wingZ: -2.20, wingSpanScale: 1.0, wingHeightScale: 0.92, hasBuiltInWing: true,
  },
  mantis: {
    noseZ: 2.38, tailZ: -2.36, sillY: 0.20, widthScale: 0.92, skirtX: 0.74, skirtZScale: 1.06, midZ: 0.0,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 0.98, openWheel: true,
    hasRoof: false, roofY: 0.95, roofZ: -0.25, hasHood: false, hoodY: 0.50, hoodZ: 1.4, hoodPitch: 0,
    deckY: 0.70, wingZ: -2.28, wingSpanScale: 0.94, wingHeightScale: 1.08, hasBuiltInWing: true,
  },
  ripper: {
    noseZ: 2.34, tailZ: -2.28, sillY: 0.24, widthScale: 1.01, skirtX: 1.01, skirtZScale: 1.06, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.44, frontWheelR: 0.44,
    rearWheelZ: -1.34, rearWheelY: 0.48, rearWheelR: 0.48, archX: 1.03,
    hasRoof: true, roofY: 1.20, roofZ: -0.45, hasHood: true, hoodY: 0.76, hoodZ: 1.52, hoodPitch: -0.06,
    deckY: 0.84, wingZ: -2.24, wingSpanScale: 1.02, wingHeightScale: 0.88,
  },
  viper_acr: {
    noseZ: 2.40, tailZ: -2.28, sillY: 0.19, widthScale: 1.01, skirtX: 1.01, skirtZScale: 1.08, midZ: 0.04,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.03,
    hasRoof: true, roofY: 1.09, roofZ: -0.62, hasHood: true, hoodY: 0.70, hoodZ: 1.48, hoodPitch: -0.08,
    deckY: 0.82, wingZ: -2.24, wingSpanScale: 1.04, wingHeightScale: 1.15, hasBuiltInWing: true,
  },
  huracan_gt3: {
    noseZ: 2.40, tailZ: -2.28, sillY: 0.18, widthScale: 1.02, skirtX: 1.02, skirtZScale: 1.08, midZ: 0.04,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.04,
    hasRoof: true, roofY: 1.08, roofZ: -0.35, hasHood: true, hoodY: 0.63, hoodZ: 1.52, hoodPitch: -0.1,
    deckY: 0.80, wingZ: -2.24, wingSpanScale: 1.05, wingHeightScale: 1.12,
  },
  gtr_nismo: {
    noseZ: 2.30, tailZ: -2.24, sillY: 0.21, widthScale: 1.0, skirtX: 1.0, skirtZScale: 1.04, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.02,
    hasRoof: true, roofY: 1.24, roofZ: -0.35, hasHood: true, hoodY: 0.73, hoodZ: 1.52, hoodPitch: -0.08,
    deckY: 0.86, wingZ: -2.18, wingSpanScale: 1.0, wingHeightScale: 0.94, hasBuiltInWing: true,
  },
  mustang_dark: {
    noseZ: 2.34, tailZ: -2.26, sillY: 0.22, widthScale: 1.0, skirtX: 1.0, skirtZScale: 1.06, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.02,
    hasRoof: true, roofY: 1.18, roofZ: -0.48, hasHood: true, hoodY: 0.74, hoodZ: 1.52, hoodPitch: -0.06,
    deckY: 0.84, wingZ: -2.18, wingSpanScale: 1.0, wingHeightScale: 0.88, hasBuiltInWing: true,
  },
  raptor_baja: {
    noseZ: 2.26, tailZ: -2.26, sillY: 0.30, widthScale: 1.05, skirtX: 1.05, skirtZScale: 1.04, midZ: 0.0,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.44, frontWheelR: 0.44,
    rearWheelZ: -1.34, rearWheelY: 0.48, rearWheelR: 0.48, archX: 1.06,
    hasRoof: true, roofY: 1.54, roofZ: -0.10, hasHood: true, hoodY: 0.94, hoodZ: 1.52, hoodPitch: -0.08,
    deckY: 0.98, wingZ: -2.20, wingSpanScale: 1.02, wingHeightScale: 0.78,
  },
  monza_lmp: {
    noseZ: 2.38, tailZ: -2.32, sillY: 0.18, widthScale: 1.03, skirtX: 1.02, skirtZScale: 1.08, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.04,
    hasRoof: true, roofY: 1.10, roofZ: -0.15, hasHood: true, hoodY: 0.60, hoodZ: 1.52, hoodPitch: -0.08,
    deckY: 0.78, wingZ: -2.26, wingSpanScale: 1.04, wingHeightScale: 1.06, hasBuiltInWing: true,
  },
  countach_88: {
    noseZ: 2.36, tailZ: -2.26, sillY: 0.19, widthScale: 1.01, skirtX: 1.01, skirtZScale: 1.06, midZ: 0.04,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.03,
    hasRoof: true, roofY: 1.06, roofZ: -0.35, hasHood: true, hoodY: 0.60, hoodZ: 1.52, hoodPitch: -0.12,
    deckY: 0.78, wingZ: -2.20, wingSpanScale: 1.02, wingHeightScale: 1.0, hasBuiltInWing: true,
  },
  impreza_wrc: {
    noseZ: 2.22, tailZ: -2.20, sillY: 0.23, widthScale: 0.99, skirtX: 1.0, skirtZScale: 1.02, midZ: 0.0,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.02,
    hasRoof: true, roofY: 1.32, roofZ: -0.40, hasHood: true, hoodY: 0.76, hoodZ: 1.50, hoodPitch: -0.08,
    deckY: 0.92, wingZ: -2.14, wingSpanScale: 0.98, wingHeightScale: 1.0, hasBuiltInWing: true,
  },
  bugatti_chiron: {
    noseZ: 2.38, tailZ: -2.30, sillY: 0.19, widthScale: 1.02, skirtX: 1.02, skirtZScale: 1.08, midZ: 0.03,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.04,
    hasRoof: true, roofY: 1.13, roofZ: -0.35, hasHood: true, hoodY: 0.67, hoodZ: 1.52, hoodPitch: -0.08,
    deckY: 0.80, wingZ: -2.24, wingSpanScale: 1.04, wingHeightScale: 0.78, hasBuiltInWing: true,
  },
  corvette_z06: {
    noseZ: 2.38, tailZ: -2.28, sillY: 0.19, widthScale: 1.0, skirtX: 1.0, skirtZScale: 1.08, midZ: 0.04,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.02,
    hasRoof: true, roofY: 1.10, roofZ: -0.30, hasHood: true, hoodY: 0.63, hoodZ: 1.52, hoodPitch: -0.08,
    deckY: 0.80, wingZ: -2.22, wingSpanScale: 1.02, wingHeightScale: 1.06, hasBuiltInWing: true,
  },
  valkyrie_amr: {
    noseZ: 2.42, tailZ: -2.36, sillY: 0.18, widthScale: 0.94, skirtX: 0.90, skirtZScale: 1.10, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.05,
    hasRoof: true, roofY: 1.08, roofZ: -0.15, hasHood: true, hoodY: 0.58, hoodZ: 1.52, hoodPitch: -0.08,
    deckY: 0.82, wingZ: -2.30, wingSpanScale: 1.06, wingHeightScale: 1.14,
  },
  porsche_918: {
    noseZ: 2.34, tailZ: -2.26, sillY: 0.19, widthScale: 0.99, skirtX: 0.99, skirtZScale: 1.06, midZ: 0.03,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.02,
    hasRoof: true, roofY: 1.08, roofZ: -0.35, hasHood: true, hoodY: 0.65, hoodZ: 1.52, hoodPitch: -0.08,
    deckY: 0.80, wingZ: -2.20, wingSpanScale: 1.0, wingHeightScale: 0.92, hasBuiltInWing: true,
  },
  phantom_gt: {
    noseZ: 2.40, tailZ: -2.32, sillY: 0.18, widthScale: 1.03, skirtX: 1.02, skirtZScale: 1.08, midZ: 0.03,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.04,
    hasRoof: true, roofY: 1.10, roofZ: -0.35, hasHood: true, hoodY: 0.62, hoodZ: 1.52, hoodPitch: -0.09,
    deckY: 0.84, wingZ: -2.26, wingSpanScale: 1.06, wingHeightScale: 1.14, hasBuiltInWing: true,
  },
  hyperion_x: {
    noseZ: 2.24, tailZ: -2.18, sillY: 0.20, widthScale: 0.99, skirtX: 0.99, skirtZScale: 1.02, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.02,
    hasRoof: true, roofY: 1.20, roofZ: -0.35, hasHood: true, hoodY: 0.70, hoodZ: 1.50, hoodPitch: -0.08,
    deckY: 0.86, wingZ: -2.16, wingSpanScale: 1.0, wingHeightScale: 1.0, hasBuiltInWing: true,
  },
  solaris_f1: {
    noseZ: 2.38, tailZ: -2.32, sillY: 0.20, widthScale: 0.92, skirtX: 0.74, skirtZScale: 1.06, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 0.98, openWheel: true,
    hasRoof: false, roofY: 0.98, roofZ: -0.25, hasHood: false, hoodY: 0.50, hoodZ: 1.4, hoodPitch: 0,
    deckY: 0.74, wingZ: -2.24, wingSpanScale: 0.96, wingHeightScale: 1.12, hasBuiltInWing: true,
  },
  obsidian_apex: {
    noseZ: 2.42, tailZ: -2.32, sillY: 0.18, widthScale: 1.03, skirtX: 1.02, skirtZScale: 1.10, midZ: 0.04,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.04,
    hasRoof: true, roofY: 1.12, roofZ: -0.35, hasHood: true, hoodY: 0.62, hoodZ: 1.52, hoodPitch: -0.09,
    deckY: 0.86, wingZ: -2.26, wingSpanScale: 1.06, wingHeightScale: 1.14, hasBuiltInWing: true,
  },
  rubicon_4x4: {
    noseZ: 2.22, tailZ: -2.14, sillY: 0.36, widthScale: 1.06, skirtX: 1.05, skirtZScale: 1.0, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.44, frontWheelR: 0.52,
    rearWheelZ: -1.34, rearWheelY: 0.48, rearWheelR: 0.54, archX: 1.08,
    hasRoof: true, roofY: 1.78, roofZ: 0.14, hasHood: true, hoodY: 1.08, hoodZ: 1.50, hoodPitch: -0.04,
    deckY: 1.74, wingZ: -2.06, wingSpanScale: 0.94, wingHeightScale: 0.40,
  },
  goliath_6x6: {
    noseZ: 2.26, tailZ: -2.22, sillY: 0.36, widthScale: 1.08, skirtX: 1.07, skirtZScale: 1.02, midZ: 0.0,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.44, frontWheelR: 0.53,
    rearWheelZ: -1.34, rearWheelY: 0.48, rearWheelR: 0.55, archX: 1.12,
    hasRoof: true, roofY: 1.84, roofZ: 0.14, hasHood: true, hoodY: 1.10, hoodZ: 1.52, hoodPitch: -0.04,
    deckY: 1.80, wingZ: -2.12, wingSpanScale: 0.96, wingHeightScale: 0.40,
  },
  defender_safari: {
    noseZ: 2.24, tailZ: -2.18, sillY: 0.36, widthScale: 1.05, skirtX: 1.04, skirtZScale: 1.0, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.44, frontWheelR: 0.52,
    rearWheelZ: -1.34, rearWheelY: 0.48, rearWheelR: 0.54, archX: 1.08,
    hasRoof: true, roofY: 1.80, roofZ: 0.14, hasHood: true, hoodY: 1.08, hoodZ: 1.50, hoodPitch: -0.04,
    deckY: 1.78, wingZ: -2.08, wingSpanScale: 0.94, wingHeightScale: 0.40,
  },
  wrangler_titan: {
    noseZ: 2.26, tailZ: -2.18, sillY: 0.42, widthScale: 1.08, skirtX: 1.07, skirtZScale: 1.0, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.44, frontWheelR: 0.56,
    rearWheelZ: -1.34, rearWheelY: 0.48, rearWheelR: 0.58, archX: 1.12,
    hasRoof: true, roofY: 1.94, roofZ: 0.14, hasHood: true, hoodY: 1.15, hoodZ: 1.50, hoodPitch: -0.04,
    deckY: 1.88, wingZ: -2.10, wingSpanScale: 0.94, wingHeightScale: 0.38,
  },
  bronco_baja: {
    noseZ: 2.28, tailZ: -2.20, sillY: 0.40, widthScale: 1.10, skirtX: 1.09, skirtZScale: 1.02, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.44, frontWheelR: 0.56,
    rearWheelZ: -1.34, rearWheelY: 0.48, rearWheelR: 0.58, archX: 1.16,
    hasRoof: true, roofY: 1.90, roofZ: 0.14, hasHood: true, hoodY: 1.14, hoodZ: 1.52, hoodPitch: -0.04,
    deckY: 1.84, wingZ: -2.12, wingSpanScale: 0.96, wingHeightScale: 0.38,
  },
  hummer_atlas: {
    noseZ: 2.30, tailZ: -2.24, sillY: 0.42, widthScale: 1.12, skirtX: 1.10, skirtZScale: 1.02, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.34, frontWheelY: 0.44, frontWheelR: 0.56,
    rearWheelZ: -1.34, rearWheelY: 0.48, rearWheelR: 0.58, archX: 1.16,
    hasRoof: true, roofY: 1.98, roofZ: 0.14, hasHood: true, hoodY: 1.19, hoodZ: 1.54, hoodPitch: -0.04,
    deckY: 1.92, wingZ: -2.16, wingSpanScale: 0.98, wingHeightScale: 0.38,
  },
  ferrari_458_vip: {
    noseZ: 2.36, tailZ: -2.28, sillY: 0.18, widthScale: 1.04, skirtX: 1.03, skirtZScale: 1.06, midZ: 0.04,
    frontWheelX: 0.98, frontWheelZ: 1.32, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.04,
    hasRoof: false, roofY: 0.88, roofZ: -1.00, hasHood: true, hoodY: 0.68, hoodZ: 1.48, hoodPitch: -0.1,
    deckY: 0.86, wingZ: -2.22, wingSpanScale: 1.02, wingHeightScale: 0.95,
  },
  milk_truck_vip: {
    noseZ: 2.28, tailZ: -2.28, sillY: 0.30, widthScale: 1.12, skirtX: 1.10, skirtZScale: 1.04, midZ: 0.0,
    frontWheelX: 0.96, frontWheelZ: 1.36, frontWheelY: 0.46, frontWheelR: 0.46,
    rearWheelZ: -1.34, rearWheelY: 0.48, rearWheelR: 0.48, archX: 1.10,
    hasRoof: true, roofY: 2.30, roofZ: -0.20, hasHood: true, hoodY: 1.24, hoodZ: 1.62, hoodPitch: -0.06,
    deckY: 2.22, wingZ: -2.22, wingSpanScale: 1.0, wingHeightScale: 0.45,
  },
  techno_buggy_vip: {
    noseZ: 2.24, tailZ: -2.18, sillY: 0.28, widthScale: 1.04, skirtX: 1.02, skirtZScale: 1.0, midZ: 0.02,
    frontWheelX: 1.02, frontWheelZ: 1.30, frontWheelY: 0.46, frontWheelR: 0.46,
    rearWheelZ: -1.32, rearWheelY: 0.48, rearWheelR: 0.48, archX: 1.08, openWheel: true,
    hasRoof: true, roofY: 1.66, roofZ: -0.22, hasHood: false, hoodY: 0.72, hoodZ: 1.36, hoodPitch: -0.08,
    deckY: 1.06, wingZ: -2.14, wingSpanScale: 0.98, wingHeightScale: 0.75,
  },
  toy_car_vip: {
    noseZ: 2.32, tailZ: -2.24, sillY: 0.18, widthScale: 1.02, skirtX: 1.01, skirtZScale: 1.04, midZ: 0.03,
    frontWheelX: 0.98, frontWheelZ: 1.32, frontWheelY: 0.43, frontWheelR: 0.43,
    rearWheelZ: -1.34, rearWheelY: 0.47, rearWheelR: 0.47, archX: 1.03,
    hasRoof: true, roofY: 1.24, roofZ: -0.18, hasHood: true, hoodY: 0.74, hoodZ: 1.46, hoodPitch: -0.09,
    deckY: 0.92, wingZ: -2.18, wingSpanScale: 1.0, wingHeightScale: 0.92,
  },
  concept_hyper_vip: {
    noseZ: 2.40, tailZ: -2.30, sillY: 0.18, widthScale: 1.08, skirtX: 1.06, skirtZScale: 1.08, midZ: 0.04,
    frontWheelX: 1.04, frontWheelZ: 1.38, frontWheelY: 0.44, frontWheelR: 0.44,
    rearWheelZ: -1.36, rearWheelY: 0.46, rearWheelR: 0.46, archX: 1.08,
    hasRoof: true, roofY: 1.24, roofZ: -0.18, hasHood: true, hoodY: 0.70, hoodZ: 1.50, hoodPitch: -0.08,
    deckY: 0.90, wingZ: -2.24, wingSpanScale: 1.04, wingHeightScale: 0.95,
  },
  classic_roadster_vip: {
    noseZ: 2.26, tailZ: -2.16, sillY: 0.24, widthScale: 1.04, skirtX: 1.02, skirtZScale: 1.02, midZ: 0.02,
    frontWheelX: 0.98, frontWheelZ: 1.32, frontWheelY: 0.44, frontWheelR: 0.44,
    rearWheelZ: -1.30, rearWheelY: 0.46, rearWheelR: 0.46, archX: 1.04, openWheel: true,
    hasRoof: true, roofY: 1.56, roofZ: -0.22, hasHood: true, hoodY: 0.92, hoodZ: 1.36, hoodPitch: -0.06,
    deckY: 1.06, wingZ: -2.12, wingSpanScale: 0.96, wingHeightScale: 0.75,
  },
  aero_stunt_vip: {
    noseZ: 2.18, tailZ: -2.14, sillY: 0.34, widthScale: 1.12, skirtX: 1.05, skirtZScale: 0.92, midZ: 0.02,
    frontWheelX: 0.92, frontWheelZ: 0.85, frontWheelY: 0.32, frontWheelR: 0.32,
    rearWheelZ: -1.68, rearWheelY: 0.26, rearWheelR: 0.26, archX: 1.02, openWheel: true, hasBuiltInWing: true,
    hasRoof: false, roofY: 1.12, roofZ: 0.02, hasHood: false, hoodY: 0.88, hoodZ: 1.25, hoodPitch: -0.04,
    deckY: 1.04, wingZ: -2.04, wingSpanScale: 1.0, wingHeightScale: 0.8,
  },
  pirate_galleon_vip: {
    noseZ: 2.38, tailZ: -2.26, sillY: 0.32, widthScale: 1.02, skirtX: 0.88, skirtZScale: 1.04, midZ: 0.0,
    frontWheelX: 0.84, frontWheelZ: 1.24, frontWheelY: 0.36, frontWheelR: 0.36,
    rearWheelZ: -1.24, rearWheelY: 0.36, rearWheelR: 0.36, archX: 0.90, openWheel: true, hasBuiltInWing: true,
    hasRoof: false, roofY: 1.55, roofZ: -1.42, hasHood: false, hoodY: 1.04, hoodZ: 1.32, hoodPitch: -0.04,
    deckY: 1.48, wingZ: -2.16, wingSpanScale: 0.92, wingHeightScale: 0.75,
  },
};

export interface TrimKitAssembly {
  root: THREE.Group;
  frontAero: THREE.Group;
  sideSkirts: THREE.Group;
  rearDiffuser: THREE.Group;
  rearWing: THREE.Group;
  roofPart?: THREE.Group;
  hoodPart?: THREE.Group;
  archFL?: THREE.Group;
  archFR?: THREE.Group;
  archRL?: THREE.Group;
  archRR?: THREE.Group;
}

export interface ProceduralCarsResult {
  ensureChassis: (modelId: CarModelId) => THREE.Group;
  setActiveChassis: (modelId: CarModelId | null) => THREE.Group | null;
  ensureTrimKit: (style: Exclude<ChassisTrimStyleId, 'stock'>) => TrimKitAssembly;
  setActiveTrimKit: (style: ChassisTrimStyleId) => TrimKitAssembly | null;
  setWheelStyle: (style: WheelStyleId) => void;
  proceduralWheelsGroup: THREE.Group;
  wheels: ProceduralWheelUnit[];
}

function createBeveledRectGeo(w: number, h: number, l: number, bevel = 0.012): THREE.BufferGeometry {
  const hw = Math.max(0.01, w * 0.5 - bevel);
  const hh = Math.max(0.005, h * 0.5 - bevel * 0.5);
  const s = new THREE.Shape();
  s.moveTo(-hw, -hh);
  s.lineTo(hw, -hh);
  s.lineTo(hw, hh);
  s.lineTo(-hw, hh);
  s.closePath();
  const depth = Math.max(0.01, l - bevel * 2);
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  g.translate(0, 0, -depth * 0.5);
  g.computeVertexNormals();
  return g;
}

function createTaperedSpokeGeo(len: number, baseW: number, tipW: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-baseW * 0.5, 0);
  s.lineTo(-tipW * 0.5, len);
  s.lineTo(tipW * 0.5, len);
  s.lineTo(baseW * 0.5, 0);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createCaliperGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.21, -0.58, 0.58, false);
  s.absarc(0, 0, 0.135, 0.58, -0.58, true);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 1,
    curveSegments: 12,
  });
  geo.translate(0, 0, -0.034);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export interface WheelAssemblyOptions {
  x?: number;
  y?: number;
  z?: number;
  outSign: number;
  radius: number;
  width: number;
  includeTire?: boolean;
  includeBrakes?: boolean;
  includeStockSport?: boolean;
  mats: CarPartMaterials;
  castShadow: boolean;
  shadowCasterMeshes: THREE.Mesh[];
}

export interface WheelAssemblyResult {
  rimGroups: Partial<Record<WheelStyleId, THREE.Group>>;
}

export interface SharedWheelGeometries {
  attachWheelVisuals: (
    steerPivot: THREE.Group,
    spinPivot: THREE.Group,
    opts: WheelAssemblyOptions
  ) => WheelAssemblyResult;
}

export function createSharedWheelGeometries(
  disposables: Array<{ dispose: () => void }>
): SharedWheelGeometries {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const unitLen = 0.26;
  const sportSpokeGeo = trackGeo(createTaperedSpokeGeo(unitLen, 0.044, 0.026, 0.032));
  const turbineSpokeGeo = trackGeo(createTaperedSpokeGeo(unitLen * 0.96, 0.068, 0.036, 0.028));
  const aeroBladeSpokeGeo = trackGeo(createTaperedSpokeGeo(unitLen, 0.092, 0.12, 0.022));
  const starArmGeo = trackGeo(createTaperedSpokeGeo(unitLen, 0.088, 0.056, 0.038));
  const crownSpokeGeo = trackGeo(createTaperedSpokeGeo(unitLen, 0.034, 0.02, 0.026));
  const crownInnerRingGeo = trackGeo(new THREE.TorusGeometry(0.155, 0.02, 8, 22));
  crownInnerRingGeo.rotateY(Math.PI / 2);

  const rotorGeo = trackGeo(new THREE.CylinderGeometry(0.268, 0.268, 0.036, 28));
  rotorGeo.rotateZ(Math.PI / 2);
  const rotorHatGeo = trackGeo(new THREE.CylinderGeometry(0.115, 0.128, 0.048, 18));
  rotorHatGeo.rotateZ(Math.PI / 2);
  const caliperGeo = trackGeo(createCaliperGeo());
  const caliperBridgeGeo = trackGeo(createBeveledRectGeo(0.056, 0.095, 0.14, 0.01));
  const hubCapGeo = trackGeo(new THREE.CylinderGeometry(0.064, 0.084, 0.072, 6));
  hubCapGeo.rotateZ(Math.PI / 2);
  const hubCollarGeo = trackGeo(new THREE.TorusGeometry(0.088, 0.013, 8, 18));
  hubCollarGeo.rotateY(Math.PI / 2);
  const lugBoltGeo = trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.054, 6));
  lugBoltGeo.rotateZ(Math.PI / 2);
  const aeroDiscGeo = trackGeo(new THREE.CylinderGeometry(0.145, 0.16, 0.026, 20));
  aeroDiscGeo.rotateZ(Math.PI / 2);

  const attachWheelVisuals = (
    steerPivot: THREE.Group,
    spinPivot: THREE.Group,
    opts: WheelAssemblyOptions
  ): WheelAssemblyResult => {
    const {
      outSign,
      radius,
      width,
      includeTire = true,
      includeBrakes = true,
      includeStockSport = true,
      mats,
      castShadow,
      shadowCasterMeshes,
    } = opts;
    const rRim = radius * 0.68;
    const hw = width * 0.5;
    const scaleFactor = radius / 0.45;

    if (includeTire) {
      const tireGeo = createSculptedTireGeo(radius, width, rRim, trackGeo);
      const tireMesh = new THREE.Mesh(tireGeo, mats.tireMat);
      tireMesh.castShadow = castShadow;
      tireMesh.userData.nokiaKeepWheel = true;
      shadowCasterMeshes.push(tireMesh);
      spinPivot.add(tireMesh);
    }

    // Outer stepped machined bead flange + secondary barrel step + inner barrel drum
    const lipGeo = trackGeo(new THREE.TorusGeometry(rRim * 0.98, 0.026 * scaleFactor, 10, 28));
    lipGeo.rotateY(Math.PI / 2);
    const lipMesh = new THREE.Mesh(lipGeo, mats.alloyMat);
    lipMesh.position.x = outSign * (hw * 0.85);
    spinPivot.add(lipMesh);

    const stepLipGeo = trackGeo(new THREE.TorusGeometry(rRim * 0.935, 0.015 * scaleFactor, 8, 26));
    stepLipGeo.rotateY(Math.PI / 2);
    const stepLipMesh = new THREE.Mesh(stepLipGeo, mats.chromeMat);
    stepLipMesh.position.x = outSign * (hw * 0.77);
    spinPivot.add(stepLipMesh);

    const innerLipGeo = trackGeo(new THREE.TorusGeometry(rRim * 0.88, 0.016 * scaleFactor, 6, 22));
    innerLipGeo.rotateY(Math.PI / 2);
    const innerLipMesh = new THREE.Mesh(innerLipGeo, mats.darkAlloyMat);
    innerLipMesh.position.x = outSign * (hw * 0.56);
    spinPivot.add(innerLipMesh);

    const barrelGeo = trackGeo(new THREE.CylinderGeometry(rRim * 0.945, rRim * 0.93, width * 0.84, 26, 1, true));
    barrelGeo.rotateZ(Math.PI / 2);
    spinPivot.add(new THREE.Mesh(barrelGeo, mats.darkAlloyMat));

    const faceX = outSign * (hw * 0.73);
    const radialScale = (rRim * 0.94) / unitLen;
    const spokeThickScale = Math.max(0.55, scaleFactor);
    const rimGroups: Partial<Record<WheelStyleId, THREE.Group>> = {};

    const turbineRingGeo = trackGeo(new THREE.TorusGeometry(rRim * 0.84, 0.014 * scaleFactor, 8, 24));
    turbineRingGeo.rotateY(Math.PI / 2);

    if (includeStockSport) {
      const gSport = new THREE.Group();
      for (let s = 0; s < 5; s++) {
        const baseAng = (s / 5) * Math.PI * 2;
        for (const split of [-0.15, 0.15]) {
          const spoke = new THREE.Mesh(sportSpokeGeo, mats.alloyMat);
          spoke.scale.set(spokeThickScale, radialScale, spokeThickScale);
          spoke.position.x = faceX;
          spoke.rotation.set(baseAng + split, outSign * -0.07, 0);
          gSport.add(spoke);
        }
      }
      const sportRing = new THREE.Mesh(hubCollarGeo, mats.darkAlloyMat);
      sportRing.scale.setScalar(scaleFactor * 1.15);
      sportRing.position.x = faceX + outSign * 0.008 * scaleFactor;
      gSport.add(sportRing);
      spinPivot.add(gSport);
      rimGroups.sport = gSport;
    }

    const gTurbine = new THREE.Group();
    gTurbine.visible = false;
    for (let s = 0; s < 9; s++) {
      const fin = new THREE.Mesh(turbineSpokeGeo, mats.alloyMat);
      fin.scale.set(spokeThickScale, radialScale * 0.96, spokeThickScale);
      fin.position.x = faceX;
      fin.rotation.set((s / 9) * Math.PI * 2, outSign * 0.36, 0);
      gTurbine.add(fin);
    }
    const tRing = new THREE.Mesh(turbineRingGeo, mats.stripeMat);
    tRing.position.x = faceX + outSign * 0.01 * scaleFactor;
    gTurbine.add(tRing);
    spinPivot.add(gTurbine);
    rimGroups.turbine = gTurbine;

    const gAero = new THREE.Group();
    gAero.visible = false;
    const turboCover = new THREE.Mesh(aeroDiscGeo, mats.carbonMat);
    turboCover.scale.setScalar(scaleFactor);
    turboCover.position.x = faceX + outSign * 0.012 * scaleFactor;
    gAero.add(turboCover);
    for (let s = 0; s < 6; s++) {
      const blade = new THREE.Mesh(aeroBladeSpokeGeo, s % 2 === 0 ? mats.alloyMat : mats.carbonMat);
      blade.scale.set(spokeThickScale, radialScale, spokeThickScale);
      blade.position.x = faceX;
      blade.rotation.set((s / 6) * Math.PI * 2, outSign * 0.2, 0);
      gAero.add(blade);
    }
    const aeroOuter = new THREE.Mesh(turbineRingGeo, mats.alloyMat);
    aeroOuter.position.x = faceX + outSign * 0.005 * scaleFactor;
    gAero.add(aeroOuter);
    spinPivot.add(gAero);
    rimGroups.aero_blade = gAero;

    const gStar = new THREE.Group();
    gStar.visible = false;
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const arm = new THREE.Mesh(starArmGeo, mats.alloyMat);
      arm.scale.set(spokeThickScale * 1.05, radialScale, spokeThickScale * 1.05);
      arm.position.x = faceX;
      arm.rotation.set(ang, outSign * -0.1, 0);
      gStar.add(arm);

      const rib = new THREE.Mesh(crownSpokeGeo, mats.stripeMat);
      rib.scale.set(spokeThickScale * 0.72, radialScale * 0.9, spokeThickScale * 0.72);
      rib.position.x = faceX + outSign * 0.01 * scaleFactor;
      rib.rotation.set(ang, outSign * -0.1, 0);
      gStar.add(rib);
    }
    spinPivot.add(gStar);
    rimGroups.forged_star = gStar;

    const gCrown = new THREE.Group();
    gCrown.visible = false;
    const innerHalo = new THREE.Mesh(crownInnerRingGeo, mats.stripeMat);
    innerHalo.scale.setScalar(scaleFactor);
    innerHalo.position.x = faceX + outSign * 0.012 * scaleFactor;
    gCrown.add(innerHalo);
    const outerCrownRing = new THREE.Mesh(turbineRingGeo, mats.stripeMat);
    outerCrownRing.position.x = faceX + outSign * 0.008 * scaleFactor;
    gCrown.add(outerCrownRing);
    for (let s = 0; s < 12; s++) {
      const sp = new THREE.Mesh(crownSpokeGeo, mats.alloyMat);
      sp.scale.set(spokeThickScale, radialScale, spokeThickScale);
      sp.position.x = faceX;
      sp.rotation.set((s / 12) * Math.PI * 2, outSign * -0.05, 0);
      gCrown.add(sp);
    }
    spinPivot.add(gCrown);
    rimGroups.crown_gold = gCrown;

    const hubCollar = new THREE.Mesh(hubCollarGeo, mats.darkAlloyMat);
    hubCollar.scale.setScalar(scaleFactor);
    hubCollar.position.x = outSign * (hw * 0.75);
    spinPivot.add(hubCollar);

    const hubCap = new THREE.Mesh(hubCapGeo, mats.stripeMat);
    hubCap.scale.setScalar(scaleFactor);
    hubCap.position.x = outSign * (hw * 0.77);
    spinPivot.add(hubCap);
    for (let b = 0; b < 5; b++) {
      const ba = (b / 5) * Math.PI * 2;
      const lug = new THREE.Mesh(lugBoltGeo, mats.chromeMat);
      lug.scale.setScalar(scaleFactor);
      lug.position.set(outSign * (hw * 0.8), Math.cos(ba) * 0.048 * scaleFactor, Math.sin(ba) * 0.048 * scaleFactor);
      spinPivot.add(lug);
    }

    if (includeBrakes) {
      const rotor = new THREE.Mesh(rotorGeo, mats.rotorMat);
      rotor.scale.setScalar(scaleFactor);
      rotor.position.x = outSign * (hw * 0.24);
      steerPivot.add(rotor);
      const rotorHat = new THREE.Mesh(rotorHatGeo, mats.darkAlloyMat);
      rotorHat.scale.setScalar(scaleFactor);
      rotorHat.position.x = outSign * (hw * 0.26);
      steerPivot.add(rotorHat);
      const caliper = new THREE.Mesh(caliperGeo, mats.brakeLightMat);
      caliper.scale.setScalar(scaleFactor);
      caliper.position.set(outSign * (hw * 0.34), radius * 0.14, -radius * 0.24);
      steerPivot.add(caliper);
      const caliperBridge = new THREE.Mesh(caliperBridgeGeo, mats.chromeMat);
      caliperBridge.scale.setScalar(scaleFactor);
      caliperBridge.position.set(outSign * (hw * 0.34), radius * 0.18, -radius * 0.28);
      steerPivot.add(caliperBridge);
    }

    const rimSkip = new Set<THREE.Object3D>();
    (Object.keys(rimGroups) as WheelStyleId[]).forEach((k) => {
      const rg = rimGroups[k];
      if (rg) {
        mergeStaticGroupByMaterial(rg, disposables, shadowCasterMeshes);
        rimSkip.add(rg);
      }
    });
    mergeStaticGroupByMaterial(spinPivot, disposables, shadowCasterMeshes, undefined, rimSkip);
    if (includeBrakes) {
      mergeStaticGroupByMaterial(steerPivot, disposables, shadowCasterMeshes, undefined, new Set([spinPivot]));
    }

    steerPivot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && !obj.userData.nokiaKeepWheel) {
        obj.userData.nokiaHide = true;
      }
    });

    return { rimGroups };
  };

  return { attachWheelVisuals };
}

export function buildAllProceduralCarModels(
  mats: CarBuildMaterials,
  proceduralScaleGroup: THREE.Group,
  castShadow: boolean,
  shadowCasterMeshes: THREE.Mesh[],
  disposables: Array<{ dispose: () => void }>,
  sharedWheelGeos?: SharedWheelGeometries
): ProceduralCarsResult {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const partMats: CarPartMaterials = {
    paintMat: mats.paintMat,
    stripeMat: mats.stripeMat,
    carbonMat: mats.carbonMat,
    glassMat: mats.glassMat,
    alloyMat: mats.alloyMat,
    darkAlloyMat: mats.darkAlloyMat,
    tireMat: mats.tireMat,
    headlightMat: mats.headlightMat,
    brakeLightMat: mats.brakeLightMat,
    grilleMat: mats.grilleMat ?? mats.darkAlloyMat,
    rotorMat: mats.rotorMat ?? mats.alloyMat,
    chromeMat: mats.chromeMat ?? mats.alloyMat,
  };

  const kit = createSharedAutomotiveKit(trackGeo);

  const addM = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
    cast = false
  ) => addPartMesh(parent, geo, mat, shadowCasterMeshes, castShadow, x, y, z, rx, ry, rz, cast);

  const markWing = (m: THREE.Mesh, role: 'blade' | 'endplate' | 'pylon') => {
    m.userData.stockWingRole = role;
    m.userData.stockOrigMat = m.material;
    return m;
  };

  const createChassis = (visible = false) => {
    const g = new THREE.Group();
    g.visible = visible;
    proceduralScaleGroup.add(g);
    return g;
  };

  const nokiaKeepMeshes = new Set<THREE.Object3D>();

  const buildSculptedCar = (
    group: THREE.Group,
    bodyStations: ReadonlyArray<BodyStation>,
    canopyStations: ReadonlyArray<CanopyStation> | null,
    opts: {
      wells?: WheelWellSpec;
      archX?: number;
      archMat?: THREE.Material;
      addArchVents?: boolean;
      cockpit?: { centerZ?: number; floorY?: number; scale?: number; singleSeat?: boolean; hasRollCage?: boolean };
      pillarMat?: THREE.Material;
      roofMat?: THREE.Material;
      frontFascia?: { y: number; z: number; width: number; height?: number; hasTieRods?: boolean; hasIntercooler?: boolean };
      splitter?: { halfW: number; depth: number; y: number; z: number; mat?: THREE.Material };
      headlights?: { x: number; y: number; z: number; widthScale?: number; sweep?: number; twin?: boolean };
      taillights?: { x: number; y: number; z: number; style?: 'segmented' | 'quad_rings' | 'lightbar' };
      mirrors?: { x: number; y: number; z: number; mat?: THREE.Material };
      skirts?: { x: number; y: number; zLen?: number; mat?: THREE.Material };
      diffuser?: { y: number; z: number; widthScale?: number };
      racingStripe?: { zCenter: number; zLen: number; y: number; width?: number; twin?: boolean };
    }
  ) => {
    const wells = opts.wells ?? { frontZ: 1.34, rearZ: -1.34, frontR: 0.44, rearR: 0.48 };
    const bodyMesh = addM(group, trackGeo(createAutomotiveBodyGeo(bodyStations, wells)), partMats.paintMat, 0, 0, 0, 0, 0, 0, true);
    nokiaKeepMeshes.add(bodyMesh);

    if (canopyStations) {
      kit.addCockpitInterior(group, partMats, shadowCasterMeshes, castShadow, opts.cockpit ?? {});
      kit.addGreenhousePillarsAndRoof(group, partMats, shadowCasterMeshes, castShadow, canopyStations, {
        pillarMat: opts.pillarMat ?? partMats.carbonMat,
        roofMat: opts.roofMat ?? partMats.paintMat,
      });
      const canopyMesh = addM(group, trackGeo(createSculptedGlassCanopyGeo(canopyStations)), partMats.glassMat, 0, 0, 0);
      nokiaKeepMeshes.add(canopyMesh);
    }

    kit.addUnderbodyAndSuspension(group, partMats, shadowCasterMeshes, castShadow, bodyStations, wells);
    kit.addDoorsAndWipers(group, partMats, shadowCasterMeshes, castShadow, bodyStations, canopyStations, Boolean(wells.openWheel));

    if (!wells.openWheel) {
      kit.addWheelArches(
        group,
        partMats,
        shadowCasterMeshes,
        castShadow,
        opts.archX ?? 1.0,
        wells.frontZ,
        wells.rearZ,
        wells.frontR,
        wells.rearR,
        opts.archMat ?? partMats.paintMat,
        opts.addArchVents ?? true
      );
      kit.addBumpers(group, partMats, shadowCasterMeshes, castShadow, bodyStations, {
        bumperMat: opts.archMat ?? partMats.paintMat,
      });
    }

    if (opts.frontFascia) {
      kit.addFrontFascia(group, partMats, shadowCasterMeshes, castShadow, opts.frontFascia);
    }
    if (opts.splitter) {
      addM(
        group,
        trackGeo(createCamberedSplitterGeo(opts.splitter.halfW, opts.splitter.depth, 0.05)),
        opts.splitter.mat ?? partMats.carbonMat,
        0,
        opts.splitter.y,
        opts.splitter.z
      );
    }
    if (opts.headlights) {
      kit.addHeadlightCluster(
        group,
        partMats,
        shadowCasterMeshes,
        castShadow,
        opts.headlights.x,
        opts.headlights.y,
        opts.headlights.z,
        opts.headlights.widthScale ?? 1,
        opts.headlights.sweep ?? 0.24,
        opts.headlights.twin ?? true
      );
    }
    if (opts.taillights) {
      kit.addTaillightCluster(
        group,
        partMats,
        shadowCasterMeshes,
        castShadow,
        opts.taillights.x,
        opts.taillights.y,
        opts.taillights.z,
        opts.taillights.style ?? 'segmented'
      );
    }
    if (opts.mirrors) {
      kit.addAeroMirrors(group, partMats, shadowCasterMeshes, castShadow, opts.mirrors.x, opts.mirrors.y, opts.mirrors.z, opts.mirrors.mat ?? partMats.paintMat);
    }
    if (opts.skirts) {
      kit.addSideSkirts(group, partMats, shadowCasterMeshes, castShadow, opts.skirts.x, opts.skirts.y, opts.skirts.zLen ?? 1, opts.skirts.mat ?? partMats.carbonMat);
    }
    if (opts.diffuser) {
      kit.addRearDiffuser(group, partMats, shadowCasterMeshes, castShadow, opts.diffuser.y, opts.diffuser.z, opts.diffuser.widthScale ?? 1);
    }
    if (opts.racingStripe) {
      const rs = opts.racingStripe;
      const w = rs.width ?? 0.22;
      const geo = trackGeo(createBeveledRectGeo(rs.twin ? w * 0.42 : w, 0.018, rs.zLen, 0.004));
      if (rs.twin) {
        addM(group, geo, partMats.stripeMat, -w * 0.34, rs.y, rs.zCenter);
        addM(group, geo, partMats.stripeMat, w * 0.34, rs.y, rs.zCenter);
      } else {
        addM(group, geo, partMats.stripeMat, 0, rs.y, rs.zCenter);
      }
    }
  };

  // Shared sculpted detail geometries used by specialty kits (zero sharp cube look)
  const makeWedgeScoopGeo = (w: number, h: number, l: number) => {
    const s = new THREE.Shape();
    s.moveTo(-l * 0.5, 0);
    s.lineTo(l * 0.5, 0);
    s.lineTo(l * 0.34, h);
    s.lineTo(-l * 0.42, h * 0.82);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: w,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      bevelSegments: 2,
    });
    g.translate(0, 0, -w * 0.5);
    g.rotateY(-Math.PI / 2);
    g.computeVertexNormals();
    return trackGeo(g);
  };
  const hoodScoopGeo = makeWedgeScoopGeo(0.46, 0.12, 0.56);
  const roofSnorkelGeo = makeWedgeScoopGeo(0.30, 0.12, 0.48);
  const sharkFinGeo = trackGeo(
    (() => {
      const s = new THREE.Shape();
      s.moveTo(-0.92, 0);
      s.lineTo(0.84, 0);
      s.lineTo(0.42, 0.4);
      s.lineTo(-0.88, 0.22);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 1 });
      g.translate(0, 0, -0.0225);
      g.rotateY(-Math.PI / 2);
      g.computeVertexNormals();
      return g;
    })()
  );
  const sideIntakeStrakeGeo = makeWedgeScoopGeo(0.08, 0.22, 0.48);
  const neonStripGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 2.2, 8));
  neonStripGeo.rotateX(Math.PI / 2);
  const chironCArchGeo = trackGeo(new THREE.TorusGeometry(0.54, 0.048, 8, 20, Math.PI * 1.12));
  chironCArchGeo.rotateY(Math.PI / 2);
  const popupPodGeo = trackGeo(createBeveledRectGeo(0.3, 0.11, 0.26, 0.018));
  const fogPodGeo = trackGeo(createBeveledRectGeo(0.58, 0.1, 0.18, 0.016));

  // ============================================================================
  // 2B. Lazy Procedural Chassis Builders (built on-demand & static-merged!)
  // ============================================================================
  const chassisBuilders: Partial<Record<CarModelId, (group: THREE.Group) => void>> = {
    octane: (proceduralChassis) => {
  buildSculptedCar(
    proceduralChassis,
    [
      { z: -2.06, sillW: 0.84, beltW: 0.94, deckW: 0.78, sillY: 0.28, beltY: 0.68, deckY: 0.88, crownY: 0.92 },
      { z: -1.32, sillW: 0.96, beltW: 1.04, deckW: 0.86, sillY: 0.26, beltY: 0.72, deckY: 0.92, crownY: 0.96 },
      { z: 0.0, sillW: 0.88, beltW: 0.95, deckW: 0.82, sillY: 0.24, beltY: 0.68, deckY: 0.86, crownY: 0.9 },
      { z: 1.32, sillW: 0.92, beltW: 0.99, deckW: 0.78, sillY: 0.24, beltY: 0.66, deckY: 0.78, crownY: 0.83 },
      { z: 2.08, sillW: 0.74, beltW: 0.78, deckW: 0.58, sillY: 0.24, beltY: 0.48, deckY: 0.55, crownY: 0.58 },
    ],
    [
      { z: -1.25, baseW: 0.72, roofW: 0.52, baseY: 0.88, roofY: 1.24, crownY: 1.3 },
      { z: -0.25, baseW: 0.76, roofW: 0.56, baseY: 0.86, roofY: 1.29, crownY: 1.35 },
      { z: 0.55, baseW: 0.72, roofW: 0.52, baseY: 0.84, roofY: 1.22, crownY: 1.27 },
      { z: 1.18, baseW: 0.62, roofW: 0.36, baseY: 0.76, roofY: 0.92, crownY: 0.95 },
    ],
    {
      archX: 0.99,
      cockpit: { centerZ: -0.15, floorY: 0.68, scale: 0.96, hasRollCage: true },
      frontFascia: { y: 0.36, z: 2.08, width: 0.82, hasTieRods: true },
      splitter: { halfW: 0.86, depth: 0.26, y: 0.24, z: 1.98 },
      headlights: { x: 0.58, y: 0.5, z: 2.04, widthScale: 0.9 },
      taillights: { x: 0.56, y: 0.82, z: -2.06, style: 'segmented' },
      mirrors: { x: 0.92, y: 0.9, z: 0.58 },
      skirts: { x: 0.93, y: 0.23, zLen: 0.92 },
      diffuser: { y: 0.26, z: -2.02, widthScale: 0.88 },
      racingStripe: { zCenter: 1.56, zLen: 0.82, y: 0.72, width: 0.34, twin: true },
    }
  );
  kit.addAirfoilWing(proceduralChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 1.94, 1.32, -1.96, 0.38, 0.54, partMats.stripeMat, 0.18);

    },
    dominus: (dominusChassis) => {
  buildSculptedCar(
    dominusChassis,
    [
      { z: -2.28, sillW: 0.94, beltW: 1.02, deckW: 0.92, sillY: 0.25, beltY: 0.66, deckY: 0.78, crownY: 0.82 },
      { z: -1.34, sillW: 1.0, beltW: 1.09, deckW: 0.96, sillY: 0.23, beltY: 0.68, deckY: 0.8, crownY: 0.84 },
      { z: 0.0, sillW: 0.95, beltW: 1.02, deckW: 0.9, sillY: 0.22, beltY: 0.64, deckY: 0.76, crownY: 0.8 },
      { z: 1.34, sillW: 0.97, beltW: 1.06, deckW: 0.9, sillY: 0.22, beltY: 0.62, deckY: 0.72, crownY: 0.76 },
      { z: 2.38, sillW: 0.86, beltW: 0.9, deckW: 0.78, sillY: 0.21, beltY: 0.46, deckY: 0.56, crownY: 0.58 },
    ],
    [
      { z: -1.42, baseW: 0.78, roofW: 0.58, baseY: 0.76, roofY: 1.04, crownY: 1.08 },
      { z: -0.45, baseW: 0.82, roofW: 0.64, baseY: 0.76, roofY: 1.1, crownY: 1.14 },
      { z: 0.32, baseW: 0.78, roofW: 0.6, baseY: 0.74, roofY: 1.06, crownY: 1.1 },
      { z: 0.95, baseW: 0.68, roofW: 0.46, baseY: 0.68, roofY: 0.8, crownY: 0.82 },
    ],
    {
      archX: 1.02,
      cockpit: { centerZ: -0.25, floorY: 0.6, scale: 0.98, hasRollCage: true },
      frontFascia: { y: 0.35, z: 2.38, width: 1.12, hasTieRods: true },
      splitter: { halfW: 0.98, depth: 0.34, y: 0.2, z: 2.24 },
      headlights: { x: 0.64, y: 0.46, z: 2.36, widthScale: 1.0, sweep: 0.08, twin: true },
      taillights: { x: 0.62, y: 0.72, z: -2.28, style: 'segmented' },
      mirrors: { x: 0.98, y: 0.82, z: 0.45 },
      skirts: { x: 0.97, y: 0.21, zLen: 1.05 },
      diffuser: { y: 0.24, z: -2.22, widthScale: 0.98 },
      racingStripe: { zCenter: 1.65, zLen: 1.1, y: 0.69, width: 0.36, twin: true },
    }
  );
  kit.addSuperchargerBlower(dominusChassis, partMats, shadowCasterMeshes, castShadow, 0.78, 1.46);
  kit.addAirfoilWing(dominusChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.06, 1.05, -2.18, 0.32, 0.66, partMats.paintMat, 0.14);

    },
    fennec: (fennecChassis) => {
  buildSculptedCar(
    fennecChassis,
    [
      { z: -2.06, sillW: 0.94, beltW: 1.02, deckW: 0.88, sillY: 0.25, beltY: 0.7, deckY: 0.92, crownY: 0.96 },
      { z: -1.34, sillW: 1.02, beltW: 1.1, deckW: 0.92, sillY: 0.24, beltY: 0.72, deckY: 0.94, crownY: 0.98 },
      { z: 0.0, sillW: 0.95, beltW: 1.02, deckW: 0.88, sillY: 0.23, beltY: 0.7, deckY: 0.9, crownY: 0.94 },
      { z: 1.34, sillW: 0.98, beltW: 1.06, deckW: 0.88, sillY: 0.23, beltY: 0.68, deckY: 0.82, crownY: 0.85 },
      { z: 2.12, sillW: 0.86, beltW: 0.9, deckW: 0.76, sillY: 0.22, beltY: 0.54, deckY: 0.64, crownY: 0.67 },
    ],
    [
      { z: -1.86, baseW: 0.78, roofW: 0.64, baseY: 0.92, roofY: 1.32, crownY: 1.36 },
      { z: -0.75, baseW: 0.82, roofW: 0.68, baseY: 0.9, roofY: 1.36, crownY: 1.4 },
      { z: 0.38, baseW: 0.8, roofW: 0.64, baseY: 0.88, roofY: 1.32, crownY: 1.36 },
      { z: 1.15, baseW: 0.7, roofW: 0.48, baseY: 0.8, roofY: 0.96, crownY: 0.99 },
    ],
    {
      archX: 1.04,
      archMat: partMats.carbonMat,
      cockpit: { centerZ: -0.3, floorY: 0.7, scale: 1.0, hasRollCage: true },
      frontFascia: { y: 0.38, z: 2.12, width: 1.05, hasTieRods: true },
      splitter: { halfW: 0.96, depth: 0.28, y: 0.22, z: 2.02 },
      headlights: { x: 0.62, y: 0.56, z: 2.08, widthScale: 0.92, sweep: 0.1 },
      taillights: { x: 0.62, y: 0.86, z: -2.06, style: 'segmented' },
      mirrors: { x: 0.98, y: 0.92, z: 0.52 },
      skirts: { x: 0.97, y: 0.22, zLen: 0.96 },
      diffuser: { y: 0.26, z: -2.02, widthScale: 0.95 },
    }
  );
  addM(fennecChassis, hoodScoopGeo, partMats.carbonMat, 0, 0.78, 1.48, 0.14, 0, 0);
  addM(fennecChassis, roofSnorkelGeo, partMats.stripeMat, 0, 1.42, -0.15);
  kit.addAirfoilWing(fennecChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 1.72, 1.42, -1.96, 0.34, 0.54, partMats.carbonMat, 0.18);

    },
    cyclone: (cycloneChassis) => {
  buildSculptedCar(
    cycloneChassis,
    [
      { z: -2.26, sillW: 0.95, beltW: 1.08, deckW: 0.94, sillY: 0.22, beltY: 0.58, deckY: 0.74, crownY: 0.7 },
      { z: -1.34, sillW: 1.02, beltW: 1.14, deckW: 0.98, sillY: 0.21, beltY: 0.62, deckY: 0.78, crownY: 0.74 },
      { z: -0.1, sillW: 0.96, beltW: 1.06, deckW: 0.92, sillY: 0.2, beltY: 0.56, deckY: 0.7, crownY: 0.72 },
      { z: 1.34, sillW: 0.98, beltW: 1.1, deckW: 0.94, sillY: 0.2, beltY: 0.54, deckY: 0.68, crownY: 0.62 },
      { z: 2.38, sillW: 0.76, beltW: 0.82, deckW: 0.68, sillY: 0.19, beltY: 0.34, deckY: 0.4, crownY: 0.36 },
    ],
    [
      { z: -1.48, baseW: 0.74, roofW: 0.46, baseY: 0.7, roofY: 0.88, crownY: 0.92 },
      { z: -0.35, baseW: 0.78, roofW: 0.56, baseY: 0.68, roofY: 1.04, crownY: 1.1 },
      { z: 0.55, baseW: 0.74, roofW: 0.52, baseY: 0.66, roofY: 0.98, crownY: 1.04 },
      { z: 1.32, baseW: 0.62, roofW: 0.34, baseY: 0.58, roofY: 0.7, crownY: 0.72 },
    ],
    {
      archX: 1.02,
      cockpit: { centerZ: -0.08, floorY: 0.54, scale: 0.94, hasRollCage: true },
      frontFascia: { y: 0.28, z: 2.36, width: 1.02, height: 0.85, hasTieRods: true },
      splitter: { halfW: 1.02, depth: 0.38, y: 0.18, z: 2.18 },
      headlights: { x: 0.62, y: 0.4, z: 2.32, widthScale: 0.95, sweep: 0.34 },
      taillights: { x: 0.6, y: 0.68, z: -2.25, style: 'lightbar' },
      mirrors: { x: 0.96, y: 0.8, z: 0.58, mat: partMats.carbonMat },
      skirts: { x: 0.98, y: 0.2, zLen: 1.04 },
      diffuser: { y: 0.22, z: -2.22, widthScale: 0.96 },
    }
  );
  kit.addRearEngineBay(cycloneChassis, partMats, shadowCasterMeshes, castShadow, 0.72, -1.42, 3);
  kit.addAirfoilWing(cycloneChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.08, 1.06, -2.14, 0.38, 0.68, partMats.stripeMat, 0.2);

    },
    veneno: (venenoChassis) => {
  buildSculptedCar(
    venenoChassis,
    [
      { z: -2.32, sillW: 0.96, beltW: 1.12, deckW: 0.96, sillY: 0.22, beltY: 0.58, deckY: 0.74, crownY: 0.7 },
      { z: -1.34, sillW: 1.02, beltW: 1.16, deckW: 1.0, sillY: 0.2, beltY: 0.62, deckY: 0.8, crownY: 0.76 },
      { z: -0.1, sillW: 0.96, beltW: 1.08, deckW: 0.94, sillY: 0.2, beltY: 0.56, deckY: 0.72, crownY: 0.72 },
      { z: 1.34, sillW: 0.98, beltW: 1.12, deckW: 0.96, sillY: 0.2, beltY: 0.56, deckY: 0.7, crownY: 0.62 },
      { z: 2.44, sillW: 0.72, beltW: 0.78, deckW: 0.64, sillY: 0.18, beltY: 0.34, deckY: 0.38, crownY: 0.34 },
    ],
    [
      { z: -1.5, baseW: 0.74, roofW: 0.44, baseY: 0.7, roofY: 0.88, crownY: 0.92 },
      { z: -0.35, baseW: 0.78, roofW: 0.54, baseY: 0.68, roofY: 1.04, crownY: 1.1 },
      { z: 0.55, baseW: 0.72, roofW: 0.5, baseY: 0.66, roofY: 0.98, crownY: 1.04 },
      { z: 1.34, baseW: 0.58, roofW: 0.34, baseY: 0.58, roofY: 0.7, crownY: 0.72 },
    ],
    {
      archX: 1.04,
      archMat: partMats.carbonMat,
      cockpit: { centerZ: -0.1, floorY: 0.54, scale: 0.95, hasRollCage: true },
      frontFascia: { y: 0.28, z: 2.4, width: 1.06, height: 0.88, hasTieRods: true },
      splitter: { halfW: 1.1, depth: 0.44, y: 0.18, z: 2.2 },
      headlights: { x: 0.64, y: 0.4, z: 2.34, widthScale: 1.0, sweep: 0.36 },
      taillights: { x: 0.62, y: 0.68, z: -2.28, style: 'segmented' },
      mirrors: { x: 1.0, y: 0.8, z: 0.58, mat: partMats.stripeMat },
      skirts: { x: 1.0, y: 0.2, zLen: 1.06 },
      diffuser: { y: 0.22, z: -2.26, widthScale: 1.02 },
    }
  );
  addM(venenoChassis, sharkFinGeo, partMats.carbonMat, 0, 0.82, -1.25);
  kit.addRearEngineBay(venenoChassis, partMats, shadowCasterMeshes, castShadow, 0.74, -1.44, 4);
  kit.addCanards(venenoChassis, partMats, shadowCasterMeshes, castShadow, 0.92, 0.32, 2.24);
  kit.addAirfoilWing(venenoChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.32, 1.24, -2.22, 0.52, 0.76, partMats.carbonMat, 0.24, true);

    },
    breakout: (breakoutChassis) => {
  // Ultra-slammed Cyber Wedge Coupe with single full-width neon visor lightbar & twin tailfins
  const cyberVisorMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  const cyberRearMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f43f5e' }));
  buildSculptedCar(
    breakoutChassis,
    [
      { z: -2.42, sillW: 0.98, beltW: 1.08, deckW: 0.96, sillY: 0.18, beltY: 0.48, deckY: 0.6, crownY: 0.62 },
      { z: -1.34, sillW: 1.02, beltW: 1.14, deckW: 1.0, sillY: 0.17, beltY: 0.52, deckY: 0.64, crownY: 0.66 },
      { z: 0.0, sillW: 0.98, beltW: 1.08, deckW: 0.96, sillY: 0.16, beltY: 0.48, deckY: 0.6, crownY: 0.62 },
      { z: 1.34, sillW: 0.98, beltW: 1.08, deckW: 0.94, sillY: 0.16, beltY: 0.42, deckY: 0.52, crownY: 0.54 },
      { z: 2.52, sillW: 0.88, beltW: 0.92, deckW: 0.82, sillY: 0.15, beltY: 0.28, deckY: 0.34, crownY: 0.35 },
    ],
    [
      { z: -1.3, baseW: 0.78, roofW: 0.52, baseY: 0.58, roofY: 0.82, crownY: 0.85 },
      { z: -0.25, baseW: 0.82, roofW: 0.58, baseY: 0.58, roofY: 0.89, crownY: 0.92 },
      { z: 0.62, baseW: 0.78, roofW: 0.54, baseY: 0.56, roofY: 0.84, crownY: 0.86 },
      { z: 1.35, baseW: 0.68, roofW: 0.42, baseY: 0.5, roofY: 0.6, crownY: 0.62 },
    ],
    {
      archX: 1.04,
      roofMat: partMats.carbonMat,
      cockpit: { centerZ: -0.1, floorY: 0.46, scale: 0.94 },
      splitter: { halfW: 1.06, depth: 0.44, y: 0.15, z: 2.38, mat: partMats.carbonMat },
      taillights: { x: 0.68, y: 0.56, z: -2.4, style: 'lightbar' },
      skirts: { x: 1.02, y: 0.16, zLen: 1.12 },
      diffuser: { y: 0.18, z: -2.38, widthScale: 1.08 },
    }
  );
  // Signature recessed front nose pocket + full-width glowing cyan KITT/Cyber visor across the razor-flat nose
  addM(breakoutChassis, trackGeo(new THREE.BoxGeometry(1.68, 0.14, 0.12)), partMats.grilleMat, 0, 0.23, 2.47);
  addM(breakoutChassis, trackGeo(new THREE.BoxGeometry(1.76, 0.08, 0.14)), partMats.carbonMat, 0, 0.31, 2.49);
  addM(breakoutChassis, trackGeo(new THREE.BoxGeometry(1.68, 0.048, 0.06)), cyberVisorMat, 0, 0.31, 2.54);
  // Exposed black louvered turbine deck behind cabin + twin glowing cyan intake stripes
  for (let i = 0; i < 6; i++) {
    addM(breakoutChassis, trackGeo(new THREE.BoxGeometry(1.12, 0.03, 0.14)), partMats.carbonMat, 0, 0.72 - i * 0.02, -1.25 - i * 0.19, -0.16, 0, 0);
  }
  for (const sx of [-0.94, 0.94]) {
    // Swept vertical twin cyber tailfins instead of a normal wing
    markWing(addM(breakoutChassis, trackGeo(new THREE.BoxGeometry(0.08, 0.46, 0.88)), partMats.carbonMat, sx, 0.8, -2.06, -0.22, 0, sx * 0.14, true), 'endplate');
    markWing(addM(breakoutChassis, trackGeo(new THREE.BoxGeometry(0.03, 0.38, 0.05)), cyberRearMat, sx, 0.82, -2.46, -0.22, 0, sx * 0.14), 'endplate');
    addM(breakoutChassis, trackGeo(new THREE.BoxGeometry(0.04, 0.035, 2.15)), cyberVisorMat, sx * 1.06, 0.17, 0.0);
  }
  markWing(addM(breakoutChassis, trackGeo(new THREE.BoxGeometry(1.88, 0.05, 0.24)), partMats.stripeMat, 0, 0.98, -2.32, 0.12, 0, 0, true), 'blade');
    },
    merc: (mercChassis) => {
  // Tall Flat-Nose Armored SWAT / A-Team Van with flashing red/blue roof lightbar & diagonal stripe
  const sirenRed = trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444' }));
  const sirenBlue = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  const amberLamp = trackMat(new THREE.MeshBasicMaterial({ color: '#fbbf24' }));
  buildSculptedCar(
    mercChassis,
    [
      { z: -2.28, sillW: 1.02, beltW: 1.1, deckW: 1.06, sillY: 0.34, beltY: 0.96, deckY: 1.18, crownY: 1.2 },
      { z: -1.34, sillW: 1.06, beltW: 1.14, deckW: 1.08, sillY: 0.32, beltY: 0.96, deckY: 1.18, crownY: 1.2 },
      { z: 0.0, sillW: 1.04, beltW: 1.12, deckW: 1.08, sillY: 0.32, beltY: 0.96, deckY: 1.18, crownY: 1.2 },
      { z: 1.34, sillW: 1.04, beltW: 1.12, deckW: 1.06, sillY: 0.32, beltY: 0.94, deckY: 1.16, crownY: 1.18 },
      { z: 2.14, sillW: 0.98, beltW: 1.04, deckW: 0.98, sillY: 0.32, beltY: 0.9, deckY: 1.08, crownY: 1.1 },
    ],
    [
      { z: -2.2, baseW: 1.0, roofW: 0.92, baseY: 1.16, roofY: 1.84, crownY: 1.88 },
      { z: -0.6, baseW: 1.02, roofW: 0.94, baseY: 1.16, roofY: 1.86, crownY: 1.9 },
      { z: 0.92, baseW: 1.0, roofW: 0.92, baseY: 1.14, roofY: 1.82, crownY: 1.86 },
      { z: 1.72, baseW: 0.94, roofW: 0.8, baseY: 1.08, roofY: 1.34, crownY: 1.36 },
    ],
    {
      archX: 1.08,
      archMat: partMats.darkAlloyMat,
      roofMat: partMats.darkAlloyMat,
      pillarMat: partMats.paintMat,
      cockpit: { centerZ: 0.65, floorY: 0.92, scale: 1.06, hasRollCage: true },
      frontFascia: { y: 0.62, z: 2.16, width: 1.48, height: 1.55, hasTieRods: false },
      taillights: { x: 0.82, y: 1.04, z: -2.28, style: 'segmented' },
      mirrors: { x: 1.14, y: 1.28, z: 1.18, mat: partMats.darkAlloyMat },
      skirts: { x: 1.05, y: 0.3, zLen: 1.06, mat: partMats.darkAlloyMat },
      diffuser: { y: 0.34, z: -2.24, widthScale: 1.12 },
    }
  );
  // Armored solid rear side van panels tucked flush with the tapered canopy slope + bold diagonal accent stripes
  for (const sx of [-1, 1]) {
    addM(mercChassis, trackGeo(new THREE.BoxGeometry(0.06, 0.66, 2.34)), partMats.paintMat, sx * 0.96, 1.5, -0.96, 0, 0, sx * 0.11, true);
    addM(mercChassis, trackGeo(new THREE.BoxGeometry(0.045, 0.2, 3.62)), partMats.stripeMat, sx * 1.09, 0.86, -0.1, 0, 0, 0);
    addM(mercChassis, trackGeo(new THREE.BoxGeometry(0.05, 0.2, 1.4)), partMats.stripeMat, sx * 1.01, 1.42, -1.45, -0.58, 0, sx * 0.11);
  }
  // Dual square classic van headlights + amber turn signals
  for (const sx of [-0.74, 0.74]) {
    addM(mercChassis, trackGeo(new THREE.BoxGeometry(0.34, 0.22, 0.1)), partMats.chromeMat, sx, 0.86, 2.15);
    addM(mercChassis, trackGeo(new THREE.BoxGeometry(0.26, 0.15, 0.05)), partMats.headlightMat, sx, 0.86, 2.2);
    addM(mercChassis, trackGeo(new THREE.BoxGeometry(0.18, 0.1, 0.05)), amberLamp, sx, 0.66, 2.19);
  }
  // Heavy rooftop tactical red/blue emergency beacon lightbar + rear roof rails
  addM(mercChassis, trackGeo(new THREE.BoxGeometry(1.42, 0.16, 0.32)), partMats.darkAlloyMat, 0, 1.96, 0.66, 0, 0, 0, true);
  addM(mercChassis, trackGeo(new THREE.BoxGeometry(0.56, 0.14, 0.34)), sirenRed, -0.38, 1.97, 0.66);
  addM(mercChassis, trackGeo(new THREE.BoxGeometry(0.56, 0.14, 0.34)), sirenBlue, 0.38, 1.97, 0.66);
  // Roof spoiler wing on rear of van + open tubular steel front push-bumper (so headlights & grille stay visible)
  markWing(addM(mercChassis, trackGeo(new THREE.BoxGeometry(1.92, 0.12, 0.38)), partMats.stripeMat, 0, 1.96, -2.14, 0.22, 0, 0, true), 'blade');
  addM(mercChassis, trackGeo(new THREE.BoxGeometry(2.02, 0.16, 0.22)), partMats.darkAlloyMat, 0, 0.42, 2.28, 0, 0, 0, true);
  addM(mercChassis, trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 1.88, 10)), partMats.darkAlloyMat, 0, 0.78, 2.34, 0, 0, Math.PI / 2, true);
  addM(mercChassis, trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 1.12, 10)), partMats.darkAlloyMat, 0, 0.98, 2.32, 0, 0, Math.PI / 2, true);
  for (const bx of [-0.9, -0.44, 0.44, 0.9]) {
    const h = Math.abs(bx) < 0.6 ? 0.62 : 0.42;
    const cy = Math.abs(bx) < 0.6 ? 0.7 : 0.6;
    addM(mercChassis, trackGeo(new THREE.BoxGeometry(0.08, h, 0.12)), partMats.darkAlloyMat, bx, cy, 2.31, 0, 0, 0, true);
  }
  // Enclosed armored rear van double-doors + center seam + twin small tinted windows behind the ladder
  addM(mercChassis, trackGeo(new THREE.BoxGeometry(1.88, 0.72, 0.09)), partMats.paintMat, 0, 1.5, -2.2, 0, 0, 0, true);
  addM(mercChassis, trackGeo(new THREE.BoxGeometry(0.035, 1.48, 0.04)), partMats.darkAlloyMat, 0, 1.12, -2.26);
  for (const wx of [-0.46, 0.46]) {
    addM(mercChassis, trackGeo(new THREE.BoxGeometry(0.62, 0.34, 0.05)), partMats.darkAlloyMat, wx, 1.58, -2.24);
    addM(mercChassis, trackGeo(new THREE.BoxGeometry(0.54, 0.27, 0.04)), partMats.glassMat, wx, 1.58, -2.26);
  }
  // Rear boarding ladder on back left door
  for (const lx of [-0.54, -0.26]) {
    addM(mercChassis, trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.35, 8)), partMats.chromeMat, lx, 1.18, -2.35);
  }
  for (let r = 0; r < 5; r++) {
    addM(mercChassis, trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 6)), partMats.chromeMat, -0.4, 0.68 + r * 0.26, -2.35, 0, 0, Math.PI / 2);
  }
    },
    takumi: (takumiChassis) => {
  // Widebody JDM Drift Tuner: contrasting carbon hood/roof, giant front-mount turbo intercooler, amber fogs, neon pink skirts
  const fogAmberMat = trackMat(new THREE.MeshBasicMaterial({ color: '#facc15' }));
  const driftGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f472b6' }));
  const pipeBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: '#0ea5e9', metalness: 0.7, roughness: 0.22 }));
  buildSculptedCar(
    takumiChassis,
    [
      { z: -2.06, sillW: 0.98, beltW: 1.08, deckW: 0.92, sillY: 0.22, beltY: 0.66, deckY: 0.84, crownY: 0.88 },
      { z: -1.34, sillW: 1.06, beltW: 1.16, deckW: 0.96, sillY: 0.21, beltY: 0.68, deckY: 0.86, crownY: 0.9 },
      { z: 0.0, sillW: 0.96, beltW: 1.04, deckW: 0.9, sillY: 0.2, beltY: 0.64, deckY: 0.8, crownY: 0.84 },
      { z: 1.34, sillW: 1.04, beltW: 1.14, deckW: 0.94, sillY: 0.2, beltY: 0.64, deckY: 0.78, crownY: 0.82 },
      { z: 2.14, sillW: 0.88, beltW: 0.94, deckW: 0.78, sillY: 0.19, beltY: 0.46, deckY: 0.56, crownY: 0.58 },
    ],
    [
      { z: -1.72, baseW: 0.82, roofW: 0.64, baseY: 0.84, roofY: 1.24, crownY: 1.28 },
      { z: -0.45, baseW: 0.84, roofW: 0.66, baseY: 0.82, roofY: 1.28, crownY: 1.32 },
      { z: 0.48, baseW: 0.8, roofW: 0.62, baseY: 0.78, roofY: 1.22, crownY: 1.26 },
      { z: 1.16, baseW: 0.7, roofW: 0.48, baseY: 0.72, roofY: 0.88, crownY: 0.9 },
    ],
    {
      archX: 1.08,
      archMat: partMats.carbonMat,
      roofMat: partMats.carbonMat,
      cockpit: { centerZ: -0.2, floorY: 0.64, scale: 0.98, hasRollCage: true },
      splitter: { halfW: 1.04, depth: 0.38, y: 0.18, z: 2.04 },
      headlights: { x: 0.64, y: 0.52, z: 2.12, widthScale: 0.88, sweep: 0.34 },
      taillights: { x: 0.64, y: 0.78, z: -2.06, style: 'quad_rings' },
      mirrors: { x: 1.02, y: 0.9, z: 0.54, mat: partMats.carbonMat },
      skirts: { x: 1.02, y: 0.2, zLen: 1.0 },
      diffuser: { y: 0.22, z: -2.02, widthScale: 1.02 },
    }
  );
  // Full contrasting matte-black carbon fiber vented hood
  addM(takumiChassis, trackGeo(new THREE.BoxGeometry(1.16, 0.045, 0.96)), partMats.carbonMat, 0, 0.73, 1.56, 0.2, 0, 0);
  // Giant exposed silver front-mount turbo intercooler + bright blue turbo boost pipes
  addM(takumiChassis, trackGeo(new THREE.BoxGeometry(1.06, 0.26, 0.14)), partMats.chromeMat, 0, 0.31, 2.14);
  for (const sx of [-0.58, 0.58]) {
    addM(takumiChassis, trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.24, 8)), pipeBlueMat, sx, 0.31, 2.11, 0, 0, Math.PI / 2);
    // Round yellow JDM bumper fog lamps
    addM(takumiChassis, trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 12)), fogAmberMat, sx * 1.18, 0.36, 2.14, Math.PI / 2, 0, 0);
    // Glowing neon pink drift underglow bars along side skirts
    addM(takumiChassis, trackGeo(new THREE.BoxGeometry(0.04, 0.04, 1.95)), driftGlowMat, sx * 1.84, 0.2, 0.0);
  }
  kit.addCanards(takumiChassis, partMats, shadowCasterMeshes, castShadow, 0.94, 0.34, 1.98);
  // Towering wide tilted JDM GT time-attack wing
  kit.addAirfoilWing(takumiChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.28, 1.48, -1.96, 0.44, 0.68, partMats.carbonMat, 0.26, true);
    },
    scarab: (scarabChassis) => {
  // TRUE Spherical Mars-Rover Ball Buggy — ZERO car loaf! Round armored sphere pod + bubble canopy + exoskeleton struts + twin jet boosters
  const roverLampMat = trackMat(new THREE.MeshBasicMaterial({ color: '#fef08a' }));
  const boosterGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  // Lower flat armored chassis skid tub
  const tub = addM(scarabChassis, trackGeo(new THREE.CylinderGeometry(0.92, 0.78, 0.36, 18)), partMats.darkAlloyMat, 0, 0.44, 0, 0, 0, 0, true);
  nokiaKeepMeshes.add(tub);
  // Iconic spherical painted armored beetle hull (stretched slightly along Z)
  const hullGeo = trackGeo(new THREE.SphereGeometry(0.96, 24, 18));
  hullGeo.scale(1.0, 0.88, 1.24);
  const hull = addM(scarabChassis, hullGeo, partMats.paintMat, 0, 0.84, -0.04, 0, 0, 0, true);
  nokiaKeepMeshes.add(hull);
  // Contrasting accent racing band wrapping vertically flush around the elliptical sphere (X maps to Z after rotateY(PI/2))
  const bandGeo = trackGeo(new THREE.TorusGeometry(0.96, 0.078, 10, 32));
  bandGeo.scale(1.24, 0.88, 1.0);
  addM(scarabChassis, bandGeo, partMats.stripeMat, 0, 0.84, -0.04, 0, Math.PI / 2, 0);
  // Huge forward panoramic bubble-glass cockpit visor dome seated flush with dark backing rim
  const domeBaseGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.72, 0.09, 20));
  domeBaseGeo.scale(0.96, 1.0, 1.06);
  addM(scarabChassis, domeBaseGeo, partMats.darkAlloyMat, 0, 0.99, 0.21, 0.42, 0, 0);
  const domeGeo = trackGeo(new THREE.SphereGeometry(0.74, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54));
  domeGeo.scale(0.96, 0.88, 1.06);
  const dome = addM(scarabChassis, domeGeo, partMats.glassMat, 0, 0.99, 0.22, 0.42, 0, 0);
  nokiaKeepMeshes.add(dome);
  // Exposed tubular steel suspension wishbone arms connecting sphere pod directly to the 4 giant outward wheels (±1.24, ±1.02)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addM(scarabChassis, trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.98, 8)), partMats.darkAlloyMat, sx * 0.82, 0.56, sz * 0.68, sz * 0.34, 0, -sx * 1.18, true);
      addM(scarabChassis, trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.96, 8)), partMats.chromeMat, sx * 0.82, 0.78, sz * 0.68, sz * 0.28, 0, -sx * 0.92);
      // Coilover spring strut
      addM(scarabChassis, trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.42, 8)), partMats.stripeMat, sx * 0.92, 0.76, sz * 0.84, sz * 0.18, 0, -sx * 0.55);
    }
    // External curved steel roll-cage exo-hoops scaled to hug the elliptical sphere hull
    const hoop = trackGeo(new THREE.TorusGeometry(0.98, 0.042, 8, 24, Math.PI * 0.92));
    hoop.scale(1.16, 0.86, 1.0);
    addM(scarabChassis, hoop, partMats.darkAlloyMat, sx * 0.42, 0.84, -0.04, 0, Math.PI / 2, 0.12);
  }
  // Twin oversized round rover headlight pods sticking out on front bull-bumper
  addM(scarabChassis, trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 1.48, 10)), partMats.darkAlloyMat, 0, 0.56, 1.28, 0, 0, Math.PI / 2, true);
  for (const sx of [-0.46, 0.46]) {
    addM(scarabChassis, trackGeo(new THREE.CylinderGeometry(0.2, 0.18, 0.22, 16)), partMats.darkAlloyMat, sx, 0.78, 1.18, Math.PI / 2, 0, 0, true);
    addM(scarabChassis, trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 16)), roverLampMat, sx, 0.78, 1.28, Math.PI / 2, 0, 0);
  }
  // Twin angled dorsal jet-turbine booster pods + glowing rear brake lamps on the back of the sphere
  const roverTailMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444' }));
  for (const sx of [-0.48, 0.48]) {
    addM(scarabChassis, trackGeo(new THREE.CylinderGeometry(0.24, 0.19, 0.88, 14)), partMats.chromeMat, sx, 1.22, -0.82, Math.PI / 2 - 0.26, 0, 0, true);
    addM(scarabChassis, trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14)), boosterGlowMat, sx, 1.12, -1.24, Math.PI / 2 - 0.26, 0, 0);
    addM(scarabChassis, trackGeo(new THREE.BoxGeometry(0.26, 0.1, 0.08)), roverTailMat, sx * 0.76, 0.72, -1.16, 0, sx * 0.28, 0);
  }
  // Compact rooftop sensor dish / antenna fin
  addM(scarabChassis, trackGeo(new THREE.CylinderGeometry(0.02, 0.03, 0.54, 6)), partMats.chromeMat, 0, 1.82, -0.25, -0.22, 0, 0);
    },
    jager: (jagerChassis) => {
  // Classic European 911 GT Fastback: smooth teardrop roof, iconic BIG ROUND bug-eye headlights, wide whale-tail ducktail spoiler
  const warmLampMat = trackMat(new THREE.MeshBasicMaterial({ color: '#fef9c3' }));
  buildSculptedCar(
    jagerChassis,
    [
      { z: -2.24, sillW: 0.96, beltW: 1.08, deckW: 0.94, sillY: 0.22, beltY: 0.62, deckY: 0.78, crownY: 0.82 },
      { z: -1.34, sillW: 1.04, beltW: 1.18, deckW: 1.0, sillY: 0.21, beltY: 0.68, deckY: 0.86, crownY: 0.88 },
      { z: 0.0, sillW: 0.94, beltW: 1.02, deckW: 0.9, sillY: 0.21, beltY: 0.6, deckY: 0.76, crownY: 0.79 },
      { z: 1.34, sillW: 0.96, beltW: 1.06, deckW: 0.88, sillY: 0.21, beltY: 0.6, deckY: 0.72, crownY: 0.68 },
      { z: 2.28, sillW: 0.8, beltW: 0.88, deckW: 0.74, sillY: 0.2, beltY: 0.44, deckY: 0.54, crownY: 0.52 },
    ],
    [
      { z: -1.96, baseW: 0.78, roofW: 0.48, baseY: 0.78, roofY: 0.9, crownY: 0.93 },
      { z: -0.78, baseW: 0.8, roofW: 0.56, baseY: 0.78, roofY: 1.16, crownY: 1.22 },
      { z: 0.22, baseW: 0.76, roofW: 0.54, baseY: 0.74, roofY: 1.14, crownY: 1.2 },
      { z: 1.05, baseW: 0.66, roofW: 0.4, baseY: 0.66, roofY: 0.8, crownY: 0.82 },
    ],
    {
      archX: 1.04,
      cockpit: { centerZ: -0.25, floorY: 0.58, scale: 0.96 },
      frontFascia: { y: 0.34, z: 2.26, width: 1.08, hasTieRods: false },
      splitter: { halfW: 0.96, depth: 0.26, y: 0.19, z: 2.16 },
      taillights: { x: 0.66, y: 0.72, z: -2.24, style: 'lightbar' },
      mirrors: { x: 0.96, y: 0.84, z: 0.42 },
      skirts: { x: 0.96, y: 0.2, zLen: 1.02 },
      diffuser: { y: 0.23, z: -2.2, widthScale: 0.96 },
      racingStripe: { zCenter: 0.12, zLen: 3.8, y: 0.78, width: 0.32, twin: true },
    }
  );
  // Iconic Porsche raised front fender frog-eye round headlights with chrome rings
  for (const sx of [-0.66, 0.66]) {
    addM(jagerChassis, trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 0.56, 16)), partMats.paintMat, sx, 0.62, 1.86, Math.PI / 2 - 0.18, 0, 0, true);
    addM(jagerChassis, trackGeo(new THREE.TorusGeometry(0.165, 0.028, 10, 20)), partMats.chromeMat, sx, 0.67, 2.12, -0.35, 0, 0);
    addM(jagerChassis, trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 16)), warmLampMat, sx, 0.67, 2.11, Math.PI / 2 - 0.35, 0, 0);
  }
  // Classic wide sculpted Porsche Whale-Tail tea-tray spoiler (solid deck + black rubber perimeter rim)
  markWing(addM(jagerChassis, trackGeo(new THREE.BoxGeometry(1.78, 0.14, 0.62)), partMats.paintMat, 0, 0.92, -1.96, -0.14, 0, 0, true), 'blade');
  markWing(addM(jagerChassis, trackGeo(new THREE.BoxGeometry(1.88, 0.09, 0.68)), partMats.darkAlloyMat, 0, 0.97, -1.98, -0.14, 0, 0), 'endplate');
  markWing(addM(jagerChassis, trackGeo(new THREE.BoxGeometry(1.36, 0.04, 0.42)), partMats.grilleMat, 0, 1.01, -1.92, -0.14, 0, 0), 'blade');
    },
    mantis: (mantisChassis) => {
  // Open-Wheel Batmobile / Formula Spider with twin swept-forward bat-wing nose blades & exposed jet pods
  const batGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#fb923c' }));
  buildSculptedCar(
    mantisChassis,
    [
      { z: -2.4, sillW: 0.56, beltW: 0.62, deckW: 0.46, sillY: 0.2, beltY: 0.44, deckY: 0.62, crownY: 0.66 },
      { z: -0.95, sillW: 0.78, beltW: 0.84, deckW: 0.62, sillY: 0.2, beltY: 0.54, deckY: 0.74, crownY: 0.8 },
      { z: 0.25, sillW: 0.74, beltW: 0.8, deckW: 0.58, sillY: 0.2, beltY: 0.48, deckY: 0.66, crownY: 0.72 },
      { z: 1.15, sillW: 0.3, beltW: 0.34, deckW: 0.24, sillY: 0.22, beltY: 0.42, deckY: 0.54, crownY: 0.58 },
      { z: 2.52, sillW: 0.14, beltW: 0.16, deckW: 0.12, sillY: 0.18, beltY: 0.26, deckY: 0.3, crownY: 0.32 },
    ],
    null,
    {
      wells: { frontZ: 1.42, rearZ: -1.34, frontR: 0.46, rearR: 0.54, openWheel: true },
      taillights: { x: 0.18, y: 0.56, z: -2.38, style: 'segmented' },
      mirrors: { x: 0.76, y: 0.76, z: 0.45, mat: partMats.carbonMat },
      diffuser: { y: 0.2, z: -2.36, widthScale: 0.86 },
    }
  );
  kit.addCockpitInterior(mantisChassis, partMats, shadowCasterMeshes, castShadow, { centerZ: 0.08, floorY: 0.46, scale: 0.88, singleSeat: true, hasRollCage: false });
  kit.addFormulaSuspensionAndHalo(mantisChassis, partMats, shadowCasterMeshes, castShadow, 0.9, 0.16);
  // Visible driver helmet with glowing orange visor inside open cockpit
  addM(mantisChassis, trackGeo(new THREE.SphereGeometry(0.18, 14, 12)), partMats.darkAlloyMat, 0, 0.88, -0.05);
  addM(mantisChassis, trackGeo(new THREE.BoxGeometry(0.26, 0.09, 0.12)), batGlowMat, 0, 0.89, 0.09);
  // Dramatic twin swept-forward Bat-wing sidepod blades + twin rear turbine cowls
  for (const sx of [-1, 1]) {
    addM(mantisChassis, trackGeo(new THREE.BoxGeometry(0.28, 0.12, 1.38)), partMats.carbonMat, sx * 0.58, 0.32, 1.92, 0.04, sx * 0.26, 0, true);
    addM(mantisChassis, trackGeo(new THREE.BoxGeometry(0.05, 0.06, 1.18)), batGlowMat, sx * 0.72, 0.34, 1.92, 0.04, sx * 0.26, 0);
    addM(mantisChassis, trackGeo(new THREE.CylinderGeometry(0.2, 0.26, 1.15, 12)), partMats.darkAlloyMat, sx * 0.54, 0.72, -1.62, Math.PI / 2, 0, 0, true);
    addM(mantisChassis, trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 12)), batGlowMat, sx * 0.54, 0.72, -2.2, Math.PI / 2, 0, 0);
  }
  addM(mantisChassis, sharkFinGeo, partMats.stripeMat, 0, 0.72, -1.08);
  kit.addAirfoilWing(mantisChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.48, 0.24, 2.42, 0.42, 0.2, partMats.carbonMat, -0.08);
  kit.addAirfoilWing(mantisChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.26, 1.18, -2.28, 0.44, 0.38, partMats.stripeMat, 0.24);
    },
    ripper: (ripperChassis) => {
  // Mad-Max Wasteland Hot-Rod / Rat-Rod: chopped rearward cab, 6 towering chrome exhaust stacks, spiked front ramming plow!
  const rustSteelMat = trackMat(new THREE.MeshStandardMaterial({ color: '#78350f', metalness: 0.65, roughness: 0.58 }));
  const furnaceGlow = trackMat(new THREE.MeshBasicMaterial({ color: '#f97316' }));
  buildSculptedCar(
    ripperChassis,
    [
      { z: -2.24, sillW: 0.98, beltW: 1.08, deckW: 0.94, sillY: 0.3, beltY: 0.76, deckY: 0.92, crownY: 0.96 },
      { z: -1.34, sillW: 1.06, beltW: 1.14, deckW: 1.0, sillY: 0.28, beltY: 0.78, deckY: 0.96, crownY: 1.0 },
      { z: 0.0, sillW: 0.92, beltW: 0.98, deckW: 0.84, sillY: 0.25, beltY: 0.68, deckY: 0.84, crownY: 0.86 },
      { z: 1.34, sillW: 0.72, beltW: 0.74, deckW: 0.62, sillY: 0.24, beltY: 0.62, deckY: 0.74, crownY: 0.76 },
      { z: 2.24, sillW: 0.6, beltW: 0.62, deckW: 0.52, sillY: 0.24, beltY: 0.56, deckY: 0.68, crownY: 0.7 },
    ],
    [
      { z: -1.75, baseW: 0.8, roofW: 0.66, baseY: 0.9, roofY: 1.24, crownY: 1.28 },
      { z: -0.92, baseW: 0.82, roofW: 0.68, baseY: 0.88, roofY: 1.26, crownY: 1.3 },
      { z: -0.15, baseW: 0.78, roofW: 0.62, baseY: 0.84, roofY: 1.2, crownY: 1.24 },
      { z: 0.34, baseW: 0.7, roofW: 0.5, baseY: 0.78, roofY: 0.92, crownY: 0.94 },
    ],
    {
      archX: 1.05,
      archMat: rustSteelMat,
      roofMat: rustSteelMat,
      cockpit: { centerZ: -0.82, floorY: 0.72, scale: 0.94, hasRollCage: true },
      taillights: { x: 0.64, y: 0.84, z: -2.24, style: 'segmented' },
      diffuser: { y: 0.3, z: -2.2, widthScale: 1.02 },
    }
  );
  // Massive exposed chromed V8 engine blower sitting tall on the narrow hot-rod nose
  kit.addSuperchargerBlower(ripperChassis, partMats, shadowCasterMeshes, castShadow, 0.92, 1.34);
  addM(ripperChassis, trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.08)), furnaceGlow, 0, 1.22, 1.72);
  // 6 angled vertical chrome hot-rod exhaust zoomie stacks shooting out both sides of the hood!
  for (const sx of [-1, 1]) {
    for (let p = 0; p < 3; p++) {
      addM(
        ripperChassis,
        trackGeo(new THREE.CylinderGeometry(0.048, 0.042, 0.82, 8)),
        partMats.chromeMat,
        sx * 0.78,
        0.92 + p * 0.04,
        1.02 + p * 0.28,
        -0.38,
        0,
        -sx * 0.46,
        true
      );
    }
    // Round detached vintage hot-rod headlight pods mounted on solid chrome stalks
    addM(ripperChassis, trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.24, 8)), partMats.chromeMat, sx * 0.6, 0.62, 2.04, 0, 0, Math.PI / 2 - sx * 0.35);
    addM(ripperChassis, trackGeo(new THREE.CylinderGeometry(0.14, 0.12, 0.22, 12)), partMats.darkAlloyMat, sx * 0.72, 0.68, 2.04, Math.PI / 2, 0, 0);
    addM(ripperChassis, trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12)), furnaceGlow, sx * 0.72, 0.68, 2.15, Math.PI / 2, 0, 0);
  }
  // Classic vertical-slatted chrome hot-rod radiator grille filling the narrow front nose
  addM(ripperChassis, trackGeo(new THREE.BoxGeometry(0.96, 0.42, 0.08)), partMats.grilleMat, 0, 0.48, 2.24);
  addM(ripperChassis, trackGeo(new THREE.BoxGeometry(1.02, 0.05, 0.1)), partMats.chromeMat, 0, 0.68, 2.25);
  for (let g = -4; g <= 4; g++) {
    addM(ripperChassis, trackGeo(new THREE.BoxGeometry(0.028, 0.38, 0.05)), partMats.chromeMat, g * 0.1, 0.48, 2.27);
  }
  // Brutal spiked steel wasteland ramming plow / cowcatcher across front bumper
  addM(ripperChassis, trackGeo(new THREE.BoxGeometry(2.14, 0.34, 0.28)), rustSteelMat, 0, 0.36, 2.38, 0.38, 0, 0, true);
  for (let s = -4; s <= 4; s++) {
    addM(ripperChassis, trackGeo(new THREE.ConeGeometry(0.075, 0.38, 6)), partMats.chromeMat, s * 0.23, 0.34, 2.62, Math.PI / 2 + 0.15, 0, 0, true);
  }
  // Armored horizontal metal window louver slats across windshield
  for (let b = 0; b < 3; b++) {
    addM(ripperChassis, trackGeo(new THREE.BoxGeometry(1.18, 0.04, 0.08)), partMats.darkAlloyMat, 0, 0.98 + b * 0.1, 0.18 - b * 0.12);
  }
  // Oversized angled wasteland spare wheel mounted right on the rear deck
  kit.addBajaOffroadKit(ripperChassis, partMats, shadowCasterMeshes, castShadow, {
    spareY: 1.12,
    spareZ: -1.96,
  });
    },
    viper_acr: (viperAcrChassis) => {
  // BRAND NEW VEHICLE: Salt-Flats Land-Speed Fighter-Jet Dragster (bullet fuselage, jet canopy, huge tailfin, twin rocket afterburners!)
  const jetBurnMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  const beaconRedMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444' }));
  const noseAmberMat = trackMat(new THREE.MeshBasicMaterial({ color: '#fde047' }));
  // Long sleek central rocket fuselage
  const fuselage = addM(viperAcrChassis, trackGeo(new THREE.CylinderGeometry(0.46, 0.56, 3.85, 18)), partMats.paintMat, 0, 0.56, 0.02, Math.PI / 2, 0, 0, true);
  nokiaKeepMeshes.add(fuselage);
  // Pointed supersonic chrome nose cone + central glowing turbine intake ring
  addM(viperAcrChassis, trackGeo(new THREE.ConeGeometry(0.46, 1.18, 18)), partMats.paintMat, 0, 0.56, 2.52, Math.PI / 2, 0, 0, true);
  addM(viperAcrChassis, trackGeo(new THREE.ConeGeometry(0.16, 0.42, 12)), partMats.chromeMat, 0, 0.56, 3.12, Math.PI / 2, 0, 0);
  addM(viperAcrChassis, trackGeo(new THREE.TorusGeometry(0.46, 0.045, 10, 22)), partMats.stripeMat, 0, 0.56, 1.94);
  addM(viperAcrChassis, trackGeo(new THREE.TorusGeometry(0.42, 0.025, 8, 22)), noseAmberMat, 0, 0.56, 1.98);
  // Racing stripe running along top spine of the rocket tube
  addM(viperAcrChassis, trackGeo(new THREE.BoxGeometry(0.24, 0.05, 3.6)), partMats.stripeMat, 0, 1.04, 0.08);
  // Tear-drop fighter-jet bubble glass canopy seated flush with dark cockpit rim
  const canopyBaseGeo = trackGeo(new THREE.CylinderGeometry(0.41, 0.44, 0.07, 18));
  canopyBaseGeo.scale(0.86, 1.0, 2.12);
  addM(viperAcrChassis, canopyBaseGeo, partMats.darkAlloyMat, 0, 0.85, -0.05);
  const canopyGeo = trackGeo(new THREE.SphereGeometry(0.48, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55));
  canopyGeo.scale(0.86, 0.88, 2.15);
  const canopy = addM(viperAcrChassis, canopyGeo, partMats.glassMat, 0, 0.84, -0.05);
  nokiaKeepMeshes.add(canopy);
  // Wide swept carbon delta-wings connecting central fuselage to outrigger wheel struts
  for (const sx of [-1, 1]) {
    addM(viperAcrChassis, trackGeo(new THREE.BoxGeometry(0.95, 0.08, 1.28)), partMats.carbonMat, sx * 0.78, 0.44, -0.82, 0, sx * -0.28, 0, true);
    addM(viperAcrChassis, trackGeo(new THREE.BoxGeometry(0.62, 0.06, 0.54)), partMats.stripeMat, sx * 0.62, 0.34, 1.38, 0, sx * -0.32, 0, true);
    // Outrigger jet side-intake nacelles flanking the cockpit
    addM(viperAcrChassis, trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 1.95, 14)), partMats.darkAlloyMat, sx * 0.72, 0.56, -0.78, Math.PI / 2, 0, 0, true);
    addM(viperAcrChassis, trackGeo(new THREE.TorusGeometry(0.24, 0.032, 8, 16)), partMats.chromeMat, sx * 0.72, 0.56, 0.19);
    // Blazing twin afterburner exhaust nozzles!
    addM(viperAcrChassis, trackGeo(new THREE.CylinderGeometry(0.26, 0.22, 0.48, 14)), partMats.chromeMat, sx * 0.72, 0.56, -1.96, Math.PI / 2, 0, 0, true);
    addM(viperAcrChassis, trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.08, 14)), jetBurnMat, sx * 0.72, 0.56, -2.2, Math.PI / 2, 0, 0);
    // Sleek forward LED jet landing lights
    addM(viperAcrChassis, trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10)), noseAmberMat, sx * 0.66, 0.38, 1.66, Math.PI / 2, 0, 0);
  }
  // Center massive rocket booster bell
  addM(viperAcrChassis, trackGeo(new THREE.CylinderGeometry(0.38, 0.48, 0.58, 18)), partMats.darkAlloyMat, 0, 0.56, -2.14, Math.PI / 2, 0, 0, true);
  addM(viperAcrChassis, trackGeo(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 16)), jetBurnMat, 0, 0.56, -2.42, Math.PI / 2, 0, 0);
  // Towering vertical fighter-jet tail stabilizer fin (rotateY(-PI/2) maps negative X to negative Z rear!)
  const tailShape = new THREE.Shape();
  tailShape.moveTo(-2.22, 0.92);
  tailShape.lineTo(-0.55, 0.92);
  tailShape.lineTo(-1.68, 2.08);
  tailShape.lineTo(-2.32, 2.04);
  tailShape.closePath();
  const tailGeo = trackGeo(new THREE.ExtrudeGeometry(tailShape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 1 }));
  tailGeo.translate(0, 0, -0.045);
  tailGeo.rotateY(-Math.PI / 2);
  tailGeo.computeVertexNormals();
  addM(viperAcrChassis, tailGeo, partMats.paintMat, 0, 0, 0, 0, 0, 0, true);
  addM(viperAcrChassis, trackGeo(new THREE.BoxGeometry(0.12, 0.08, 0.24)), beaconRedMat, 0, 2.08, -2.02);
  // Compact horizontal jet elevator tailplane near top of fin
  markWing(addM(viperAcrChassis, trackGeo(new THREE.BoxGeometry(1.72, 0.06, 0.34)), partMats.stripeMat, 0, 1.68, -2.08, 0.08, 0, 0, true), 'blade');
    },
    huracan_gt3: (huracanGt3Chassis) => {
  // BRAND NEW VEHICLE: Armored Tracked Cyber Rocket-Tank / Bulldozer (caterpillar tracks, angled dozer blade, hexagonal turret + twin plasma cannons!)
  const armorDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.72, metalness: 0.58 }));
  const trackRubberMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.92, metalness: 0.15 }));
  const hazardYellowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#facc15' }));
  const plasmaGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#22d3ee' }));
  // Heavy sloped central armored tank hull
  const lowerHull = addM(huracanGt3Chassis, trackGeo(new THREE.BoxGeometry(1.56, 0.58, 3.72)), partMats.paintMat, 0, 0.56, -0.04, 0, 0, 0, true);
  nokiaKeepMeshes.add(lowerHull);
  // Sloped front glacis armor plate + rear armored engine deck
  addM(huracanGt3Chassis, trackGeo(new THREE.BoxGeometry(1.54, 0.28, 0.96)), partMats.paintMat, 0, 0.72, 1.88, 0.42, 0, 0, true);
  addM(huracanGt3Chassis, trackGeo(new THREE.BoxGeometry(1.48, 0.16, 1.12)), armorDarkMat, 0, 0.9, -1.26, 0, 0, 0, true);
  // Reactive armor side skirts + yellow hazard markings
  for (const sx of [-1, 1]) {
    // MASSIVE armored caterpillar tank-track pods wrapping around both sides!
    const trackPod = addM(huracanGt3Chassis, trackGeo(new THREE.BoxGeometry(0.62, 0.78, 3.88)), trackRubberMat, sx * 1.04, 0.42, -0.02, 0, 0, 0, true);
    nokiaKeepMeshes.add(trackPod);
    // Front & rear angled track drive sprockets
    addM(huracanGt3Chassis, trackGeo(new THREE.CylinderGeometry(0.39, 0.39, 0.64, 14)), trackRubberMat, sx * 1.04, 0.44, 1.92, 0, 0, Math.PI / 2, true);
    addM(huracanGt3Chassis, trackGeo(new THREE.CylinderGeometry(0.39, 0.39, 0.64, 14)), trackRubberMat, sx * 1.04, 0.44, -1.94, 0, 0, Math.PI / 2, true);
    // Upper armored steel track fender guards
    addM(huracanGt3Chassis, trackGeo(new THREE.BoxGeometry(0.72, 0.14, 4.18)), partMats.paintMat, sx * 1.05, 0.86, -0.02, 0, 0, 0, true);
    addM(huracanGt3Chassis, trackGeo(new THREE.BoxGeometry(0.06, 0.22, 3.45)), armorDarkMat, sx * 1.38, 0.76, -0.02);
    // 5 visible tank road-wheel hubs with glowing yellow rims along each track!
    for (let w = -2; w <= 2; w++) {
      addM(huracanGt3Chassis, trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12)), armorDarkMat, sx * 1.36, 0.3, w * 0.74, 0, 0, Math.PI / 2);
      addM(huracanGt3Chassis, trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10)), hazardYellowMat, sx * 1.37, 0.3, w * 0.74, 0, 0, Math.PI / 2);
    }
    // Chunky horizontal steel tread ribs along top & front of caterpillar tracks
    for (let t = -5; t <= 5; t++) {
      addM(huracanGt3Chassis, trackGeo(new THREE.BoxGeometry(0.65, 0.04, 0.1)), armorDarkMat, sx * 1.04, 0.81, t * 0.34);
    }
    // Dual front armored LED floodlights
    addM(huracanGt3Chassis, trackGeo(new THREE.BoxGeometry(0.32, 0.14, 0.12)), hazardYellowMat, sx * 0.56, 0.78, 1.98);
    // Twin rear armored engine exhaust stacks
    addM(huracanGt3Chassis, trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.44, 10)), partMats.chromeMat, sx * 0.52, 1.04, -1.78, -0.42, 0, 0, true);
  }
  // Brutal angled steel FRONT BULLDOZER RAMMING BLADE with yellow hazard stripes!
  addM(huracanGt3Chassis, trackGeo(new THREE.BoxGeometry(2.68, 0.56, 0.18)), armorDarkMat, 0, 0.36, 2.52, -0.34, 0, 0, true);
  addM(huracanGt3Chassis, trackGeo(new THREE.BoxGeometry(2.74, 0.12, 0.26)), partMats.chromeMat, 0, 0.14, 2.62, -0.1, 0, 0);
  for (let h = -3; h <= 3; h += 2) {
    addM(huracanGt3Chassis, trackGeo(new THREE.BoxGeometry(0.24, 0.42, 0.06)), hazardYellowMat, h * 0.34, 0.38, 2.6, -0.34, 0, 0.24);
  }
  // Hydraulic arms pushing the dozer blade
  for (const sx of [-0.74, 0.74]) {
    addM(huracanGt3Chassis, trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.78, 8)), partMats.chromeMat, sx, 0.4, 2.18, Math.PI / 2, 0, 0);
  }
  // Iconic HEXAGONAL TOP TANK TURRET with glowing cyan commander visor & TWIN PLASMA RAILGUN CANNONS!
  const turret = addM(huracanGt3Chassis, trackGeo(new THREE.CylinderGeometry(0.76, 0.96, 0.54, 6)), partMats.paintMat, 0, 1.16, -0.14, 0, Math.PI / 6, 0, true);
  nokiaKeepMeshes.add(turret);
  addM(huracanGt3Chassis, trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 0.16, 10)), armorDarkMat, 0.22, 1.48, -0.24, 0, 0, 0, true);
  addM(huracanGt3Chassis, trackGeo(new THREE.BoxGeometry(0.72, 0.11, 0.08)), plasmaGlowMat, 0, 1.24, 0.66);
  // Twin long plasma cannon barrels projecting forward over the hood
  for (const bx of [-0.24, 0.24]) {
    addM(huracanGt3Chassis, trackGeo(new THREE.CylinderGeometry(0.085, 0.105, 1.92, 12)), armorDarkMat, bx, 1.18, 1.46, Math.PI / 2, 0, 0, true);
    addM(huracanGt3Chassis, trackGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.22, 12)), partMats.chromeMat, bx, 1.18, 2.34, Math.PI / 2, 0, 0);
    addM(huracanGt3Chassis, trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 10)), plasmaGlowMat, bx, 1.18, 2.45, Math.PI / 2, 0, 0);
  }
  // Rear armored radiator grille & twin glowing red tank brake lamps
  const tankTailMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444' }));
  addM(huracanGt3Chassis, trackGeo(new THREE.BoxGeometry(1.18, 0.34, 0.1)), armorDarkMat, 0, 0.56, -1.92);
  for (const sx of [-0.58, 0.58]) {
    addM(huracanGt3Chassis, trackGeo(new THREE.BoxGeometry(0.28, 0.12, 0.08)), tankTailMat, sx, 0.72, -1.93);
  }
  // Twin tactical radio whip antennas on back of turret
  addM(huracanGt3Chassis, trackGeo(new THREE.CylinderGeometry(0.015, 0.025, 0.85, 6)), partMats.chromeMat, -0.46, 1.82, -0.68, -0.18, 0, 0);
    },
    gtr_nismo: (gtrNismoChassis) => {
  // Track-Spec GT-R NISMO: huge black trapezoid V-motion grille, bright crimson NISMO aero trim wrapping entire car, carbon roof & trunk
  const nismoRedMat = trackMat(new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#991b1b', emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.35 }));
  buildSculptedCar(
    gtrNismoChassis,
    [
      { z: -2.24, sillW: 0.96, beltW: 1.06, deckW: 0.92, sillY: 0.23, beltY: 0.68, deckY: 0.84, crownY: 0.86 },
      { z: -1.34, sillW: 1.02, beltW: 1.12, deckW: 0.96, sillY: 0.22, beltY: 0.7, deckY: 0.86, crownY: 0.88 },
      { z: 0.0, sillW: 0.95, beltW: 1.04, deckW: 0.9, sillY: 0.21, beltY: 0.66, deckY: 0.82, crownY: 0.84 },
      { z: 1.34, sillW: 0.98, beltW: 1.08, deckW: 0.92, sillY: 0.21, beltY: 0.66, deckY: 0.78, crownY: 0.8 },
      { z: 2.3, sillW: 0.88, beltW: 0.92, deckW: 0.78, sillY: 0.2, beltY: 0.5, deckY: 0.6, crownY: 0.62 },
    ],
    [
      { z: -1.42, baseW: 0.78, roofW: 0.58, baseY: 0.82, roofY: 1.18, crownY: 1.2 },
      { z: -0.32, baseW: 0.82, roofW: 0.62, baseY: 0.82, roofY: 1.22, crownY: 1.25 },
      { z: 0.52, baseW: 0.78, roofW: 0.58, baseY: 0.78, roofY: 1.16, crownY: 1.19 },
      { z: 1.16, baseW: 0.68, roofW: 0.44, baseY: 0.72, roofY: 0.88, crownY: 0.9 },
    ],
    {
      archX: 1.04,
      roofMat: partMats.carbonMat,
      cockpit: { centerZ: -0.22, floorY: 0.64, scale: 0.98, hasRollCage: true },
      frontFascia: { y: 0.38, z: 2.29, width: 1.18, height: 1.35, hasTieRods: true },
      splitter: { halfW: 1.02, depth: 0.36, y: 0.19, z: 2.18, mat: partMats.carbonMat },
      headlights: { x: 0.68, y: 0.56, z: 2.26, widthScale: 0.92, sweep: 0.36 },
      taillights: { x: 0.62, y: 0.78, z: -2.22, style: 'quad_rings' },
      mirrors: { x: 1.0, y: 0.88, z: 0.52, mat: nismoRedMat },
      skirts: { x: 0.99, y: 0.2, zLen: 1.04, mat: partMats.carbonMat },
      diffuser: { y: 0.24, z: -2.18, widthScale: 0.98 },
    }
  );
  // Signature giant black center GT-R front nose mouth + iconic bright crimson NISMO lower trim wrap
  addM(gtrNismoChassis, trackGeo(new THREE.BoxGeometry(0.92, 0.38, 0.09)), partMats.carbonMat, 0, 0.39, 2.31);
  addM(gtrNismoChassis, trackGeo(new THREE.BoxGeometry(2.02, 0.048, 0.12)), nismoRedMat, 0, 0.2, 2.34);
  addM(gtrNismoChassis, trackGeo(new THREE.BoxGeometry(0.28, 0.06, 0.06)), nismoRedMat, 0.24, 0.48, 2.36);
  for (const sx of [-1, 1]) {
    addM(gtrNismoChassis, trackGeo(new THREE.BoxGeometry(0.048, 0.048, 2.1)), nismoRedMat, sx * 1.03, 0.21, 0.0);
    // Fender heat-extractor vents in carbon
    addM(gtrNismoChassis, trackGeo(new THREE.BoxGeometry(0.06, 0.28, 0.18)), partMats.carbonMat, sx * 1.02, 0.56, 0.78, 0, 0, 0);
    // Bold crimson GT wing endplates
    markWing(addM(gtrNismoChassis, trackGeo(new THREE.BoxGeometry(0.045, 0.3, 0.48)), nismoRedMat, sx * 1.09, 1.24, -2.14), 'endplate');
  }
  // Dual NACA hood ducts + carbon rear trunk panel
  for (const sx of [-0.36, 0.36]) {
    addM(gtrNismoChassis, trackGeo(new THREE.BoxGeometry(0.22, 0.035, 0.34)), partMats.carbonMat, sx, 0.77, 1.48, 0.14, 0, 0);
  }
  addM(gtrNismoChassis, trackGeo(new THREE.BoxGeometry(1.42, 0.04, 0.62)), partMats.carbonMat, 0, 0.87, -1.84);
  kit.addCanards(gtrNismoChassis, partMats, shadowCasterMeshes, castShadow, 0.94, 0.34, 2.12);
  kit.addAirfoilWing(gtrNismoChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.18, 1.24, -2.14, 0.4, 0.64, partMats.carbonMat, 0.2);
    },
    mustang_dark: (mustangDarkChassis) => {
  buildSculptedCar(
    mustangDarkChassis,
    [
      { z: -2.26, sillW: 0.94, beltW: 1.04, deckW: 0.9, sillY: 0.24, beltY: 0.66, deckY: 0.8, crownY: 0.83 },
      { z: -1.34, sillW: 1.0, beltW: 1.1, deckW: 0.94, sillY: 0.23, beltY: 0.68, deckY: 0.82, crownY: 0.85 },
      { z: 0.0, sillW: 0.94, beltW: 1.02, deckW: 0.88, sillY: 0.22, beltY: 0.64, deckY: 0.78, crownY: 0.81 },
      { z: 1.34, sillW: 0.96, beltW: 1.06, deckW: 0.9, sillY: 0.22, beltY: 0.64, deckY: 0.76, crownY: 0.79 },
      { z: 2.34, sillW: 0.86, beltW: 0.9, deckW: 0.76, sillY: 0.22, beltY: 0.48, deckY: 0.58, crownY: 0.6 },
    ],
    [
      { z: -1.62, baseW: 0.76, roofW: 0.52, baseY: 0.78, roofY: 1.04, crownY: 1.08 },
      { z: -0.52, baseW: 0.8, roofW: 0.6, baseY: 0.78, roofY: 1.14, crownY: 1.18 },
      { z: 0.32, baseW: 0.76, roofW: 0.56, baseY: 0.74, roofY: 1.1, crownY: 1.14 },
      { z: 1.02, baseW: 0.66, roofW: 0.42, baseY: 0.68, roofY: 0.84, crownY: 0.86 },
    ],
    {
      archX: 1.02,
      cockpit: { centerZ: -0.25, floorY: 0.62, scale: 0.98, hasRollCage: true },
      frontFascia: { y: 0.38, z: 2.34, width: 1.14, height: 1.15, hasTieRods: true },
      splitter: { halfW: 0.98, depth: 0.34, y: 0.21, z: 2.2 },
      headlights: { x: 0.64, y: 0.52, z: 2.32, widthScale: 0.96, sweep: 0.14 },
      taillights: { x: 0.62, y: 0.74, z: -2.24, style: 'segmented' },
      mirrors: { x: 0.98, y: 0.86, z: 0.46 },
      skirts: { x: 0.97, y: 0.21, zLen: 1.04 },
      diffuser: { y: 0.24, z: -2.2, widthScale: 0.98 },
      racingStripe: { zCenter: 1.62, zLen: 1.15, y: 0.72, width: 0.38, twin: false },
    }
  );
  // Classic American Muscle signature: massive protruding chrome V8 Supercharger blower + rear window louvers + ducktail!
  kit.addSuperchargerBlower(mustangDarkChassis, partMats, shadowCasterMeshes, castShadow, 0.8, 1.46);
  for (let i = 0; i < 5; i++) {
    addM(mustangDarkChassis, trackGeo(new THREE.BoxGeometry(1.18 - i * 0.04, 0.032, 0.11)), partMats.darkAlloyMat, 0, 1.08 - i * 0.055, -0.82 - i * 0.16, -0.32, 0, 0);
  }
  for (const side of [-1, 1]) {
    addM(mustangDarkChassis, trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.95, 10)), partMats.chromeMat, side * 1.0, 0.26, -0.1, Math.PI / 2, 0, 0);
  }
  // Aggressive angled muscle ducktail lip spoiler instead of generic high wing
  markWing(addM(mustangDarkChassis, trackGeo(new THREE.BoxGeometry(1.94, 0.22, 0.28)), partMats.darkAlloyMat, 0, 0.9, -2.22, -0.48, 0, 0, true), 'blade');

    },
    raptor_baja: (raptorBajaChassis) => {
  // TRUE Open-Bed Desert Pickup Truck: short forward crew cab, recessed open black flatbed with spare tire, 5-lamp rollbar, 3 Raptor orange grille LEDs
  const raptorAmberMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f59e0b' }));
  const bajaFloodMat = trackMat(new THREE.MeshBasicMaterial({ color: '#fef08a' }));
  const bedLinerMat = trackMat(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.92, metalness: 0.08 }));
  buildSculptedCar(
    raptorBajaChassis,
    [
      { z: -2.34, sillW: 0.98, beltW: 1.08, deckW: 0.98, sillY: 0.38, beltY: 0.84, deckY: 0.9, crownY: 0.9 },
      { z: -1.34, sillW: 1.08, beltW: 1.18, deckW: 1.04, sillY: 0.36, beltY: 0.86, deckY: 0.92, crownY: 0.92 },
      { z: -0.2, sillW: 1.02, beltW: 1.1, deckW: 1.0, sillY: 0.34, beltY: 0.86, deckY: 1.0, crownY: 1.02 },
      { z: 1.34, sillW: 1.06, beltW: 1.16, deckW: 1.02, sillY: 0.34, beltY: 0.86, deckY: 1.0, crownY: 1.04 },
      { z: 2.32, sillW: 0.96, beltW: 1.04, deckW: 0.94, sillY: 0.36, beltY: 0.8, deckY: 0.92, crownY: 0.94 },
    ],
    [
      { z: -0.34, baseW: 0.9, roofW: 0.78, baseY: 1.0, roofY: 1.56, crownY: 1.6 },
      { z: 0.36, baseW: 0.9, roofW: 0.78, baseY: 1.0, roofY: 1.58, crownY: 1.62 },
      { z: 0.88, baseW: 0.86, roofW: 0.72, baseY: 0.98, roofY: 1.52, crownY: 1.56 },
      { z: 1.36, baseW: 0.8, roofW: 0.62, baseY: 0.94, roofY: 1.1, crownY: 1.12 },
    ],
    {
      archX: 1.1,
      archMat: partMats.darkAlloyMat,
      cockpit: { centerZ: 0.36, floorY: 0.84, scale: 1.0, hasRollCage: true },
      frontFascia: { y: 0.62, z: 2.32, width: 1.48, height: 1.45, hasTieRods: false },
      headlights: { x: 0.76, y: 0.76, z: 2.28, widthScale: 0.88, sweep: 0.04, twin: true },
      taillights: { x: 0.76, y: 0.8, z: -2.34, style: 'segmented' },
      mirrors: { x: 1.08, y: 1.12, z: 0.88, mat: partMats.darkAlloyMat },
      skirts: { x: 1.04, y: 0.32, zLen: 1.02, mat: partMats.darkAlloyMat },
      diffuser: { y: 0.36, z: -2.3, widthScale: 1.04 },
    }
  );
  // Open black-lined pickup truck cargo bed walls behind the short cab
  addM(raptorBajaChassis, trackGeo(new THREE.BoxGeometry(1.76, 0.08, 1.88)), bedLinerMat, 0, 0.94, -1.36);
  for (const sx of [-0.94, 0.94]) {
    addM(raptorBajaChassis, trackGeo(new THREE.BoxGeometry(0.14, 0.24, 1.92)), partMats.paintMat, sx, 1.04, -1.36, 0, 0, 0, true);
    // Steel Baja headache-rack rollbar braces aligned cleanly from top hoop down into the bed
    addM(raptorBajaChassis, trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 1.28, 8)), partMats.darkAlloyMat, sx * 0.85, 1.36, -0.98, 1.01, 0, 0, true);
  }
  addM(raptorBajaChassis, trackGeo(new THREE.BoxGeometry(1.96, 0.24, 0.14)), partMats.paintMat, 0, 1.04, -2.28, 0, 0, 0, true);
  // Tall tubular steel Baja rollbar behind cab with 5 big round yellow desert floodlights!
  addM(raptorBajaChassis, trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 1.66, 8)), partMats.darkAlloyMat, 0, 1.72, -0.44, 0, 0, Math.PI / 2, true);
  for (const sx of [-0.8, 0.8]) {
    addM(raptorBajaChassis, trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.72, 8)), partMats.darkAlloyMat, sx, 1.36, -0.44, 0, 0, 0, true);
  }
  for (let l = -2; l <= 2; l++) {
    addM(raptorBajaChassis, trackGeo(new THREE.CylinderGeometry(0.11, 0.09, 0.12, 12)), partMats.darkAlloyMat, l * 0.34, 1.84, -0.42, Math.PI / 2, 0, 0);
    addM(raptorBajaChassis, trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.04, 12)), bajaFloodMat, l * 0.34, 1.84, -0.35, Math.PI / 2, 0, 0);
  }
  // Signature Ford Raptor 3 amber LED marker lights embedded in bold black grille + angled front silver skid plate
  addM(raptorBajaChassis, trackGeo(new THREE.BoxGeometry(1.44, 0.28, 0.1)), partMats.darkAlloyMat, 0, 0.74, 2.34);
  for (const lx of [-0.26, 0, 0.26]) {
    addM(raptorBajaChassis, trackGeo(new THREE.BoxGeometry(0.14, 0.055, 0.05)), raptorAmberMat, lx, 0.82, 2.39);
  }
  addM(raptorBajaChassis, trackGeo(new THREE.BoxGeometry(1.56, 0.34, 0.12)), partMats.alloyMat, 0, 0.38, 2.36, -0.58, 0, 0, true);
  kit.addBajaOffroadKit(raptorBajaChassis, partMats, shadowCasterMeshes, castShadow, {
    spareY: 1.18,
    spareZ: -1.58,
  });
    },
    monza_lmp: (monzaLmpChassis) => {
  buildSculptedCar(
    monzaLmpChassis,
    [
      { z: -2.32, sillW: 0.96, beltW: 1.08, deckW: 0.94, sillY: 0.19, beltY: 0.5, deckY: 0.64, crownY: 0.62 },
      { z: -1.34, sillW: 1.04, beltW: 1.14, deckW: 1.0, sillY: 0.19, beltY: 0.56, deckY: 0.72, crownY: 0.68 },
      { z: -0.05, sillW: 0.96, beltW: 1.04, deckW: 0.9, sillY: 0.18, beltY: 0.5, deckY: 0.64, crownY: 0.66 },
      { z: 1.34, sillW: 1.02, beltW: 1.12, deckW: 0.98, sillY: 0.19, beltY: 0.54, deckY: 0.68, crownY: 0.6 },
      { z: 2.38, sillW: 0.82, beltW: 0.88, deckW: 0.74, sillY: 0.18, beltY: 0.34, deckY: 0.4, crownY: 0.34 },
    ],
    [
      { z: -0.95, baseW: 0.56, roofW: 0.34, baseY: 0.62, roofY: 0.96, crownY: 1.02 },
      { z: -0.15, baseW: 0.6, roofW: 0.42, baseY: 0.62, roofY: 1.04, crownY: 1.1 },
      { z: 0.55, baseW: 0.56, roofW: 0.38, baseY: 0.6, roofY: 0.96, crownY: 1.02 },
      { z: 1.18, baseW: 0.46, roofW: 0.24, baseY: 0.52, roofY: 0.66, crownY: 0.68 },
    ],
    {
      archX: 1.04,
      cockpit: { centerZ: 0.05, floorY: 0.48, scale: 0.88, singleSeat: true, hasRollCage: false },
      frontFascia: { y: 0.24, z: 2.36, width: 0.94, height: 0.7, hasTieRods: true },
      splitter: { halfW: 1.1, depth: 0.42, y: 0.16, z: 2.2 },
      headlights: { x: 0.68, y: 0.46, z: 2.22, widthScale: 0.84, sweep: 0.3 },
      taillights: { x: 0.62, y: 0.6, z: -2.3, style: 'lightbar' },
      mirrors: { x: 0.86, y: 0.76, z: 0.62, mat: partMats.carbonMat },
      skirts: { x: 0.98, y: 0.18, zLen: 1.08 },
      diffuser: { y: 0.2, z: -2.28, widthScale: 1.04 },
    }
  );
  // True Le Mans LMP1 signature: giant full-length dorsal sail fin connecting roof to rear wing + vertical LED endurance blades
  const lmpSailShape = new THREE.Shape();
  lmpSailShape.moveTo(0, 0);
  lmpSailShape.lineTo(1.86, 0);
  lmpSailShape.lineTo(1.86, 0.48);
  lmpSailShape.lineTo(0.06, 0.44);
  lmpSailShape.closePath();
  const lmpSailGeo = trackGeo(new THREE.ExtrudeGeometry(lmpSailShape, { depth: 0.045, bevelEnabled: false }));
  lmpSailGeo.rotateY(Math.PI / 2);
  lmpSailGeo.computeVertexNormals();
  addM(monzaLmpChassis, lmpSailGeo, partMats.stripeMat, -0.022, 0.64, -0.34, 0, 0, 0, true);
  // Twin vertical fender endurance LED strips & huge tall LMP1 sideplates
  for (const side of [-1, 1]) {
    addM(monzaLmpChassis, trackGeo(new THREE.BoxGeometry(0.08, 0.14, 0.48)), partMats.headlightMat, side * 0.84, 0.62, 1.72, 0.32, 0, 0);
    markWing(addM(monzaLmpChassis, trackGeo(new THREE.BoxGeometry(0.05, 0.64, 0.68)), partMats.carbonMat, side * 1.12, 0.96, -2.18, 0, 0, 0, true), 'endplate');
  }
  addM(monzaLmpChassis, trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.54)), partMats.carbonMat, 0, 1.12, -0.15, 0, 0, 0, true);
  kit.addAirfoilWing(monzaLmpChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.28, 1.18, -2.22, 0.48, 0.72, partMats.carbonMat, 0.2);

    },
    countach_88: (countach88Chassis) => {
  buildSculptedCar(
    countach88Chassis,
    [
      { z: -2.26, sillW: 0.96, beltW: 1.06, deckW: 0.94, sillY: 0.22, beltY: 0.6, deckY: 0.74, crownY: 0.74 },
      { z: -1.34, sillW: 1.02, beltW: 1.14, deckW: 1.0, sillY: 0.21, beltY: 0.62, deckY: 0.76, crownY: 0.76 },
      { z: 0.0, sillW: 0.95, beltW: 1.04, deckW: 0.92, sillY: 0.2, beltY: 0.58, deckY: 0.72, crownY: 0.72 },
      { z: 1.34, sillW: 0.96, beltW: 1.06, deckW: 0.92, sillY: 0.2, beltY: 0.54, deckY: 0.64, crownY: 0.64 },
      { z: 2.36, sillW: 0.84, beltW: 0.88, deckW: 0.78, sillY: 0.19, beltY: 0.34, deckY: 0.38, crownY: 0.38 },
    ],
    [
      { z: -1.38, baseW: 0.78, roofW: 0.54, baseY: 0.72, roofY: 0.92, crownY: 0.94 },
      { z: -0.35, baseW: 0.8, roofW: 0.6, baseY: 0.7, roofY: 1.04, crownY: 1.06 },
      { z: 0.55, baseW: 0.76, roofW: 0.56, baseY: 0.68, roofY: 0.96, crownY: 0.98 },
      { z: 1.36, baseW: 0.64, roofW: 0.42, baseY: 0.58, roofY: 0.66, crownY: 0.68 },
    ],
    {
      archX: 1.03,
      cockpit: { centerZ: -0.1, floorY: 0.54, scale: 0.94 },
      frontFascia: { y: 0.28, z: 2.34, width: 1.06, height: 0.75 },
      splitter: { halfW: 0.96, depth: 0.28, y: 0.18, z: 2.22 },
      taillights: { x: 0.62, y: 0.66, z: -2.24, style: 'segmented' },
      mirrors: { x: 0.98, y: 0.82, z: 0.56 },
      skirts: { x: 0.96, y: 0.2, zLen: 1.04 },
      diffuser: { y: 0.22, z: -2.22, widthScale: 0.96 },
    }
  );
  // Iconic 1988 Countach: tall raised pop-up headlight boxes, giant box NACA shoulder air-scoops, slatted louvers & 3-pylon V-wing!
  for (const side of [-1, 1]) {
    addM(countach88Chassis, trackGeo(new THREE.BoxGeometry(0.38, 0.18, 0.34)), partMats.paintMat, side * 0.58, 0.58, 1.92, -0.06, 0, 0, true);
    addM(countach88Chassis, trackGeo(new THREE.BoxGeometry(0.32, 0.11, 0.04)), partMats.headlightMat, side * 0.58, 0.59, 2.1);
    // Giant boxy Countach rear shoulder scoops
    addM(countach88Chassis, trackGeo(new THREE.BoxGeometry(0.34, 0.26, 0.98)), partMats.paintMat, side * 0.94, 0.84, -0.96, 0, 0, 0, true);
    addM(countach88Chassis, trackGeo(new THREE.BoxGeometry(0.28, 0.18, 0.06)), partMats.darkAlloyMat, side * 0.94, 0.84, -0.46);
  }
  // Slatted black rear V12 deck louvers
  for (let i = 0; i < 6; i++) {
    addM(countach88Chassis, trackGeo(new THREE.BoxGeometry(1.12, 0.035, 0.11)), partMats.darkAlloyMat, 0, 0.84 - i * 0.02, -0.82 - i * 0.19, -0.22, 0, 0);
  }
  // Center third pylon + wide body-colored delta wing
  markWing(addM(countach88Chassis, trackGeo(new THREE.BoxGeometry(0.08, 0.42, 0.38)), partMats.paintMat, 0, 0.94, -2.14, -0.18, 0, 0, true), 'pylon');
  kit.addAirfoilWing(countach88Chassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.28, 1.18, -2.14, 0.48, 0.66, partMats.paintMat, 0.12);

    },
    impreza_wrc: (imprezaWrcChassis) => {
  buildSculptedCar(
    imprezaWrcChassis,
    [
      { z: -2.2, sillW: 0.92, beltW: 1.02, deckW: 0.88, sillY: 0.25, beltY: 0.68, deckY: 0.84, crownY: 0.88 },
      { z: -1.34, sillW: 1.0, beltW: 1.1, deckW: 0.92, sillY: 0.24, beltY: 0.7, deckY: 0.86, crownY: 0.9 },
      { z: 0.0, sillW: 0.94, beltW: 1.02, deckW: 0.88, sillY: 0.23, beltY: 0.68, deckY: 0.82, crownY: 0.86 },
      { z: 1.34, sillW: 0.96, beltW: 1.06, deckW: 0.88, sillY: 0.23, beltY: 0.66, deckY: 0.78, crownY: 0.82 },
      { z: 2.22, sillW: 0.84, beltW: 0.88, deckW: 0.74, sillY: 0.23, beltY: 0.5, deckY: 0.6, crownY: 0.62 },
    ],
    [
      { z: -1.45, baseW: 0.76, roofW: 0.58, baseY: 0.82, roofY: 1.24, crownY: 1.28 },
      { z: -0.42, baseW: 0.8, roofW: 0.64, baseY: 0.82, roofY: 1.28, crownY: 1.32 },
      { z: 0.48, baseW: 0.76, roofW: 0.58, baseY: 0.8, roofY: 1.24, crownY: 1.28 },
      { z: 1.16, baseW: 0.66, roofW: 0.44, baseY: 0.74, roofY: 0.9, crownY: 0.92 },
    ],
    {
      archX: 1.02,
      cockpit: { centerZ: -0.22, floorY: 0.66, scale: 0.98, hasRollCage: true },
      frontFascia: { y: 0.36, z: 2.2, width: 1.04, hasTieRods: false },
      splitter: { halfW: 0.94, depth: 0.28, y: 0.22, z: 2.1 },
      headlights: { x: 0.62, y: 0.54, z: 2.18, widthScale: 0.94, sweep: 0.2 },
      taillights: { x: 0.6, y: 0.78, z: -2.18, style: 'segmented' },
      mirrors: { x: 0.98, y: 0.9, z: 0.54, mat: partMats.carbonMat },
      skirts: { x: 0.96, y: 0.22, zLen: 1.0 },
      diffuser: { y: 0.25, z: -2.14, widthScale: 0.94 },
    }
  );
  // True WRC Rally icon: quad round glowing hood rally lamp pod, wide red mudflaps, giant STI scoop, twin-tier box wing & whip antenna!
  const mudflapMat = trackMat(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.7 }));
  addM(imprezaWrcChassis, trackGeo(new THREE.BoxGeometry(0.68, 0.14, 0.46)), partMats.paintMat, 0, 0.86, 1.46, 0.1, 0, 0, true);
  addM(imprezaWrcChassis, trackGeo(new THREE.BoxGeometry(0.56, 0.08, 0.06)), partMats.darkAlloyMat, 0, 0.87, 1.69);
  addM(imprezaWrcChassis, roofSnorkelGeo, partMats.carbonMat, 0, 1.35, 0.16);
  // Quad round rally light pod on the hood
  addM(imprezaWrcChassis, trackGeo(new THREE.BoxGeometry(1.12, 0.22, 0.24)), partMats.carbonMat, 0, 0.68, 2.02, 0.12, 0, 0, true);
  for (const lx of [-0.42, -0.14, 0.14, 0.42]) {
    addM(imprezaWrcChassis, trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 14)), partMats.darkAlloyMat, lx, 0.69, 2.13, Math.PI / 2, 0, 0);
    addM(imprezaWrcChassis, trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.03, 14)), partMats.headlightMat, lx, 0.69, 2.19, Math.PI / 2, 0, 0);
  }
  // Wide red WRC mudflaps behind all 4 wheels
  for (const side of [-1, 1]) {
    addM(imprezaWrcChassis, trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.03)), mudflapMat, side * 1.0, 0.24, 0.9, 0.12, 0, 0);
    addM(imprezaWrcChassis, trackGeo(new THREE.BoxGeometry(0.34, 0.36, 0.03)), mudflapMat, side * 1.02, 0.24, -1.82, 0.14, 0, 0);
    // Tall boxy WRC wing sideplates
    markWing(addM(imprezaWrcChassis, trackGeo(new THREE.BoxGeometry(0.06, 0.56, 0.46)), partMats.paintMat, side * 0.96, 1.12, -2.08, 0, 0, 0, true), 'endplate');
  }
  // Whip rally radio antenna on roof
  addM(imprezaWrcChassis, trackGeo(new THREE.CylinderGeometry(0.012, 0.02, 0.68, 6)), partMats.darkAlloyMat, -0.22, 1.62, -0.78, -0.18, 0, 0);
  kit.addAirfoilWing(imprezaWrcChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 1.98, 1.36, -2.08, 0.38, 0.54, partMats.stripeMat, 0.14);
  markWing(addM(imprezaWrcChassis, trackGeo(new THREE.BoxGeometry(1.9, 0.04, 0.24)), partMats.paintMat, 0, 1.12, -2.08, 0.1, 0, 0), 'blade');

    },
    bugatti_chiron: (bugattiChironChassis) => {
  buildSculptedCar(
    bugattiChironChassis,
    [
      { z: -2.3, sillW: 0.96, beltW: 1.1, deckW: 0.96, sillY: 0.22, beltY: 0.62, deckY: 0.76, crownY: 0.74 },
      { z: -1.34, sillW: 1.02, beltW: 1.16, deckW: 1.02, sillY: 0.21, beltY: 0.66, deckY: 0.82, crownY: 0.78 },
      { z: -0.05, sillW: 0.96, beltW: 1.06, deckW: 0.94, sillY: 0.2, beltY: 0.6, deckY: 0.76, crownY: 0.76 },
      { z: 1.34, sillW: 0.98, beltW: 1.12, deckW: 0.96, sillY: 0.2, beltY: 0.58, deckY: 0.72, crownY: 0.68 },
      { z: 2.38, sillW: 0.78, beltW: 0.84, deckW: 0.7, sillY: 0.19, beltY: 0.4, deckY: 0.48, crownY: 0.44 },
    ],
    [
      { z: -1.42, baseW: 0.76, roofW: 0.5, baseY: 0.74, roofY: 0.96, crownY: 1.0 },
      { z: -0.35, baseW: 0.8, roofW: 0.58, baseY: 0.74, roofY: 1.08, crownY: 1.13 },
      { z: 0.52, baseW: 0.74, roofW: 0.54, baseY: 0.7, roofY: 1.02, crownY: 1.06 },
      { z: 1.24, baseW: 0.62, roofW: 0.36, baseY: 0.62, roofY: 0.74, crownY: 0.76 },
    ],
    {
      archX: 1.04,
      cockpit: { centerZ: -0.15, floorY: 0.58, scale: 0.96 },
      frontFascia: { y: 0.34, z: 2.36, width: 0.62, height: 1.28, hasTieRods: false },
      splitter: { halfW: 0.98, depth: 0.34, y: 0.18, z: 2.22 },
      headlights: { x: 0.62, y: 0.45, z: 2.3, widthScale: 0.94, sweep: 0.22 },
      taillights: { x: 0.66, y: 0.7, z: -2.28, style: 'lightbar' },
      mirrors: { x: 0.98, y: 0.84, z: 0.54, mat: partMats.stripeMat },
      skirts: { x: 0.98, y: 0.2, zLen: 1.06 },
      diffuser: { y: 0.22, z: -2.26, widthScale: 1.02 },
    }
  );
  // Signature TWO-TONE split body accents (flush rear deck, tucked side intake panels & rear valance) + chrome C-curve arch
  const chironIceLed = trackMat(new THREE.MeshBasicMaterial({ color: '#e0f2fe' }));
  const chironGlossBlack = trackMat(new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.16, metalness: 0.82 }));
  addM(bugattiChironChassis, trackGeo(new THREE.BoxGeometry(1.36, 0.07, 1.24)), chironGlossBlack, 0, 0.78, -1.5, 0.03, 0, 0, true);
  addM(bugattiChironChassis, trackGeo(new THREE.BoxGeometry(1.76, 0.34, 0.1)), chironGlossBlack, 0, 0.46, -2.24);
  for (const sx of [-1, 1]) {
    addM(bugattiChironChassis, trackGeo(new THREE.BoxGeometry(0.07, 0.34, 1.04)), chironGlossBlack, sx * 1.0, 0.5, -0.96);
    const cArch = addM(bugattiChironChassis, chironCArchGeo, partMats.chromeMat, sx * 1.06, 0.64, -0.35);
    cArch.scale.set(1.42, 1.22, 1.18);
  }
  // Iconic Bugatti horseshoe chrome grille
  addM(bugattiChironChassis, trackGeo(new THREE.CylinderGeometry(0.28, 0.22, 0.1, 18)), chironGlossBlack, 0, 0.34, 2.36, Math.PI / 2, 0, 0);
  addM(
    bugattiChironChassis,
    trackGeo(new THREE.TorusGeometry(0.28, 0.042, 10, 22, Math.PI * 1.18)),
    partMats.chromeMat,
    0,
    0.35,
    2.4,
    0,
    0,
    -Math.PI * 0.09
  );
  // Signature 4-pixel horizontal ice-blue Bugatti headlights
  for (const sx of [-1, 1]) {
    for (let px = 0; px < 4; px++) {
      addM(bugattiChironChassis, trackGeo(new THREE.BoxGeometry(0.068, 0.048, 0.05)), chironIceLed, sx * (0.48 + px * 0.095), 0.46, 2.34);
    }
  }
  addM(
    bugattiChironChassis,
    trackGeo(new THREE.BoxGeometry(0.075, 0.06, 2.45)),
    partMats.chromeMat,
    0,
    1.14,
    -0.28,
    0.04,
    0,
    0
  );
  kit.addRearEngineBay(bugattiChironChassis, partMats, shadowCasterMeshes, castShadow, 0.84, -1.44, 3);
  kit.addAeroButtresses(bugattiChironChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 0.8, -1.04);
  kit.addAirfoilWing(bugattiChironChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 1.98, 1.06, -2.2, 0.44, 0.56, chironGlossBlack, 0.2);

    },
    corvette_z06: (corvetteZ06Chassis) => {
  // Mid-Engine C8 Z06 Targa Supercar: removable black Targa roof, giant black boomerang side air blades, LIT RED V8 engine under rear deck, quad center exhausts
  const v8RedGlow = trackMat(new THREE.MeshBasicMaterial({ color: '#ef4444' }));
  buildSculptedCar(
    corvetteZ06Chassis,
    [
      { z: -2.32, sillW: 0.98, beltW: 1.1, deckW: 0.98, sillY: 0.21, beltY: 0.6, deckY: 0.76, crownY: 0.72 },
      { z: -1.34, sillW: 1.05, beltW: 1.16, deckW: 1.02, sillY: 0.2, beltY: 0.64, deckY: 0.8, crownY: 0.76 },
      { z: 0.0, sillW: 0.96, beltW: 1.06, deckW: 0.92, sillY: 0.19, beltY: 0.58, deckY: 0.72, crownY: 0.74 },
      { z: 1.34, sillW: 0.98, beltW: 1.08, deckW: 0.94, sillY: 0.19, beltY: 0.54, deckY: 0.68, crownY: 0.62 },
      { z: 2.44, sillW: 0.78, beltW: 0.84, deckW: 0.68, sillY: 0.18, beltY: 0.36, deckY: 0.42, crownY: 0.38 },
    ],
    [
      { z: -1.32, baseW: 0.76, roofW: 0.5, baseY: 0.72, roofY: 0.94, crownY: 0.98 },
      { z: -0.22, baseW: 0.8, roofW: 0.58, baseY: 0.7, roofY: 1.06, crownY: 1.1 },
      { z: 0.64, baseW: 0.74, roofW: 0.52, baseY: 0.68, roofY: 1.0, crownY: 1.04 },
      { z: 1.38, baseW: 0.62, roofW: 0.34, baseY: 0.58, roofY: 0.7, crownY: 0.72 },
    ],
    {
      archX: 1.05,
      roofMat: partMats.carbonMat,
      pillarMat: partMats.carbonMat,
      cockpit: { centerZ: 0.06, floorY: 0.56, scale: 0.96, hasRollCage: true },
      frontFascia: { y: 0.28, z: 2.42, width: 1.16, height: 0.86, hasTieRods: true },
      splitter: { halfW: 1.08, depth: 0.42, y: 0.17, z: 2.26 },
      headlights: { x: 0.64, y: 0.42, z: 2.34, widthScale: 1.02, sweep: 0.38 },
      taillights: { x: 0.64, y: 0.7, z: -2.3, style: 'segmented' },
      mirrors: { x: 1.0, y: 0.82, z: 0.62, mat: partMats.carbonMat },
      skirts: { x: 1.0, y: 0.19, zLen: 1.08, mat: partMats.carbonMat },
      diffuser: { y: 0.22, z: -2.28, widthScale: 1.04 },
    }
  );
  // Iconic C8 Z06 bold black boomerang side air-intake wishbones slicing across both doors
  for (const sx of [-1, 1]) {
    addM(corvetteZ06Chassis, trackGeo(new THREE.BoxGeometry(0.14, 0.44, 0.58)), partMats.carbonMat, sx * 1.08, 0.5, -0.44, 0.36, 0, 0, true);
    addM(corvetteZ06Chassis, trackGeo(new THREE.BoxGeometry(0.16, 0.1, 0.98)), partMats.carbonMat, sx * 1.07, 0.46, 0.08, 0, 0, 0);
    // Split double front fang bumper blades
    addM(corvetteZ06Chassis, trackGeo(new THREE.BoxGeometry(0.32, 0.18, 0.26)), partMats.carbonMat, sx * 0.58, 0.28, 2.44, 0, sx * 0.24, 0);
  }
  // Glowing crimson-lit flat-plane-crank V8 engine display bay under rear deck glass
  addM(corvetteZ06Chassis, trackGeo(new THREE.BoxGeometry(0.82, 0.09, 0.92)), partMats.carbonMat, 0, 0.79, -1.42);
  for (const ex of [-0.22, 0.22]) {
    addM(corvetteZ06Chassis, trackGeo(new THREE.BoxGeometry(0.18, 0.11, 0.76)), v8RedGlow, ex, 0.82, -1.42);
  }
  // Signature Z06 quad center-stacked chrome trumpet exhausts
  for (const qx of [-0.24, -0.08, 0.08, 0.24]) {
    addM(corvetteZ06Chassis, trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 10)), partMats.chromeMat, qx, 0.28, -2.35, Math.PI / 2, 0, 0);
  }
  kit.addCanards(corvetteZ06Chassis, partMats, shadowCasterMeshes, castShadow, 0.96, 0.3, 2.26);
  kit.addAirfoilWing(corvetteZ06Chassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.34, 1.2, -2.22, 0.44, 0.7, partMats.carbonMat, 0.22, true);
    },
    valkyrie_amr: (valkyrieAmrChassis) => {
  // BRAND NEW VEHICLE: 3-Thruster Stealth Delta Flying-Wing Hover-Craft with glowing exposed plasma reactor!
  const plasmaLimeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#a3e635' }));
  const stealthMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.28, metalness: 0.64 }));
  // Wide razor-sharp triangular flying-wing delta hull
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 2.58);
  wingShape.lineTo(1.58, -1.35);
  wingShape.lineTo(1.36, -2.28);
  wingShape.lineTo(0.46, -1.86);
  wingShape.lineTo(0, -2.18);
  wingShape.lineTo(-0.46, -1.86);
  wingShape.lineTo(-1.36, -2.28);
  wingShape.lineTo(-1.58, -1.35);
  wingShape.closePath();
  const deltaGeo = trackGeo(new THREE.ExtrudeGeometry(wingShape, { depth: 0.32, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.08, bevelSegments: 2 }));
  deltaGeo.rotateX(Math.PI / 2);
  const deltaMesh = addM(valkyrieAmrChassis, deltaGeo, partMats.paintMat, 0, 0.68, 0, 0, 0, 0, true);
  nokiaKeepMeshes.add(deltaMesh);
  // Central raised stealth spine, tapered rear fairing & flush fighter glass dome
  const spineGeo = trackGeo(new THREE.ConeGeometry(0.64, 3.4, 6));
  spineGeo.scale(1.02, 1.0, 0.44);
  addM(valkyrieAmrChassis, spineGeo, stealthMat, 0, 0.74, 0.18, Math.PI / 2, 0, 0, true);
  const rearFairingGeo = trackGeo(new THREE.ConeGeometry(0.62, 0.88, 6));
  rearFairingGeo.scale(1.0, 1.0, 0.44);
  addM(valkyrieAmrChassis, rearFairingGeo, stealthMat, 0, 0.74, -1.94, -Math.PI / 2, 0, 0, true);
  const bubbleBaseGeo = trackGeo(new THREE.CylinderGeometry(0.5, 0.54, 0.06, 18));
  bubbleBaseGeo.scale(0.92, 1.0, 1.82);
  addM(valkyrieAmrChassis, bubbleBaseGeo, stealthMat, 0, 0.8, 0.32);
  const bubbleGeo = trackGeo(new THREE.SphereGeometry(0.56, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52));
  bubbleGeo.scale(0.92, 0.68, 1.85);
  const bubble = addM(valkyrieAmrChassis, bubbleGeo, partMats.glassMat, 0, 0.79, 0.32);
  nokiaKeepMeshes.add(bubble);
  // Glowing circular exposed plasma reactor core right behind the cockpit!
  addM(valkyrieAmrChassis, trackGeo(new THREE.CylinderGeometry(0.42, 0.46, 0.16, 18)), stealthMat, 0, 0.82, -0.96);
  addM(valkyrieAmrChassis, trackGeo(new THREE.TorusGeometry(0.32, 0.055, 10, 20)), plasmaLimeMat, 0, 0.91, -0.96, Math.PI / 2, 0, 0);
  addM(valkyrieAmrChassis, trackGeo(new THREE.SphereGeometry(0.18, 14, 12)), plasmaLimeMat, 0, 0.9, -0.96);
  // Glowing neon-lime V-shaped stealth leading-edge energy strips aligned exactly with wing slope + angled twin winglets
  for (const sx of [-1, 1]) {
    addM(valkyrieAmrChassis, trackGeo(new THREE.BoxGeometry(0.06, 0.06, 4.12)), plasmaLimeMat, sx * 0.81, 0.56, 0.62, 0, sx * -0.382, 0);
    // Outward-canted fighter stealth twin vertical tail winglets
    addM(valkyrieAmrChassis, trackGeo(new THREE.BoxGeometry(0.08, 0.62, 1.08)), stealthMat, sx * 1.38, 0.94, -1.72, -0.24, 0, sx * -0.44, true);
    addM(valkyrieAmrChassis, trackGeo(new THREE.BoxGeometry(0.04, 0.54, 0.06)), plasmaLimeMat, sx * 1.48, 0.96, -2.22, -0.24, 0, sx * -0.44);
  }
  // THREE MASSIVE circular rear ring-thrusters glowing acid-lime!
  for (const [tx, ty, tz, tr] of [
    [0, 0.64, -2.22, 0.34],
    [-0.92, 0.56, -2.28, 0.28],
    [0.92, 0.56, -2.28, 0.28],
  ]) {
    addM(valkyrieAmrChassis, trackGeo(new THREE.CylinderGeometry(tr, tr * 1.08, 0.42, 16)), stealthMat, tx, ty, tz, Math.PI / 2, 0, 0, true);
    addM(valkyrieAmrChassis, trackGeo(new THREE.TorusGeometry(tr * 0.84, 0.042, 8, 18)), plasmaLimeMat, tx, ty, tz - 0.2);
  }
  // Glowing front apex laser-visor nose point
  addM(valkyrieAmrChassis, trackGeo(new THREE.BoxGeometry(0.46, 0.07, 0.16)), plasmaLimeMat, 0, 0.52, 2.48);
    },
    porsche_918: (porsche918Chassis) => {
  // True Open-Top Spyder Roadster! No closed roof — sleek wrap windshield, twin speedster humps & top-exit titanium exhausts!
  const acidLimeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#bef264', emissive: '#84cc16', emissiveIntensity: 1.8, roughness: 0.2 }));
  buildSculptedCar(
    porsche918Chassis,
    [
      { z: -2.26, sillW: 0.94, beltW: 1.08, deckW: 0.96, sillY: 0.21, beltY: 0.6, deckY: 0.76, crownY: 0.76 },
      { z: -1.34, sillW: 1.02, beltW: 1.16, deckW: 1.02, sillY: 0.2, beltY: 0.64, deckY: 0.8, crownY: 0.78 },
      { z: 0.0, sillW: 0.94, beltW: 1.06, deckW: 0.92, sillY: 0.19, beltY: 0.56, deckY: 0.7, crownY: 0.64 },
      { z: 1.34, sillW: 0.98, beltW: 1.1, deckW: 0.94, sillY: 0.19, beltY: 0.58, deckY: 0.72, crownY: 0.66 },
      { z: 2.34, sillW: 0.76, beltW: 0.82, deckW: 0.68, sillY: 0.18, beltY: 0.36, deckY: 0.42, crownY: 0.4 },
    ],
    null,
    {
      archX: 1.04,
      frontFascia: { y: 0.32, z: 2.32, width: 1.02, height: 0.86, hasTieRods: false },
      splitter: { halfW: 0.98, depth: 0.32, y: 0.17, z: 2.18 },
      headlights: { x: 0.62, y: 0.46, z: 2.28, widthScale: 0.92, sweep: 0.24 },
      taillights: { x: 0.62, y: 0.7, z: -2.24, style: 'lightbar' },
      mirrors: { x: 0.98, y: 0.8, z: 0.58, mat: acidLimeMat },
      skirts: { x: 0.98, y: 0.19, zLen: 1.02 },
      diffuser: { y: 0.22, z: -2.2, widthScale: 0.98 },
    }
  );
  // Open-air 2-seat cockpit + low raked wrap-around glass windshield sealed with lower cowl & A-pillars
  kit.addCockpitInterior(porsche918Chassis, partMats, shadowCasterMeshes, castShadow, { centerZ: 0.02, floorY: 0.48, scale: 0.98, singleSeat: false, hasRollCage: false });
  addM(porsche918Chassis, trackGeo(new THREE.BoxGeometry(1.5, 0.11, 0.24)), partMats.carbonMat, 0, 0.69, 0.94, 0.14, 0, 0);
  addM(porsche918Chassis, trackGeo(new THREE.BoxGeometry(1.38, 0.48, 0.055)), partMats.glassMat, 0, 0.81, 0.78, -0.92, 0, 0);
  addM(porsche918Chassis, trackGeo(new THREE.BoxGeometry(1.44, 0.05, 0.075)), partMats.carbonMat, 0, 0.96, 0.59, 0, 0, 0, true);
  for (const side of [-1, 1]) {
    addM(porsche918Chassis, trackGeo(new THREE.BoxGeometry(0.065, 0.5, 0.075)), partMats.carbonMat, side * 0.7, 0.81, 0.78, -0.92, 0, side * 0.06, true);
    addM(porsche918Chassis, trackGeo(new THREE.BoxGeometry(0.045, 0.24, 0.34)), partMats.glassMat, side * 0.76, 0.78, 0.56, 0, side * -0.18, 0);
  }
  // Twin sculpted speedster roll-hoop humps behind headrests + iconic 918 TOP-EXIT twin titanium exhaust pipes!
  for (const side of [-1, 1]) {
    const hump = addM(porsche918Chassis, trackGeo(new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)), partMats.paintMat, side * 0.36, 0.76, -0.78, 0, 0, 0, true);
    hump.scale.set(0.95, 1.12, 2.2);
    addM(porsche918Chassis, trackGeo(new THREE.TorusGeometry(0.18, 0.032, 8, 16, Math.PI)), partMats.chromeMat, side * 0.36, 0.88, -0.44);
    // Iconic top-exit vertical/angled exhaust chimneys behind seats
    addM(porsche918Chassis, trackGeo(new THREE.CylinderGeometry(0.095, 0.085, 0.26, 14)), partMats.chromeMat, side * 0.24, 0.92, -1.02, -0.35, 0, 0, true);
    addM(porsche918Chassis, trackGeo(new THREE.TorusGeometry(0.085, 0.018, 8, 14)), acidLimeMat, side * 0.24, 1.03, -1.07, Math.PI / 2 - 0.35, 0, 0);
    // Acid-lime hybrid side trim blade
    addM(porsche918Chassis, trackGeo(new THREE.BoxGeometry(0.04, 0.05, 1.38)), acidLimeMat, side * 1.06, 0.24, 0.0);
  }
  kit.addRearEngineBay(porsche918Chassis, partMats, shadowCasterMeshes, castShadow, 0.78, -1.56, 3);
  kit.addAirfoilWing(porsche918Chassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 1.98, 1.0, -2.14, 0.34, 0.42, partMats.carbonMat, 0.16);

    },
    phantom_gt: (phantomChassis) => {
  // VIP #1: Stealth Fighter-Jet / Batmobile Hypercar — twin spear nose, angled V-tail fins & cyan afterburners
  const cyanGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 2.2,
      roughness: 0.18,
      metalness: 0.2,
    })
  );
  const stealthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.28,
      metalness: 0.64,
    })
  );

  buildSculptedCar(
    phantomChassis,
    [
      { z: -2.38, sillW: 1.06, beltW: 1.24, deckW: 1.08, sillY: 0.18, beltY: 0.52, deckY: 0.66, crownY: 0.62 },
      { z: -1.34, sillW: 1.08, beltW: 1.26, deckW: 1.1, sillY: 0.17, beltY: 0.56, deckY: 0.72, crownY: 0.66 },
      { z: -0.05, sillW: 0.92, beltW: 1.04, deckW: 0.88, sillY: 0.17, beltY: 0.48, deckY: 0.62, crownY: 0.64 },
      { z: 1.34, sillW: 1.02, beltW: 1.18, deckW: 1.02, sillY: 0.16, beltY: 0.48, deckY: 0.6, crownY: 0.52 },
      { z: 2.48, sillW: 0.82, beltW: 0.9, deckW: 0.74, sillY: 0.15, beltY: 0.28, deckY: 0.32, crownY: 0.26 },
    ],
    [
      { z: -1.42, baseW: 0.62, roofW: 0.34, baseY: 0.62, roofY: 0.82, crownY: 0.86 },
      { z: -0.25, baseW: 0.68, roofW: 0.44, baseY: 0.62, roofY: 0.98, crownY: 1.03 },
      { z: 0.68, baseW: 0.62, roofW: 0.38, baseY: 0.58, roofY: 0.9, crownY: 0.94 },
      { z: 1.48, baseW: 0.48, roofW: 0.24, baseY: 0.48, roofY: 0.58, crownY: 0.6 },
    ],
    {
      archX: 1.09,
      archMat: stealthMat,
      cockpit: { centerZ: 0.02, floorY: 0.48, scale: 0.92, singleSeat: true, hasRollCage: false },
      frontFascia: { y: 0.24, z: 2.44, width: 1.12, height: 0.68, hasTieRods: false },
      splitter: { halfW: 1.18, depth: 0.54, y: 0.14, z: 2.28, mat: stealthMat },
      headlights: { x: 0.72, y: 0.34, z: 2.42, widthScale: 1.15, sweep: 0.46 },
      taillights: { x: 0.72, y: 0.6, z: -2.36, style: 'lightbar' },
      mirrors: { x: 1.08, y: 0.72, z: 0.65, mat: cyanGlowMat },
      skirts: { x: 1.06, y: 0.17, zLen: 1.24, mat: stealthMat },
      diffuser: { y: 0.19, z: -2.36, widthScale: 1.12 },
    }
  );

  // Twin forward-swept stealth spear-blades projecting past nose (separate positive-winding left/right shapes — never negative scale!)
  const makeSpearGeo = (side: number) => {
    const s = new THREE.Shape();
    if (side > 0) {
      s.moveTo(0, 0);
      s.lineTo(0.28, 0.02);
      s.lineTo(0.18, 0.78);
      s.lineTo(-0.04, 0.62);
    } else {
      s.moveTo(0, 0);
      s.lineTo(0.04, 0.62);
      s.lineTo(-0.18, 0.78);
      s.lineTo(-0.28, 0.02);
    }
    s.closePath();
    const g = trackGeo(
      new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 })
    );
    g.rotateX(Math.PI / 2);
    g.computeVertexNormals();
    return g;
  };
  for (const side of [-1, 1]) {
    addM(phantomChassis, makeSpearGeo(side), stealthMat, side * 0.56, 0.27, 2.02, 0, side * 0.08, 0, true);
    addM(phantomChassis, trackGeo(new THREE.BoxGeometry(0.045, 0.035, 0.68)), cyanGlowMat, side * 0.62, 0.22, 2.38, 0, side * 0.08, 0);
  }

  // Twin angled F-22 fighter-jet V-tail vertical stabilizers (signature silhouette!)
  const vTailShape = new THREE.Shape();
  vTailShape.moveTo(0, 0);
  vTailShape.lineTo(0.95, 0);
  vTailShape.lineTo(0.32, 0.64);
  vTailShape.lineTo(-0.18, 0.56);
  vTailShape.closePath();
  const vTailGeo = trackGeo(
    new THREE.ExtrudeGeometry(vTailShape, { depth: 0.055, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.012, bevelSegments: 2 })
  );
  vTailGeo.rotateY(Math.PI / 2);
  vTailGeo.computeVertexNormals();
  for (const side of [-1, 1]) {
    addM(phantomChassis, vTailGeo, stealthMat, side * 0.64, 0.68, -1.48, 0, 0, side * -0.44, true);
    addM(
      phantomChassis,
      trackGeo(new THREE.BoxGeometry(0.032, 0.74, 0.055)),
      cyanGlowMat,
      side * 0.79,
      0.97,
      -2.1,
      0.74,
      0,
      side * -0.44
    );
  }

  // Swept bridge connecting V-tails + glowing cyan edge
  markWing(addM(phantomChassis, trackGeo(new THREE.BoxGeometry(1.78, 0.055, 0.34)), partMats.carbonMat, 0, 1.16, -2.14, 0.14, 0, 0, true), 'blade');
  markWing(addM(phantomChassis, trackGeo(new THREE.BoxGeometry(1.76, 0.025, 0.045)), cyanGlowMat, 0, 1.18, -2.31, 0, 0, 0), 'endplate');

  // Side stealth intake louvers with glowing cyan ribs
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      addM(phantomChassis, trackGeo(new THREE.BoxGeometry(0.14, 0.18, 0.12)), stealthMat, side * 1.07, 0.44, -0.22 - i * 0.24, 0.25, side * 0.18, 0);
      addM(phantomChassis, trackGeo(new THREE.BoxGeometry(0.03, 0.13, 0.035)), cyanGlowMat, side * 1.13, 0.44, -0.22 - i * 0.24, 0.25, 0, 0);
    }
    // Underbody cyan hover-blade strip
    addM(phantomChassis, trackGeo(new THREE.BoxGeometry(0.045, 0.03, 1.85)), cyanGlowMat, side * 1.09, 0.16, -0.02);
  }

  // Twin rear jet afterburner rings
  for (const side of [-1, 1]) {
    addM(phantomChassis, trackGeo(new THREE.CylinderGeometry(0.21, 0.18, 0.24, 16)), partMats.darkAlloyMat, side * 0.34, 0.42, -2.38, Math.PI / 2, 0, 0);
    addM(phantomChassis, trackGeo(new THREE.TorusGeometry(0.16, 0.028, 10, 20)), cyanGlowMat, side * 0.34, 0.42, -2.49);
  }
  kit.addV12TwinTurboBay(phantomChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 0.64, -1.42);
    },
    hyperion_x: (hyperionChassis) => {
  // VIP #2: Cyberpunk Twin-Hull Plasma Concept — floating bubble dome, glowing suspended plasma torus & arching neon rails
  const plasmaGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e879f9',
      emissive: '#c026d3',
      emissiveIntensity: 2.5,
      roughness: 0.14,
      metalness: 0.15,
    })
  );
  const holoCyanMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#67e8f9',
      emissive: '#06b6d4',
      emissiveIntensity: 2.0,
      roughness: 0.15,
      metalness: 0.2,
    })
  );
  const bubbleGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#1e1b4b',
      emissive: '#4c1d95',
      emissiveIntensity: 0.35,
      roughness: 0.06,
      metalness: 0.32,
      transparent: true,
      opacity: 0.92,
      clearcoat: 1.0,
    })
  );

  buildSculptedCar(
    hyperionChassis,
    [
      { z: -2.28, sillW: 0.88, beltW: 1.04, deckW: 0.84, sillY: 0.22, beltY: 0.56, deckY: 0.72, crownY: 0.58 },
      { z: -1.34, sillW: 1.08, beltW: 1.24, deckW: 1.06, sillY: 0.2, beltY: 0.68, deckY: 0.86, crownY: 0.72 },
      { z: 0.05, sillW: 0.82, beltW: 0.94, deckW: 0.78, sillY: 0.2, beltY: 0.52, deckY: 0.66, crownY: 0.68 },
      { z: 1.34, sillW: 1.04, beltW: 1.18, deckW: 1.0, sillY: 0.19, beltY: 0.62, deckY: 0.8, crownY: 0.64 },
      { z: 2.34, sillW: 0.64, beltW: 0.72, deckW: 0.56, sillY: 0.18, beltY: 0.36, deckY: 0.42, crownY: 0.38 },
    ],
    null,
    {
      archX: 1.08,
      archMat: partMats.carbonMat,
      frontFascia: { y: 0.28, z: 2.32, width: 0.94, height: 0.62, hasTieRods: false },
      splitter: { halfW: 1.06, depth: 0.36, y: 0.17, z: 2.18 },
      headlights: { x: 0.56, y: 0.44, z: 2.28, widthScale: 1.05, sweep: 0.4 },
      taillights: { x: 0.68, y: 0.68, z: -2.26, style: 'quad_rings' },
      skirts: { x: 0.92, y: 0.2, zLen: 1.12 },
      diffuser: { y: 0.22, z: -2.24, widthScale: 1.04 },
    }
  );

  // Elongated futuristic glass bubble canopy dome seated on a solid dark cockpit floor tub
  const domeTubGeo = trackGeo(new THREE.CylinderGeometry(0.6, 0.64, 0.1, 24));
  domeTubGeo.scale(1.04, 1.0, 2.04);
  addM(hyperionChassis, domeTubGeo, partMats.carbonMat, 0, 0.6, 0.12);
  const domeGeo = trackGeo(new THREE.SphereGeometry(0.62, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const dome = addM(hyperionChassis, domeGeo, bubbleGlassMat, 0, 0.58, 0.12, 0, 0, 0, true);
  dome.scale.set(1.06, 0.92, 2.08);
  // Central glowing cyber spine over bubble dome
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.5, 1.48),
    new THREE.Vector3(0, 1.08, 0.55),
    new THREE.Vector3(0, 1.16, -0.15),
    new THREE.Vector3(0, 0.96, -1.08),
  ]);
  addM(hyperionChassis, trackGeo(new THREE.TubeGeometry(spineCurve, 22, 0.032, 8, false)), holoCyanMat, 0, 0, 0);

  // Twin sweeping Neon Exoskeleton Arch Rails (TubeGeometry) from front fenders to rear split tails!
  for (const side of [-1, 1]) {
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.96, 0.36, 2.12),
      new THREE.Vector3(side * 1.12, 0.88, 1.28),
      new THREE.Vector3(side * 0.86, 1.02, 0.02),
      new THREE.Vector3(side * 1.12, 0.96, -1.28),
      new THREE.Vector3(side * 0.98, 1.24, -2.26),
    ]);
    addM(hyperionChassis, trackGeo(new THREE.TubeGeometry(archCurve, 28, 0.048, 8, false)), partMats.carbonMat, 0, 0, 0, 0, 0, 0, true);
    const glowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.99, 0.39, 2.12),
      new THREE.Vector3(side * 1.16, 0.91, 1.28),
      new THREE.Vector3(side * 0.9, 1.05, 0.02),
      new THREE.Vector3(side * 1.16, 0.99, -1.28),
      new THREE.Vector3(side * 1.02, 1.27, -2.26),
    ]);
    addM(hyperionChassis, trackGeo(new THREE.TubeGeometry(glowCurve, 28, 0.024, 6, false)), plasmaGlowMat, 0, 0, 0);

    // Sculpted Tron wheel-shroud glowing ring accents
    addM(hyperionChassis, trackGeo(new THREE.TorusGeometry(0.45, 0.022, 8, 22, Math.PI * 1.1)), plasmaGlowMat, side * 1.15, 0.43, 1.34, 0, Math.PI / 2, -0.15);
    addM(hyperionChassis, trackGeo(new THREE.TorusGeometry(0.49, 0.022, 8, 22, Math.PI * 1.1)), holoCyanMat, side * 1.18, 0.47, -1.34, 0, Math.PI / 2, -0.15);

    // Split rear vertical tail pylon
    addM(hyperionChassis, trackGeo(new THREE.BoxGeometry(0.11, 0.62, 0.56)), partMats.carbonMat, side * 0.94, 0.98, -2.02, -0.28, 0, side * -0.14, true);
  }

  // Giant glowing suspended Plasma Core Ring inside the split rear deck!
  addM(hyperionChassis, trackGeo(new THREE.TorusGeometry(0.42, 0.065, 14, 28)), partMats.darkAlloyMat, 0, 0.94, -1.86, 0.25, 0, 0, true);
  addM(hyperionChassis, trackGeo(new THREE.TorusGeometry(0.36, 0.042, 12, 28)), plasmaGlowMat, 0, 0.94, -1.88, 0.25, 0, 0);
  addM(hyperionChassis, trackGeo(new THREE.OctahedronGeometry(0.18, 0)), holoCyanMat, 0, 0.94, -1.84, 0.4, 0.6, 0);
  // Floating rear halo wing bridge above the plasma core
  markWing(addM(hyperionChassis, trackGeo(new THREE.BoxGeometry(2.06, 0.045, 0.26)), partMats.carbonMat, 0, 1.28, -2.22, 0.1, 0, 0, true), 'blade');
  markWing(addM(hyperionChassis, trackGeo(new THREE.BoxGeometry(2.04, 0.022, 0.04)), holoCyanMat, 0, 1.3, -2.35), 'endplate');

  kit.addCockpitInterior(hyperionChassis, partMats, shadowCasterMeshes, castShadow, { centerZ: 0.08, floorY: 0.5, scale: 0.9, singleSeat: true, hasRollCage: false });
  kit.addPlasmaReactorBay(hyperionChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 0.72, -1.32);
    },
    solaris_f1: (solarisChassis) => {
  // VIP #3: Royal Gold Open-Wheel F1 / Le Mans Hybrid — needle nose, 3-tier golden wing, tall snorkel & DRS gantry
  const goldChromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#78350f',
      emissiveIntensity: 0.25,
      roughness: 0.14,
      metalness: 0.96,
    })
  );
  const goldLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 2.1,
      roughness: 0.2,
      metalness: 0.2,
    })
  );

  buildSculptedCar(
    solarisChassis,
    [
      { z: -2.38, sillW: 0.46, beltW: 0.5, deckW: 0.34, sillY: 0.18, beltY: 0.42, deckY: 0.62, crownY: 0.68 },
      { z: -0.95, sillW: 0.84, beltW: 0.88, deckW: 0.66, sillY: 0.18, beltY: 0.54, deckY: 0.76, crownY: 0.82 },
      { z: 0.32, sillW: 0.82, beltW: 0.86, deckW: 0.62, sillY: 0.18, beltY: 0.5, deckY: 0.7, crownY: 0.76 },
      { z: 1.24, sillW: 0.28, beltW: 0.32, deckW: 0.22, sillY: 0.22, beltY: 0.42, deckY: 0.54, crownY: 0.58 },
      { z: 2.54, sillW: 0.14, beltW: 0.18, deckW: 0.1, sillY: 0.19, beltY: 0.26, deckY: 0.3, crownY: 0.32 },
    ],
    null,
    {
      wells: { frontZ: 1.34, rearZ: -1.34, frontR: 0.44, rearR: 0.48, openWheel: true },
      frontFascia: { y: 0.24, z: 2.52, width: 0.28, height: 0.5, hasTieRods: false, hasIntercooler: false },
      taillights: { x: 0.14, y: 0.52, z: -2.36, style: 'segmented' },
      mirrors: { x: 0.74, y: 0.78, z: 0.52, mat: goldChromeMat },
      diffuser: { y: 0.19, z: -2.34, widthScale: 0.88 },
    }
  );

  // Tall sculpted F1 airbox snorkel (roll hoop) + gold engine cover dorsal sail
  addM(solarisChassis, trackGeo(new THREE.BoxGeometry(0.28, 0.36, 0.88)), partMats.paintMat, 0, 0.96, -0.58, -0.14, 0, 0, true);
  addM(solarisChassis, trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 12)), partMats.darkAlloyMat, 0, 1.06, -0.14, Math.PI / 2, 0, 0);
  addM(solarisChassis, trackGeo(new THREE.TorusGeometry(0.14, 0.026, 8, 18)), goldChromeMat, 0, 1.06, -0.03);
  addM(solarisChassis, trackGeo(new THREE.BoxGeometry(0.055, 0.42, 1.18)), goldChromeMat, 0, 0.94, -1.36, -0.12, 0, 0, true);

  // Wide carbon bargeboards & sculpted golden sidepod intakes
  for (const side of [-1, 1]) {
    addM(solarisChassis, trackGeo(new THREE.BoxGeometry(0.42, 0.26, 0.18)), partMats.carbonMat, side * 0.62, 0.48, 0.38, 0, side * 0.24, 0, true);
    addM(solarisChassis, trackGeo(new THREE.BoxGeometry(0.44, 0.04, 0.06)), goldLedMat, side * 0.62, 0.61, 0.44, 0, side * 0.24, 0);
    // Floor Venturi edge skirt in gold
    addM(solarisChassis, trackGeo(new THREE.BoxGeometry(0.06, 0.04, 1.56)), goldChromeMat, side * 0.88, 0.17, -0.32);
    // Tall sculpted front wing endplates with golden accent edge
    addM(solarisChassis, trackGeo(new THREE.BoxGeometry(0.055, 0.36, 0.54)), partMats.carbonMat, side * 1.19, 0.32, 2.24, 0, 0, side * -0.12, true);
    addM(solarisChassis, trackGeo(new THREE.BoxGeometry(0.03, 0.04, 0.54)), goldLedMat, side * 1.21, 0.48, 2.24);
    // Tall rear DRS wing endplates
    markWing(addM(solarisChassis, trackGeo(new THREE.BoxGeometry(0.055, 0.68, 0.56)), partMats.carbonMat, side * 1.12, 1.02, -2.24, 0.08, 0, 0, true), 'endplate');
    markWing(addM(solarisChassis, trackGeo(new THREE.BoxGeometry(0.03, 0.62, 0.04)), goldLedMat, side * 1.15, 1.02, -2.51), 'endplate');
  }

  // Central F1 LED rain light box at rear tip
  addM(solarisChassis, trackGeo(new THREE.BoxGeometry(0.11, 0.19, 0.08)), partMats.brakeLightMat, 0, 0.38, -2.42);

  kit.addCockpitInterior(solarisChassis, partMats, shadowCasterMeshes, castShadow, { centerZ: 0.12, floorY: 0.46, scale: 0.9, singleSeat: true, hasRollCage: false });
  kit.addFormulaSuspensionAndHalo(solarisChassis, partMats, shadowCasterMeshes, castShadow, 0.88, 0.18);
  kit.addExposedPushrodSuspension(solarisChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 1.34, -1.34);
  // 3-tier wide scalloped F1 front wing
  kit.addAirfoilWing(solarisChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.38, 0.21, 2.38, 0.38, 0.18, partMats.carbonMat, -0.04);
  kit.addAirfoilWing(solarisChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.3, 0.29, 2.22, 0.24, 0.18, goldChromeMat, -0.14);
  kit.addAirfoilWing(solarisChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.2, 0.37, 2.08, 0.18, 0.18, partMats.carbonMat, -0.22);
  // Elevated golden DRS biplane rear wing
  kit.addActiveBiplaneWing(solarisChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.24, 1.24, -2.24, goldChromeMat, partMats.carbonMat);
    },
    obsidian_apex: (obsidianChassis) => {
  // VIP #4: Ultimate Royal Legend — Exposed gold V16 trumpet spine, quad crimson fang blades, cathedral arches & triple-plane GT wing
  const crimsonGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ff2e4c',
      emissive: '#dc2626',
      emissiveIntensity: 2.6,
      roughness: 0.14,
      metalness: 0.2,
    })
  );
  const royalGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#78350f',
      emissiveIntensity: 0.2,
      roughness: 0.16,
      metalness: 0.95,
    })
  );

  buildSculptedCar(
    obsidianChassis,
    [
      { z: -2.4, sillW: 1.06, beltW: 1.26, deckW: 1.1, sillY: 0.2, beltY: 0.62, deckY: 0.8, crownY: 0.72 },
      { z: -1.34, sillW: 1.08, beltW: 1.28, deckW: 1.12, sillY: 0.19, beltY: 0.66, deckY: 0.86, crownY: 0.78 },
      { z: -0.02, sillW: 0.9, beltW: 1.0, deckW: 0.86, sillY: 0.19, beltY: 0.56, deckY: 0.72, crownY: 0.74 },
      { z: 1.34, sillW: 1.02, beltW: 1.16, deckW: 0.98, sillY: 0.18, beltY: 0.58, deckY: 0.74, crownY: 0.62 },
      { z: 2.48, sillW: 0.78, beltW: 0.86, deckW: 0.68, sillY: 0.16, beltY: 0.34, deckY: 0.4, crownY: 0.36 },
    ],
    [
      { z: -1.18, baseW: 0.76, roofW: 0.48, baseY: 0.74, roofY: 0.98, crownY: 1.04 },
      { z: -0.15, baseW: 0.8, roofW: 0.56, baseY: 0.72, roofY: 1.1, crownY: 1.18 },
      { z: 0.68, baseW: 0.74, roofW: 0.5, baseY: 0.68, roofY: 1.02, crownY: 1.08 },
      { z: 1.42, baseW: 0.58, roofW: 0.32, baseY: 0.6, roofY: 0.72, crownY: 0.74 },
    ],
    {
      archX: 1.1,
      archMat: partMats.carbonMat,
      cockpit: { centerZ: 0.05, floorY: 0.56, scale: 0.96, hasRollCage: true },
      frontFascia: { y: 0.28, z: 2.44, width: 1.12, height: 0.86, hasTieRods: true },
      splitter: { halfW: 1.2, depth: 0.52, y: 0.16, z: 2.26 },
      headlights: { x: 0.68, y: 0.42, z: 2.4, widthScale: 1.08, sweep: 0.42 },
      taillights: { x: 0.68, y: 0.72, z: -2.38, style: 'quad_rings' },
      mirrors: { x: 1.06, y: 0.86, z: 0.62, mat: royalGoldMat },
      skirts: { x: 1.04, y: 0.19, zLen: 1.14 },
      diffuser: { y: 0.22, z: -2.36, widthScale: 1.12 },
      racingStripe: { zCenter: 1.66, zLen: 1.14, y: 0.7, width: 0.28, twin: true },
    }
  );

  // Quad forward-angled Crimson/Gold Dragon-Fang nose blades!
  for (const fx of [-0.88, -0.44, 0.44, 0.88]) {
    addM(obsidianChassis, trackGeo(new THREE.ConeGeometry(0.085, 0.48, 4)), partMats.carbonMat, fx, 0.22, 2.52, Math.PI / 2, Math.PI / 4, 0, true);
    addM(obsidianChassis, trackGeo(new THREE.BoxGeometry(0.032, 0.025, 0.36)), crimsonGlowMat, fx, 0.24, 2.52);
  }

  // Dual-Scoop Royal Crown Roof Intake with gold crest spine
  for (const side of [-1, 1]) {
    addM(obsidianChassis, trackGeo(new THREE.BoxGeometry(0.18, 0.15, 0.72)), partMats.carbonMat, side * 0.16, 1.21, -0.34, -0.06, 0, 0, true);
    addM(obsidianChassis, trackGeo(new THREE.BoxGeometry(0.14, 0.09, 0.05)), crimsonGlowMat, side * 0.16, 1.22, 0.03);
  }
  addM(obsidianChassis, trackGeo(new THREE.BoxGeometry(0.07, 0.11, 1.08)), royalGoldMat, 0, 1.26, -0.52, -0.08, 0, 0, true);

  // Exposed Royal V16 Spine: 8 gleaming gold velocity-stack intake trumpets over glowing crimson reactor strip!
  addM(obsidianChassis, trackGeo(new THREE.BoxGeometry(0.32, 0.05, 1.18)), crimsonGlowMat, 0, 0.82, -1.62);
  for (let i = 0; i < 4; i++) {
    const tz = -1.2 - i * 0.26;
    for (const side of [-1, 1]) {
      addM(
        obsidianChassis,
        trackGeo(new THREE.CylinderGeometry(0.068, 0.044, 0.24, 10)),
        royalGoldMat,
        side * 0.2,
        0.92,
        tz,
        0,
        0,
        side * -0.28,
        true
      );
    }
  }

  // Twin Cathedral Flying Buttress Arches sweeping from roof down to wide rear haunches
  for (const side of [-1, 1]) {
    const buttressCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.54, 1.08, -0.35),
      new THREE.Vector3(side * 0.84, 1.04, -1.12),
      new THREE.Vector3(side * 1.08, 0.88, -1.86),
      new THREE.Vector3(side * 1.14, 0.82, -2.36),
    ]);
    addM(obsidianChassis, trackGeo(new THREE.TubeGeometry(buttressCurve, 22, 0.062, 8, false)), royalGoldMat, 0, 0, 0, 0, 0, 0, true);
    addM(obsidianChassis, trackGeo(new THREE.BoxGeometry(0.045, 0.03, 1.92)), crimsonGlowMat, side * 1.09, 0.21, -0.02);
    // Giant jagged diamond GT wing endplates with glowing crimson rails
    markWing(addM(obsidianChassis, trackGeo(new THREE.BoxGeometry(0.06, 0.62, 0.64)), partMats.carbonMat, side * 1.24, 1.24, -2.26, 0.22, 0, side * -0.08, true), 'endplate');
    markWing(addM(obsidianChassis, trackGeo(new THREE.BoxGeometry(0.032, 0.58, 0.045)), crimsonGlowMat, side * 1.27, 1.24, -2.56, 0.22, 0, side * -0.08), 'endplate');
    // Quad glowing crimson turbine rings across rear fascia
    addM(obsidianChassis, trackGeo(new THREE.TorusGeometry(0.14, 0.026, 8, 18)), crimsonGlowMat, side * 0.42, 0.56, -2.42);
    addM(obsidianChassis, trackGeo(new THREE.TorusGeometry(0.11, 0.022, 8, 18)), royalGoldMat, side * 0.78, 0.58, -2.41);
  }

  // Elevated Triple-Plane Royal GT Wing (carbon + gold + crimson accent)
  kit.addActiveBiplaneWing(obsidianChassis, partMats, trackGeo, shadowCasterMeshes, castShadow, 2.46, 1.28, -2.26, partMats.carbonMat, royalGoldMat);
  markWing(addM(obsidianChassis, trackGeo(new THREE.BoxGeometry(2.42, 0.042, 0.22)), partMats.carbonMat, 0, 1.48, -2.36, 0.22, 0, 0, true), 'blade');
  markWing(addM(obsidianChassis, trackGeo(new THREE.BoxGeometry(2.4, 0.022, 0.038)), crimsonGlowMat, 0, 1.5, -2.48), 'endplate');
  kit.addCanards(obsidianChassis, partMats, shadowCasterMeshes, castShadow, 1.0, 0.34, 2.26);
    },
    rubicon_4x4: (rubicon4x4Chassis) => {
  buildSculptedCar(
    rubicon4x4Chassis,
    [
      { z: -2.14, sillW: 0.94, beltW: 1.04, deckW: 0.96, sillY: 0.42, beltY: 0.92, deckY: 1.08, crownY: 1.1 },
      { z: -1.34, sillW: 1.04, beltW: 1.14, deckW: 1.04, sillY: 0.4, beltY: 0.94, deckY: 1.1, crownY: 1.12 },
      { z: 0.0, sillW: 1.0, beltW: 1.08, deckW: 1.0, sillY: 0.38, beltY: 0.92, deckY: 1.08, crownY: 1.12 },
      { z: 1.34, sillW: 1.04, beltW: 1.14, deckW: 1.02, sillY: 0.4, beltY: 0.92, deckY: 1.08, crownY: 1.12 },
      { z: 2.22, sillW: 0.9, beltW: 0.96, deckW: 0.86, sillY: 0.4, beltY: 0.84, deckY: 1.02, crownY: 1.04 },
    ],
    [
      { z: -2.02, baseW: 0.88, roofW: 0.82, baseY: 1.06, roofY: 1.72, crownY: 1.76 },
      { z: -0.95, baseW: 0.9, roofW: 0.84, baseY: 1.08, roofY: 1.74, crownY: 1.78 },
      { z: 0.15, baseW: 0.88, roofW: 0.82, baseY: 1.08, roofY: 1.74, crownY: 1.78 },
      { z: 0.96, baseW: 0.82, roofW: 0.7, baseY: 1.04, roofY: 1.24, crownY: 1.26 },
    ],
    {
      wells: { frontZ: 1.34, rearZ: -1.34, frontR: 0.52, rearR: 0.54 },
      archX: 1.08,
      archMat: partMats.darkAlloyMat,
      cockpit: { centerZ: -0.25, floorY: 0.92, scale: 1.0, hasRollCage: true },
      roofMat: partMats.carbonMat,
      pillarMat: partMats.darkAlloyMat,
      taillights: { x: 0.72, y: 0.92, z: -2.14, style: 'segmented' },
      mirrors: { x: 1.06, y: 1.18, z: 0.78, mat: partMats.darkAlloyMat },
      diffuser: { y: 0.4, z: -2.12, widthScale: 0.94 },
    }
  );
  addM(rubicon4x4Chassis, hoodScoopGeo, partMats.carbonMat, 0, 1.08, 1.48, 0.04, 0, 0);
  kit.addJeepSafariKit(rubicon4x4Chassis, partMats, shadowCasterMeshes, castShadow, {
    roofY: 1.78,
    roofZ: -0.55,
    bullZ: 2.34,
    grilleY: 0.82,
    grilleZ: 2.22,
    spareY: 1.08,
    spareZ: -2.28,
    hasSnorkel: true,
    hasSevenSlot: true,
    hasRoofRack: true,
  });

    },
    goliath_6x6: (goliath6x6Chassis) => {
  // TRUE 6x6 Armored Pickup Truck! Short double-cab + open rear cargo bed + REAL 3rd pair of off-road wheels!
  buildSculptedCar(
    goliath6x6Chassis,
    [
      { z: -2.52, sillW: 0.98, beltW: 1.12, deckW: 1.04, sillY: 0.44, beltY: 0.94, deckY: 1.06, crownY: 1.06 },
      { z: -1.34, sillW: 1.08, beltW: 1.22, deckW: 1.1, sillY: 0.42, beltY: 0.96, deckY: 1.08, crownY: 1.08 },
      { z: 0.0, sillW: 1.04, beltW: 1.14, deckW: 1.04, sillY: 0.4, beltY: 0.96, deckY: 1.12, crownY: 1.15 },
      { z: 1.34, sillW: 1.08, beltW: 1.2, deckW: 1.06, sillY: 0.4, beltY: 0.94, deckY: 1.12, crownY: 1.15 },
      { z: 2.28, sillW: 0.96, beltW: 1.02, deckW: 0.94, sillY: 0.4, beltY: 0.88, deckY: 1.04, crownY: 1.06 },
    ],
    [
      { z: -0.58, baseW: 0.92, roofW: 0.84, baseY: 1.1, roofY: 1.82, crownY: 1.86 },
      { z: 0.18, baseW: 0.92, roofW: 0.86, baseY: 1.1, roofY: 1.82, crownY: 1.86 },
      { z: 0.96, baseW: 0.86, roofW: 0.72, baseY: 1.06, roofY: 1.3, crownY: 1.32 },
    ],
    {
      wells: { frontZ: 1.34, rearZ: -1.34, frontR: 0.53, rearR: 0.55 },
      archX: 1.12,
      archMat: partMats.carbonMat,
      cockpit: { centerZ: 0.18, floorY: 0.94, scale: 1.02, hasRollCage: false },
      roofMat: partMats.carbonMat,
      pillarMat: partMats.carbonMat,
      frontFascia: { y: 0.62, z: 2.26, width: 1.24, height: 1.22, hasTieRods: false },
      headlights: { x: 0.74, y: 0.82, z: 2.27, widthScale: 0.96, sweep: 0.04, twin: true },
      taillights: { x: 0.76, y: 0.92, z: -2.52, style: 'lightbar' },
      mirrors: { x: 1.1, y: 1.22, z: 0.82, mat: partMats.carbonMat },
      diffuser: { y: 0.42, z: -2.48, widthScale: 1.06 },
    }
  );
  // Real 3rd rear axle + pair of huge 6x6 wheels & fenders!
  addM(goliath6x6Chassis, trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 2.05, 10)), partMats.darkAlloyMat, 0, 0.48, -2.26, 0, 0, Math.PI / 2);
  for (const side of [-1, 1]) {
    addM(goliath6x6Chassis, trackGeo(new THREE.CylinderGeometry(0.52, 0.52, 0.42, 20)), partMats.tireMat, side * 1.04, 0.48, -2.26, 0, 0, Math.PI / 2, true);
    addM(goliath6x6Chassis, trackGeo(new THREE.CylinderGeometry(0.3, 0.3, 0.44, 14)), partMats.chromeMat, side * 1.04, 0.48, -2.26, 0, 0, Math.PI / 2);
    addM(goliath6x6Chassis, trackGeo(new THREE.BoxGeometry(0.32, 0.12, 1.18)), partMats.carbonMat, side * 1.14, 1.04, -2.2, 0, 0, 0, true);
    // Open pickup chrome roll-bar hoops sweeping into the bed
    addM(goliath6x6Chassis, trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.82, 8)), partMats.chromeMat, side * 0.76, 1.46, -0.78, 0, 0, 0, true);
    addM(goliath6x6Chassis, trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 1.28, 8)), partMats.chromeMat, side * 0.76, 1.42, -1.32, 0.84, 0, 0, true);
    // Pickup bed side armor rails
    addM(goliath6x6Chassis, trackGeo(new THREE.BoxGeometry(0.14, 0.24, 1.88)), partMats.stripeMat, side * 0.96, 1.18, -1.56, 0, 0, 0, true);
  }
  addM(goliath6x6Chassis, trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 1.56, 8)), partMats.chromeMat, 0, 1.84, -0.78, 0, 0, Math.PI / 2);
  // Dark armored cargo bed liner, solid rear tailgate lip & angled spare tire inside the bed
  addM(goliath6x6Chassis, trackGeo(new THREE.BoxGeometry(1.76, 0.08, 1.82)), partMats.darkAlloyMat, 0, 1.09, -1.56);
  addM(goliath6x6Chassis, trackGeo(new THREE.BoxGeometry(2.02, 0.24, 0.14)), partMats.paintMat, 0, 1.18, -2.47, 0, 0, 0, true);
  addM(goliath6x6Chassis, trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.34, 18)), partMats.tireMat, 0, 1.32, -1.72, 0.45, 0, 0, true);
  addM(goliath6x6Chassis, trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 12)), partMats.chromeMat, 0, 1.32, -1.72, 0.45, 0, 0);
  // Roof LED floodlight bar & open heavy-duty front off-road push-bumper
  addM(goliath6x6Chassis, trackGeo(new THREE.BoxGeometry(1.48, 0.11, 0.14)), partMats.headlightMat, 0, 1.9, 0.64);
  addM(goliath6x6Chassis, trackGeo(new THREE.BoxGeometry(1.98, 0.2, 0.22)), partMats.darkAlloyMat, 0, 0.52, 2.38, 0, 0, 0, true);
  addM(goliath6x6Chassis, trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 1.44, 10)), partMats.chromeMat, 0, 0.78, 2.42, 0, 0, Math.PI / 2, true);
  for (const bx of [-0.56, 0.56]) {
    addM(goliath6x6Chassis, trackGeo(new THREE.BoxGeometry(0.07, 0.32, 0.1)), partMats.darkAlloyMat, bx, 0.66, 2.4, 0, 0, 0, true);
  }
    },
    defender_safari: (defenderSafariChassis) => {
  // Overland Expedition Camper 4x4: white roof-top tent box, side ladder & bright orange sand traction boards!
  const tentWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.42, metalness: 0.08 }));
  const recoveryOrangeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.55 }));
  buildSculptedCar(
    defenderSafariChassis,
    [
      { z: -2.18, sillW: 0.92, beltW: 1.04, deckW: 0.96, sillY: 0.42, beltY: 0.92, deckY: 1.08, crownY: 1.11 },
      { z: -1.34, sillW: 1.04, beltW: 1.14, deckW: 1.04, sillY: 0.4, beltY: 0.94, deckY: 1.1, crownY: 1.13 },
      { z: 0.0, sillW: 1.0, beltW: 1.08, deckW: 1.0, sillY: 0.38, beltY: 0.92, deckY: 1.08, crownY: 1.12 },
      { z: 1.34, sillW: 1.02, beltW: 1.12, deckW: 1.02, sillY: 0.4, beltY: 0.92, deckY: 1.08, crownY: 1.12 },
      { z: 2.24, sillW: 0.88, beltW: 0.96, deckW: 0.88, sillY: 0.4, beltY: 0.84, deckY: 1.02, crownY: 1.05 },
    ],
    [
      { z: -2.04, baseW: 0.88, roofW: 0.82, baseY: 1.06, roofY: 1.74, crownY: 1.78 },
      { z: -0.88, baseW: 0.9, roofW: 0.84, baseY: 1.08, roofY: 1.76, crownY: 1.8 },
      { z: 0.18, baseW: 0.88, roofW: 0.82, baseY: 1.08, roofY: 1.76, crownY: 1.8 },
      { z: 0.98, baseW: 0.82, roofW: 0.68, baseY: 1.04, roofY: 1.24, crownY: 1.26 },
    ],
    {
      wells: { frontZ: 1.34, rearZ: -1.34, frontR: 0.52, rearR: 0.54 },
      archX: 1.08,
      archMat: partMats.darkAlloyMat,
      cockpit: { centerZ: -0.2, floorY: 0.92, scale: 1.0, hasRollCage: false },
      roofMat: tentWhiteMat,
      pillarMat: partMats.darkAlloyMat,
      frontFascia: { y: 0.58, z: 2.22, width: 1.14, height: 1.15, hasTieRods: false },
      taillights: { x: 0.72, y: 0.92, z: -2.18, style: 'quad_rings' },
      mirrors: { x: 1.06, y: 1.18, z: 0.78, mat: partMats.darkAlloyMat },
      diffuser: { y: 0.4, z: -2.15, widthScale: 0.96 },
    }
  );
  // White clamshell rooftop overland camper tent + khaki awning roll
  addM(defenderSafariChassis, trackGeo(new THREE.BoxGeometry(1.56, 0.28, 2.02)), tentWhiteMat, 0, 1.94, -0.92, 0, 0, 0, true);
  addM(defenderSafariChassis, trackGeo(new THREE.BoxGeometry(1.5, 0.08, 1.96)), partMats.darkAlloyMat, 0, 1.82, -0.92);
  // Bright orange recovery sand traction boards on left side + aluminum ladder on right side
  addM(defenderSafariChassis, trackGeo(new THREE.BoxGeometry(0.08, 0.34, 1.08)), recoveryOrangeMat, -0.95, 1.44, -1.18, 0, 0, -0.06, true);
  for (let i = 0; i < 4; i++) {
    addM(defenderSafariChassis, trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 6)), partMats.chromeMat, 0.95, 1.14 + i * 0.19, -1.34, Math.PI / 2, 0, 0);
  }
  addM(defenderSafariChassis, trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.78, 6)), partMats.chromeMat, 0.95, 1.44, -1.16);
  addM(defenderSafariChassis, trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.78, 6)), partMats.chromeMat, 0.95, 1.44, -1.52);
  // 4 round yellow expedition fog lamps across brow + rear spare wheel
  const fogYellowMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#eab308', emissiveIntensity: 1.9 }));
  for (const fx of [-0.52, -0.18, 0.18, 0.52]) {
    addM(defenderSafariChassis, trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12)), fogYellowMat, fx, 1.92, 0.22, Math.PI / 2, 0, 0);
  }
  kit.addJeepSafariKit(defenderSafariChassis, partMats, shadowCasterMeshes, castShadow, {
    roofY: 1.8,
    roofZ: -0.52,
    bullZ: 2.35,
    grilleY: 0.84,
    grilleZ: 2.24,
    spareY: 1.08,
    spareZ: -2.32,
    hasSnorkel: true,
    hasSevenSlot: false,
    hasRoofRack: false,
  });
    },
    wrangler_titan: (wranglerTitanChassis) => {
  // TRUE OPEN-TOP Monster Rock-Crawler Jeep! No closed roof — exposed tubular steel roll cage & amber LED pods!
  const amberPodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#f59e0b', emissiveIntensity: 2.2 }));
  buildSculptedCar(
    wranglerTitanChassis,
    [
      { z: -2.18, sillW: 0.94, beltW: 1.06, deckW: 0.96, sillY: 0.5, beltY: 0.98, deckY: 1.12, crownY: 1.08 },
      { z: -1.34, sillW: 1.06, beltW: 1.18, deckW: 1.06, sillY: 0.48, beltY: 1.0, deckY: 1.14, crownY: 1.1 },
      { z: 0.0, sillW: 1.0, beltW: 1.1, deckW: 1.0, sillY: 0.46, beltY: 0.94, deckY: 1.06, crownY: 1.02 },
      { z: 1.34, sillW: 1.06, beltW: 1.18, deckW: 1.04, sillY: 0.48, beltY: 0.98, deckY: 1.16, crownY: 1.18 },
      { z: 2.26, sillW: 0.88, beltW: 0.96, deckW: 0.84, sillY: 0.48, beltY: 0.92, deckY: 1.1, crownY: 1.14 },
    ],
    null,
    {
      wells: { frontZ: 1.34, rearZ: -1.34, frontR: 0.56, rearR: 0.58 },
      archX: 1.14,
      archMat: partMats.darkAlloyMat,
      taillights: { x: 0.72, y: 0.98, z: -2.18, style: 'quad_rings' },
      mirrors: { x: 1.08, y: 1.28, z: 0.82, mat: partMats.darkAlloyMat },
      diffuser: { y: 0.48, z: -2.16, widthScale: 0.98 },
      racingStripe: { zCenter: 1.56, zLen: 1.0, y: 1.16, width: 0.36, twin: true },
    }
  );
  // Open-air interior + steep framed Jeep windshield sealed tightly to hood cowl
  kit.addCockpitInterior(wranglerTitanChassis, partMats, shadowCasterMeshes, castShadow, { centerZ: -0.1, floorY: 0.96, scale: 1.06, hasRollCage: false });
  addM(wranglerTitanChassis, trackGeo(new THREE.BoxGeometry(1.66, 0.12, 0.14)), partMats.paintMat, 0, 1.15, 0.82, 0, 0, 0, true);
  addM(wranglerTitanChassis, trackGeo(new THREE.BoxGeometry(1.56, 0.68, 0.06)), partMats.glassMat, 0, 1.48, 0.72, -0.32, 0, 0);
  addM(wranglerTitanChassis, trackGeo(new THREE.BoxGeometry(1.68, 0.08, 0.1)), partMats.paintMat, 0, 1.8, 0.62, 0, 0, 0, true);
  // Exposed full tubular steel rock-crawler roll cage (no roof panel!)
  for (const side of [-1, 1]) {
    addM(wranglerTitanChassis, trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.78, 8)), partMats.stripeMat, side * 0.78, 1.48, 0.68, -0.32, 0, 0, true);
    addM(wranglerTitanChassis, trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.86, 8)), partMats.stripeMat, side * 0.78, 1.5, -0.36, 0, 0, 0, true);
    addM(wranglerTitanChassis, trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 1.25, 8)), partMats.stripeMat, side * 0.78, 1.86, 0.08, Math.PI / 2, 0, 0, true);
    addM(wranglerTitanChassis, trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 1.84, 8)), partMats.stripeMat, side * 0.78, 1.49, -1.2, 1.13, 0, 0, true);
  }
  addM(wranglerTitanChassis, trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 1.62, 8)), partMats.stripeMat, 0, 1.88, -0.36, 0, 0, Math.PI / 2, true);
  addM(wranglerTitanChassis, trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 1.56, 8)), partMats.stripeMat, 0, 1.86, 0.16, 0, 0, Math.PI / 2);
  // 4 glowing amber roof spotlights across the windshield frame
  for (const lx of [-0.54, -0.18, 0.18, 0.54]) {
    addM(wranglerTitanChassis, trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12)), amberPodMat, lx, 1.94, 0.64, Math.PI / 2, 0, 0);
  }
  addM(wranglerTitanChassis, hoodScoopGeo, partMats.stripeMat, 0, 1.18, 1.5, 0.04, 0, 0);
  kit.addJeepSafariKit(wranglerTitanChassis, partMats, shadowCasterMeshes, castShadow, {
    roofY: 1.94,
    roofZ: -0.52,
    bullZ: 2.38,
    grilleY: 0.88,
    grilleZ: 2.26,
    spareY: 1.16,
    spareZ: -2.32,
    hasSnorkel: true,
    hasSevenSlot: true,
    hasRoofRack: false,
    liftedCoils: true,
  });
    },
    bronco_baja: (broncoBajaChassis) => {
  // Fastback Desert Trophy Truck! Wide flared fenders, sloped rear cage, dual vertical exhaust stacks & twin mounted spare tires!
  buildSculptedCar(
    broncoBajaChassis,
    [
      { z: -2.28, sillW: 0.98, beltW: 1.18, deckW: 1.0, sillY: 0.44, beltY: 0.88, deckY: 1.02, crownY: 1.0 },
      { z: -1.34, sillW: 1.12, beltW: 1.3, deckW: 1.12, sillY: 0.42, beltY: 0.96, deckY: 1.14, crownY: 1.16 },
      { z: 0.0, sillW: 1.04, beltW: 1.16, deckW: 1.04, sillY: 0.4, beltY: 0.94, deckY: 1.12, crownY: 1.16 },
      { z: 1.34, sillW: 1.1, beltW: 1.28, deckW: 1.1, sillY: 0.42, beltY: 0.94, deckY: 1.12, crownY: 1.16 },
      { z: 2.3, sillW: 0.92, beltW: 1.04, deckW: 0.9, sillY: 0.42, beltY: 0.86, deckY: 1.04, crownY: 1.08 },
    ],
    [
      { z: -0.62, baseW: 0.9, roofW: 0.78, baseY: 1.12, roofY: 1.76, crownY: 1.82 },
      { z: 0.24, baseW: 0.9, roofW: 0.78, baseY: 1.12, roofY: 1.78, crownY: 1.84 },
      { z: 1.06, baseW: 0.82, roofW: 0.64, baseY: 1.08, roofY: 1.3, crownY: 1.34 },
    ],
    {
      wells: { frontZ: 1.34, rearZ: -1.34, frontR: 0.56, rearR: 0.58 },
      archX: 1.2,
      archMat: partMats.paintMat,
      cockpit: { centerZ: 0.16, floorY: 0.96, scale: 1.02, hasRollCage: true },
      roofMat: partMats.paintMat,
      pillarMat: partMats.carbonMat,
      frontFascia: { y: 0.64, z: 2.28, width: 1.28, height: 1.14, hasTieRods: false },
      headlights: { x: 0.78, y: 0.84, z: 2.29, widthScale: 0.92, sweep: 0.08, twin: false },
      taillights: { x: 0.78, y: 0.94, z: -2.28, style: 'lightbar' },
      mirrors: { x: 1.14, y: 1.22, z: 0.84, mat: partMats.carbonMat },
      diffuser: { y: 0.42, z: -2.24, widthScale: 1.06 },
    }
  );
  // Sloped Baja trophy truck tubular rear fastback cage + dual vertical chrome exhaust stacks + angled desert spares
  for (const side of [-1, 1]) {
    addM(broncoBajaChassis, trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 1.74, 8)), partMats.stripeMat, side * 0.76, 1.4, -1.38, 1.12, 0, 0, true);
    addM(broncoBajaChassis, trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.68, 8)), partMats.chromeMat, side * 0.58, 1.44, -0.78, -0.1, 0, 0, true);
    // Angled side-by-side twin desert spare tires in the rear frame
    addM(broncoBajaChassis, trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16)), partMats.tireMat, side * 0.36, 1.22, -1.7, 0.58, 0, 0, true);
    addM(broncoBajaChassis, trackGeo(new THREE.CylinderGeometry(0.21, 0.21, 0.32, 10)), partMats.chromeMat, side * 0.36, 1.22, -1.7, 0.58, 0, 0);
  }
  // Dark trophy-truck cargo bed deck & solid rear tailgate crossbar under twin spares
  addM(broncoBajaChassis, trackGeo(new THREE.BoxGeometry(1.82, 0.08, 1.56)), partMats.darkAlloyMat, 0, 1.06, -1.48);
  addM(broncoBajaChassis, trackGeo(new THREE.BoxGeometry(1.92, 0.16, 0.14)), partMats.darkAlloyMat, 0, 1.04, -2.26, 0, 0, 0, true);
  // Curved LED roof desert lightbar + heavy angled skid plate
  addM(broncoBajaChassis, trackGeo(new THREE.BoxGeometry(1.42, 0.1, 0.14)), partMats.headlightMat, 0, 1.86, 0.52);
  addM(broncoBajaChassis, trackGeo(new THREE.BoxGeometry(1.48, 0.44, 0.08)), partMats.chromeMat, 0, 0.48, 2.38, -0.58, 0, 0, true);
    },
    hummer_atlas: (hummerAtlasChassis) => {
  // Military Slant-Back Armored Humvee! Wide low bunker stance, slanted armored rear hatch & roof floodlight turret!
  const armorMat = trackMat(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.42, metalness: 0.78 }));
  const tacCyanMat = trackMat(new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 2.0 }));
  buildSculptedCar(
    hummerAtlasChassis,
    [
      { z: -2.3, sillW: 1.06, beltW: 1.24, deckW: 1.12, sillY: 0.46, beltY: 0.98, deckY: 1.14, crownY: 1.16 },
      { z: -1.34, sillW: 1.14, beltW: 1.3, deckW: 1.16, sillY: 0.44, beltY: 1.02, deckY: 1.18, crownY: 1.2 },
      { z: 0.0, sillW: 1.12, beltW: 1.26, deckW: 1.14, sillY: 0.42, beltY: 1.0, deckY: 1.16, crownY: 1.18 },
      { z: 1.34, sillW: 1.14, beltW: 1.28, deckW: 1.14, sillY: 0.44, beltY: 1.0, deckY: 1.16, crownY: 1.18 },
      { z: 2.34, sillW: 1.04, beltW: 1.16, deckW: 1.06, sillY: 0.44, beltY: 0.96, deckY: 1.12, crownY: 1.14 },
    ],
    [
      { z: -2.18, baseW: 1.04, roofW: 0.88, baseY: 1.14, roofY: 1.24, crownY: 1.26 },
      { z: -0.78, baseW: 1.04, roofW: 0.92, baseY: 1.16, roofY: 1.82, crownY: 1.86 },
      { z: 0.42, baseW: 1.02, roofW: 0.9, baseY: 1.16, roofY: 1.82, crownY: 1.86 },
      { z: 1.06, baseW: 0.96, roofW: 0.82, baseY: 1.14, roofY: 1.38, crownY: 1.4 },
    ],
    {
      wells: { frontZ: 1.34, rearZ: -1.34, frontR: 0.56, rearR: 0.58 },
      archX: 1.22,
      archMat: armorMat,
      cockpit: { centerZ: -0.1, floorY: 1.0, scale: 1.06, hasRollCage: false },
      roofMat: armorMat,
      pillarMat: armorMat,
      frontFascia: { y: 0.68, z: 2.34, width: 1.44, height: 1.28, hasTieRods: false },
      taillights: { x: 0.84, y: 1.02, z: -2.3, style: 'segmented' },
      mirrors: { x: 1.22, y: 1.28, z: 0.86, mat: armorMat },
      diffuser: { y: 0.44, z: -2.28, widthScale: 1.14 },
    }
  );
  // Slanted armored rear louver hatch plates + armored windshield visor brow
  addM(hummerAtlasChassis, trackGeo(new THREE.BoxGeometry(1.86, 0.14, 0.28)), armorMat, 0, 1.76, 0.82, 0.25, 0, 0, true);
  addM(hummerAtlasChassis, trackGeo(new THREE.BoxGeometry(1.52, 0.08, 1.42)), armorMat, 0, 1.54, -1.48, 0.42, 0, 0, true);
  // Roof-mounted tactical circular turret ring + dual glowing cyan searchlights!
  addM(hummerAtlasChassis, trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 0.16, 12)), armorMat, 0, 1.94, -0.18, 0, 0, 0, true);
  addM(hummerAtlasChassis, trackGeo(new THREE.BoxGeometry(0.56, 0.2, 0.34)), partMats.darkAlloyMat, 0, 2.08, -0.14, 0, 0, 0, true);
  for (const side of [-1, 1]) {
    addM(hummerAtlasChassis, trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 12)), tacCyanMat, side * 0.16, 2.09, 0.04, Math.PI / 2, 0, 0);
    // Heavy side armor step plates with tactical cyan strip
    addM(hummerAtlasChassis, trackGeo(new THREE.BoxGeometry(0.18, 0.14, 1.76)), armorMat, side * 1.22, 0.46, 0, 0, 0, 0, true);
    addM(hummerAtlasChassis, trackGeo(new THREE.BoxGeometry(0.04, 0.035, 1.62)), tacCyanMat, side * 1.31, 0.47, 0);
  }
  // Open angular Humvee steel brush-guard bumper + twin armored headlights + glowing cyan tactical grille bar
  addM(hummerAtlasChassis, trackGeo(new THREE.BoxGeometry(2.16, 0.22, 0.24)), armorMat, 0, 0.54, 2.42, 0, 0, 0, true);
  addM(hummerAtlasChassis, trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 1.88, 10)), armorMat, 0, 0.86, 2.46, 0, 0, Math.PI / 2, true);
  for (const bx of [-0.88, -0.46, 0.46, 0.88]) {
    addM(hummerAtlasChassis, trackGeo(new THREE.BoxGeometry(0.08, 0.44, 0.1)), armorMat, bx, 0.72, 2.45, 0, 0, 0, true);
  }
  for (const side of [-1, 1]) {
    addM(hummerAtlasChassis, trackGeo(new THREE.BoxGeometry(0.32, 0.18, 0.08)), armorMat, side * 0.84, 0.96, 2.35);
    addM(hummerAtlasChassis, trackGeo(new THREE.BoxGeometry(0.24, 0.12, 0.05)), partMats.headlightMat, side * 0.84, 0.96, 2.39);
  }
  addM(hummerAtlasChassis, trackGeo(new THREE.BoxGeometry(1.26, 0.06, 0.05)), tacCyanMat, 0, 0.96, 2.39);
    },
  };

  const builtChassis = new Map<CarModelId, THREE.Group>();
  const ensureChassis = (modelId: CarModelId): THREE.Group => {
    const existing = builtChassis.get(modelId);
    if (existing) return existing;
    const g = createChassis(false);
    const builder = chassisBuilders[modelId] ?? chassisBuilders.octane!;
    builder(g);
    mergeStaticGroupByMaterial(g, disposables, shadowCasterMeshes, nokiaKeepMeshes);
    g.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && !obj.userData.nokiaKeepWheel && !nokiaKeepMeshes.has(obj)) {
        obj.userData.nokiaHide = true;
      }
    });
    builtChassis.set(modelId, g);
    return g;
  };
  const setActiveChassis = (modelId: CarModelId | null): THREE.Group | null => {
    const active = modelId ? ensureChassis(modelId) : null;
    builtChassis.forEach((grp, id) => {
      grp.visible = Boolean(modelId && id === modelId);
    });
    return active;
  };

  // ============================================================================
  // 2C. Modular Body Trim Kits (Carbon Aero, GT Widebody, Cyber Neon)
  // Built around clean local sub-assembly origins so car.ts anchors every part
  // cleanly to each car's nose, sill, tail, decklid, roof, hood & wheel wells.
  // ============================================================================
  const splitterStrutGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.24, 6));
  const aeroRoofScoopGeo = trackGeo(createBeveledRectGeo(0.32, 0.11, 0.56, 0.022));
  const aeroRoofScoopMouthGeo = trackGeo(createBeveledRectGeo(0.24, 0.065, 0.05, 0.012));
  const aeroUpperCanardGeo = trackGeo(createBeveledRectGeo(0.18, 0.018, 0.22, 0.006));
  const hoodLouverGeo = trackGeo(createBeveledRectGeo(0.34, 0.024, 0.14, 0.006));
  const neonWheelArcGeo = trackGeo(new THREE.TorusGeometry(0.47, 0.017, 8, 22, Math.PI));
  neonWheelArcGeo.rotateY(Math.PI / 2);
  const flareArcGeo = trackGeo(new THREE.TorusGeometry(0.49, 0.052, 8, 22, Math.PI * 1.08));
  flareArcGeo.rotateY(Math.PI / 2);
  const archVentGeo = trackGeo(createBeveledRectGeo(0.05, 0.17, 0.15, 0.012));
  const modWingBladeGeo = trackGeo(createAirfoilGeo(2.34, 0.48, 0.068));
  const modWingEndplateGeo = trackGeo(createBeveledRectGeo(0.032, 0.26, 0.46, 0.014));
  const modWingPylonGeo = trackGeo(createBeveledRectGeo(0.032, 0.50, 0.14, 0.008));

  const buildModularWing = (
    parent: THREE.Group,
    bladeMat: THREE.Material,
    withNeonBar = false
  ) => {
    addM(parent, modWingBladeGeo, bladeMat, 0, 0.48, 0, 0.22, 0, 0, true);
    for (const sx of [-1, 1]) {
      addM(parent, modWingEndplateGeo, partMats.carbonMat, sx * 1.17, 0.46, -0.02, 0.09, 0, 0);
      addM(parent, modWingPylonGeo, partMats.darkAlloyMat, sx * 0.72, 0.24, 0.10, 0.28, 0, 0);
    }
    if (withNeonBar) {
      const wingNeonGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 2.28, 8));
      wingNeonGeo.rotateZ(Math.PI / 2);
      addM(parent, wingNeonGeo, partMats.headlightMat, 0, 0.50, 0.20);
    }
  };

  const makeSingleArch = (
    parent: THREE.Group,
    sideSign: -1 | 1,
    isRear: boolean,
    isWideFlare: boolean
  ) => {
    const grp = new THREE.Group();
    if (isWideFlare) {
      addM(grp, flareArcGeo, partMats.stripeMat, 0, 0, 0, 0, 0, 0, true);
      const ventZ = isRear ? 0.46 : -0.46;
      addM(grp, archVentGeo, partMats.carbonMat, sideSign * -0.02, -0.04, ventZ);
    } else {
      addM(grp, neonWheelArcGeo, partMats.headlightMat, 0, 0, 0);
    }
    parent.add(grp);
    return grp;
  };

  const createModularKit = (
    kind: Exclude<ChassisTrimStyleId, 'stock'>
  ): TrimKitAssembly => {
    const root = createChassis(false);
    const frontAero = new THREE.Group();
    const sideSkirts = new THREE.Group();
    const rearDiffuser = new THREE.Group();
    const rearWing = new THREE.Group();
    root.add(frontAero, sideSkirts, rearDiffuser, rearWing);

    const splitterMat = kind === 'gt_wide' ? partMats.stripeMat : partMats.carbonMat;
    const skirtMat = kind === 'gt_wide' ? partMats.stripeMat : partMats.carbonMat;
    const wingMat = kind === 'carbon_aero' ? partMats.carbonMat : partMats.stripeMat;

    // Front splitter + chrome support struts + corner canards around local (0, 0, 0)
    addM(
      frontAero,
      trackGeo(createCamberedSplitterGeo(kind === 'gt_wide' ? 1.14 : 1.08, 0.44, 0.056)),
      splitterMat,
      0,
      -0.02,
      -0.06
    );
    for (const sx of [-0.42, 0.42]) {
      addM(frontAero, splitterStrutGeo, partMats.chromeMat, sx, 0.11, 0.14, -0.32, 0, 0);
      if (kind === 'carbon_aero') {
        addM(frontAero, aeroUpperCanardGeo, partMats.carbonMat, sx * 2.42, 0.24, -0.08, 0.08, sx * -0.18, sx * -0.14);
      }
    }
    kit.addCanards(frontAero, partMats, shadowCasterMeshes, castShadow, 1.0, 0.10, -0.02);

    // Side skirts around local (x = ±1.0, y = 0, z = 0)
    kit.addSideSkirts(sideSkirts, partMats, shadowCasterMeshes, castShadow, 1.0, 0, 1.0, skirtMat);

    // Rear diffuser around local (0, 0, 0)
    kit.addRearDiffuser(rearDiffuser, partMats, shadowCasterMeshes, castShadow, 0, 0, 1.0);

    // Rear airfoil wing with pylon feet at y = 0
    buildModularWing(rearWing, wingMat, kind === 'cyber_neon');

    const assembly: TrimKitAssembly = {
      root,
      frontAero,
      sideSkirts,
      rearDiffuser,
      rearWing,
    };

    if (kind === 'carbon_aero') {
      const roofPart = new THREE.Group();
      addM(roofPart, aeroRoofScoopGeo, partMats.carbonMat, 0, 0.055, 0, 0.04, 0, 0);
      addM(roofPart, aeroRoofScoopMouthGeo, partMats.grilleMat, 0, 0.055, 0.28);
      root.add(roofPart);
      assembly.roofPart = roofPart;
    }

    if (kind === 'gt_wide') {
      const hoodPart = new THREE.Group();
      for (const lx of [-0.40, 0.40]) {
        addM(hoodPart, hoodLouverGeo, partMats.carbonMat, lx, 0.015, 0.12, -0.04, 0, 0);
        addM(hoodPart, hoodLouverGeo, partMats.carbonMat, lx, 0.015, -0.12, -0.04, 0, 0);
      }
      root.add(hoodPart);
      assembly.hoodPart = hoodPart;

      assembly.archFL = makeSingleArch(root, -1, false, true);
      assembly.archFR = makeSingleArch(root, 1, false, true);
      assembly.archRL = makeSingleArch(root, -1, true, true);
      assembly.archRR = makeSingleArch(root, 1, true, true);
    }

    if (kind === 'cyber_neon') {
      const neonChannelGeo = trackGeo(new THREE.CylinderGeometry(0.030, 0.030, 2.24, 8));
      neonChannelGeo.rotateX(Math.PI / 2);
      for (const sx of [-1.02, 1.02]) {
        addM(sideSkirts, neonChannelGeo, partMats.headlightMat, sx, 0.015, 0);
      }
      const neonFrontGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 1.84, 8));
      neonFrontGeo.rotateZ(Math.PI / 2);
      addM(frontAero, neonFrontGeo, partMats.headlightMat, 0, 0.02, 0.18);
      addM(rearDiffuser, neonFrontGeo, partMats.brakeLightMat, 0, 0.03, -0.12);

      assembly.archFL = makeSingleArch(root, -1, false, false);
      assembly.archFR = makeSingleArch(root, 1, false, false);
      assembly.archRL = makeSingleArch(root, -1, true, false);
      assembly.archRR = makeSingleArch(root, 1, true, false);
    }

    mergeStaticGroupByMaterial(frontAero, disposables, shadowCasterMeshes);
    mergeStaticGroupByMaterial(sideSkirts, disposables, shadowCasterMeshes);
    mergeStaticGroupByMaterial(rearDiffuser, disposables, shadowCasterMeshes);
    mergeStaticGroupByMaterial(rearWing, disposables, shadowCasterMeshes);
    if (assembly.roofPart) mergeStaticGroupByMaterial(assembly.roofPart, disposables, shadowCasterMeshes);
    if (assembly.hoodPart) mergeStaticGroupByMaterial(assembly.hoodPart, disposables, shadowCasterMeshes);
    if (assembly.archFL) mergeStaticGroupByMaterial(assembly.archFL, disposables, shadowCasterMeshes);
    if (assembly.archFR) mergeStaticGroupByMaterial(assembly.archFR, disposables, shadowCasterMeshes);
    if (assembly.archRL) mergeStaticGroupByMaterial(assembly.archRL, disposables, shadowCasterMeshes);
    if (assembly.archRR) mergeStaticGroupByMaterial(assembly.archRR, disposables, shadowCasterMeshes);
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) obj.userData.nokiaHide = true;
    });

    return assembly;
  };

  const builtTrimKits: Partial<Record<Exclude<ChassisTrimStyleId, 'stock'>, TrimKitAssembly>> = {};
  const ensureTrimKit = (style: Exclude<ChassisTrimStyleId, 'stock'>): TrimKitAssembly => {
    let tk = builtTrimKits[style];
    if (!tk) {
      tk = createModularKit(style);
      builtTrimKits[style] = tk;
    }
    return tk;
  };
  const setActiveTrimKit = (style: ChassisTrimStyleId): TrimKitAssembly | null => {
    (['carbon_aero', 'gt_wide', 'cyber_neon'] as const).forEach((k) => {
      const tk = builtTrimKits[k];
      if (tk) tk.root.visible = false;
    });
    if (style === 'stock') return null;
    const active = ensureTrimKit(style);
    active.root.visible = true;
    return active;
  };

  // ============================================================================
  // 3. Forged Multi-Style 3D Alloy Wheels (CNC Tapered Spokes, Drilled Rotors & Calipers)
  // ============================================================================
  const proceduralWheelsGroup = new THREE.Group();
  proceduralScaleGroup.add(proceduralWheelsGroup);
  const wheels: ProceduralWheelUnit[] = [];
  const wheelHelper = sharedWheelGeos ?? createSharedWheelGeometries(disposables);

  const rimStyleLists: Record<WheelStyleId, THREE.Group[]> = {
    sport: [],
    turbine: [],
    aero_blade: [],
    forged_star: [],
    crown_gold: [],
  };

  const buildWheel = (
    x: number,
    y: number,
    z: number,
    radius: number,
    width: number,
    isFront: boolean
  ) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(x, y, z);
    proceduralWheelsGroup.add(steerPivot);
    const spinPivot = new THREE.Group();
    steerPivot.add(spinPivot);

    const outSign = Math.sign(x) || 1;
    const { rimGroups } = wheelHelper.attachWheelVisuals(steerPivot, spinPivot, {
      outSign,
      radius,
      width,
      includeTire: true,
      includeBrakes: true,
      includeStockSport: true,
      mats: partMats,
      castShadow,
      shadowCasterMeshes,
    });
    for (const key of Object.keys(rimGroups) as WheelStyleId[]) {
      const grp = rimGroups[key];
      if (grp) rimStyleLists[key].push(grp);
    }

    wheels.push({ steerPivot, spinPivot, radius, isFront });
  };

  buildWheel(0.98, 0.43, 1.34, 0.43, 0.33, true);
  buildWheel(-0.98, 0.43, 1.34, 0.43, 0.33, true);
  buildWheel(1.01, 0.47, -1.34, 0.47, 0.4, false);
  buildWheel(-1.01, 0.47, -1.34, 0.47, 0.4, false);

  const setWheelStyle = (style: WheelStyleId) => {
    (Object.keys(rimStyleLists) as WheelStyleId[]).forEach((key) => {
      const active = key === style;
      for (const grp of rimStyleLists[key]) {
        grp.visible = active;
      }
    });
  };

  proceduralScaleGroup.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && !obj.userData.nokiaKeepWheel && !nokiaKeepMeshes.has(obj)) {
      obj.userData.nokiaHide = true;
    }
  });

  return {
    ensureChassis,
    setActiveChassis,
    ensureTrimKit,
    setActiveTrimKit,
    setWheelStyle,
    proceduralWheelsGroup,
    wheels,
  };
}
