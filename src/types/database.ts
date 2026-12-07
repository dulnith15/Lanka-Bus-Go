export type OperatorType = 'SLTB' | 'Private';

export type ServiceCategory =
  | 'Normal Fare'
  | 'Semi-Luxury'
  | 'Luxury A/C'
  | 'Super Luxury'
  | 'Temporary Service';

export type VerificationStatus = 'VERIFIED' | 'UNVERIFIED' | 'NEEDS_REVIEW' | 'REJECTED';
export type DataAccuracyStatus =
  | 'ACCURATE'
  | 'OUTDATED_FARE'
  | 'MISSING_TIMETABLE'
  | 'MISSING_STOPS'
  | 'CONFLICT'
  | 'PENDING_REVIEW';

export type ValidationTagStatus =
  | 'Complete'
  | 'Partially Available'
  | 'Missing Information'
  | 'Needs Verification'
  | 'Conflicting Information';

export type RouteTrafficLightStatus = 'RED' | 'YELLOW' | 'GREEN';

export interface RouteValidationIssue {
  category:
    | 'ORIGIN_DESTINATION'
    | 'ROUTE_NUMBER'
    | 'OPERATOR_DEPOT'
    | 'STOPS'
    | 'TIMETABLE'
    | 'DIRECTION_SEPARATION'
    | 'FARE'
    | 'CONTACT'
    | 'SCHEDULE_CONFLICT'
    | 'DUPLICATE_RISK'
    | 'SERVICE_CONDITIONS';
  status: ValidationTagStatus;
  message: string;
}

export interface RouteFareBreakdown {
  normalFareLkr?: number | null;
  semiLuxuryFareLkr?: number | null;
  luxuryAcFareLkr?: number | null;
  superLuxuryFareLkr?: number | null;
  effectiveDate?: string;
  sourceUrl?: string;
}

export interface OperatorRecord {
  id: string;
  name: string;
  operatorType: OperatorType;
  contactNumbers: string[];
  depotOrOffice?: string;
  dataSource?: string;
  verificationStatus?: VerificationStatus;
  accuracyStatus?: DataAccuracyStatus;
  createdAt: string;
  updatedAt: string;
}

export interface RouteStopRecord {
  id: string;
  routeId: string;
  stopOrder: number;
  townSi: string;
  townEn: string;
  isMajorTown: boolean;
  latitude: number;
  longitude: number;
  distanceKmFromStart: number;
  dataSource?: string;
  lastUpdatedAt?: string;
  verificationStatus?: VerificationStatus;
  accuracyStatus?: DataAccuracyStatus;
}

export interface DirectionStopRecord {
  stop_sequence: number;
  stop_name: string;
  townSi: string;
  townEn: string;
  arrival_time: string | null;
  departure_time: string | null;
  distance_km_from_start: number;
  latitude: number;
  longitude: number;
}

export interface RouteDirectionRecord {
  route_id: string;
  route_number: string;
  route_name: string;
  direction_id: string;
  direction_type: 'FORWARD' | 'REVERSE';
  direction_name: string;
  origin: string;
  originSi: string;
  originEn: string;
  destination: string;
  destinationSi: string;
  destinationEn: string;
  service_type: string;
  operating_days: string;
  has_timetable: boolean;
  stops: DirectionStopRecord[];
}

export type StopTimeType = 'DEPARTURE' | 'INTERMEDIATE' | 'ARRIVAL' | 'UNSPECIFIED';

export interface SectionFareRecord {
  fromStop: string;
  toStop: string;
  fareLkr: number;
  fareCategory?: string;
}

export interface TimetableStopEntry {
  stopName: string;
  time: string;
  timeType?: StopTimeType;
}

export interface StructuredRouteStopRecord {
  id: string;
  route_id: string;
  direction_id: string;
  stop_name: string;
  stop_order: number;
  stop_time: string | null;
  time_type: StopTimeType;
}

export interface RouteScheduleRecord {
  id: string;
  route_id: string;
  direction_id: string;
  direction_label: string;
  departure_location: string;
  departure_time: string | null;
  arrival_location: string;
  arrival_time: string | null;
  operating_days?: string;
}

export interface UploadedBusDocumentRecord {
  id: string;
  route_id: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  upload_date: string;
  extracted_text: string;
  document_reference?: string;
}

export interface BusRouteRecord {
  id: string;
  recordNumber: string; // e.g., "001", "002"
  lbgId?: string; // Stable sequential master continuation ID (LBG-001..LBG-030, then LBG-031+)
  routeNumber: string; // e.g., "32/87", "03", "32-4/187"
  operatorId: string;
  operatorName: string;
  busName?: string; // Optional distinct Bus / Company Name from Smart Entry
  depotName?: string; // Optional distinct Depot / Operator Name
  operatorType: OperatorType;
  originSi: string;
  originEn: string;
  destinationSi: string;
  destinationEn: string;
  serviceTypeSi: string; // e.g., "අර්ධ සුඛෝපභෝගී / සීමිත නැවතුම්"
  serviceTypeEn: string;
  category: ServiceCategory;
  distanceKm: number | null; // null if "දත්ත නොමැත"
  travelTimeText: string; // e.g. "පැය 14", "පැය 8 විනාඩි 30", or "දත්ත නොමැත"
  travelTimeHoursEstimated?: number;
  inquiries: string; // e.g., "071 308 0001 / 071 702 2020"
  fareLkr?: number | null; // Exact fare recorded in uploaded PDFs (or null)
  maxApprovedFareLkr?: number | null; // Maximum approved fare when recorded
  sectionFares?: SectionFareRecord[];
  contactDetails?: ContactDetails;
  roadsUsed?: string[];
  operatingPattern?: string; // e.g., "Daily", "Limited Stops", "Weekdays"
  depotBreaks?: string[]; // Depot / fuel / maintenance breaks without merging separate trips
  serviceConditions?: string[]; // Special rules e.g. Weekdays only, Poya only, Asymmetric return
  timetables?: {
    direction: string;
    times: TimetableStopEntry[];
    operatingDays?: string;
  }[];
  directionRecords?: RouteDirectionRecord[]; // Independent forward & reverse searchable records
  stopsCount: number;
  intermediateTownsSi: string[];
  intermediateTownsEn: string[];
  returnTownsSi?: string[]; // Optional distinct return-direction stop sequence from uploaded PDF/TXT
  roadGeometry?: [number, number][]; // [lat, lng] coordinates along roads
  dataSource?: string; // e.g., "Sri_Lanka_Bus_Routes_001_025.pdf"
  sourceNotes?: string[];
  verificationStatus?: VerificationStatus;
  accuracyStatus?: DataAccuracyStatus;
  validationStatus?: ValidationTagStatus;
  validationIssues?: RouteValidationIssue[];
  relatedRouteIds?: string[]; // Distinct services sharing route numbers (flagged, never auto-merged)
  adminEditedAt?: string;
  adminVerifiedAt?: string;
  clearedValidationHints?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ContactDetails {
  driver?: string[];
  conductor?: string[];
  owner?: string[];
  depot?: string[];
  other?: string[];
}

export interface BusRecord {
  id: string;
  routeId: string;
  operatorId: string;
  busName: string;
  plateNumber: string;
  busType: ServiceCategory;
  totalSeats: number;
  standardFareLkr: number | null;
  status: 'Active' | 'Scheduled' | 'Maintenance';
}

export interface BusTimetableRecord {
  id: string;
  routeId: string;
  routeNumber: string;
  direction: string;
  firstDeparture: string | null;
  lastDeparture: string | null;
  departureTimes: { stopName: string; time: string }[];
  operatingDays: string;
  hasVerifiedTimes: boolean;
  dataSource: string;
  lastUpdatedAt: string;
  verificationStatus: VerificationStatus;
  accuracyStatus: DataAccuracyStatus;
}

export interface PdfSourceFileRecord {
  id: string;
  fileName: string;
  label: string;
  recordRange: string;
  format: 'PDF' | 'TXT';
  recordCount: number;
  directionsCount: number;
  routesWithFareCount: number;
  routesWithTimetableCount: number;
  importedAt: string;
  status: 'IMPORTED' | 'VERIFIED';
  notes?: string;
}

export interface PdfDuplicateIssue {
  id: string;
  type: 'DUPLICATE_RECORD_NUMBER' | 'DUPLICATE_ROUTE_SIGNATURE';
  recordNumbers: string[];
  routeNumber: string;
  summary: string;
}

export interface PdfResetComparisonReport {
  resetPerformedAt: string;
  previousStorageKey: string;
  newStorageKey: string;
  backupKey: string;
  hadPreviousDatabase: boolean;
  before: {
    totalRoutes: number;
    routesWithFare: number;
    routesWithTimetable: number;
    routesWithDistance: number;
    hadNtcFares: number;
    hadNtcSections: number;
  };
  after: {
    totalRoutes: number;
    routesWithFare: number;
    routesWithTimetable: number;
    routesWithDistance: number;
    totalDirections: number;
    totalConfirmedStops: number;
    duplicateIssuesCount: number;
  };
  correctionsApplied: string[];
  sourceFiles: PdfSourceFileRecord[];
}

export type DataTableName =
  | 'PDF_SOURCE_ROUTES'
  | 'BUS_ROUTES'
  | 'BUS_STOPS'
  | 'ROUTE_STOPS'
  | 'BUS_TIMETABLES'
  | 'BUS_OPERATORS'
  | 'BUS_DIRECTIONS'
  | 'LOCATIONS'
  | 'DATA_SOURCES';

export interface DataUpdateHistoryRecord {
  id: string;
  action: 'IMPORTED' | 'RESET' | 'ADDED' | 'UPDATED' | 'DUPLICATE_SKIPPED';
  tableName: DataTableName;
  recordId: string;
  summary: string;
  sourceFile?: string;
  timestamp: string;
}

export interface AuditLogRecord {
  id: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'IMPORT' | 'RESTORE';
  recordType: 'ROUTE' | 'BUS' | 'OPERATOR' | 'DATABASE';
  recordId: string;
  description: string;
  timestamp: string;
}

export interface SupabaseConfig {
  projectUrl: string;
  anonKey: string;
  isConnected: boolean;
  lastSyncedAt?: string;
}

// =====================================================================
// PDF-GROUNDED LOCATION-BASED BUS DISCOVERY SCHEMAS
// =====================================================================

export type LocationType = 'CITY' | 'TOWN' | 'VILLAGE' | 'JUNCTION' | 'BUS_STOP' | 'HUB';

export interface NearbyBusStopSummary {
  stop_key: string;
  townSi: string;
  townEn: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  servingRoutesCount: number;
  isConfirmedStop: true;
}

export interface LocationRecord {
  location_id: string;
  location_name: string;
  nameSi: string;
  nameEn: string;
  latitude: number;
  longitude: number;
  alternative_names: string[];
  nearby_bus_stops: NearbyBusStopSummary[];
  location_type: LocationType;
  district?: string;
}

export type DirectionBucket = 'TOWARDS_COLOMBO' | 'OPPOSITE_DIRECTION';

export interface LocationRouteMappingRecord {
  mapping_id: string;
  location_id: string;
  route: BusRouteRecord;
  direction: RouteDirectionRecord;
  direction_bucket: DirectionBucket;
  confirmed_stop_id: string;
  confirmed_stop_name_si: string;
  confirmed_stop_name_en: string;
  confirmed_stop_lat: number;
  confirmed_stop_lng: number;
  distance_km_from_location: number;
  is_exact_stop_match: boolean;
  boarding_stop_sequence: number;
  departure_time: string | null; // Strict PDF DB value or null -> displays "Time Not Available"
  service_category: ServiceCategory;
  fare_lkr: number | null;
}

export interface LocationDetectionResponse {
  location: LocationRecord;
  radiusKm: number;
  nearbyConfirmedStops: NearbyBusStopSummary[];
  towardsColombo: LocationRouteMappingRecord[];
  oppositeDirection: LocationRouteMappingRecord[];
  allMatches: LocationRouteMappingRecord[];
  excludedNonStoppingCount: number;
}

export interface SmartIntermediateStopDraft {
  id: string;
  stopName: string;
  stopNameSi?: string;
  stopTime: string;
  timeType: StopTimeType;
}

export interface SmartDirectionDraft {
  enabled: boolean;
  directionLabel: string;
  departureLocation: string;
  departureLocationSi?: string;
  departureTime: string;
  intermediateStops: SmartIntermediateStopDraft[];
  destinationLocation: string;
  destinationLocationSi?: string;
  arrivalTime: string;
  operatingDays: string;
}

export interface SmartBusExtractionResult {
  busName: string;
  depotOrOperatorName: string;
  operatorType: OperatorType;
  routeNumber: string;
  serviceTypeEn: string;
  serviceTypeSi: string;
  category: ServiceCategory;
  fareLkr: number | null;
  maxApprovedFareLkr: number | null;
  sectionFares: SectionFareRecord[];
  distanceKm: number | null;
  travelTimeText: string;
  contactNumbers: string;
  contactDetails?: ContactDetails;
  roadsUsed?: string[];
  operatingPattern: string;
  additionalInfo: string;
  direction1: SmartDirectionDraft;
  direction2: SmartDirectionDraft;
  extractedText: string;
  reviewFlags: string[];
}

export interface PendingAiRecord {
  id: string;
  status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  sourceType: 'PDF' | 'TXT' | 'DOC' | 'DOCX' | 'IMAGE' | 'PASTE';
  sourceName: string;
  extractedAt: string;
  reviewedAt?: string;
  extraction: SmartBusExtractionResult;
}

export type SmartMergeActionType =
  | 'ENRICH_EXISTING'
  | 'CONFLICT_REVIEW'
  | 'NO_CHANGE_DUPLICATE'
  | 'NEW_ROUTE';

export type SmartMergeResolution = 'KEEP_EXISTING' | 'USE_INCOMING' | 'MERGE_BOTH';

export interface SmartMergeFieldDiff {
  fieldKey:
    | 'timetable'
    | 'stops'
    | 'fareLkr'
    | 'maxApprovedFareLkr'
    | 'distanceKm'
    | 'travelTimeText'
    | 'contacts'
    | 'roadsUsed'
    | 'operatingPattern'
    | 'serviceType';
  fieldLabel: string;
  status: 'MISSING_ADDED' | 'CONFLICT' | 'UNCHANGED';
  existingDisplay: string;
  incomingDisplay: string;
  resolution: SmartMergeResolution;
}

export interface SmartMergeCandidatePlan {
  planId: string;
  pendingRecordId?: string;
  action: SmartMergeActionType;
  matchedExistingRouteId?: string;
  matchedExistingRecordNumber?: string;
  matchedReason?: string;
  matchScore: number;
  incoming: SmartBusExtractionResult;
  sourceName: string;
  sourceType: PendingAiRecord['sourceType'];
  diffs: SmartMergeFieldDiff[];
  approvedForCommit: boolean;
}

export interface SmartMergeSummaryReport {
  totalDetected: number;
  existingIdentified: number;
  newRoutesDetected: number;
  existingUpdated: number;
  missingInfoAdded: number;
  duplicatesPrevented: number;
  conflictsForReview: number;
  committedAt?: string;
}

export interface SmartMergeAuditEntry {
  id: string;
  timestamp: string;
  summary: SmartMergeSummaryReport;
  details: string[];
}

export type DatabaseHealthMetricKey =
  | 'totalRoutes'
  | 'completeRoutes'
  | 'missingTimetables'
  | 'missingStops'
  | 'missingFares'
  | 'missingContacts'
  | 'potentialDuplicates'
  | 'conflictingTimetables'
  | 'requiringVerification'
  | 'partiallyAvailable';

export interface RouteDuplicatePairReport {
  id: string;
  kind: 'TRUE_DUPLICATE_CANDIDATE' | 'RELATED_SHARED_ROUTE_NO';
  routeAId: string;
  routeALabel: string;
  routeBId: string;
  routeBLabel: string;
  sharedTokens: string[];
  reason: string;
  doNotAutoMerge: boolean;
}

export interface DatabaseHealthReport {
  generatedAt: string;
  completenessRuleDescription: string;
  nextSequentialLbgId: string;
  counts: {
    totalRoutes: number;
    completeRoutes: number;
    missingTimetables: number;
    missingStops: number;
    missingFares: number;
    missingContacts: number;
    potentialDuplicates: number;
    conflictingTimetables: number;
    requiringVerification: number;
    partiallyAvailable: number;
  };
  lists: {
    completeRoutes: BusRouteRecord[];
    missingTimetables: BusRouteRecord[];
    missingStops: BusRouteRecord[];
    missingFares: BusRouteRecord[];
    missingContacts: BusRouteRecord[];
    potentialDuplicates: BusRouteRecord[];
    conflictingTimetables: BusRouteRecord[];
    requiringVerification: BusRouteRecord[];
    partiallyAvailable: BusRouteRecord[];
  };
  duplicatePairs: RouteDuplicatePairReport[];
  relatedSharedRoutePairs: RouteDuplicatePairReport[];
}

export interface DatabaseBackupSnapshot {
  id: string;
  createdAt: string;
  reason: string;
  routeCount: number;
  stopCount: number;
  nextLbgId: string;
  snapshotJson: string;
}

export interface AppDatabaseState {
  routes: BusRouteRecord[];
  stops: RouteStopRecord[];
  operators: OperatorRecord[];
  buses: BusRecord[];
  auditLogs: AuditLogRecord[];
  supabaseConfig: SupabaseConfig;
  lastExportAt?: string;
  pdfSources?: PdfSourceFileRecord[];
  pdfResetReport?: PdfResetComparisonReport;
  pdfUpdateHistory?: DataUpdateHistoryRecord[];
  directionRouteStops?: StructuredRouteStopRecord[];
  routeSchedules?: RouteScheduleRecord[];
  documents?: UploadedBusDocumentRecord[];
  pendingAiRecords?: PendingAiRecord[];
  smartMergeLogs?: SmartMergeAuditEntry[];
  backupSnapshots?: DatabaseBackupSnapshot[];
}

// =====================================================================
// FEATURE 2: BUG MONITOR TYPES
// =====================================================================

export type BugMonitorSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type BugMonitorCategory =
  | 'SEARCH'
  | 'DATABASE'
  | 'TIMETABLE'
  | 'SYNC'
  | 'MOBILE_UI'
  | 'RUNTIME';

export type BugMonitorStatus = 'PENDING' | 'INVESTIGATING' | 'RESOLVED';

export interface BugReportRecord {
  id: string;
  rootCauseSignature: string;
  title: string;
  details: string;
  category: BugMonitorCategory;
  severity: BugMonitorSeverity;
  affectedFeature: string;
  affectedRouteId?: string;
  affectedRouteLabel?: string;
  detectedAt: string;
  lastSeenAt: string;
  updatedAt: string;
  status: BugMonitorStatus;
  resolutionNote?: string;
  resolvedAt?: string;
  occurrenceCount: number;
  isLiveFailing: boolean;
}

export interface BugMonitorSummaryStats {
  totalDetected: number;
  criticalErrors: number;
  searchErrors: number;
  databaseErrors: number;
  resolvedBugs: number;
  pendingBugs: number;
}
