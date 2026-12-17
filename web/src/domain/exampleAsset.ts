/**
 * Beispiel-Asset für die Vorschau im Backoffice: fiktiver Hersteller, jedes Feld der vier
 * Spezialvorlagen gefüllt. Läuft durch dieselbe Kette wie echte Daten (buildStandardModel),
 * damit die Vorschau genau den Viewer zeigt. Dateien liegen unter /example/ (web/public).
 */
import { PCN_SEMANTIC_ID } from '@axon-viewer/shared';
import type { AssetAdministrationShell, LangString, Submodel, SubmodelElement } from './aasTypes';

export const EXAMPLE_ITEM_ID = 'MW-4711-0815';

const ref = (value: string) => ({ type: 'ExternalReference', keys: [{ type: 'GlobalReference', value }] });
const ml = (de: string, en: string = de): LangString[] => [
  { language: 'de', text: de },
  { language: 'en', text: en },
];
const prop = (idShort: string, value: string, extra: Partial<SubmodelElement> = {}): SubmodelElement => ({ modelType: 'Property', idShort, valueType: 'xs:string', value, ...extra });
const mlp = (idShort: string, de: string, en?: string): SubmodelElement => ({ modelType: 'MultiLanguageProperty', idShort, value: ml(de, en) });
const smc = (idShort: string, value: SubmodelElement[], extra: Partial<SubmodelElement> = {}): SubmodelElement => ({ modelType: 'SubmodelElementCollection', idShort, value, ...extra });
const sml = (idShort: string, value: SubmodelElement[]): SubmodelElement => ({ modelType: 'SubmodelElementList', idShort, value });
const file = (idShort: string, value: string, contentType: string): SubmodelElement => ({ modelType: 'File', idShort, value, contentType });
const unit = (u: string) => [{ dataSpecificationContent: { unit: u } }];
/** Merkmal mit ECLASS-Kennung, deutscher und englischer Bezeichnung und optional Einheit */
const feature = (idShort: string, irdi: string, de: string, en: string, value: string, u?: string, valueType = 'xs:string'): SubmodelElement => ({
  modelType: 'Property',
  idShort,
  semanticId: ref(irdi),
  displayName: ml(de, en),
  valueType,
  value,
  ...(u ? { embeddedDataSpecifications: unit(u) } : {}),
});

function nameplate(f: (p: string) => string): Submodel {
  return {
    modelType: 'Submodel',
    id: 'urn:example:musterwerk:sm:nameplate',
    idShort: 'Nameplate',
    semanticId: ref('https://admin-shell.io/idta/nameplate/3/0/Nameplate'),
    submodelElements: [
      mlp('ManufacturerName', 'Musterwerk GmbH'),
      mlp('ManufacturerProductDesignation', 'Messumformer MU 400', 'Transmitter MU 400'),
      mlp('ManufacturerProductRoot', 'MU-Serie', 'MU series'),
      mlp('ManufacturerProductFamily', 'Messumformer', 'Transmitters'),
      prop('ManufacturerProductType', 'MU 400-24-2K'),
      prop('OrderCodeOfManufacturer', 'MU400-24-2K-E'),
      prop('ProductArticleNumberOfManufacturer', '4711'),
      prop('SerialNumber', '0815-2026-00042'),
      prop('ProductBatchOrLotId', 'L-2026-07'),
      prop('HardwareVersion', '2.1'),
      prop('FirmwareVersion', '4.3.0'),
      prop('SoftwareVersion', '1.8'),
      prop('DateOfManufacture', '2026-03-12', { valueType: 'xs:date' }),
      prop('YearOfConstruction', '2026'),
      prop('CountryOfOrigin', 'DE'),
      prop('UniqueFacilityIdentifier', 'MW-WERK-02'),
      prop('URIOfTheProduct', 'https://example.com/produkte/mu-400'),
      file('CompanyLogo', f('logo.svg'), 'image/svg+xml'),
      smc('AddressInformation', [prop('Street', 'Musterstraße'), prop('StreetNo', '12'), prop('Zipcode', '12345'), prop('CityTown', 'Musterstadt'), prop('NationalCode', 'DE')]),
      sml('Markings', [
        smc('Marking', [prop('MarkingName', 'CE'), file('MarkingFile', f('mark-ce.svg'), 'image/svg+xml'), prop('DesignationOfCertificateOrApproval', 'EU-2026-0042')]),
        smc('Marking', [prop('MarkingName', 'UKCA'), file('MarkingFile', f('mark-ukca.svg'), 'image/svg+xml')]),
        smc('Marking', [prop('MarkingName', 'RoHS'), prop('ExpiryDate', '2030-12-31', { valueType: 'xs:date' })]),
      ]),
    ],
  };
}

function technical(f: (p: string) => string): Submodel {
  return {
    modelType: 'Submodel',
    id: 'urn:example:musterwerk:sm:technical',
    idShort: 'TechnicalData',
    semanticId: ref('0173-1#01-AHX837#002'),
    submodelElements: [
      smc('GeneralInformation', [mlp('ManufacturerName', 'Musterwerk GmbH'), mlp('ManufacturerProductDesignation', 'Messumformer MU 400', 'Transmitter MU 400'), file('ProductImage', f('product.svg'), 'image/svg+xml')]),
      sml('ProductClassifications', [
        smc('ProductClassificationItem', [prop('ProductClassificationSystem', 'ECLASS'), prop('ClassificationSystemVersion', '14.0'), prop('ProductClassId', '27-20-01-01'), mlp('ProductClassName', 'Messumformer', 'Transmitter')]),
        smc('ProductClassificationItem', [prop('ProductClassificationSystem', 'ETIM'), prop('ClassificationSystemVersion', '9.0'), prop('ProductClassId', 'EC002475')]),
      ]),
      smc('TechnicalProperties', [
        smc('Electrical', [
          feature('SupplyVoltage', '0173-1#02-AAN374#005', 'Versorgungsspannung', 'Supply voltage', '20 … 30 V DC'),
          feature('PowerConsumption', '0173-1#02-AAV232#002', 'Leistungsaufnahme', 'Power consumption', '1.8', 'W', 'xs:double'),
          feature('OutputSignal', '0173-1#02-AAF847#004', 'Ausgangssignal', 'Output signal', '4 … 20 mA'),
          feature('NumberOfChannels', '0173-1#02-AAB671#007', 'Anzahl Kanäle', 'Number of channels', '2', undefined, 'xs:int'),
        ], { displayName: ml('Elektrisch', 'Electrical') }),
        smc('Environment', [
          feature('DegreeOfProtection', '0173-1#02-BAG975#003', 'Schutzart (IP)', 'Degree of protection (IP)', 'IP20'),
          feature('SafetyIntegrityLevel', '0173-1#02-AAM926#003', 'Sicherheitsintegritätslevel (SIL)', 'Safety integrity level (SIL)', 'SIL 2'),
          feature('MinAmbientTemperature', '0173-1#02-AAZ952#003', 'Min. Umgebungstemperatur', 'Min. ambient temperature', '-20', '°C', 'xs:double'),
          feature('MaxAmbientTemperature', '0173-1#02-AAZ951#003', 'Max. Umgebungstemperatur', 'Max. ambient temperature', '60', '°C', 'xs:double'),
          feature('RelativeHumidity', '0173-1#02-AAZ953#002', 'Relative Luftfeuchte', 'Relative humidity', '95 %, nicht betauend'),
        ], { displayName: ml('Umgebung', 'Environment') }),
        smc('Mechanical', [
          feature('Width', '0173-1#02-AAB190#007', 'Breite', 'Width', '20', 'mm', 'xs:double'),
          feature('Height', '0173-1#02-AAB188#007', 'Höhe', 'Height', '119', 'mm', 'xs:double'),
          feature('Depth', '0173-1#02-AAB189#007', 'Tiefe', 'Depth', '115', 'mm', 'xs:double'),
          feature('Weight', '0173-1#02-AAB713#005', 'Gewicht', 'Weight', '150', 'g', 'xs:double'),
          feature('Mounting', '0173-1#02-AAP824#002', 'Montageart', 'Mounting', 'Hutschiene 35 mm'),
        ], { displayName: ml('Abmessungen', 'Dimensions') }),
        smc('Function', [
          feature('MeasuringPrinciple', '0173-1#02-AAQ333#001', 'Messprinzip', 'Measuring principle', 'Widerstandsmessung'),
          feature('Accuracy', '0173-1#02-AAZ917#002', 'Genauigkeit', 'Accuracy', '0.1', '%', 'xs:double'),
          feature('ResponseTime', '0173-1#02-AAQ426#003', 'Ansprechzeit', 'Response time', '20', 'ms', 'xs:double'),
        ], { displayName: ml('Funktion', 'Function') }),
      ]),
    ],
  };
}

interface ExampleDoc {
  classId: string;
  className: [string, string];
  title: [string, string];
  subtitle?: [string, string];
  languages: string[];
  file: string;
  preview: string;
  version: string;
  date: string;
  /** weitere Sprachfassung mit eigener Datei */
  more?: { languages: string[]; file: string };
}

const DOCS: ExampleDoc[] = [
  { classId: '03-02', className: ['Betriebsanleitung', 'Operating manual'], title: ['Betriebsanleitung MU 400', 'Operating manual MU 400'], subtitle: ['Montage, Inbetriebnahme, Wartung', 'Mounting, commissioning, maintenance'], languages: ['de'], file: 'beispiel.pdf', preview: 'doc-manual.svg', version: '3.1', date: '2026-02-20', more: { languages: ['en', 'fr'], file: 'beispiel-en.pdf' } },
  { classId: '03-01', className: ['Montageanleitung', 'Mounting instructions'], title: ['Montageanleitung', 'Mounting instructions'], languages: ['de', 'en'], file: 'beispiel.pdf', preview: 'doc-mounting.svg', version: '2.0', date: '2025-11-04' },
  { classId: '02-01', className: ['Technische Spezifikation', 'Technical specification'], title: ['Datenblatt MU 400', 'Datasheet MU 400'], languages: ['de', 'en'], file: 'beispiel.pdf', preview: 'doc-datasheet.svg', version: '5', date: '2026-01-15' },
  { classId: '02-02', className: ['Zeichnungen, Pläne', 'Drawings, plans'], title: ['Maßzeichnung', 'Dimensional drawing'], languages: ['de'], file: 'beispiel.pdf', preview: 'doc-drawing.svg', version: '1.2', date: '2025-09-30' },
  { classId: '01-01', className: ['Identifikation', 'Identification'], title: ['EU-Konformitätserklärung', 'EU declaration of conformity'], languages: ['de', 'en'], file: 'beispiel.pdf', preview: 'doc-declaration.svg', version: '1', date: '2026-03-01' },
];

function handover(f: (p: string) => string): Submodel {
  return {
    modelType: 'Submodel',
    id: 'urn:example:musterwerk:sm:handover',
    idShort: 'HandoverDocumentation',
    semanticId: ref('0173-1#01-AHF578#003'),
    submodelElements: [
      sml(
        'Documents',
        DOCS.map((d) =>
          smc('Document', [
            sml('DocumentClassifications', [smc('DocumentClassification', [prop('ClassId', d.classId), mlp('ClassName', ...d.className), prop('ClassificationSystem', 'VDI2770:2020')])]),
            sml('DocumentVersions', [
              smc('DocumentVersion', [
                sml('Languages', d.languages.map((l) => prop('Language', l))),
                prop('Version', d.version),
                mlp('Title', ...d.title),
                ...(d.subtitle ? [mlp('Subtitle', ...d.subtitle)] : []),
                prop('StatusSetDate', d.date, { valueType: 'xs:date' }),
                sml('DigitalFiles', [file('DigitalFile', f(d.file), 'application/pdf')]),
                file('PreviewFile', f(d.preview), 'image/svg+xml'),
              ]),
              ...(d.more
                ? [
                    smc('DocumentVersion', [
                      sml('Languages', d.more.languages.map((l) => prop('Language', l))),
                      prop('Version', d.version),
                      mlp('Title', ...d.title),
                      prop('StatusSetDate', d.date, { valueType: 'xs:date' }),
                      sml('DigitalFiles', [file('DigitalFile', f(d.more.file), 'application/pdf')]),
                    ]),
                  ]
                : []),
            ]),
          ]),
        ),
      ),
    ],
  };
}

function carbon(): Submodel {
  const pcf = (phases: string[], value: string) =>
    smc('ProductCarbonFootprint', [
      sml('PcfCalculationMethods', [prop('PcfCalculationMethod', 'ISO 14067')]),
      prop('PCFCO2eq', value, { valueType: 'xs:double' }),
      prop('ReferenceImpactUnitForCalculation', 'piece'),
      prop('QuantityOfMeasureForCalculation', '1', { valueType: 'xs:double' }),
      sml('LifeCyclePhases', phases.map((p) => prop('LifeCyclePhase', p))),
      prop('PublicationDate', '2026-03-01', { valueType: 'xs:date' }),
      prop('ExpirationDate', '2029-03-01', { valueType: 'xs:date' }),
    ]);
  return {
    modelType: 'Submodel',
    id: 'urn:example:musterwerk:sm:carbon',
    idShort: 'CarbonFootprint',
    semanticId: ref('https://admin-shell.io/idta/CarbonFootprint/CarbonFootprint/1/0'),
    submodelElements: [sml('ProductCarbonFootprints', [pcf(['A1', 'A2', 'A3'], '3.42'), pcf(['A4'], '0.61'), pcf(['B6'], '0.88'), pcf(['C1', 'C2', 'C3', 'C4'], '0.28')])],
  };
}

function notification(): Submodel {
  return {
    modelType: 'Submodel',
    id: 'urn:example:musterwerk:sm:pcn',
    idShort: 'ProductChangeNotifications',
    semanticId: ref(PCN_SEMANTIC_ID),
    displayName: ml('Herstellermitteilungen', 'Manufacturer notices'),
    submodelElements: [
      sml('Records', [
        smc('Record', [
          mlp('Title', 'Abkündigung MU 400', 'Discontinuation MU 400'),
          prop('ReasonId', 'Abkündigung'),
          prop('DateOfRecord', '2026-06-01', { valueType: 'xs:date' }),
          prop('LastOrderDate', '2027-06-30', { valueType: 'xs:date' }),
          prop('LastDeliveryDate', '2027-12-31', { valueType: 'xs:date' }),
          mlp('Successor', 'Messumformer MU 500', 'Transmitter MU 500'),
        ]),
      ]),
    ],
  };
}

export interface ExampleAsset {
  itemId: string;
  shell: AssetAdministrationShell;
  submodels: Submodel[];
  thumbnailUrl: string;
}

/** origin: Herkunft der Seite (window.location.origin), damit die Dateiwerte absolut sind */
export function exampleAsset(origin: string): ExampleAsset {
  const f = (p: string) => `${origin.replace(/\/+$/, '')}/example/${p}`;
  const submodels = [nameplate(f), technical(f), handover(f), carbon(), notification()];
  return {
    itemId: EXAMPLE_ITEM_ID,
    thumbnailUrl: f('product.svg'),
    submodels,
    shell: {
      modelType: 'AssetAdministrationShell',
      id: 'urn:example:musterwerk:aas:mu400',
      idShort: 'MU400',
      assetInformation: { assetKind: 'Instance', globalAssetId: `https://example.com/${EXAMPLE_ITEM_ID}` },
      submodels: submodels.map((s) => ({ type: 'ModelReference', keys: [{ type: 'Submodel', value: s.id }], referredSemanticId: s.semanticId })),
    },
  };
}
