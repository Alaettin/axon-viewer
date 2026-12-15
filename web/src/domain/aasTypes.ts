/** Schmale Typen für die Teile des AAS-Metamodells V3, die der Viewer liest. */

export interface LangString {
  language: string;
  text: string;
}

export interface Key {
  type: string;
  value: string;
}

export interface Reference {
  type: string;
  keys: Key[];
  referredSemanticId?: Reference;
}

export interface Qualifier {
  kind?: string;
  type: string;
  valueType?: string;
  value?: string;
  semanticId?: Reference;
}

export interface EmbeddedDataSpecification {
  dataSpecification?: Reference;
  dataSpecificationContent?: {
    modelType?: string;
    preferredName?: LangString[];
    shortName?: LangString[];
    definition?: LangString[];
    unit?: string;
    dataType?: string;
    symbol?: string;
  };
}

export type ModelType =
  | 'Property'
  | 'MultiLanguageProperty'
  | 'Range'
  | 'File'
  | 'Blob'
  | 'ReferenceElement'
  | 'RelationshipElement'
  | 'AnnotatedRelationshipElement'
  | 'SubmodelElementCollection'
  | 'SubmodelElementList'
  | 'Entity'
  | 'Operation'
  | 'Capability'
  | 'BasicEventElement';

export interface SubmodelElement {
  modelType: ModelType | string;
  idShort?: string;
  category?: string;
  semanticId?: Reference;
  supplementalSemanticIds?: Reference[];
  qualifiers?: Qualifier[];
  displayName?: LangString[];
  description?: LangString[];
  embeddedDataSpecifications?: EmbeddedDataSpecification[];
  valueType?: string;
  value?: unknown;
  min?: string;
  max?: string;
  contentType?: string;
  statements?: SubmodelElement[];
  entityType?: string;
  globalAssetId?: string;
  first?: Reference;
  second?: Reference;
  typeValueListElement?: string;
  orderRelevant?: boolean;
  [key: string]: unknown;
}

export interface Submodel {
  modelType?: string;
  id: string;
  idShort?: string;
  kind?: string;
  semanticId?: Reference;
  administration?: { version?: string; revision?: string };
  description?: LangString[];
  displayName?: LangString[];
  submodelElements?: SubmodelElement[];
  [key: string]: unknown;
}

export interface SpecificAssetId {
  name: string;
  value: string;
}

export interface AssetAdministrationShell {
  modelType?: string;
  id: string;
  idShort?: string;
  administration?: { version?: string; revision?: string };
  derivedFrom?: Reference;
  description?: LangString[];
  assetInformation: {
    assetKind?: string;
    globalAssetId?: string;
    assetType?: string;
    specificAssetIds?: SpecificAssetId[];
    defaultThumbnail?: { path: string; contentType?: string };
  };
  submodels?: Reference[];
  [key: string]: unknown;
}
