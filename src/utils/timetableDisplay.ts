import { BusRouteRecord, TimetableStopEntry } from '../types/database';

export type RouteTimetable = NonNullable<BusRouteRecord['timetables']>[number];

/**
 * Known bus manufacturer / model tokens that must NEVER be displayed
 * in passenger-facing timetables, cards, or route headings.
 */
const BUS_MODEL_PATTERNS: RegExp[] = [
  /\bLanka\s+Ashok\s+Leyland\s+Luxura\b/gi,
  /\bAshok\s+Leyland\s+Luxura\b/gi,
  /\bLeyland\s+Luxura\b/gi,
  /\bLanka\s+Ashok\s+Leyland\s+Viking(?:\s+(?:H\s+Series|210|222|BSIII|Turbo|Intercooler|[\w./-]+))*/gi,
  /\bAshok\s+Leyland\s+Viking(?:\s+(?:H\s+Series|210|222|BSIII|Turbo|Intercooler|[\w./-]+))*/gi,
  /\bYutong(?:\s+(?:C12\s+Pro(?:\s*\d{4})?|C12|ZK\d+[A-Z0-9]*|[A-Z]{1,3}\d+[A-Z0-9]*))*/gi,
  /\bGolden\s+Dragon\b/gi,
  /\bZhongtong(?:\s+(?:Magnate|H12|LCK\w+|[A-Z0-9]+))*/gi,
  /\bMicro\s+Higer(?:\s+V\s+Series)?\b/gi,
  /\bHiger(?:\s+V\s+Series)?\b/gi,
  /\bBonluck(?:\s+Falcon(?:\s+LX(?:\s+JXK\d+)?)?)?\b/gi,
  /\bSunlong\b/gi,
  /\bFoton\b/gi,
  /\bKing\s*Long\b/gi
];

/**
 * Removes bus model names (Leyland Luxura, Yutong, Golden Dragon, etc.)
 * from any UI string while preserving route, service class, and operator clarity.
 */
export function stripBusModelNames(raw?: string | null): string {
  if (!raw) return '';
  let text = String(raw);

  // Strip "Bus Model: ..." or "බස් මාදිලිය: ..." clauses first
  text = text.replace(
    /(?:^|[|·•]\s*)(?:Bus\s*Model|බස්\s*මාදිලිය|Vehicle)\s*:\s*[^|•]+(?=\s*[|·•]|$)/gi,
    ''
  );
  text = text.replace(/\b(?:Bus\s*Model|බස්\s*මාදිලිය|Vehicle)\s*:\s*[^.|•]+\.?/gi, '');

  for (const pattern of BUS_MODEL_PATTERNS) {
    text = text.replace(pattern, '');
  }

  // Clean orphaned seat counts or separators inside parentheses like "( · 51 Seats)" or "( · X)" or "()"
  text = text
    .replace(/\(\s*[·/,\-–—]+\s*/g, '(')
    .replace(/\s*[·/,\-–—]+\s*\)/g, ')')
    .replace(/\(\s*\)/g, '')
    .replace(/\[\s*\]/g, '')
    // Clean orphaned separators at segment boundaries
    .replace(/\s*\|\s*(?=\||$)/g, '')
    .replace(/^\s*[|·•\-–—,:]+\s*/g, '')
    .replace(/\s*[|·•\-–—,]+\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return text;
}

/**
 * Counts how many actual departure times exist within a single timetable direction.
 * Differentiates multi-departure rosters (e.g. 21 or 24 departures from an origin)
 * from single-trip stop-by-stop timelines (1 departure + N intermediate stops).
 */
export function countDirectionDepartures(tt: RouteTimetable): number {
  if (!tt || !Array.isArray(tt.times) || tt.times.length === 0) return 0;

  const explicitDeps = tt.times.filter((t: TimetableStopEntry) => t.timeType === 'DEPARTURE').length;
  if (explicitDeps > 1) return explicitDeps;

  // Fallback for multi-departure directions where timeType wasn't tagged on every item
  const hasRotationalMarker = /(?:departures|trips|rotational|joint)/i.test(tt.direction || '');
  if (hasRotationalMarker && tt.times.length > 10) {
    return tt.times.length;
  }

  return explicitDeps;
}

/**
 * Requirement: When a direction contains more than 10 departure times (> 10),
 * do NOT display individual bus company names alongside each departure.
 */
export function shouldHideDepartureCompanies(tt: RouteTimetable): boolean {
  return countDirectionDepartures(tt) > 10;
}

/**
 * Checks whether any direction in a route has > 10 departures (used in summary/chronological views).
 */
export function hasHighFrequencyRosterDirection(route: BusRouteRecord): boolean {
  if (!route.timetables || route.timetables.length === 0) return false;
  return route.timetables.some((tt) => shouldHideDepartureCompanies(tt));
}

/**
 * Checks whether a route is a Highway / Expressway service.
 */
export function isHighwayService(route: BusRouteRecord): boolean {
  const haystack = [
    route.routeNumber,
    route.serviceTypeEn,
    route.serviceTypeSi,
    route.category,
    route.operatorName,
    route.busName,
    ...(route.roadsUsed || [])
  ]
    .filter(Boolean)
    .join(' ');
  return /\bEX[-/\s]?\d*|Expressway|Highway|අධිවේගී/i.test(haystack);
}

/**
 * Strips individual company / operator / roster tags from a timetable item's stopName
 * when the direction has > 10 departures, and always removes bus model names.
 */
export function formatTimetableStopLabel(
  stopName: string,
  hideCompanyNames: boolean
): string {
  let label = stripBusModelNames(stopName);

  // Strip noisy Dep numbering like "(Galle · Dep 1)" -> "(Galle)"
  label = label.replace(/\s*·\s*Dep\s*\d+/gi, '');

  if (hideCompanyNames) {
    // Remove individual operator/company attributions in parentheses alongside departures
    label = label.replace(
      /\s*\(\s*(?:SLTB(?:\s+\w+)?|CTB(?:\s+\w+)?|NTC(?:\s+\w+)?|Private(?:\s+\w+)?|Lanka\s+Ashok[^)]*|Super\s+Line|Ruwan[^)]*|Wijesooriya[^)]*|Gunasekara[^)]*|NCG[^)]*|N\.C\.G\.[^)]*|Ruhunusiri[^)]*|Suncity[^)]*|D\.S\.?[^)]*|Chandra[^)]*|Kaveesh[^)]*|Green\s+Leaf[^)]*|Prince[^)]*|Navindu[^)]*|Manju[^)]*|Southlanka[^)]*|Ranyana[^)]*|Dilanka[^)]*|AKR[^)]*|Venkadeshwara[^)]*)\s*\)/gi,
      ''
    );
    // Clean dangling separators
    label = label
      .replace(/^\s*[·|\-–—]+\s*/g, '')
      .replace(/\s*[·|\-–—]+\s*$/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  return label;
}

/**
 * Formats a clean, model-free bus/route title for passenger cards & modals.
 */
export function formatCleanBusTitle(route: BusRouteRecord, language: 'si' | 'en'): string {
  if (hasHighFrequencyRosterDirection(route)) {
    const cleanBus = stripBusModelNames(route.busName);
    if (cleanBus && /Shared\s+Route\s+Timetable\s+Group/i.test(cleanBus)) {
      return cleanBus
        .replace(/\(CTB\s*&\s*Private\)/gi, '')
        .replace(/\(SLTB\s*&\s*NTC\)/gi, '')
        .trim();
    }
    return language === 'si'
      ? `${route.originSi} – ${route.destinationSi} (${isHighwayService(route) ? 'අධිවේගී ඒකාබද්ධ කාලසටහන' : 'ඒකාබද්ධ කාලසටහන'})`
      : `${route.originEn} – ${route.destinationEn} (${isHighwayService(route) ? 'Highway Joint Roster' : 'Joint Roster Timetable'})`;
  }

  const candidate = stripBusModelNames(route.busName || route.operatorName);
  if (candidate) return candidate;
  const fallbackOp = stripBusModelNames(route.operatorName);
  if (fallbackOp) return fallbackOp;
  return language === 'si'
    ? `මාර්ග අංක ${route.routeNumber}`
    : `Route ${route.routeNumber} Service`;
}

/**
 * Formats clean subtitle operator text without model names or single-company misattribution on >10 departure rosters.
 */
export function formatCleanOperatorLabel(route: BusRouteRecord, language: 'si' | 'en'): string {
  if (hasHighFrequencyRosterDirection(route)) {
    return language === 'si'
      ? 'ඒකාබද්ධ බස් මාරු කාලසටහන (Roster Rotation)'
      : 'Multi-Operator Roster Rotation';
  }
  return stripBusModelNames(route.depotName || route.operatorName);
}

/**
 * Formats a clean direction title without noisy "(24 Joint SLTB & NTC Departures)" company overload if needed,
 * preserving the directional origin -> destination and clean departure count.
 */
export function formatCleanDirectionTitle(tt: RouteTimetable): string {
  const cleanDir = stripBusModelNames(tt.direction);
  if (shouldHideDepartureCompanies(tt)) {
    return cleanDir
      .replace(/\(\s*\d+\s+(?:Joint\s+)?(?:SLTB\s*&\s*NTC\s+)?(?:Rotational\s+)?Departures?\s*\)/i, '')
      .replace(/\(\s*\d+\s+Joint\s+Trips?\s*\)/i, '')
      .trim();
  }
  return cleanDir;
}
