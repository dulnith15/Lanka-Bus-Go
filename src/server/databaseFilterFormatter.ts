import { GoogleGenAI, Type } from '@google/genai';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

export interface ExistingRouteSummaryItem {
  lbgId?: string;
  recordNumber: string;
  routeNumber: string;
  originSi: string;
  originEn: string;
  destinationSi: string;
  destinationEn: string;
  operatorName: string;
}

export interface FormattedScheduleGroup {
  heading: string;
  entries: {
    stop: string;
    time: string;
    note?: string;
  }[];
}

export interface FilteredBusServiceRecord {
  routeSi: string;
  routeEn: string;
  routeNumber: string;
  operatorOrDepot: string;
  region?: string;
  serviceName?: string;
  serviceCode?: string;
  serviceLocation?: string;
  directionText?: string;
  serviceType?: string;
  stopType?: string;
  operatingDays?: string;
  distance?: string;
  travelDuration?: string;
  schedules: FormattedScheduleGroup[];
  stops: string[];
  returnStops?: string[];
  fare?: string;
  maxApprovedFare?: string;
  contacts: string[];
  roadsUsed?: string[];
  specialNotes: string[];
  matchedExistingDbNote?: string;
}

export interface DatabaseFilterFormatterResponse {
  mode: 'filter' | 'format';
  filteredText: string;
  formattedText: string;
  records: FilteredBusServiceRecord[];
  stats: {
    recordsDetected: number;
    duplicatesRemoved: number;
    irrelevantRemoved: number;
    vehiclePlatesRemoved: number;
    startingLbgId: string;
    endingLbgId: string;
  };
  filterSummary: string;
}

// Strict Sri Lankan license plate patterns (never matches 2-digit route codes like 03-4 or 10-digit phones)
const SL_VEHICLE_PLATE_PATTERNS: RegExp[] = [
  /\b(?:WP|CP|SP|NP|NW|EP|SG|NC|UP)[\s\-]+[A-Z]{2,3}[\s\-]*\d{4}\b/gi,
  /\b(?:WP|CP|SP|NP|NW|EP|SG|NC|UP)[\s\-]+\d{2,3}[\s\-]+\d{4}\b/gi,
  /\b(?:NA|NB|NC|ND|NE|NF|NG|NH|NJ|NK|NL|NM|NN|NP|NQ|NR|NS|NT|NU|NV|NW|NX|NY|NZ|CAA|CAB|CAC|CAD|CAE|CAF|CAG|CAH|CAI|CAJ|CAK|CAL|CAM|CAN|CAO|CAP|CAQ|CAR|CAS|CAT|CAU|CAV|CAW|CAX|CAY|CAZ|CBA|CBB|CBC|CBD|CBE|CBF|PA|PB|PC|PD|KA|KB|LA|LB|GA|GB|HA|HB|JA|JB)[\s\-]+\d{4}\b/gi,
  /\b(?:[1-9]\d{1,2})\s*(?:ශ්‍රී|Sri|-)\s*\d{4}\b/gi
];

const EMPTY_PLATE_LINE_LABEL_RE =
  /^(?:bus\s*reg(?:istration)?(?:\s*no)?|vehicle\s*(?:reg(?:istration)?|plate)?(?:\s*no)?|reg(?:istration)?\s*no|plate\s*(?:no|number)|වාහන\s*(?:ලියාපදිංචි\s*)?අංකය|ලියාපදිංචි\s*අංකය|බස්\s*අංකය)\s*[:\-–]?\s*$/i;

function stripVehiclePlatesFromText(input: unknown): { text: string; strippedCount: number } {
  if (typeof input !== 'string') return { text: '', strippedCount: 0 };
  let cleaned = input;
  let strippedCount = 0;

  for (const regex of SL_VEHICLE_PLATE_PATTERNS) {
    cleaned = cleaned.replace(regex, () => {
      strippedCount++;
      return '';
    });
  }

  // Clean orphaned delimiters or empty plate label remnants
  cleaned = cleaned
    .replace(/\(\s*\)/g, '')
    .replace(/\[\s*\]/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;|])/g, '$1')
    .replace(/^[\s,|/•\-–]+|[\s,|/]+$/g, '')
    .trim();

  if (EMPTY_PLATE_LINE_LABEL_RE.test(cleaned)) {
    return { text: '', strippedCount };
  }

  return { text: cleaned, strippedCount };
}

function cleanStringValue(val: unknown): { value: string; platesStripped: number } {
  if (typeof val !== 'string') return { value: '', platesStripped: 0 };
  const trimmed = val.trim();
  if (
    !trimmed ||
    /^(null|undefined|none|n\/a|na|unknown|not provided|not specified|-+|—+)$/i.test(trimmed)
  ) {
    return { value: '', platesStripped: 0 };
  }
  const { text, strippedCount } = stripVehiclePlatesFromText(trimmed);
  return { value: text, platesStripped: strippedCount };
}

function cleanStringArray(val: unknown): { values: string[]; platesStripped: number } {
  if (!Array.isArray(val)) return { values: [], platesStripped: 0 };
  const out: string[] = [];
  const seen = new Set<string>();
  let totalStripped = 0;
  for (const item of val) {
    const { value, platesStripped } = cleanStringValue(item);
    totalStripped += platesStripped;
    if (value && !seen.has(value.toLowerCase())) {
      seen.add(value.toLowerCase());
      out.push(value);
    }
  }
  return { values: out, platesStripped: totalStripped };
}

function normalizeStartLbgNumber(nextLbgId?: string): number {
  if (nextLbgId) {
    const m = String(nextLbgId).match(/(\d+)/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n >= 1) return n;
    }
  }
  return 1;
}

function formatLbgCode(num: number): string {
  return `LBG-${String(num).padStart(3, '0')}`;
}

function buildRecordSignature(rec: FilteredBusServiceRecord): string {
  const rTitle = (rec.routeEn || rec.routeSi || '').toLowerCase().replace(/[^a-z0-9\u0d80-\u0dff]+/g, '');
  const op = (rec.serviceName || rec.operatorOrDepot || '').toLowerCase().replace(/[^a-z0-9\u0d80-\u0dff]+/g, '');
  const rNo = (rec.routeNumber || '').toLowerCase().replace(/\s+/g, '');
  const firstStop = (rec.stops[0] || '').toLowerCase().replace(/\s+/g, '');
  const lastStop = (rec.stops[rec.stops.length - 1] || '').toLowerCase().replace(/\s+/g, '');
  return `${rTitle}::${rNo}::${op}::${firstStop}->${lastStop}`;
}

function mergeTwoRecords(
  existing: FilteredBusServiceRecord,
  incoming: FilteredBusServiceRecord
): FilteredBusServiceRecord {
  const uniqueMerge = (a: string[], b: string[]) => Array.from(new Set([...a, ...b]));
  const mergedSchedules = [...existing.schedules];
  for (const sc of incoming.schedules) {
    const matchHeading = mergedSchedules.find(
      (e) => e.heading.toLowerCase().trim() === sc.heading.toLowerCase().trim()
    );
    if (!matchHeading) {
      mergedSchedules.push(sc);
    } else {
      const existingEntries = new Set(
        matchHeading.entries.map((en) => `${en.stop.toLowerCase()}::${en.time.toLowerCase()}`)
      );
      for (const entry of sc.entries) {
        const key = `${entry.stop.toLowerCase()}::${entry.time.toLowerCase()}`;
        if (!existingEntries.has(key)) {
          existingEntries.add(key);
          matchHeading.entries.push(entry);
        }
      }
    }
  }

  return {
    routeSi: existing.routeSi || incoming.routeSi,
    routeEn: existing.routeEn || incoming.routeEn,
    routeNumber: existing.routeNumber || incoming.routeNumber,
    operatorOrDepot: existing.operatorOrDepot || incoming.operatorOrDepot,
    region: existing.region || incoming.region,
    serviceName: existing.serviceName || incoming.serviceName,
    serviceCode: existing.serviceCode || incoming.serviceCode,
    serviceLocation: existing.serviceLocation || incoming.serviceLocation,
    directionText: existing.directionText || incoming.directionText,
    serviceType: existing.serviceType || incoming.serviceType,
    stopType: existing.stopType || incoming.stopType,
    operatingDays: existing.operatingDays || incoming.operatingDays,
    distance: existing.distance || incoming.distance,
    travelDuration: existing.travelDuration || incoming.travelDuration,
    schedules: mergedSchedules,
    stops: existing.stops.length >= incoming.stops.length ? existing.stops : incoming.stops,
    returnStops:
      (existing.returnStops?.length || 0) >= (incoming.returnStops?.length || 0)
        ? existing.returnStops
        : incoming.returnStops,
    fare: existing.fare || incoming.fare,
    maxApprovedFare: existing.maxApprovedFare || incoming.maxApprovedFare,
    contacts: uniqueMerge(existing.contacts, incoming.contacts),
    roadsUsed: uniqueMerge(existing.roadsUsed || [], incoming.roadsUsed || []),
    specialNotes: uniqueMerge(existing.specialNotes, incoming.specialNotes),
    matchedExistingDbNote: existing.matchedExistingDbNote || incoming.matchedExistingDbNote
  };
}

function sanitizeAndDedupeRecords(rawRecords: any[]): {
  records: FilteredBusServiceRecord[];
  extraPlatesStripped: number;
  extraDuplicatesRemoved: number;
} {
  let extraPlatesStripped = 0;
  let extraDuplicatesRemoved = 0;
  const cleanedList: FilteredBusServiceRecord[] = [];
  const bySignature = new Map<string, number>();

  for (const raw of rawRecords) {
    if (!raw || typeof raw !== 'object') continue;

    const c = (v: unknown) => {
      const res = cleanStringValue(v);
      extraPlatesStripped += res.platesStripped;
      return res.value;
    };
    const ca = (v: unknown) => {
      const res = cleanStringArray(v);
      extraPlatesStripped += res.platesStripped;
      return res.values;
    };

    const rawSchedules = Array.isArray(raw.schedules) ? raw.schedules : [];
    const schedules: FormattedScheduleGroup[] = [];
    for (const grp of rawSchedules) {
      const heading = c(grp?.heading);
      const rawEntries = Array.isArray(grp?.entries) ? grp.entries : [];
      const entries: FormattedScheduleGroup['entries'] = [];
      for (const en of rawEntries) {
        const stop = c(en?.stop);
        const time = c(en?.time);
        const note = c(en?.note);
        // Only keep schedule entries that genuinely contain a stop and a time (never invent blank schedules)
        if (stop && time && !/^(ලබාදී නැත|not provided|unknown|none)$/i.test(time)) {
          entries.push({ stop, time, ...(note ? { note } : {}) });
        }
      }
      if (entries.length > 0) {
        schedules.push({
          heading: heading || 'ගමන් කාලසටහන',
          entries
        });
      }
    }

    const rec: FilteredBusServiceRecord = {
      routeSi: c(raw.routeSi),
      routeEn: c(raw.routeEn),
      routeNumber: c(raw.routeNumber),
      operatorOrDepot: c(raw.operatorOrDepot),
      region: c(raw.region) || undefined,
      serviceName: c(raw.serviceName) || undefined,
      serviceCode: c(raw.serviceCode) || undefined,
      serviceLocation: c(raw.serviceLocation) || undefined,
      directionText: c(raw.directionText) || undefined,
      serviceType: c(raw.serviceType) || undefined,
      stopType: c(raw.stopType) || undefined,
      operatingDays: c(raw.operatingDays) || undefined,
      distance: c(raw.distance) || undefined,
      travelDuration: c(raw.travelDuration) || undefined,
      schedules,
      stops: ca(raw.stops),
      returnStops: ca(raw.returnStops),
      fare: c(raw.fare) || undefined,
      maxApprovedFare: c(raw.maxApprovedFare) || undefined,
      contacts: ca(raw.contacts),
      roadsUsed: ca(raw.roadsUsed),
      specialNotes: ca(raw.specialNotes),
      matchedExistingDbNote: c(raw.matchedExistingDbNote) || undefined
    };

    if (!rec.routeSi && !rec.routeEn && rec.stops.length === 0 && rec.schedules.length === 0) {
      continue;
    }

    const sig = buildRecordSignature(rec);
    const existingIdx = bySignature.get(sig);
    if (sig.replace(/[:\->]/g, '').length > 0 && existingIdx !== undefined) {
      cleanedList[existingIdx] = mergeTwoRecords(cleanedList[existingIdx], rec);
      extraDuplicatesRemoved++;
    } else {
      bySignature.set(sig, cleanedList.length);
      cleanedList.push(rec);
    }
  }

  return { records: cleanedList, extraPlatesStripped, extraDuplicatesRemoved };
}

export function renderFilteredPlainText(records: FilteredBusServiceRecord[]): string {
  if (records.length === 0) {
    return 'No relevant bus service records detected in the provided text.';
  }

  return records
    .map((rec, idx) => {
      const lines: string[] = [];
      lines.push(`[FILTERED RECORD ${String(idx + 1).padStart(2, '0')}]`);
      if (rec.routeSi) lines.push(`මාර්ගය: ${rec.routeSi}`);
      if (rec.routeEn) lines.push(`Route: ${rec.routeEn}`);
      if (rec.routeNumber) lines.push(`මාර්ග අංකය / Route No: ${rec.routeNumber}`);
      if (rec.operatorOrDepot) lines.push(`මෙහෙයුම්කරු / ඩිපෝව: ${rec.operatorOrDepot}`);
      if (rec.serviceName) lines.push(`සේවා නාමය: ${rec.serviceName}`);
      if (rec.serviceCode) lines.push(`සේවා කේතය: ${rec.serviceCode}`);
      if (rec.serviceLocation) lines.push(`සේවා ස්ථානය: ${rec.serviceLocation}`);
      if (rec.region) lines.push(`කලාපය: ${rec.region}`);
      if (rec.directionText) lines.push(`ගමන් දිශාව: ${rec.directionText}`);
      if (rec.serviceType) lines.push(`සේවා වර්ගය: ${rec.serviceType}`);
      if (rec.stopType) lines.push(`නැවතුම් වර්ගය: ${rec.stopType}`);
      if (rec.operatingDays) lines.push(`ධාවනය: ${rec.operatingDays}`);
      if (rec.distance) lines.push(`දුර: ${rec.distance}`);
      if (rec.travelDuration) lines.push(`ගමන් කාලය: ${rec.travelDuration}`);
      if (rec.roadsUsed && rec.roadsUsed.length > 0) {
        lines.push(`මාර්ග / අධිවේගී මාර්ග: ${rec.roadsUsed.join(', ')}`);
      }

      // Strictly omit schedule sections when no times are provided
      if (rec.schedules.length > 0) {
        for (const sc of rec.schedules) {
          lines.push('');
          lines.push(`${sc.heading}:`);
          for (const entry of sc.entries) {
            lines.push(
              entry.note
                ? `${entry.stop} – ${entry.time} (${entry.note})`
                : `${entry.stop} – ${entry.time}`
            );
          }
        }
      }

      if (rec.stops.length > 0) {
        lines.push('');
        lines.push(`නැවතුම් (${rec.stops.length}):`);
        lines.push(`${rec.stops.join(', ')}.`);
      }

      if (rec.returnStops && rec.returnStops.length > 0) {
        lines.push('');
        lines.push(`ආපසු ගමන් නැවතුම් (${rec.returnStops.length}):`);
        lines.push(`${rec.returnStops.join(', ')}.`);
      }

      if (rec.fare) lines.push(`ගාස්තුව: ${rec.fare}`);
      if (rec.maxApprovedFare) lines.push(`අනුමත උපරිම ගාස්තුව: ${rec.maxApprovedFare}`);
      if (rec.contacts.length > 0) lines.push(`දුරකථන: ${rec.contacts.join(' / ')}`);
      if (rec.specialNotes.length > 0) {
        lines.push('');
        lines.push('විශේෂ සටහන්:');
        for (const note of rec.specialNotes) {
          lines.push(`• ${note}`);
        }
      }
      if (rec.matchedExistingDbNote) {
        lines.push(`Existing DB Match Note: ${rec.matchedExistingDbNote}`);
      }

      return lines.join('\n');
    })
    .join('\n\n━━━━━━━━━━━━━━━━━━━━\n\n');
}

export function renderMasterDatabasePlainText(
  records: FilteredBusServiceRecord[],
  startNumber: number
): string {
  if (records.length === 0) {
    return 'No verified bus service records could be formatted from the provided text.';
  }

  const startId = formatLbgCode(startNumber);
  const endId = formatLbgCode(startNumber + records.length - 1);
  const headerRange = records.length === 1 ? startId : `${startId} TO ${endId}`;

  const blocks = records.map((rec, idx) => {
    const lbgCode = formatLbgCode(startNumber + idx);
    const lines: string[] = [];
    lines.push(lbgCode);
    lines.push('');

    if (rec.routeSi) lines.push(`මාර්ගය: ${rec.routeSi}`);
    if (rec.routeEn) lines.push(`Route: ${rec.routeEn}`);
    if (rec.routeNumber) lines.push(`මාර්ග අංකය: ${rec.routeNumber}`);
    if (rec.operatorOrDepot) lines.push(`මෙහෙයුම්කරු: ${rec.operatorOrDepot}`);
    if (rec.region) lines.push(`කලාපය: ${rec.region}`);
    if (rec.serviceName) lines.push(`සේවා නාමය: ${rec.serviceName}`);
    if (rec.serviceCode) lines.push(`සේවා කේතය: ${rec.serviceCode}`);
    if (rec.serviceLocation) lines.push(`සේවා ස්ථානය: ${rec.serviceLocation}`);
    if (rec.directionText) lines.push(`ගමන් දිශාව: ${rec.directionText}`);
    if (rec.serviceType) lines.push(`සේවා වර්ගය: ${rec.serviceType}`);
    if (rec.stopType) lines.push(`නැවතුම් වර්ගය: ${rec.stopType}`);
    if (rec.operatingDays) lines.push(`ධාවනය: ${rec.operatingDays}`);

    // Departure/Schedule sections MUST be omitted completely if no times are provided
    if (rec.schedules.length > 0) {
      for (const sc of rec.schedules) {
        lines.push('');
        lines.push(`${sc.heading.endsWith(':') ? sc.heading : `${sc.heading}:`}`);
        for (const entry of sc.entries) {
          lines.push(
            entry.note
              ? `${entry.stop} – ${entry.time} (${entry.note})`
              : `${entry.stop} – ${entry.time}`
          );
        }
      }
    }

    if (rec.stops.length > 0) {
      lines.push('');
      lines.push(`නැවතුම් ${rec.stops.length}:`);
      lines.push(`${rec.stops.join(', ')}.`);
    }

    if (rec.returnStops && rec.returnStops.length > 0) {
      lines.push('');
      lines.push(`ආපසු නැවතුම් ${rec.returnStops.length}:`);
      lines.push(`${rec.returnStops.join(', ')}.`);
    }

    if (rec.roadsUsed && rec.roadsUsed.length > 0) {
      lines.push('');
      lines.push(`ගමන් මාර්ග / අධිවේගී මාර්ග: ${rec.roadsUsed.join(', ')}`);
    }

    const tailLines: string[] = [];
    if (rec.distance) tailLines.push(`දුර: ${rec.distance}`);
    if (rec.travelDuration) tailLines.push(`ගමන් කාලය: ${rec.travelDuration}`);
    if (rec.fare) tailLines.push(`ගාස්තුව: ${rec.fare}`);
    if (rec.maxApprovedFare) tailLines.push(`අනුමත උපරිම ගාස්තුව: ${rec.maxApprovedFare}`);
    if (rec.contacts.length > 0) tailLines.push(`දුරකථන: ${rec.contacts.join(' / ')}`);

    if (tailLines.length > 0) {
      lines.push('');
      lines.push(...tailLines);
    }

    if (rec.specialNotes.length > 0) {
      lines.push('');
      lines.push('විශේෂ සටහන්:');
      for (const note of rec.specialNotes) {
        lines.push(`• ${note}`);
      }
    }

    if (rec.matchedExistingDbNote) {
      lines.push('');
      lines.push(`සැ.යු. (Existing DB Match): ${rec.matchedExistingDbNote}`);
    }

    return lines.join('\n');
  });

  return [
    '━━━━━━━━━━━━━━━━━━━━',
    'LANKABUS GO – MASTER DATABASE',
    headerRange,
    '━━━━━━━━━━━━━━━━━━━━',
    '',
    blocks.join('\n\n━━━━━━━━━━━━━━━━━━━━\n\n'),
    '',
    '━━━━━━━━━━━━━━━━━━━━',
    'LANKABUS GO – MASTER DATABASE END',
    headerRange,
    '━━━━━━━━━━━━━━━━━━━━'
  ].join('\n');
}

const FILTER_FORMATTER_SYSTEM_INSTRUCTION = `You are the "AI Database Filter & Formatter" engine for LankaBus Go, a Sri Lankan public bus route and timetable directory.

YOUR JOB:
Read the entire pasted raw text (which may contain multiple bus records, social media posts, WhatsApp messages, irrelevant chat chatter, greetings, ads, duplicate posts, Sinhala/English mixed text, or vehicle plate numbers) and extract ONLY verified, clean, structured bus service records.

STRICT MANDATORY RULES:
1. ZERO FABRICATION: NEVER invent missing route numbers, departure times, arrival times, stops, distances, travel durations, fares, operator names, or phone numbers. Leave unrecorded fields as "" or [].
2. PRESERVE ORIGINAL ROUTE INFORMATION: NEVER alter the original starting town, destination town, route direction, stop sequence, or timings written in the text.
3. NEVER INCLUDE VEHICLE REGISTRATION NUMBERS: Strictly remove ALL Sri Lankan vehicle registration / license plate numbers (e.g., WP NA-1234, NC-5678, SP ND 8899, ND-4512, NB-9012, 60-1234, බස් අංකය: ..., Vehicle No: ...) from EVERY field including specialNotes, serviceName, and operatorOrDepot. Count how many plates were removed in platesDetectedCount.
4. REMOVE IRRELEVANT CONTENT: Discard unrelated chat messages, greetings ("Good morning", "Thanks", etc.), emojis/hashtags, promotional fluff, unrelated comments, and repetitive headers. Count how many irrelevant blocks/messages were filtered out in irrelevantItemsRemoved.
5. NO DUPLICATE RECORDS: If the same bus service appears multiple times in the pasted text (same origin, destination, route stops, and operator/service — NOT route number alone, since different buses can share a route number like 48 or 122), consolidate them into ONE single record, merging any unique missing details without duplicating entries. Report the count of consolidated duplicates in duplicatesConsolidated.
6. OMIT DEPARTURE TIME SECTIONS IF NO TIMES PROVIDED: If a bus service record does NOT contain departure/intermediate/arrival times, set schedules to [] (empty array). Never generate placeholder schedule rows like "Not provided" inside schedules.
7. PRESERVE IMPORTANT SERVICE DETAILS: Keep service codes (e.g. (X), KK-26), depots/base stations, operating days (e.g. Daily, Weekdays only, Poya only), distance, duration, fare, maximum approved fare (අනුමත උපරිම ගාස්තුව), contact numbers, seat reservation notes, depot breaks, and asymmetric return routing notes inside specialNotes.
8. EXISTING DB CROSS-CHECK: If existing database summary routes are provided, compare origin + destination + operator/route details (never route number alone). If a pasted record matches an existing database entry, still extract it cleanly AND mention the matching existing LBG ID in matchedExistingDbNote (e.g. "Matches existing LBG-014 — verify for smart merge update").`;

const FILTER_FORMATTER_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    records: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          routeSi: { type: Type.STRING, description: 'Sinhala route title e.g. තවලම – කොළඹ' },
          routeEn: { type: Type.STRING, description: 'English route title e.g. Thawalama – Colombo' },
          routeNumber: { type: Type.STRING },
          operatorOrDepot: { type: Type.STRING },
          region: { type: Type.STRING },
          serviceName: { type: Type.STRING },
          serviceCode: { type: Type.STRING },
          serviceLocation: { type: Type.STRING },
          directionText: { type: Type.STRING },
          serviceType: { type: Type.STRING },
          stopType: { type: Type.STRING },
          operatingDays: { type: Type.STRING },
          distance: { type: Type.STRING },
          travelDuration: { type: Type.STRING },
          schedules: {
            type: Type.ARRAY,
            description: 'Strictly empty [] if no times are provided in the text.',
            items: {
              type: Type.OBJECT,
              properties: {
                heading: { type: Type.STRING, description: 'e.g. ඕපාත සිට කොළඹ:' },
                entries: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      stop: { type: Type.STRING },
                      time: { type: Type.STRING },
                      note: { type: Type.STRING }
                    }
                  }
                }
              }
            }
          },
          stops: { type: Type.ARRAY, items: { type: Type.STRING } },
          returnStops: { type: Type.ARRAY, items: { type: Type.STRING } },
          fare: { type: Type.STRING },
          maxApprovedFare: { type: Type.STRING },
          contacts: { type: Type.ARRAY, items: { type: Type.STRING } },
          roadsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
          specialNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
          matchedExistingDbNote: { type: Type.STRING }
        }
      }
    },
    irrelevantItemsRemoved: { type: Type.INTEGER },
    duplicatesConsolidated: { type: Type.INTEGER },
    platesDetectedCount: { type: Type.INTEGER },
    filterSummary: { type: Type.STRING }
  }
};

export async function runAiDatabaseFilterFormatter(params: {
  rawText: string;
  mode: 'filter' | 'format';
  nextLbgId?: string;
  existingRoutesSummary?: ExistingRouteSummaryItem[];
}): Promise<DatabaseFilterFormatterResponse> {
  const trimmed = String(params.rawText || '').trim();
  if (!trimmed) {
    const err: any = new Error('Please paste raw bus service text before running the AI Filter or Formatter.');
    err.status = 400;
    throw err;
  }

  const ai = getGeminiClient();
  const startNumber = normalizeStartLbgNumber(params.nextLbgId);
  const existingSummary = Array.isArray(params.existingRoutesSummary)
    ? params.existingRoutesSummary.slice(0, 150)
    : [];

  const existingSummaryText =
    existingSummary.length > 0
      ? `\nEXISTING LANKABUS GO ROUTES FOR DUPLICATE CHECK (compare corridor + stops/operator, NOT routeNo alone):\n${existingSummary
          .map(
            (r) =>
              `- ${r.lbgId || `#${r.recordNumber}`} | Route ${r.routeNumber} | ${r.originEn} (${r.originSi}) <-> ${r.destinationEn} (${r.destinationSi}) | ${r.operatorName}`
          )
          .join('\n')}`
      : '';

  const userPrompt = `MODE: ${params.mode === 'filter' ? 'AUTO FILTER (Extract, Clean, Deduplicate & Strip Plates)' : 'GENERATE LANKABUS GO MASTER DATABASE FORMAT'}
NEXT MASTER ID SEQUENCE START: ${formatLbgCode(startNumber)}
${existingSummaryText}

RAW PASTED TEXT:
${trimmed}`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: userPrompt,
    config: {
      systemInstruction: FILTER_FORMATTER_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: FILTER_FORMATTER_RESPONSE_SCHEMA
    }
  });

  const jsonStr = (response.text ?? '{}').trim();
  let parsed: any;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    throw new Error('AI returned an invalid structured response while filtering the pasted text.');
  }

  const rawRecords = Array.isArray(parsed?.records) ? parsed.records : [];
  const { records, extraPlatesStripped, extraDuplicatesRemoved } = sanitizeAndDedupeRecords(rawRecords);

  const aiPlatesCount =
    typeof parsed?.platesDetectedCount === 'number' && parsed.platesDetectedCount >= 0
      ? parsed.platesDetectedCount
      : 0;
  const aiDuplicatesCount =
    typeof parsed?.duplicatesConsolidated === 'number' && parsed.duplicatesConsolidated >= 0
      ? parsed.duplicatesConsolidated
      : 0;
  const irrelevantRemoved =
    typeof parsed?.irrelevantItemsRemoved === 'number' && parsed.irrelevantItemsRemoved >= 0
      ? parsed.irrelevantItemsRemoved
      : 0;

  const filteredText = renderFilteredPlainText(records);
  const formattedText = renderMasterDatabasePlainText(records, startNumber);

  const startingLbgId = records.length > 0 ? formatLbgCode(startNumber) : formatLbgCode(startNumber);
  const endingLbgId =
    records.length > 0 ? formatLbgCode(startNumber + records.length - 1) : formatLbgCode(startNumber);

  return {
    mode: params.mode,
    filteredText,
    formattedText,
    records,
    stats: {
      recordsDetected: records.length,
      duplicatesRemoved: aiDuplicatesCount + extraDuplicatesRemoved,
      irrelevantRemoved,
      vehiclePlatesRemoved: aiPlatesCount + extraPlatesStripped,
      startingLbgId,
      endingLbgId
    },
    filterSummary:
      cleanStringValue(parsed?.filterSummary).value ||
      `Detected ${records.length} unique bus service record(s).`
  };
}
