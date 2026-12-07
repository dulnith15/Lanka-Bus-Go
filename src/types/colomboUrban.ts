export type InstitutionCategory =
  | 'HOSPITAL'
  | 'SCHOOL'
  | 'UNIVERSITY'
  | 'GOVERNMENT'
  | 'BANK'
  | 'RAILWAY'
  | 'RELIGIOUS'
  | 'MALL'
  | 'PARK'
  | 'LANDMARK';

export type InstitutionPlacement = 'ON_ROUTE' | 'NEARBY';

export type InstitutionVerification = 'VERIFIED_CORRIDOR' | 'NEEDS_MAP_VERIFICATION';

export interface ColomboInstitution {
  id: string;
  nameSi: string;
  nameEn: string;
  category: InstitutionCategory;
  areaEn: string;
  areaSi: string;
  /** Accurate Google Maps Places Text Search query string (no hardcoded coordinates) */
  searchQuery: string;
  keywords?: string[];
}

export interface ColomboRouteInstitutionLink {
  institutionId: string;
  placement: InstitutionPlacement;
  verification: InstitutionVerification;
  noteEn?: string;
  noteSi?: string;
}

export interface ColomboUrbanRoute {
  id: string;
  routeNumber: string;
  variantLabel?: string;
  originEn: string;
  originSi: string;
  destinationEn: string;
  destinationSi: string;
  corridorSummaryEn: string;
  corridorSummarySi: string;
  /** Waypoint queries fed into Google Maps Routes API (Route.computeRoutes) */
  originPlaceQuery: string;
  destinationPlaceQuery: string;
  waypointQueries: string[];
  /** True when the route record itself has a note requiring full route verification */
  needsFullRouteVerification?: boolean;
  verificationNoteEn?: string;
  verificationNoteSi?: string;
  institutions: ColomboRouteInstitutionLink[];
}

export interface ResolvedGooglePlaceData {
  institutionId: string;
  placeId: string;
  displayName: string;
  formattedAddress: string;
  location: { lat: number; lng: number };
  googleMapsURI?: string;
  attributions?: Array<{ provider?: string; providerURI?: string }>;
  cachedAt: number;
}

export interface ResolvedUrbanRoutePath {
  routeId: string;
  path: Array<{ lat: number; lng: number }>;
  distanceMeters?: number;
  durationMillis?: number;
  viewport?: {
    south: number;
    west: number;
    north: number;
    east: number;
  };
  cachedAt: number;
}

export interface InstitutionWithRouteMatches {
  institution: ColomboInstitution;
  routes: Array<{
    route: ColomboUrbanRoute;
    link: ColomboRouteInstitutionLink;
  }>;
}
