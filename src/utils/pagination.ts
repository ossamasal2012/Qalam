import type {MarginPresetId, PageMarginsMm, PageSettings, PageSizeId} from '../document-model/types';

export const MM_TO_PX = 96 / 25.4; // CSS reference pixel density (96 dpi)
export const MM_TO_TWIP = 1440 / 25.4; // OOXML twips (1/20 pt)
export const PT_TO_PX = 96 / 72;

export const PAGE_SIZES_MM: Record<Exclude<PageSizeId, 'Custom'>, {width: number; height: number; label: string}> = {
  A4: {width: 210, height: 297, label: 'A4 (210 × 297 mm)'},
  A3: {width: 297, height: 420, label: 'A3 (297 × 420 mm)'},
  A5: {width: 148, height: 210, label: 'A5 (148 × 210 mm)'},
  Letter: {width: 215.9, height: 279.4, label: 'Letter (216 × 279 mm)'},
  Legal: {width: 215.9, height: 355.6, label: 'Legal (216 × 356 mm)'},
  Tabloid: {width: 279.4, height: 431.8, label: 'Tabloid (279 × 432 mm)'},
};

export const MARGIN_PRESETS_MM: Record<Exclude<MarginPresetId, 'custom'>, PageMarginsMm> = {
  normal: {top: 25.4, bottom: 25.4, left: 25.4, right: 25.4},
  narrow: {top: 12.7, bottom: 12.7, left: 12.7, right: 12.7},
  moderate: {top: 25.4, bottom: 25.4, left: 19.05, right: 19.05},
  wide: {top: 25.4, bottom: 25.4, left: 50.8, right: 50.8},
  mirrored: {top: 25.4, bottom: 25.4, left: 31.75, right: 25.4},
};

export function getPageDimensionsMm(settings: PageSettings): {widthMm: number; heightMm: number} {
  let base =
    settings.size === 'Custom'
      ? {
          width: Math.max(80, Math.min(600, settings.customWidthMm || 210)),
          height: Math.max(80, Math.min(800, settings.customHeightMm || 297)),
        }
      : PAGE_SIZES_MM[settings.size];

  if (settings.orientation === 'landscape') {
    return {widthMm: base.height, heightMm: base.width};
  }
  return {widthMm: base.width, heightMm: base.height};
}

export function getPageDimensionsPx(settings: PageSettings): {
  widthPx: number;
  heightPx: number;
  marginTopPx: number;
  marginBottomPx: number;
  marginLeftPx: number;
  marginRightPx: number;
  contentWidthPx: number;
  contentHeightPx: number;
} {
  const {widthMm, heightMm} = getPageDimensionsMm(settings);
  const widthPx = Math.round(widthMm * MM_TO_PX);
  const heightPx = Math.round(heightMm * MM_TO_PX);
  const marginTopPx = Math.round(settings.margins.top * MM_TO_PX);
  const marginBottomPx = Math.round(settings.margins.bottom * MM_TO_PX);
  const marginLeftPx = Math.round(settings.margins.left * MM_TO_PX);
  const marginRightPx = Math.round(settings.margins.right * MM_TO_PX);
  return {
    widthPx,
    heightPx,
    marginTopPx,
    marginBottomPx,
    marginLeftPx,
    marginRightPx,
    contentWidthPx: Math.max(120, widthPx - marginLeftPx - marginRightPx),
    contentHeightPx: Math.max(120, heightPx - marginTopPx - marginBottomPx),
  };
}

export function mmToTwips(mm: number): number {
  return Math.round(mm * MM_TO_TWIP);
}

export function mmToCm(mm: number): number {
  return Math.round((mm / 10) * 100) / 100;
}

export function mmToInches(mm: number): number {
  return Math.round((mm / 25.4) * 100) / 100;
}

export function computePageCountFromHeight(
  scrollHeightPx: number,
  contentHeightPx: number,
  explicitPageBreaks = 0
): number {
  const safeContent = Math.max(200, contentHeightPx);
  const estimated = Math.max(1, Math.ceil(scrollHeightPx / safeContent));
  return Math.max(estimated, explicitPageBreaks + 1);
}

export function buildPrintPageCss(settings: PageSettings): string {
  const {widthMm, heightMm} = getPageDimensionsMm(settings);
  const {top, right, bottom, left} = settings.margins;
  return `@page { size: ${widthMm}mm ${heightMm}mm; margin: ${top}mm ${right}mm ${bottom}mm ${left}mm; }`;
}
