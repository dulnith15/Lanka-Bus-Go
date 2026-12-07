import { findTown, buildRoadGeometry, computeAccurateStopDistances } from '../data/sriLankaTowns';
import {
  AppDatabaseState,
  BusRecord,
  BusRouteRecord,
  ContactDetails,
  DataUpdateHistoryRecord,
  PendingAiRecord,
  RouteStopRecord,
  SmartBusExtractionResult,
  SmartMergeAuditEntry,
  SmartMergeCandidatePlan,
  SmartMergeFieldDiff,
  SmartMergeResolution,
  SmartMergeSummaryReport,
  TimetableStopEntry
} from '../types/database';
import { buildDirectionRecordsForRoute, matchesTown, normalizeTownName } from './directionBuilder';
import {
  createDatabaseBackupSnapshot,
  getNextLbgId,
  getNextRecordNumber,
  getStoredBackupSnapshots,
  saveDatabaseState
} from './dbStorage';
import { resolveTownPair } from './smartEntryValidation';
import { normalizeRouteTokens, validateRouteRecord } from './databaseHealthEngine';

function normalizeRouteNoTokens(routeNo: string): string[] {
  return String(routeNo || '')
    .toLowerCase()
    .replace(/දත්ත නොමැත|unknown|not provided|n\/a/gi, '')
    .split(/[\/,&|+]+/)
    .map((t) => t.replace(/\s+/g, '').replace(/^0+(?=\d)/, ''))
    .filter(Boolean);
}

function routeNumbersOverlap(a: string, b: string): { exact: boolean; overlap: boolean } {
  const cleanA = String(a || '').toLowerCase().replace(/\s+/g, '');
  const cleanB = String(b || '').toLowerCase().replace(/\s+/g, '');
  if (!cleanA || !cleanB) return { exact: false, overlap: false };
  if (cleanA === cleanB) return { exact: true, overlap: true };
  const tokensA = normalizeRouteNoTokens(a);
  const tokensB = normalizeRouteNoTokens(b);
  if (tokensA.length === 0 || tokensB.length === 0) return { exact: false, overlap: false };
  const shared = tokensA.filter((t) => tokensB.includes(t));
  const minLen = Math.min(tokensA.length, tokensB.length);
  return {
    exact: shared.length === tokensA.length && shared.length === tokensB.length,
    overlap: shared.length > 0 && shared.length >= Math.min(2, minLen)
  };
}

function normalizeOperatorTokens(name: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/ශ්‍රී\s*ලංගම|sltb|ctb|depot|ඩිපෝව|ඩිපෝ|pvt|ltd|\(pvt\)|travels|express|enterprises|motors|service|super\s*line|night\s*express/gi, ' ')
    .replace(/[^a-z0-9\u0d80-\u0dff]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function operatorsCompatible(
  incoming: SmartBusExtractionResult,
  existing: BusRouteRecord
): { sameOperator: boolean; conflictOperator: boolean } {
  const incNames = [incoming.busName, incoming.depotOrOperatorName]
    .map((s) => s.trim())
    .filter((s) => s && !/not specified|not provided|unknown/i.test(s));
  const exNames = [existing.busName || '', existing.depotName || '', existing.operatorName]
    .map((s) => s.trim())
    .filter((s) => s && !/not specified|not provided|unknown|regular service/i.test(s));

  if (incNames.length === 0 || exNames.length === 0) {
    return { sameOperator: false, conflictOperator: false };
  }

  // If operator types explicitly differ (SLTB vs Private)
  if (incoming.operatorType && existing.operatorType && incoming.operatorType !== existing.operatorType) {
    return { sameOperator: false, conflictOperator: true };
  }

  for (const inc of incNames) {
    const incLower = inc.toLowerCase();
    const incCore = normalizeOperatorTokens(inc);
    for (const ex of exNames) {
      const exLower = ex.toLowerCase();
      const exCore = normalizeOperatorTokens(ex);
      if (incLower === exLower) return { sameOperator: true, conflictOperator: false };
      if (incCore && exCore && (incCore === exCore || (incCore.length >= 4 && exCore.includes(incCore)) || (exCore.length >= 4 && incCore.includes(exCore)))) {
        return { sameOperator: true, conflictOperator: false };
      }
    }
  }

  // Known Sinhala-to-English depot equivalents check
  const depotPairs: [RegExp, RegExp][] = [
    [/අම්පාර|ampara/i, /ampara|අම්පාර/i],
    [/දෙරණියගල|deraniyagala/i, /deraniyagala|දෙරණියගල/i],
    [/ඇල්පිටිය|elpitiya/i, /elpitiya|ඇල්පිටිය/i],
    [/කතරගම|kataragama/i, /kataragama|කතරගම/i],
    [/මීගමුව|negombo/i, /negombo|මීගමුව/i],
    [/හක්මන|hakmana/i, /hakmana|හක්මන/i],
    [/වලපනේ|walapane/i, /walapane|වලපනේ/i],
    [/තෙල්දෙණිය|theldeniya|teldaniya/i, /theldeniya|teldaniya|තෙල්දෙණිය/i],
    [/කැබිතිගොල්ලෑව|kebithigollewa/i, /kebithigollewa|කැබිතිගොල්ලෑව/i],
    [/ගල්ගමුව|galgamuwa/i, /galgamuwa|ගල්ගමුව/i],
    [/පුත්තලම|puttalam/i, /puttalam|පුත්තලම/i],
    [/කැප්පෙටිපොළ|keppetipola/i, /keppetipola|කැප්පෙටිපොළ/i],
    [/බදුල්ල|badulla/i, /badulla|බදුල්ල/i],
    [/මන්නාරම|mannar/i, /mannar|මන්නාරම/i],
    [/අම්බලන්ගොඩ|ambalangoda/i, /ambalangoda|අම්බලන්ගොඩ/i],
    [/කැකිරාව|kekirawa/i, /kekirawa|කැකිරාව/i],
    [/මුලතිව්|mullaitivu/i, /mullaitivu|මුලතිව්/i],
    [/හඟුරන්කෙත|hanguranketha/i, /hanguranketha|හඟුරන්කෙත/i],
    [/නිට්ටඹුව|nittambuwa/i, /nittambuwa|නිට්ටඹුව/i],
    [/වත්තේගම|wattegama/i, /wattegama|වත්තේගම/i],
    [/නීලවල|neelawala/i, /neelawala|නීලවල/i]
  ];

  const incJoined = incNames.join(' ');
  const exJoined = exNames.join(' ');
  for (const [r1, r2] of depotPairs) {
    if (r1.test(incJoined) && r2.test(exJoined)) {
      return { sameOperator: true, conflictOperator: false };
    }
  }

  return { sameOperator: false, conflictOperator: true };
}

function computeStopOverlapRatio(
  incomingStops: string[],
  existingStops: string[]
): number {
  if (incomingStops.length === 0 || existingStops.length === 0) return 0;
  let matches = 0;
  for (const inc of incomingStops) {
    if (existingStops.some((ex) => matchesTown(ex, ex, inc))) {
      matches++;
    }
  }
  return matches / Math.min(incomingStops.length, existingStops.length);
}

function getAllIncomingStopNames(inc: SmartBusExtractionResult): string[] {
  const raw = [
    inc.direction1.departureLocation,
    ...inc.direction1.intermediateStops.map((s) => s.stopName),
    inc.direction1.destinationLocation
  ].filter(Boolean);
  return raw;
}

export interface RouteMatchCandidate {
  route: BusRouteRecord;
  score: number;
  reason: string;
}

/**
 * Intelligent Route Matcher that avoids false merges of distinct buses/depots
 * sharing only endpoints, while reliably matching the exact same bus service
 * even across Sinhala/English spelling or spacing variations.
 */
export function findBestMatchingExistingRoute(
  incoming: SmartBusExtractionResult,
  existingRoutes: BusRouteRecord[]
): RouteMatchCandidate | null {
  const incOrig = incoming.direction1.departureLocation || incoming.direction1.departureLocationSi || '';
  const incDest = incoming.direction1.destinationLocation || incoming.direction1.destinationLocationSi || '';
  if (!incOrig || !incDest) return null;

  const incAllStops = getAllIncomingStopNames(incoming);
  let best: RouteMatchCandidate | null = null;

  for (const r of existingRoutes) {
    const fwdMatch =
      (matchesTown(r.originSi, r.originEn, incOrig) &&
        matchesTown(r.destinationSi, r.destinationEn, incDest)) ||
      (matchesTown(r.originSi, r.originEn, incoming.direction1.departureLocationSi || incOrig) &&
        matchesTown(r.destinationSi, r.destinationEn, incoming.direction1.destinationLocationSi || incDest));

    const revMatch =
      matchesTown(r.destinationSi, r.destinationEn, incOrig) &&
      matchesTown(r.originSi, r.originEn, incDest);

    if (!fwdMatch && !revMatch) continue;

    const rNoCheck = routeNumbersOverlap(incoming.routeNumber, r.routeNumber);
    const opCheck = operatorsCompatible(incoming, r);
    const exAllStops = [
      r.originEn,
      r.originSi,
      ...r.intermediateTownsEn,
      ...r.intermediateTownsSi,
      r.destinationEn,
      r.destinationSi
    ];
    const stopOverlap = computeStopOverlapRatio(incAllStops, exAllStops);

    // Prevent blindly merging two genuinely different operators/depots or different route numbers on the same corridor!
    if (opCheck.conflictOperator && !rNoCheck.exact) {
      continue;
    }
    if (
      incoming.routeNumber.trim() &&
      r.routeNumber.trim() &&
      !rNoCheck.overlap &&
      !opCheck.sameOperator
    ) {
      continue;
    }

    let score = 40; // endpoint corridor match
    const reasons: string[] = ['Same Origin ↔ Destination corridor'];

    if (rNoCheck.exact) {
      score += 30;
      reasons.push(`Exact Route # (${r.routeNumber})`);
    } else if (rNoCheck.overlap) {
      score += 20;
      reasons.push(`Matching Route # tokens (${r.routeNumber})`);
    }

    if (opCheck.sameOperator) {
      score += 25;
      reasons.push(`Matching Operator/Depot (${r.operatorName})`);
    } else if (!opCheck.conflictOperator && stopOverlap >= 0.4) {
      score += 15;
    }

    if (stopOverlap >= 0.5) {
      score += 15;
      reasons.push(`${Math.round(stopOverlap * 100)}% stop alignment`);
    }

    // Require strong multi-signal confidence (>= 75) to declare it the same route
    if (score >= 75 && (!best || score > best.score)) {
      best = {
        route: r,
        score,
        reason: reasons.join(' · ')
      };
    }
  }

  return best;
}

export function findRelatedSharedRouteNumberServices(
  incoming: SmartBusExtractionResult,
  existingRoutes: BusRouteRecord[]
): BusRouteRecord[] {
  const incTokens = normalizeRouteTokens(incoming.routeNumber);
  if (incTokens.length === 0) return [];
  return existingRoutes.filter((r) => {
    const exTokens = normalizeRouteTokens(r.routeNumber);
    return exTokens.some((t) => incTokens.includes(t));
  });
}

function buildIncomingTimetableEntries(
  inc: SmartBusExtractionResult
): { direction: string; times: TimetableStopEntry[]; operatingDays?: string }[] {
  const out: { direction: string; times: TimetableStopEntry[]; operatingDays?: string }[] = [];

  const convertDir = (dir: SmartBusExtractionResult['direction1']) => {
    if (!dir || (!dir.departureLocation && !dir.destinationLocation)) return null;
    const orig = resolveTownPair(dir.departureLocation, dir.departureLocationSi);
    const dest = resolveTownPair(dir.destinationLocation, dir.destinationLocationSi);
    const entries: TimetableStopEntry[] = [];

    if (dir.departureTime.trim()) {
      entries.push({
        stopName: orig.townSi && orig.townEn !== orig.townSi ? `${orig.townSi} (${orig.townEn})` : orig.townEn || orig.townSi,
        time: dir.departureTime.trim(),
        timeType: 'DEPARTURE'
      });
    }
    for (const s of dir.intermediateStops) {
      if (!s.stopTime.trim()) continue;
      const p = resolveTownPair(s.stopName, s.stopNameSi);
      entries.push({
        stopName: p.townSi && p.townEn !== p.townSi ? `${p.townSi} (${p.townEn})` : p.townEn || p.townSi,
        time: s.stopTime.trim(),
        timeType: s.timeType || 'INTERMEDIATE'
      });
    }
    if (dir.arrivalTime.trim()) {
      entries.push({
        stopName: dest.townSi && dest.townEn !== dest.townSi ? `${dest.townSi} (${dest.townEn})` : dest.townEn || dest.townSi,
        time: dir.arrivalTime.trim(),
        timeType: 'ARRIVAL'
      });
    }

    if (entries.length === 0) return null;
    return {
      direction: `${orig.townEn || orig.townSi} ➔ ${dest.townEn || dest.townSi}`,
      times: entries,
      operatingDays: dir.operatingDays.trim() || inc.operatingPattern.trim() || undefined
    };
  };

  const t1 = convertDir(inc.direction1);
  if (t1) out.push(t1);
  if (inc.direction2?.enabled) {
    const t2 = convertDir(inc.direction2);
    if (t2) out.push(t2);
  }
  return out;
}

function summarizeTimetable(tts?: { direction: string; times: TimetableStopEntry[] }[]): string {
  if (!tts || tts.length === 0) return 'Not Available';
  const totalStops = tts.reduce((acc, tt) => acc + tt.times.length, 0);
  if (totalStops === 0) return 'Not Available';
  return tts
    .map((tt) => `${tt.direction} (${tt.times.slice(0, 3).map((t) => `${t.stopName.split('(')[0].trim()} ${t.time}`).join(', ')}${tt.times.length > 3 ? '…' : ''})`)
    .join(' | ');
}

function parsePhoneTokens(raw?: string): string[] {
  if (!raw || /දත්ත නොමැත|not provided|not specified/i.test(raw)) return [];
  return raw
    .split(/[\/,;|\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizePhoneKey(phone: string): string {
  return phone.replace(/\D+/g, '');
}

function mergeContacts(
  existingInquiries: string,
  incomingContacts: string,
  existingDetails?: ContactDetails,
  incomingDetails?: ContactDetails
): {
  status: 'MISSING_ADDED' | 'CONFLICT' | 'UNCHANGED';
  mergedString: string;
  mergedDetails?: ContactDetails;
  existingDisplay: string;
  incomingDisplay: string;
} {
  const exPhones = parsePhoneTokens(existingInquiries);
  const incPhones = parsePhoneTokens(incomingContacts);
  const exKeys = new Set(exPhones.map(normalizePhoneKey).filter(Boolean));
  const novelPhones = incPhones.filter((p) => {
    const k = normalizePhoneKey(p);
    return k && !exKeys.has(k);
  });

  const mergedDetails: ContactDetails | undefined =
    existingDetails || incomingDetails
      ? {
          driver: Array.from(new Set([...(existingDetails?.driver || []), ...(incomingDetails?.driver || [])])),
          conductor: Array.from(new Set([...(existingDetails?.conductor || []), ...(incomingDetails?.conductor || [])])),
          owner: Array.from(new Set([...(existingDetails?.owner || []), ...(incomingDetails?.owner || [])])),
          depot: Array.from(new Set([...(existingDetails?.depot || []), ...(incomingDetails?.depot || [])])),
          other: Array.from(new Set([...(existingDetails?.other || []), ...(incomingDetails?.other || [])]))
        }
      : undefined;

  if (incPhones.length === 0 && !incomingDetails) {
    return {
      status: 'UNCHANGED',
      mergedString: existingInquiries,
      mergedDetails: existingDetails,
      existingDisplay: exPhones.join(' / ') || 'Not Available',
      incomingDisplay: 'Not Provided'
    };
  }

  if (exPhones.length === 0 && incPhones.length > 0) {
    return {
      status: 'MISSING_ADDED',
      mergedString: incPhones.join(' / '),
      mergedDetails,
      existingDisplay: 'Not Available',
      incomingDisplay: incPhones.join(' / ')
    };
  }

  if (novelPhones.length > 0) {
    return {
      status: 'MISSING_ADDED',
      mergedString: [...exPhones, ...novelPhones].join(' / '),
      mergedDetails,
      existingDisplay: exPhones.join(' / '),
      incomingDisplay: `+ ${novelPhones.join(' / ')}`
    };
  }

  return {
    status: 'UNCHANGED',
    mergedString: existingInquiries,
    mergedDetails: mergedDetails || existingDetails,
    existingDisplay: exPhones.join(' / '),
    incomingDisplay: incPhones.join(' / ')
  };
}

function compareExistingAndIncoming(
  existing: BusRouteRecord,
  incoming: SmartBusExtractionResult
): SmartMergeFieldDiff[] {
  const diffs: SmartMergeFieldDiff[] = [];

  // 1. Timetable comparison (Rule A & Rule D)
  const exTts = existing.timetables || [];
  const incTts = buildIncomingTimetableEntries(incoming);
  if (incTts.length > 0) {
    if (exTts.length === 0 || exTts.every((t) => t.times.length === 0)) {
      diffs.push({
        fieldKey: 'timetable',
        fieldLabel: 'Timetable & Departures',
        status: 'MISSING_ADDED',
        existingDisplay: 'Not Available',
        incomingDisplay: summarizeTimetable(incTts),
        resolution: 'USE_INCOMING'
      });
    } else {
      // Check for additional departure times vs conflicting times
      let hasNewEntries = false;
      let hasConflict = false;
      for (const itt of incTts) {
        const matchDir = exTts.find((ett) => {
          const ep = ett.direction.split(/➔|->|→/);
          const ip = itt.direction.split(/➔|->|→/);
          return ep.length >= 2 && ip.length >= 2 && matchesTown(ep[0], ep[0], ip[0]);
        });
        if (!matchDir) {
          hasNewEntries = true;
          continue;
        }
        for (const it of itt.times) {
          const existingStopTime = matchDir.times.find((et) =>
            matchesTown(et.stopName, et.stopName, it.stopName.split('(')[0])
          );
          if (!existingStopTime) {
            hasNewEntries = true;
          } else if (existingStopTime.time.trim() !== it.time.trim()) {
            // Check if incoming adds an extra trip time rather than disagreeing on the single time
            if (!existingStopTime.time.includes(it.time.trim())) {
              hasConflict = true;
            }
          }
        }
      }

      if (hasConflict) {
        diffs.push({
          fieldKey: 'timetable',
          fieldLabel: 'Timetable & Departures',
          status: 'CONFLICT',
          existingDisplay: summarizeTimetable(exTts),
          incomingDisplay: summarizeTimetable(incTts),
          resolution: 'KEEP_EXISTING'
        });
      } else if (hasNewEntries) {
        diffs.push({
          fieldKey: 'timetable',
          fieldLabel: 'Timetable & Departures',
          status: 'MISSING_ADDED',
          existingDisplay: summarizeTimetable(exTts),
          incomingDisplay: summarizeTimetable(incTts),
          resolution: 'MERGE_BOTH'
        });
      }
    }
  }

  // 2. Intermediate Stops (Rule B)
  const incInterStops = incoming.direction1.intermediateStops.map((s) => s.stopName).filter(Boolean);
  if (incInterStops.length > 0) {
    const exInter = existing.intermediateTownsEn.length > 0 ? existing.intermediateTownsEn : existing.intermediateTownsSi;
    const missingFromExisting = incInterStops.filter(
      (incStop) =>
        !exInter.some((ex) => matchesTown(ex, ex, incStop)) &&
        !matchesTown(existing.originSi, existing.originEn, incStop) &&
        !matchesTown(existing.destinationSi, existing.destinationEn, incStop)
    );

    if (exInter.length === 0) {
      diffs.push({
        fieldKey: 'stops',
        fieldLabel: 'Intermediate Stops',
        status: 'MISSING_ADDED',
        existingDisplay: 'Not Available',
        incomingDisplay: `${incInterStops.length} stops (${incInterStops.slice(0, 4).join(', ')}…)`,
        resolution: 'USE_INCOMING'
      });
    } else if (missingFromExisting.length > 0 && incInterStops.length > exInter.length) {
      diffs.push({
        fieldKey: 'stops',
        fieldLabel: 'Intermediate Stops',
        status: 'MISSING_ADDED',
        existingDisplay: `${exInter.length} existing stops`,
        incomingDisplay: `${incInterStops.length} stops (+${missingFromExisting.length} verified stops: ${missingFromExisting.slice(0, 3).join(', ')})`,
        resolution: 'USE_INCOMING'
      });
    }
  }

  // 3. Fare (Rule C & Conflict check)
  if (incoming.fareLkr !== null && incoming.fareLkr !== undefined) {
    if (existing.fareLkr === null || existing.fareLkr === undefined) {
      diffs.push({
        fieldKey: 'fareLkr',
        fieldLabel: 'Bus Fare (LKR)',
        status: 'MISSING_ADDED',
        existingDisplay: 'Not Available',
        incomingDisplay: `LKR ${incoming.fareLkr.toLocaleString()}`,
        resolution: 'USE_INCOMING'
      });
    } else if (Math.abs(existing.fareLkr - incoming.fareLkr) > 1) {
      diffs.push({
        fieldKey: 'fareLkr',
        fieldLabel: 'Bus Fare (LKR)',
        status: 'CONFLICT',
        existingDisplay: `LKR ${existing.fareLkr.toLocaleString()}`,
        incomingDisplay: `LKR ${incoming.fareLkr.toLocaleString()}`,
        resolution: 'KEEP_EXISTING'
      });
    }
  }

  // 4. Max Approved Fare
  if (incoming.maxApprovedFareLkr !== null && incoming.maxApprovedFareLkr !== undefined) {
    if (existing.maxApprovedFareLkr === null || existing.maxApprovedFareLkr === undefined) {
      diffs.push({
        fieldKey: 'maxApprovedFareLkr',
        fieldLabel: 'Max Approved Fare',
        status: 'MISSING_ADDED',
        existingDisplay: 'Not Available',
        incomingDisplay: `LKR ${incoming.maxApprovedFareLkr.toLocaleString()}`,
        resolution: 'USE_INCOMING'
      });
    } else if (Math.abs(existing.maxApprovedFareLkr - incoming.maxApprovedFareLkr) > 1) {
      diffs.push({
        fieldKey: 'maxApprovedFareLkr',
        fieldLabel: 'Max Approved Fare',
        status: 'CONFLICT',
        existingDisplay: `LKR ${existing.maxApprovedFareLkr.toLocaleString()}`,
        incomingDisplay: `LKR ${incoming.maxApprovedFareLkr.toLocaleString()}`,
        resolution: 'KEEP_EXISTING'
      });
    }
  }

  // 5. Distance KM
  if (incoming.distanceKm !== null && incoming.distanceKm !== undefined) {
    if (existing.distanceKm === null || existing.distanceKm === undefined) {
      diffs.push({
        fieldKey: 'distanceKm',
        fieldLabel: 'Distance (KM)',
        status: 'MISSING_ADDED',
        existingDisplay: 'Not Available',
        incomingDisplay: `${incoming.distanceKm} km`,
        resolution: 'USE_INCOMING'
      });
    } else if (Math.abs(existing.distanceKm - incoming.distanceKm) > 10) {
      diffs.push({
        fieldKey: 'distanceKm',
        fieldLabel: 'Distance (KM)',
        status: 'CONFLICT',
        existingDisplay: `${existing.distanceKm} km`,
        incomingDisplay: `${incoming.distanceKm} km`,
        resolution: 'KEEP_EXISTING'
      });
    }
  }

  // 6. Travel Duration
  const exTimeMissing = !existing.travelTimeText || /දත්ත නොමැත|not provided/i.test(existing.travelTimeText);
  if (incoming.travelTimeText.trim()) {
    if (exTimeMissing) {
      diffs.push({
        fieldKey: 'travelTimeText',
        fieldLabel: 'Estimated Travel Time',
        status: 'MISSING_ADDED',
        existingDisplay: 'Not Available',
        incomingDisplay: incoming.travelTimeText,
        resolution: 'USE_INCOMING'
      });
    }
  }

  // 7. Contacts
  const contactMerge = mergeContacts(
    existing.inquiries,
    incoming.contactNumbers,
    existing.contactDetails,
    incoming.contactDetails
  );
  if (contactMerge.status === 'MISSING_ADDED') {
    diffs.push({
      fieldKey: 'contacts',
      fieldLabel: 'Contact Numbers',
      status: 'MISSING_ADDED',
      existingDisplay: contactMerge.existingDisplay,
      incomingDisplay: contactMerge.incomingDisplay,
      resolution: 'MERGE_BOTH'
    });
  }

  // 8. Roads Used
  const incRoads = incoming.roadsUsed || [];
  const exRoads = existing.roadsUsed || [];
  const newRoads = incRoads.filter(
    (r) => !exRoads.some((er) => er.toLowerCase() === r.toLowerCase())
  );
  if (newRoads.length > 0) {
    diffs.push({
      fieldKey: 'roadsUsed',
      fieldLabel: 'Roads & Highways',
      status: 'MISSING_ADDED',
      existingDisplay: exRoads.length > 0 ? exRoads.join(', ') : 'Not Recorded',
      incomingDisplay: newRoads.join(', '),
      resolution: 'MERGE_BOTH'
    });
  }

  // 9. Operating Pattern
  if (incoming.operatingPattern.trim() && !existing.operatingPattern) {
    diffs.push({
      fieldKey: 'operatingPattern',
      fieldLabel: 'Operating Days / Pattern',
      status: 'MISSING_ADDED',
      existingDisplay: 'Not Specified',
      incomingDisplay: incoming.operatingPattern,
      resolution: 'USE_INCOMING'
    });
  }

  return diffs;
}

/**
 * Merges two incoming SmartBusExtractionResult objects detected as duplicates within the SAME batch
 * (e.g., LBG-010 appearing in both Part 1 & Part 2 PDFs) before database comparison.
 */
function collapseIntraBatchDuplicates(
  items: {
    pendingRecordId?: string;
    extraction: SmartBusExtractionResult;
    sourceName: string;
    sourceType: PendingAiRecord['sourceType'];
  }[]
): {
  collapsed: {
    pendingRecordId?: string;
    extraction: SmartBusExtractionResult;
    sourceName: string;
    sourceType: PendingAiRecord['sourceType'];
  }[];
  intraBatchDuplicatesRemoved: number;
} {
  const collapsed: typeof items = [];
  let removed = 0;

  for (const item of items) {
    const inc = item.extraction;
    const orig = inc.direction1.departureLocation || inc.direction1.departureLocationSi || '';
    const dest = inc.direction1.destinationLocation || inc.direction1.destinationLocationSi || '';

    const matchIdx = collapsed.findIndex((existingItem) => {
      const ex = existingItem.extraction;
      const exOrig = ex.direction1.departureLocation || ex.direction1.departureLocationSi || '';
      const exDest = ex.direction1.destinationLocation || ex.direction1.destinationLocationSi || '';
      const sameEnds =
        orig &&
        dest &&
        exOrig &&
        exDest &&
        ((matchesTown(exOrig, exOrig, orig) && matchesTown(exDest, exDest, dest)) ||
          (matchesTown(exOrig, exOrig, dest) && matchesTown(exDest, exDest, orig)));
      if (!sameEnds) return false;
      const rNo = routeNumbersOverlap(inc.routeNumber, ex.routeNumber);
      return rNo.overlap || (inc.busName && ex.busName && inc.busName.toLowerCase() === ex.busName.toLowerCase());
    });

    if (matchIdx === -1) {
      collapsed.push({ ...item });
    } else {
      removed++;
      const target = collapsed[matchIdx].extraction;
      // Enrich target with any fields missing from earlier occurrence
      collapsed[matchIdx].extraction = {
        ...target,
        fareLkr: target.fareLkr ?? inc.fareLkr,
        maxApprovedFareLkr: target.maxApprovedFareLkr ?? inc.maxApprovedFareLkr,
        distanceKm: target.distanceKm ?? inc.distanceKm,
        travelTimeText: target.travelTimeText || inc.travelTimeText,
        contactNumbers: mergeContacts(
          target.contactNumbers,
          inc.contactNumbers,
          target.contactDetails,
          inc.contactDetails
        ).mergedString,
        roadsUsed: Array.from(new Set([...(target.roadsUsed || []), ...(inc.roadsUsed || [])])),
        operatingPattern: target.operatingPattern || inc.operatingPattern,
        direction1: {
          ...target.direction1,
          departureTime: target.direction1.departureTime || inc.direction1.departureTime,
          arrivalTime: target.direction1.arrivalTime || inc.direction1.arrivalTime,
          intermediateStops:
            inc.direction1.intermediateStops.length > target.direction1.intermediateStops.length
              ? inc.direction1.intermediateStops
              : target.direction1.intermediateStops
        },
        direction2: target.direction2.enabled ? target.direction2 : inc.direction2
      };
    }
  }

  return { collapsed, intraBatchDuplicatesRemoved: removed };
}

export function buildSmartMergePlans(
  incomingItems: {
    pendingRecordId?: string;
    extraction: SmartBusExtractionResult;
    sourceName: string;
    sourceType: PendingAiRecord['sourceType'];
  }[],
  existingRoutes: BusRouteRecord[]
): { plans: SmartMergeCandidatePlan[]; intraBatchDuplicatesRemoved: number } {
  const { collapsed, intraBatchDuplicatesRemoved } = collapseIntraBatchDuplicates(incomingItems);

  const plans: SmartMergeCandidatePlan[] = collapsed.map((item, idx) => {
    const match = findBestMatchingExistingRoute(item.extraction, existingRoutes);

    if (!match) {
      const relatedShared = findRelatedSharedRouteNumberServices(item.extraction, existingRoutes);
      return {
        planId: `PLAN_${Date.now()}_${idx}`,
        pendingRecordId: item.pendingRecordId,
        action: 'NEW_ROUTE',
        matchedReason:
          relatedShared.length > 0
            ? `Shares Route # with ${relatedShared
                .slice(0, 2)
                .map((r) => `${r.lbgId || `#${r.recordNumber}`} (${r.originEn}↔${r.destinationEn})`)
                .join(', ')} — distinct service, kept separate`
            : undefined,
        matchScore: 0,
        incoming: item.extraction,
        sourceName: item.sourceName,
        sourceType: item.sourceType,
        diffs: [],
        approvedForCommit: true
      };
    }

    const diffs = compareExistingAndIncoming(match.route, item.extraction);
    const hasConflict = diffs.some((d) => d.status === 'CONFLICT');
    const hasMissingAdded = diffs.some((d) => d.status === 'MISSING_ADDED');

    const action = hasConflict
      ? 'CONFLICT_REVIEW'
      : hasMissingAdded
      ? 'ENRICH_EXISTING'
      : 'NO_CHANGE_DUPLICATE';

    return {
      planId: `PLAN_${Date.now()}_${idx}`,
      pendingRecordId: item.pendingRecordId,
      action,
      matchedExistingRouteId: match.route.id,
      matchedExistingRecordNumber: match.route.recordNumber,
      matchedReason: match.reason,
      matchScore: match.score,
      incoming: item.extraction,
      sourceName: item.sourceName,
      sourceType: item.sourceType,
      diffs,
      approvedForCommit: action !== 'NO_CHANGE_DUPLICATE'
    };
  });

  return { plans, intraBatchDuplicatesRemoved };
}

export function computeSmartMergeSummary(
  plans: SmartMergeCandidatePlan[],
  intraBatchDuplicatesRemoved = 0
): SmartMergeSummaryReport {
  const totalDetected = plans.length + intraBatchDuplicatesRemoved;
  const existingIdentified = plans.filter((p) => Boolean(p.matchedExistingRouteId)).length;
  const newRoutesDetected = plans.filter((p) => p.action === 'NEW_ROUTE').length;
  const existingUpdated = plans.filter(
    (p) =>
      p.matchedExistingRouteId &&
      p.approvedForCommit &&
      (p.action === 'ENRICH_EXISTING' || p.action === 'CONFLICT_REVIEW') &&
      p.diffs.some((d) => d.resolution !== 'KEEP_EXISTING')
  ).length;
  const missingInfoAdded = plans.reduce(
    (sum, p) =>
      sum +
      (p.approvedForCommit
        ? p.diffs.filter((d) => d.status === 'MISSING_ADDED' && d.resolution !== 'KEEP_EXISTING').length
        : 0),
    0
  );
  const duplicatesPrevented =
    intraBatchDuplicatesRemoved + plans.filter((p) => p.matchedExistingRouteId).length;
  const conflictsForReview = plans.filter((p) =>
    p.diffs.some((d) => d.status === 'CONFLICT')
  ).length;

  return {
    totalDetected,
    existingIdentified,
    newRoutesDetected,
    existingUpdated,
    missingInfoAdded,
    duplicatesPrevented,
    conflictsForReview
  };
}

function buildStopsForRoute(
  routeId: string,
  recordNumber: string,
  townsSi: string[],
  distanceKm: number | null,
  dataSource: string,
  timestamp: string
): { stops: RouteStopRecord[]; roadGeometry: [number, number][]; interEn: string[] } {
  const coords: [number, number][] = [];
  const resolved: { townSi: string; townEn: string; lat: number; lng: number }[] = [];
  const interEn: string[] = [];

  townsSi.forEach((rawName, idx) => {
    const pair = resolveTownPair(rawName);
    const found = findTown(pair.townSi) || findTown(pair.townEn);
    const lat = found ? found.lat : 7.0 + idx * 0.05;
    const lng = found ? found.lng : 80.0 + idx * 0.05;
    coords.push([lat, lng]);
    resolved.push({ townSi: pair.townSi, townEn: pair.townEn, lat, lng });
    if (idx > 0 && idx < townsSi.length - 1) {
      interEn.push(pair.townEn);
    }
  });

  const calc = computeAccurateStopDistances(coords, distanceKm);
  const stops: RouteStopRecord[] = resolved.map((t, idx) => ({
    id: `STOP_${recordNumber}_${String(idx + 1).padStart(2, '0')}`,
    routeId,
    stopOrder: idx + 1,
    townSi: t.townSi,
    townEn: t.townEn,
    isMajorTown: idx === 0 || idx === resolved.length - 1 || idx % 3 === 0,
    latitude: t.lat,
    longitude: t.lng,
    distanceKmFromStart: distanceKm ? calc.distancesFromStart[idx] ?? 0 : 0,
    dataSource,
    lastUpdatedAt: timestamp,
    verificationStatus: 'VERIFIED',
    accuracyStatus: 'ACCURATE'
  }));

  return { stops, roadGeometry: buildRoadGeometry(coords), interEn };
}

function mergeTimetableArrays(
  existing: NonNullable<BusRouteRecord['timetables']>,
  incoming: NonNullable<BusRouteRecord['timetables']>,
  mode: SmartMergeResolution
): NonNullable<BusRouteRecord['timetables']> {
  if (mode === 'USE_INCOMING') return incoming;
  if (mode === 'KEEP_EXISTING') return existing;

  // MERGE_BOTH: combine non-duplicate directions & stop entries
  const merged = existing.map((e) => ({ ...e, times: [...e.times] }));
  for (const incTt of incoming) {
    const target = merged.find((m) => {
      const mp = m.direction.split(/➔|->|→/);
      const ip = incTt.direction.split(/➔|->|→/);
      return mp.length >= 2 && ip.length >= 2 && matchesTown(mp[0], mp[0], ip[0]);
    });
    if (!target) {
      merged.push(incTt);
      continue;
    }
    for (const it of incTt.times) {
      const exStop = target.times.find((et) =>
        matchesTown(et.stopName, et.stopName, it.stopName.split('(')[0])
      );
      if (!exStop) {
        target.times.push(it);
      } else if (!exStop.time.includes(it.time)) {
        exStop.time = `${exStop.time} / ${it.time}`;
      }
    }
  }
  return merged;
}

/**
 * Commits Admin-approved Smart Merge plans atomically:
 * - Enriches existing records in-place using their exact route.id (never duplicates!)
 * - Preserves all existing valid data unless admin explicitly selects USE_INCOMING on a conflict
 * - Inserts only genuinely NEW_ROUTE records
 * - Marks processed PendingAiRecord entries as APPROVED
 */
export function applySmartMergePlans(
  plans: SmartMergeCandidatePlan[],
  currentState: AppDatabaseState,
  intraBatchDuplicatesRemoved = 0
): {
  nextState: AppDatabaseState;
  summary: SmartMergeSummaryReport;
  details: string[];
} {
  const now = new Date().toISOString();
  const routesById = new Map<string, BusRouteRecord>(
    currentState.routes.map((r) => [r.id, r])
  );
  let allStops = [...currentState.stops];
  let allBuses = [...currentState.buses];
  const processedPendingIds = new Set<string>();
  const historyEntries: DataUpdateHistoryRecord[] = [];
  const details: string[] = [];

  const approvedPlans = plans.filter((p) => p.approvedForCommit && p.action !== 'NO_CHANGE_DUPLICATE');
  if (approvedPlans.length > 0) {
    createDatabaseBackupSnapshot(
      currentState,
      `Automatic pre-merge backup (${approvedPlans.length} route change${approvedPlans.length === 1 ? '' : 's'})`
    );
  }

  for (const plan of plans) {
    if (!plan.approvedForCommit) continue;

    if (plan.pendingRecordId) {
      processedPendingIds.add(plan.pendingRecordId);
    }

    if (plan.matchedExistingRouteId && routesById.has(plan.matchedExistingRouteId)) {
      const existing = routesById.get(plan.matchedExistingRouteId)!;
      if (plan.action === 'NO_CHANGE_DUPLICATE') {
        details.push(
          `Prevented duplicate for Route ${existing.routeNumber} (#${existing.recordNumber}: ${existing.originEn} ↔ ${existing.destinationEn}) — already up to date.`
        );
        continue;
      }

      const diffByKey = new Map(plan.diffs.map((d) => [d.fieldKey, d]));
      const inc = plan.incoming;

      // 1. Timetable resolution
      let nextTimetables = existing.timetables || [];
      const ttDiff = diffByKey.get('timetable');
      if (ttDiff && ttDiff.resolution !== 'KEEP_EXISTING') {
        nextTimetables = mergeTimetableArrays(
          nextTimetables,
          buildIncomingTimetableEntries(inc),
          ttDiff.resolution
        );
      }

      // 2. Intermediate stops resolution
      let nextTownsSi = [existing.originSi, ...existing.intermediateTownsSi, existing.destinationSi];
      const stopsDiff = diffByKey.get('stops');
      if (stopsDiff && stopsDiff.resolution !== 'KEEP_EXISTING') {
        const incPairs = [
          resolveTownPair(inc.direction1.departureLocation, inc.direction1.departureLocationSi).townSi,
          ...inc.direction1.intermediateStops.map((s) => resolveTownPair(s.stopName, s.stopNameSi).townSi),
          resolveTownPair(inc.direction1.destinationLocation, inc.direction1.destinationLocationSi).townSi
        ].filter(Boolean);
        if (incPairs.length >= 2) {
          nextTownsSi = incPairs;
        }
      }

      // 3. Fares, distance, travelTime, contacts, roads, pattern
      const fareDiff = diffByKey.get('fareLkr');
      const nextFare =
        fareDiff && fareDiff.resolution === 'USE_INCOMING' && inc.fareLkr !== null
          ? inc.fareLkr
          : existing.fareLkr ?? null;

      const maxFareDiff = diffByKey.get('maxApprovedFareLkr');
      const nextMaxFare =
        maxFareDiff && maxFareDiff.resolution === 'USE_INCOMING' && inc.maxApprovedFareLkr !== null
          ? inc.maxApprovedFareLkr
          : existing.maxApprovedFareLkr ?? null;

      const distDiff = diffByKey.get('distanceKm');
      const nextDistance =
        distDiff && distDiff.resolution === 'USE_INCOMING' && inc.distanceKm !== null
          ? inc.distanceKm
          : existing.distanceKm ?? null;

      const timeDiff = diffByKey.get('travelTimeText');
      const nextTravelTime =
        timeDiff && timeDiff.resolution === 'USE_INCOMING' && inc.travelTimeText
          ? inc.travelTimeText
          : existing.travelTimeText;

      const contactsDiff = diffByKey.get('contacts');
      const contactMerged = mergeContacts(
        existing.inquiries,
        inc.contactNumbers,
        existing.contactDetails,
        inc.contactDetails
      );
      const nextInquiries =
        contactsDiff && contactsDiff.resolution !== 'KEEP_EXISTING'
          ? contactMerged.mergedString
          : existing.inquiries;
      const nextContactDetails =
        contactsDiff && contactsDiff.resolution !== 'KEEP_EXISTING'
          ? contactMerged.mergedDetails
          : existing.contactDetails;

      const roadsDiff = diffByKey.get('roadsUsed');
      const nextRoads =
        roadsDiff && roadsDiff.resolution !== 'KEEP_EXISTING'
          ? Array.from(new Set([...(existing.roadsUsed || []), ...(inc.roadsUsed || [])]))
          : existing.roadsUsed;

      const patternDiff = diffByKey.get('operatingPattern');
      const nextPattern =
        patternDiff && patternDiff.resolution === 'USE_INCOMING' && inc.operatingPattern
          ? inc.operatingPattern
          : existing.operatingPattern;

      const builtStops = buildStopsForRoute(
        existing.id,
        existing.recordNumber,
        nextTownsSi,
        nextDistance,
        existing.dataSource || plan.sourceName,
        now
      );

      const updatedRoute: BusRouteRecord = {
        ...existing,
        originSi: nextTownsSi[0] || existing.originSi,
        destinationSi: nextTownsSi[nextTownsSi.length - 1] || existing.destinationSi,
        intermediateTownsSi: nextTownsSi.slice(1, -1),
        intermediateTownsEn: builtStops.interEn,
        stopsCount: nextTownsSi.length,
        distanceKm: nextDistance,
        travelTimeText: nextTravelTime,
        fareLkr: nextFare,
        maxApprovedFareLkr: nextMaxFare,
        inquiries: nextInquiries,
        contactDetails: nextContactDetails,
        roadsUsed: nextRoads && nextRoads.length > 0 ? nextRoads : undefined,
        operatingPattern: nextPattern,
        timetables: nextTimetables,
        roadGeometry: builtStops.roadGeometry,
        accuracyStatus: nextTimetables.length > 0 ? 'ACCURATE' : existing.accuracyStatus,
        updatedAt: now
      };
      updatedRoute.directionRecords = buildDirectionRecordsForRoute(updatedRoute, builtStops.stops);
      const validation = validateRouteRecord(updatedRoute);
      updatedRoute.validationStatus = validation.validationStatus;
      updatedRoute.validationIssues = validation.validationIssues;

      routesById.set(existing.id, updatedRoute);
      allStops = [...allStops.filter((s) => s.routeId !== existing.id), ...builtStops.stops];

      const updatedFields = plan.diffs
        .filter((d) => d.resolution !== 'KEEP_EXISTING')
        .map((d) => d.fieldLabel)
        .join(', ');
      const msg = `Enriched existing ${existing.lbgId ? `${existing.lbgId} · ` : ''}Route ${existing.routeNumber} (#${existing.recordNumber}: ${existing.originEn} ↔ ${existing.destinationEn}) [${updatedFields || 'No changes'}].`;
      details.push(msg);
      historyEntries.push({
        id: `HIST_MERGE_${existing.id}_${Date.now()}`,
        action: 'UPDATED',
        tableName: 'BUS_ROUTES',
        recordId: existing.recordNumber,
        summary: msg,
        sourceFile: plan.sourceName,
        timestamp: now
      });
    } else if (plan.action === 'NEW_ROUTE') {
      const inc = plan.incoming;
      const currentRoutesList = Array.from(routesById.values());
      const nextRecNo = getNextRecordNumber(currentRoutesList);
      const nextLbgId = getNextLbgId(currentRoutesList);
      const newId = `ROUTE_${nextRecNo}`;
      const orig = resolveTownPair(inc.direction1.departureLocation, inc.direction1.departureLocationSi);
      const dest = resolveTownPair(inc.direction1.destinationLocation, inc.direction1.destinationLocationSi);
      const townsSi = [
        orig.townSi,
        ...inc.direction1.intermediateStops.map((s) => resolveTownPair(s.stopName, s.stopNameSi).townSi),
        dest.townSi
      ].filter(Boolean);

      const builtStops = buildStopsForRoute(
        newId,
        nextRecNo,
        townsSi,
        inc.distanceKm,
        plan.sourceName,
        now
      );
      const timetables = buildIncomingTimetableEntries(inc);
      const opName = inc.depotOrOperatorName || inc.busName || 'Private Operator';

      const newRoute: BusRouteRecord = {
        id: newId,
        recordNumber: nextRecNo,
        lbgId: nextLbgId,
        routeNumber: inc.routeNumber || 'N/A',
        operatorId: `OP_${opName.toUpperCase().replace(/[^A-Z0-9]/g, '_').slice(0, 24)}`,
        operatorName: opName,
        busName: inc.busName || undefined,
        depotName: inc.depotOrOperatorName || undefined,
        operatorType: inc.operatorType,
        originSi: orig.townSi,
        originEn: orig.townEn,
        destinationSi: dest.townSi,
        destinationEn: dest.townEn,
        serviceTypeSi: inc.serviceTypeSi || inc.serviceTypeEn || inc.category,
        serviceTypeEn: inc.serviceTypeEn || inc.category,
        category: inc.category,
        distanceKm: inc.distanceKm,
        travelTimeText: inc.travelTimeText || 'දත්ත නොමැත',
        inquiries: inc.contactNumbers || 'දත්ත නොමැත',
        contactDetails: inc.contactDetails,
        roadsUsed: inc.roadsUsed && inc.roadsUsed.length > 0 ? inc.roadsUsed : undefined,
        fareLkr: inc.fareLkr,
        maxApprovedFareLkr: inc.maxApprovedFareLkr,
        sectionFares: inc.sectionFares.length > 0 ? inc.sectionFares : undefined,
        operatingPattern: inc.operatingPattern || undefined,
        timetables,
        stopsCount: townsSi.length,
        intermediateTownsSi: townsSi.slice(1, -1),
        intermediateTownsEn: builtStops.interEn,
        roadGeometry: builtStops.roadGeometry,
        dataSource: plan.sourceName,
        sourceNotes: inc.additionalInfo ? [inc.additionalInfo] : undefined,
        verificationStatus: 'VERIFIED',
        accuracyStatus: timetables.length > 0 ? 'ACCURATE' : 'MISSING_TIMETABLE',
        createdAt: now,
        updatedAt: now
      };
      newRoute.directionRecords = buildDirectionRecordsForRoute(newRoute, builtStops.stops);
      const validation = validateRouteRecord(newRoute);
      newRoute.validationStatus = validation.validationStatus;
      newRoute.validationIssues = validation.validationIssues;

      routesById.set(newId, newRoute);
      allStops.push(...builtStops.stops);

      const newBus: BusRecord = {
        id: `BUS_${nextRecNo}`,
        routeId: newId,
        operatorId: newRoute.operatorId,
        busName: inc.busName || opName,
        plateNumber: 'Excluded (PDF/TXT)',
        busType: inc.category,
        totalSeats: inc.category === 'Super Luxury' ? 45 : inc.category === 'Luxury A/C' ? 49 : 54,
        standardFareLkr: inc.fareLkr ?? null,
        status: 'Active'
      };
      allBuses.push(newBus);

      const msg = `Added new ${nextLbgId} · Route ${newRoute.routeNumber} (#${nextRecNo}: ${orig.townEn} ↔ ${dest.townEn}).`;
      details.push(msg);
      historyEntries.push({
        id: `HIST_ADD_${newId}_${Date.now()}`,
        action: 'ADDED',
        tableName: 'BUS_ROUTES',
        recordId: nextRecNo,
        summary: msg,
        sourceFile: plan.sourceName,
        timestamp: now
      });
    }
  }

  const summary: SmartMergeSummaryReport = {
    ...computeSmartMergeSummary(plans, intraBatchDuplicatesRemoved),
    committedAt: now
  };

  const mergeAuditEntry: SmartMergeAuditEntry = {
    id: `MERGE_${Date.now()}`,
    timestamp: now,
    summary,
    details
  };

  const updatedPending = (currentState.pendingAiRecords || []).map((rec) =>
    processedPendingIds.has(rec.id) ? { ...rec, status: 'APPROVED' as const, reviewedAt: now } : rec
  );

  const nextState: AppDatabaseState = {
    ...currentState,
    routes: Array.from(routesById.values()),
    stops: allStops,
    buses: allBuses,
    backupSnapshots: getStoredBackupSnapshots(),
    pendingAiRecords: updatedPending,
    smartMergeLogs: [mergeAuditEntry, ...(currentState.smartMergeLogs || []).slice(0, 49)],
    pdfUpdateHistory: [...historyEntries, ...(currentState.pdfUpdateHistory || []).slice(0, 199)]
  };

  saveDatabaseState(nextState);
  return { nextState, summary, details };
}
