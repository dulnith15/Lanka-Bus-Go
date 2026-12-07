import { findTown } from '../data/sriLankaTowns';
import { matchesTown, normalizeTownName } from './directionBuilder';
import {
  BusRouteRecord,
  ContactDetails,
  OperatorType,
  RouteScheduleRecord,
  SectionFareRecord,
  ServiceCategory,
  SmartDirectionDraft,
  StructuredRouteStopRecord,
  TimetableStopEntry,
  UploadedBusDocumentRecord
} from '../types/database';

export interface SmartEntryFormState {
  editingRouteId?: string;
  recordNumber: string;
  busName: string;
  depotOrOperatorName: string;
  operatorType: OperatorType;
  routeNumber: string;
  serviceTypeSi: string;
  serviceTypeEn: string;
  category: ServiceCategory;
  fareLkr: string;
  maxApprovedFareLkr: string;
  sectionFares: SectionFareRecord[];
  distanceKm: string;
  travelTimeText: string;
  contactNumbers: string;
  contactDetails?: ContactDetails;
  roadsUsedText?: string;
  operatingPattern: string;
  additionalInfo: string;
  sourceReference: string;
  direction1: SmartDirectionDraft;
  direction2: SmartDirectionDraft;
  uploadedFile?: {
    fileName: string;
    mimeType: string;
    fileSize: number;
    uploadDate: string;
    extractedText: string;
  } | null;
}

export interface DuplicateMatchWarning {
  route: BusRouteRecord;
  reason: string;
  severity: 'HIGH' | 'MEDIUM';
}

export function detectSmartEntryDuplicates(
  candidate: {
    routeNumber: string;
    busName: string;
    depotOrOperatorName: string;
    origin: string;
    destination: string;
  },
  existingRoutes: BusRouteRecord[],
  excludeRouteId?: string
): DuplicateMatchWarning[] {
  const cRouteNo = candidate.routeNumber.trim().toLowerCase().replace(/\s+/g, '');
  const cOps = [candidate.busName, candidate.depotOrOperatorName]
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
  const cOrig = candidate.origin.trim();
  const cDest = candidate.destination.trim();

  if (!cRouteNo && !cOrig && !cDest) return [];

  const warnings: DuplicateMatchWarning[] = [];

  for (const r of existingRoutes) {
    if (excludeRouteId && r.id === excludeRouteId) continue;

    const rRouteNo = r.routeNumber.trim().toLowerCase().replace(/\s+/g, '');
    const sameRouteNo = Boolean(cRouteNo && rRouteNo && cRouteNo === rRouteNo);

    const rOps = [r.operatorName, r.busName || '', r.depotName || '']
      .map((v) => v.trim().toLowerCase())
      .filter(Boolean);
    const sameOperator = cOps.some((co) =>
      rOps.some((ro) => ro === co || (co.length >= 4 && ro.includes(co)) || (ro.length >= 4 && co.includes(ro)))
    );

    const origMatchesOrig = Boolean(cOrig && matchesTown(r.originSi, r.originEn, cOrig));
    const destMatchesDest = Boolean(cDest && matchesTown(r.destinationSi, r.destinationEn, cDest));
    const origMatchesDest = Boolean(cOrig && matchesTown(r.destinationSi, r.destinationEn, cOrig));
    const destMatchesOrig = Boolean(cDest && matchesTown(r.originSi, r.originEn, cDest));

    const sameCorridor = (origMatchesOrig && destMatchesDest) || (origMatchesDest && destMatchesOrig);

    if (sameRouteNo && sameCorridor && sameOperator) {
      warnings.push({
        route: r,
        reason: 'Matches Route Number, Operator/Depot, and Starting ↔ Destination corridor.',
        severity: 'HIGH'
      });
    } else if (sameRouteNo && sameOperator) {
      warnings.push({
        route: r,
        reason: 'Matches both Route Number and Operator/Bus Name.',
        severity: 'HIGH'
      });
    } else if (sameRouteNo && sameCorridor) {
      warnings.push({
        route: r,
        reason: 'Matches Route Number and Starting ↔ Destination corridor.',
        severity: 'HIGH'
      });
    } else if (sameCorridor && sameOperator) {
      warnings.push({
        route: r,
        reason: 'Same Operator operating between the exact same Starting & Destination corridor.',
        severity: 'MEDIUM'
      });
    }
  }

  return warnings;
}

export function resolveTownPair(rawName?: string | null, optionalSi?: string | null): { townSi: string; townEn: string } {
  const cleaned = (rawName || '').trim();
  const siCleaned = (optionalSi || '').trim();
  const found =
    (siCleaned ? findTown(siCleaned) : undefined) ||
    (cleaned ? findTown(cleaned) : undefined);

  if (found) {
    return { townSi: found.nameSi, townEn: found.nameEn };
  }

  // If user typed Sinhala Unicode without dictionary entry
  const hasSinhala = /[\u0D80-\u0DFF]/.test(cleaned);
  if (hasSinhala) {
    return { townSi: cleaned, townEn: cleaned };
  }
  return { townSi: siCleaned || cleaned, townEn: cleaned || siCleaned };
}

function formatTimetableStopLabel(townSi: string, townEn: string): string {
  if (townSi && townEn && normalizeTownName(townSi) !== normalizeTownName(townEn)) {
    return `${townSi} (${townEn})`;
  }
  return townEn || townSi;
}

function buildDirectionTimetableAndStructuredStops(
  routeId: string,
  directionId: string,
  dir: SmartDirectionDraft,
  fallbackOperatingDays: string
): {
  townsSiSequence: string[];
  timetable: { direction: string; times: TimetableStopEntry[]; operatingDays?: string } | null;
  routeStops: StructuredRouteStopRecord[];
  schedule: RouteScheduleRecord;
} {
  const orig = resolveTownPair(dir.departureLocation, dir.departureLocationSi);
  const dest = resolveTownPair(dir.destinationLocation, dir.destinationLocationSi);

  const interPairs = dir.intermediateStops
    .filter((s) => s.stopName.trim().length > 0)
    .map((s) => ({
      draft: s,
      resolved: resolveTownPair(s.stopName, s.stopNameSi)
    }));

  const townsSiSequence = [orig.townSi, ...interPairs.map((p) => p.resolved.townSi), dest.townSi].filter(Boolean);

  const times: TimetableStopEntry[] = [];
  const routeStops: StructuredRouteStopRecord[] = [];
  let orderCounter = 1;

  // Starting Location (Departure Time ONLY if provided)
  const depTimeClean = dir.departureTime.trim();
  if (depTimeClean) {
    times.push({
      stopName: formatTimetableStopLabel(orig.townSi, orig.townEn),
      time: depTimeClean,
      timeType: 'DEPARTURE'
    });
  }
  routeStops.push({
    id: `${routeId}_${directionId}_STOP_${String(orderCounter).padStart(2, '0')}`,
    route_id: routeId,
    direction_id: directionId,
    stop_name: formatTimetableStopLabel(orig.townSi, orig.townEn),
    stop_order: orderCounter++,
    stop_time: depTimeClean || null,
    time_type: depTimeClean ? 'DEPARTURE' : 'UNSPECIFIED'
  });

  // Intermediate Stops
  for (const item of interPairs) {
    const tClean = item.draft.stopTime.trim();
    const tType = item.draft.timeType || (tClean ? 'INTERMEDIATE' : 'UNSPECIFIED');
    if (tClean) {
      times.push({
        stopName: formatTimetableStopLabel(item.resolved.townSi, item.resolved.townEn),
        time: tClean,
        timeType: tType
      });
    }
    routeStops.push({
      id: `${routeId}_${directionId}_STOP_${String(orderCounter).padStart(2, '0')}`,
      route_id: routeId,
      direction_id: directionId,
      stop_name: formatTimetableStopLabel(item.resolved.townSi, item.resolved.townEn),
      stop_order: orderCounter++,
      stop_time: tClean || null,
      time_type: tClean ? tType : 'UNSPECIFIED'
    });
  }

  // Destination Location (Arrival Time ONLY if explicitly specified in source / verified)
  const arrTimeClean = dir.arrivalTime.trim();
  if (arrTimeClean) {
    times.push({
      stopName: formatTimetableStopLabel(dest.townSi, dest.townEn),
      time: arrTimeClean,
      timeType: 'ARRIVAL'
    });
  }
  routeStops.push({
    id: `${routeId}_${directionId}_STOP_${String(orderCounter).padStart(2, '0')}`,
    route_id: routeId,
    direction_id: directionId,
    stop_name: formatTimetableStopLabel(dest.townSi, dest.townEn),
    stop_order: orderCounter++,
    stop_time: arrTimeClean || null,
    time_type: arrTimeClean ? 'ARRIVAL' : 'UNSPECIFIED'
  });

  const dirLabel = `${orig.townEn || orig.townSi} ➔ ${dest.townEn || dest.townSi}`;
  const opDays = dir.operatingDays.trim() || fallbackOperatingDays || 'Daily';

  const timetable =
    times.length > 0
      ? {
          direction: dirLabel,
          times,
          operatingDays: opDays
        }
      : null;

  const schedule: RouteScheduleRecord = {
    id: `SCHED_${routeId}_${directionId}`,
    route_id: routeId,
    direction_id: directionId,
    direction_label: dirLabel,
    departure_location: orig.townEn || orig.townSi,
    departure_time: depTimeClean || null,
    arrival_location: dest.townEn || dest.townSi,
    arrival_time: arrTimeClean || null,
    operating_days: opDays
  };

  return { townsSiSequence, timetable, routeStops, schedule };
}

export function buildSmartEntryDatabasePayload(form: SmartEntryFormState) {
  const normalizedRecNo = form.recordNumber.trim().padStart(3, '0');
  const routeId = form.editingRouteId || `ROUTE_${normalizedRecNo}`;

  const dir1Orig = resolveTownPair(form.direction1.departureLocation, form.direction1.departureLocationSi);
  const dir1Dest = resolveTownPair(form.direction1.destinationLocation, form.direction1.destinationLocationSi);

  const dir1Built = buildDirectionTimetableAndStructuredStops(
    routeId,
    `${routeId}_FWD`,
    form.direction1,
    form.operatingPattern
  );

  const timetables: { direction: string; times: TimetableStopEntry[]; operatingDays?: string }[] = [];
  if (dir1Built.timetable) timetables.push(dir1Built.timetable);

  const structuredStops: StructuredRouteStopRecord[] = [...dir1Built.routeStops];
  const schedules: RouteScheduleRecord[] = [dir1Built.schedule];
  let returnTownsSi: string[] | undefined;

  if (
    form.direction2.enabled &&
    form.direction2.departureLocation.trim() &&
    form.direction2.destinationLocation.trim()
  ) {
    const dir2Built = buildDirectionTimetableAndStructuredStops(
      routeId,
      `${routeId}_REV`,
      form.direction2,
      form.operatingPattern
    );
    if (dir2Built.timetable) timetables.push(dir2Built.timetable);
    structuredStops.push(...dir2Built.routeStops);
    schedules.push(dir2Built.schedule);
    returnTownsSi = dir2Built.townsSiSequence;
  }

  const distParsed = form.distanceKm.trim() ? parseFloat(form.distanceKm) : null;
  const fareParsed = form.fareLkr.trim() ? parseFloat(form.fareLkr) : null;
  const maxFareParsed = form.maxApprovedFareLkr.trim() ? parseFloat(form.maxApprovedFareLkr) : null;

  const sourceNotes: string[] = [];
  if (form.operatingPattern.trim()) {
    sourceNotes.push(form.operatingPattern.trim());
  }
  if (form.additionalInfo.trim()) {
    sourceNotes.push(form.additionalInfo.trim());
  }

  const operatorNameFinal =
    form.depotOrOperatorName.trim() || form.busName.trim() || 'Private Operator';

  const documentRecord: UploadedBusDocumentRecord | null =
    form.uploadedFile || form.sourceReference.trim()
      ? {
          id: `DOC_${routeId}_${Date.now()}`,
          route_id: routeId,
          file_name: form.uploadedFile?.fileName || form.sourceReference.trim(),
          mime_type: form.uploadedFile?.mimeType || 'text/plain',
          file_size: form.uploadedFile?.fileSize || 0,
          upload_date: form.uploadedFile?.uploadDate || new Date().toISOString(),
          extracted_text: form.uploadedFile?.extractedText || '',
          document_reference: form.sourceReference.trim() || undefined
        }
      : null;

  const roadsUsed = (form.roadsUsedText || '')
    .split(/[,;\n|]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const hasContactDetails =
    form.contactDetails &&
    Boolean(
      form.contactDetails.driver?.length ||
        form.contactDetails.conductor?.length ||
        form.contactDetails.owner?.length ||
        form.contactDetails.depot?.length ||
        form.contactDetails.other?.length
    );

  return {
    routeInput: {
      id: form.editingRouteId,
      recordNumber: normalizedRecNo,
      routeNumber: form.routeNumber.trim(),
      operatorName: operatorNameFinal,
      busName: form.busName.trim() || undefined,
      depotName: form.depotOrOperatorName.trim() || undefined,
      operatorType: form.operatorType,
      originSi: dir1Orig.townSi,
      originEn: dir1Orig.townEn,
      destinationSi: dir1Dest.townSi,
      destinationEn: dir1Dest.townEn,
      serviceTypeSi: form.serviceTypeSi.trim() || form.serviceTypeEn.trim() || form.category,
      serviceTypeEn: form.serviceTypeEn.trim() || form.category,
      category: form.category,
      distanceKm: distParsed !== null && Number.isFinite(distParsed) ? distParsed : null,
      travelTimeText: form.travelTimeText.trim() || 'දත්ත නොමැත',
      inquiries: form.contactNumbers.trim() || 'දත්ත නොමැත',
      contactDetails: hasContactDetails ? form.contactDetails : undefined,
      roadsUsed: roadsUsed.length > 0 ? roadsUsed : undefined,
      fareLkr: fareParsed !== null && Number.isFinite(fareParsed) ? fareParsed : null,
      maxApprovedFareLkr: maxFareParsed !== null && Number.isFinite(maxFareParsed) ? maxFareParsed : null,
      sectionFares: form.sectionFares.length > 0 ? form.sectionFares : undefined,
      operatingPattern: form.operatingPattern.trim() || undefined,
      dataSource:
        form.sourceReference.trim() ||
        form.uploadedFile?.fileName ||
        'Admin Smart Bus Data Entry',
      sourceNotes: sourceNotes.length > 0 ? sourceNotes : undefined,
      timetables,
      allTownsSi: dir1Built.townsSiSequence,
      returnTownsSi
    },
    structuredStops,
    schedules,
    documentRecord
  };
}
