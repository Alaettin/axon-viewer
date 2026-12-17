/** Kuratierte Symbolbibliothek: Namen aus @axon-viewer/shared auf MDI-Pfade, dazu die Zuordnung je semanticId. */
import {
  mdiAccountHardHatOutline,
  mdiAlertOutline,
  mdiBarcode,
  mdiBatteryOutline,
  mdiBellAlertOutline,
  mdiCalendarMonthOutline,
  mdiCardAccountDetailsOutline,
  mdiCardAccountPhoneOutline,
  mdiCertificateOutline,
  mdiChip,
  mdiClipboardCheckOutline,
  mdiCogOutline,
  mdiCubeOutline,
  mdiDatabaseOutline,
  mdiEarth,
  mdiFactory,
  mdiFileDocumentMultipleOutline,
  mdiFlashOutline,
  mdiGauge,
  mdiHammerWrench,
  mdiHistory,
  mdiInformationOutline,
  mdiLan,
  mdiLayersOutline,
  mdiLeaf,
  mdiLightbulbOutline,
  mdiMapMarkerOutline,
  mdiPackageVariantClosed,
  mdiPowerPlugOutline,
  mdiQrcode,
  mdiRecycle,
  mdiRulerSquare,
  mdiScaleBalance,
  mdiShieldCheckOutline,
  mdiSineWave,
  mdiSitemapOutline,
  mdiSprout,
  mdiTagOutline,
  mdiThermometer,
  mdiTruckOutline,
  mdiTuneVariant,
  mdiWaterOutline,
  mdiWifi,
  mdiWrenchOutline,
} from '@mdi/js';
import type { IconName, IconSettings } from '@axon-viewer/shared';

export const ICON_PATHS: Record<IconName, string> = {
  'id-card': mdiCardAccountDetailsOutline,
  tune: mdiTuneVariant,
  documents: mdiFileDocumentMultipleOutline,
  leaf: mdiLeaf,
  'bell-alert': mdiBellAlertOutline,
  cube: mdiCubeOutline,
  factory: mdiFactory,
  package: mdiPackageVariantClosed,
  chip: mdiChip,
  plug: mdiPowerPlugOutline,
  thermometer: mdiThermometer,
  flash: mdiFlashOutline,
  'shield-check': mdiShieldCheckOutline,
  ruler: mdiRulerSquare,
  certificate: mdiCertificateOutline,
  wrench: mdiWrenchOutline,
  cog: mdiCogOutline,
  calendar: mdiCalendarMonthOutline,
  contacts: mdiCardAccountPhoneOutline,
  'map-marker': mdiMapMarkerOutline,
  truck: mdiTruckOutline,
  recycle: mdiRecycle,
  water: mdiWaterOutline,
  battery: mdiBatteryOutline,
  gauge: mdiGauge,
  'sine-wave': mdiSineWave,
  network: mdiLan,
  wifi: mdiWifi,
  layers: mdiLayersOutline,
  tag: mdiTagOutline,
  barcode: mdiBarcode,
  qrcode: mdiQrcode,
  history: mdiHistory,
  checklist: mdiClipboardCheckOutline,
  alert: mdiAlertOutline,
  information: mdiInformationOutline,
  tools: mdiHammerWrench,
  scale: mdiScaleBalance,
  earth: mdiEarth,
  lightbulb: mdiLightbulbOutline,
  worker: mdiAccountHardHatOutline,
  structure: mdiSitemapOutline,
  database: mdiDatabaseOutline,
  sprout: mdiSprout,
};

const norm = (s: string) => s.trim().toLowerCase().replace(/\/+$/, '');

/** Symbolname für eine semanticId: Zuordnung aus dem Backoffice, sonst die Vorgabe. */
export function iconNameFor(semanticId: string | undefined, icons: IconSettings): IconName {
  if (semanticId) {
    const hit = icons.bySemanticId.find((e) => norm(e.semanticId) === norm(semanticId));
    if (hit) return hit.icon;
  }
  return icons.default;
}

/** SVG-Pfad für eine semanticId */
export const iconFor = (semanticId: string | undefined, icons: IconSettings) => ICON_PATHS[iconNameFor(semanticId, icons)];
