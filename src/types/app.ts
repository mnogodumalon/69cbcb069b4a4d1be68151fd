// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface ZaehlerstandErfassen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kategorie?: LookupValue;
    ablesedatum?: string; // Format: YYYY-MM-DD oder ISO String
    zaehlerstand?: number;
    bemerkung?: string;
  };
}

export const APP_IDS = {
  ZAEHLERSTAND_ERFASSEN: '69cbcafc0cddea7f60fd28c8',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'zaehlerstand_erfassen': {
    kategorie: [{ key: "jahresablesung", label: "Jahresablesung" }, { key: "zaehlertausch", label: "Zaehlertausch" }, { key: "sonstiges", label: "Sonstiges" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'zaehlerstand_erfassen': {
    'kategorie': 'lookup/select',
    'ablesedatum': 'date/date',
    'zaehlerstand': 'number',
    'bemerkung': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateZaehlerstandErfassen = StripLookup<ZaehlerstandErfassen['fields']>;