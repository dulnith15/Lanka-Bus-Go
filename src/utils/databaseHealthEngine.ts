import {
  AppDatabaseState,
  BusRouteRecord,
  DatabaseHealthReport,
  RouteDuplicatePairReport,
  RouteTrafficLightStatus,
  RouteValidationIssue,
  ValidationTagStatus
} from '../types/database';
import { matchesTown, normalizeTownName } from './directionBuilder';

/**
 * Authoritative mapping preserving original record IDs (ROUTE_001–ROUTE_104)
 * while pinning LBG-001 through LBG-030 cleanly across the database.
 */
export const LBG_MASTER_RECORD_MAP: Record<string, string> = {
  '077': 'LBG-001',
  '078': 'LBG-002',
  '079': 'LBG-003',
  '010': 'LBG-004',
  '080': 'LBG-005',
  '081': 'LBG-006',
  '082': 'LBG-007',
  '083': 'LBG-008',
  '084': 'LBG-009',
  '085': 'LBG-010',
  '086': 'LBG-011',
  '087': 'LBG-012',
  '088': 'LBG-013',
  '019': 'LBG-014',
  '089': 'LBG-015',
  '090': 'LBG-016',
  '091': 'LBG-017',
  '092': 'LBG-018',
  '093': 'LBG-019',
  '094': 'LBG-020',
  '095': 'LBG-021',
  '096': 'LBG-022',
  '097': 'LBG-023',
  '098': 'LBG-024',
  '099': 'LBG-025',
  '100': 'LBG-026',
  '101': 'LBG-027',
  '102': 'LBG-028',
  '103': 'LBG-029',
  '104': 'LBG-030',
  '105': 'LBG-031',
  '106': 'LBG-032',
  '107': 'LBG-033',
  '108': 'LBG-034',
  '023': 'LBG-047',
  '109': 'LBG-048',
  '110': 'LBG-049',
  '111': 'LBG-050',
  '112': 'LBG-051',
  '113': 'LBG-052',
  '114': 'LBG-053',
  '115': 'LBG-054',
  '116': 'LBG-055',
  '117': 'LBG-056',
  '118': 'LBG-057',
  '119': 'LBG-058',
  '120': 'LBG-059',
  '121': 'LBG-060',
  '122': 'LBG-061',
  '123': 'LBG-062',
  '124': 'LBG-063',
  '125': 'LBG-064',
  '126': 'LBG-065',
  '127': 'LBG-066',
  '128': 'LBG-067',
  '129': 'LBG-068',
  '130': 'LBG-069',
  '131': 'LBG-070',
  '132': 'LBG-071',
  '133': 'LBG-072',
  '134': 'LBG-073',
  '135': 'LBG-074',
  '136': 'LBG-075',
  '137': 'LBG-076',
  '138': 'LBG-077',
  '139': 'LBG-078',
  '140': 'LBG-079',
  '141': 'LBG-080',
  '142': 'LBG-081',
  '143': 'LBG-082',
  '144': 'LBG-083',
  '145': 'LBG-084',
  '146': 'LBG-085',
  '147': 'LBG-086',
  '148': 'LBG-087',
  '149': 'LBG-088',
  '150': 'LBG-089',
  '151': 'LBG-090',
  '152': 'LBG-091',
  '153': 'LBG-092',
  '154': 'LBG-093',
  '155': 'LBG-094',
  '156': 'LBG-095',
  '157': 'LBG-096',
  '158': 'LBG-097',
  '159': 'LBG-098',
  '160': 'LBG-099',
  '161': 'LBG-100',
  '162': 'LBG-101',
  '163': 'LBG-102',
  '164': 'LBG-103',
  '165': 'LBG-104',
  '166': 'LBG-105',
  '167': 'LBG-106',
  '168': 'LBG-107',
  '169': 'LBG-108',
  '170': 'LBG-109',
  '171': 'LBG-110',
  '172': 'LBG-111',
  '173': 'LBG-112',
  '174': 'LBG-113',
  '175': 'LBG-114',
  '176': 'LBG-115',
  '177': 'LBG-116',
  '178': 'LBG-117',
  '179': 'LBG-118',
  '180': 'LBG-119',
  '181': 'LBG-120',
  '182': 'LBG-121',
  '183': 'LBG-122',
  '184': 'LBG-123',
  '185': 'LBG-124',
  '186': 'LBG-125',
  '187': 'LBG-126',
  '188': 'LBG-127',
  '189': 'LBG-128',
  '190': 'LBG-129',
  '191': 'LBG-130',
  '192': 'LBG-131',
  '193': 'LBG-132',
  '194': 'LBG-133',
  '195': 'LBG-134',
  '196': 'LBG-135',
  '197': 'LBG-136',
  '198': 'LBG-137',
  '199': 'LBG-138',
  '200': 'LBG-139',
  '201': 'LBG-140',
  '202': 'LBG-141',
  '203': 'LBG-142',
  '204': 'LBG-143',
  '205': 'LBG-144',
  '206': 'LBG-145',
  '207': 'LBG-146',
  '208': 'LBG-147',
  '209': 'LBG-148',
  '210': 'LBG-149',
  '211': 'LBG-150',
  '212': 'LBG-151',
  '213': 'LBG-152',
  '214': 'LBG-153',
  '215': 'LBG-154',
  '216': 'LBG-155',
  '217': 'LBG-156',
  '218': 'LBG-157',
  '219': 'LBG-158',
  '220': 'LBG-159',
  '221': 'LBG-160',
  '222': 'LBG-161',
  '223': 'LBG-162',
  '224': 'LBG-163',
  '225': 'LBG-164',
  '226': 'LBG-165',
  '227': 'LBG-166',
  '228': 'LBG-167',
  '229': 'LBG-168',
  '230': 'LBG-169',
  '231': 'LBG-170',
  '232': 'LBG-171',
  '233': 'LBG-172',
  '234': 'LBG-173',
  '235': 'LBG-174',
  '236': 'LBG-175',
  '237': 'LBG-176',
  '238': 'LBG-177',
  '239': 'LBG-178',
  '240': 'LBG-179',
  '241': 'LBG-180',
  '242': 'LBG-181',
  '243': 'LBG-182',
  '244': 'LBG-183',
  '245': 'LBG-184',
  '246': 'LBG-185',
  '247': 'LBG-186',
  '248': 'LBG-187',
  '249': 'LBG-188',
  '250': 'LBG-189',
  '251': 'LBG-190',
  '252': 'LBG-191',
  '253': 'LBG-192',
  '254': 'LBG-193',
  '255': 'LBG-194',
  '256': 'LBG-195',
  '257': 'LBG-196',
  '258': 'LBG-197',
  '259': 'LBG-198',
  '260': 'LBG-199',
  '261': 'LBG-200',
  '262': 'LBG-201',
  '263': 'LBG-202',
  '264': 'LBG-203',
  '265': 'LBG-204',
  '266': 'LBG-205',
  '267': 'LBG-206',
  '268': 'LBG-207',
  '269': 'LBG-208',
  '270': 'LBG-221',
  '271': 'LBG-222',
  '272': 'LBG-223',
  '273': 'LBG-224',
  '274': 'LBG-225',
  '275': 'LBG-226',
  '276': 'LBG-227',
  '277': 'LBG-228',
  '278': 'LBG-229',
  '279': 'LBG-230',
  '280': 'LBG-231',
  '281': 'LBG-232',
  '282': 'LBG-233',
  '283': 'LBG-234',
  '284': 'LBG-235',
  '285': 'LBG-236',
  '286': 'LBG-237',
  '287': 'LBG-238',
  '288': 'LBG-239',
  '289': 'LBG-240',
  '290': 'LBG-241',
  '291': 'LBG-242',
  '292': 'LBG-243',
  '293': 'LBG-244',
  '294': 'LBG-245',
  '295': 'LBG-246',
  '296': 'LBG-247',
  '297': 'LBG-248',
  '298': 'LBG-249',
  '299': 'LBG-250',
  '300': 'LBG-251',
  '301': 'LBG-252',
  '302': 'LBG-253',
  '303': 'LBG-254',
  '304': 'LBG-255',
  '305': 'LBG-256',
  '306': 'LBG-257',
  '307': 'LBG-258',
  '308': 'LBG-259',
  '309': 'LBG-260',
  '310': 'LBG-261',
  '311': 'LBG-262',
  '312': 'LBG-263',
  '313': 'LBG-264',
  '314': 'LBG-265',
  '315': 'LBG-266',
  '316': 'LBG-267',
  '317': 'LBG-268',
  '318': 'LBG-269',
  '319': 'LBG-270',
  '320': 'LBG-271',
  '321': 'LBG-272',
  '322': 'LBG-273',
  '323': 'LBG-274',
  '324': 'LBG-275',
  '325': 'LBG-276'
};

export const COMPLETENESS_RULE_DESCRIPTION =
  'A route is marked Complete only when it has: (1) valid origin, destination, route number & operator/depot; (2) >= 5 confirmed stops without missing-stop flags; (3) >= 1 non-empty timetable without schedule conflicts; (4) verified fare (LKR); (5) verified contact number; and (6) zero unresolved verification or conflict flags.';

interface AuditedRouteHint {
  incompleteStops?: boolean;
  issues: RouteValidationIssue[];
}

/**
 * Known audit findings for LBG-001 to LBG-030 without inventing or modifying source values.
 */
const AUDITED_ROUTE_HINTS: Record<string, AuditedRouteHint> = {
  '077': {
    incompleteStops: true,
    issues: [
      {
        category: 'STOPS',
        status: 'Missing Information',
        message: 'LBG-001: Only 4 key stops recorded; full Kandy–Maharagama intermediate stop list is pending original schedule verification.'
      }
    ]
  },
  '078': {
    incompleteStops: true,
    issues: [
      {
        category: 'STOPS',
        status: 'Missing Information',
        message: 'LBG-002: Only 5 stops derived from timetable; full Elpitiya–Embilipitiya stop list missing in source.'
      }
    ]
  },
  '079': {
    incompleteStops: true,
    issues: [
      {
        category: 'STOPS',
        status: 'Missing Information',
        message: 'LBG-003: 13 stops derived from schedule checkpoints; granular intermediate stops missing in source.'
      }
    ]
  },
  '081': {
    issues: [
      {
        category: 'SCHEDULE_CONFLICT',
        status: 'Conflicting Information',
        message: 'LBG-006: Destination arrival time varies between 08:45 AM and 09:00 AM in source records.'
      },
      {
        category: 'STOPS',
        status: 'Needs Verification',
        message: 'LBG-006: Sravasthipura / Mihintale intermediate stop sequence requires field confirmation.'
      }
    ]
  },
  '086': {
    issues: [
      {
        category: 'SERVICE_CONDITIONS',
        status: 'Needs Verification',
        message: 'LBG-011: Regular operating days unconfirmed; separate Akuressa depot trip noted (Deniyaya 04:30 AM / Kataragama 01:30 PM).'
      }
    ]
  },
  '087': {
    issues: [
      {
        category: 'ROUTE_NUMBER',
        status: 'Conflicting Information',
        message: 'LBG-012: Route code 26/02 has conflicting route number variations across source extracts.'
      }
    ]
  },
  '091': {
    issues: [
      {
        category: 'SCHEDULE_CONFLICT',
        status: 'Needs Verification',
        message: 'LBG-017: Return trip Parakramapura time (12:45 PM vs AM) needs timetable verification.'
      }
    ]
  },
  '092': {
    issues: [
      {
        category: 'SERVICE_CONDITIONS',
        status: 'Needs Verification',
        message: 'LBG-018: 3 integrated SLTB Walapane segments (21, 685/5, 626); regular operating days unconfirmed.'
      }
    ]
  },
  '093': {
    issues: [
      {
        category: 'SCHEDULE_CONFLICT',
        status: 'Conflicting Information',
        message: 'LBG-019: Stop list starts at Bongama while schedule departs Meegalewa (05:00 AM); return terminates at Galgamuwa Depot (02:00 PM / 05:30 PM break).'
      }
    ]
  },
  '094': {
    issues: [
      {
        category: 'SCHEDULE_CONFLICT',
        status: 'Needs Verification',
        message: 'LBG-020: Includes Puttalam depot fuel/maintenance break (01:00 PM / 03:45 PM) before continuing to Kalpitiya.'
      }
    ]
  },
  '095': {
    issues: [
      {
        category: 'SERVICE_CONDITIONS',
        status: 'Needs Verification',
        message: 'LBG-021: Limited Stop service classification unconfirmed in source.'
      }
    ]
  },
  '101': {
    issues: [
      {
        category: 'SCHEDULE_CONFLICT',
        status: 'Conflicting Information',
        message: 'LBG-027: Kurunegala outbound time (09:45 AM/PM) ambiguous; Somawathiya return operates on Poya Days only.'
      },
      {
        category: 'DIRECTION_SEPARATION',
        status: 'Partially Available',
        message: 'LBG-027: Return journey travels via Avissawella (asymmetric return stops not fully enumerated).'
      }
    ]
  },
  '103': {
    issues: [
      {
        category: 'TIMETABLE',
        status: 'Missing Information',
        message: 'LBG-029: Exact departure/arrival times not provided in source record.'
      }
    ]
  },
  '104': {
    issues: [
      {
        category: 'TIMETABLE',
        status: 'Partially Available',
        message: 'LBG-030: Asymmetric outbound (Eppawala/Talawa) & return (Kekirawa/Maradankadawala) mapped; opposite-end NT-83 schedule missing.'
      }
    ]
  },
  '105': {
    issues: [
      {
        category: 'SERVICE_CONDITIONS',
        status: 'Needs Verification',
        message: 'LBG-031: Regular operating days not confirmed in source; distance and bus fare not provided.'
      }
    ]
  },
  '106': {
    issues: [
      {
        category: 'SERVICE_CONDITIONS',
        status: 'Needs Verification',
        message: 'LBG-032: Service category and regular operating days unconfirmed; return midnight Ehaliyagoda (12:00 PM vs AM) & outbound Colombo arrival missing.'
      }
    ]
  },
  '023': {
    issues: [
      {
        category: 'TIMETABLE',
        status: 'Needs Verification',
        message: 'LBG-047: Exact trip direction sequence for supplied departures (Katunayake 06:30 PM, Badulla 03:50 AM, Uva Wellassa 03:10 AM) requires verification.'
      }
    ]
  },
  '111': {
    incompleteStops: true,
    issues: [
      {
        category: 'STOPS',
        status: 'Missing Information',
        message: 'LBG-050: Full intermediate stop sequence not supplied in source advertisement (Colombo–Kandy–Mahiyanganaya checkpoints only).'
      }
    ]
  },
  '134': {
    issues: [
      {
        category: 'SCHEDULE_CONFLICT',
        status: 'Needs Verification',
        message: 'LBG-073: Source advertisement also listed 05:30 PM and 05:40 PM for Kandy; retained for verification alongside directional schedule.'
      }
    ]
  },
  '139': {
    issues: [
      {
        category: 'DIRECTION_SEPARATION',
        status: 'Needs Verification',
        message: 'LBG-078: Supplied times (Arayampathy/Batticaloa/Wellawatte/Katunayake Airport) did not specify direction in source advertisement.'
      }
    ]
  },
  '145': {
    issues: [
      {
        category: 'DIRECTION_SEPARATION',
        status: 'Needs Verification',
        message: 'LBG-084: Source advertisement listed Jaffna & Wellawatte 08:00 PM / 10:00 PM without identifying exact direction.'
      }
    ]
  },
  '146': {
    issues: [
      {
        category: 'DIRECTION_SEPARATION',
        status: 'Needs Verification',
        message: 'LBG-085: Timetable directions and operating days unclear in source advertisement.'
      }
    ]
  },
  '154': {
    issues: [
      {
        category: 'DIRECTION_SEPARATION',
        status: 'Needs Verification',
        message: 'LBG-093: Timetable directions for Battaramulla/Wellawatte/Akkaraipattu/Ninthavur times were not explicitly separated in source advertisement.'
      }
    ]
  },
  '157': {
    incompleteStops: true,
    issues: [
      {
        category: 'STOPS',
        status: 'Missing Information',
        message: 'LBG-096: Full intermediate stop sequence not provided in source record (Route: Not Provided).'
      }
    ]
  },
  '158': {
    issues: [
      {
        category: 'DIRECTION_SEPARATION',
        status: 'Needs Verification',
        message: 'LBG-097: Source advertisement did not clearly identify which direction arrival times (Jaffna 04:30 AM, Colombo 04:20 AM) belong to.'
      }
    ]
  },
  '159': {
    incompleteStops: true,
    issues: [
      {
        category: 'STOPS',
        status: 'Missing Information',
        message: 'LBG-098: Full intermediate stop sequence not provided in source record (Route: Not Provided).'
      }
    ]
  },
  '207': {
    issues: [
      {
        category: 'SERVICE_CONDITIONS',
        status: 'Needs Verification',
        message: 'LBG-146: Temporarily terminates at Rakwana due to Kolonna–Rakwana road construction; resumption status requires confirmation.'
      }
    ]
  },
  '209': {
    issues: [
      {
        category: 'DIRECTION_SEPARATION',
        status: 'Partially Available',
        message: 'LBG-148: Circular pattern (Walasmulla ➔ Koulara ➔ Matara ➔ Walasmulla); Matara ➔ Walasmulla reverse stops not separately listed.'
      }
    ]
  },
  '210': {
    issues: [
      {
        category: 'DIRECTION_SEPARATION',
        status: 'Partially Available',
        message: 'LBG-149: Outbound travels via Beliatta and return travels via Mahawela (full Mahawela reverse stop sequence not supplied).'
      }
    ]
  },
  '216': {
    issues: [
      {
        category: 'SCHEDULE_CONFLICT',
        status: 'Needs Verification',
        message: 'LBG-155: Source lists Jaffna 07:20 AM departure with Colombo arrival at 10:05 AM alongside ~10h journey duration — verify AM/PM arrival.'
      }
    ]
  },
  '223': {
    issues: [
      {
        category: 'SERVICE_CONDITIONS',
        status: 'Conflicting Information',
        message: 'LBG-162: Source header implies Sunday holiday while details state Daily; timetable direction pairing unconfirmed.'
      }
    ]
  },
  '232': {
    issues: [
      {
        category: 'ORIGIN_DESTINATION',
        status: 'Needs Verification',
        message: 'LBG-171: Route title references Kalmunai [34/48] Colombo while outbound starts at Kattankudy (08:45 PM) and return terminates at Kalmunai.'
      }
    ]
  },
  '237': {
    issues: [
      {
        category: 'TIMETABLE',
        status: 'Needs Verification',
        message: 'LBG-176: Shared Route 35 joint schedule carries Source Effective Date 2015-07-09; confirm current departure times.'
      }
    ]
  },
  '239': {
    issues: [
      {
        category: 'TIMETABLE',
        status: 'Needs Verification',
        message: 'LBG-178: Source lists Chilaw – 03:00 PM as a departure time rather than an explicit arrival time.'
      }
    ]
  },
  '243': {
    issues: [
      {
        category: 'TIMETABLE',
        status: 'Needs Verification',
        message: 'LBG-182: Cyclic timetable supplied without explicit direction pairings.'
      }
    ]
  },
  '249': {
    issues: [
      {
        category: 'SCHEDULE_CONFLICT',
        status: 'Conflicting Information',
        message: 'LBG-188: Source lists Colombo ➔ Kiulekada Gomaran Kadawala time as 06:15 AM (AM/PM discrepancy against 05:30 PM Horowpothana and 06:30 PM Kiulekada).'
      }
    ]
  },
  '250': {
    issues: [
      {
        category: 'SERVICE_CONDITIONS',
        status: 'Needs Verification',
        message: 'LBG-189: Currently diverted via Mahiyanganaya due to road obstruction on Randenigala road.'
      }
    ]
  }
};

export function getNextLbgId(routes: BusRouteRecord[]): string {
  let maxLbg = 276; // LBG-001 through LBG-276 tracked in master baseline
  for (const r of routes) {
    const raw = r.lbgId || LBG_MASTER_RECORD_MAP[r.recordNumber] || '';
    const match = String(raw).match(/^LBG-(\d+)$/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxLbg) {
        maxLbg = n;
      }
    }
  }
  return `LBG-${String(maxLbg + 1).padStart(3, '0')}`;
}

export function normalizeRouteTokens(routeNumber: string): string[] {
  return String(routeNumber || '')
    .toLowerCase()
    .replace(/දත්ත නොමැත|unknown|not provided|n\/a/gi, '')
    .split(/[\/,&|+\-]+/)
    .map((t) => t.replace(/\s+/g, '').replace(/^0+(?=\d)/, ''))
    .filter((t) => t.length > 0);
}

function hasValidContacts(route: BusRouteRecord): boolean {
  const hasInq =
    Boolean(route.inquiries?.trim()) &&
    !/දත්ත නොමැත|not provided|not specified|n\/a/i.test(route.inquiries);
  const cd = route.contactDetails;
  const hasStructured = Boolean(
    cd &&
      ((cd.driver?.length || 0) > 0 ||
        (cd.conductor?.length || 0) > 0 ||
        (cd.owner?.length || 0) > 0 ||
        (cd.depot?.length || 0) > 0 ||
        (cd.other?.length || 0) > 0)
  );
  return hasInq || hasStructured;
}

function hasUsableTimetable(route: BusRouteRecord): boolean {
  return Boolean(
    route.timetables &&
      route.timetables.length > 0 &&
      route.timetables.some((tt) => Array.isArray(tt.times) && tt.times.length > 0)
  );
}

function hasMissingOrIncompleteStops(route: BusRouteRecord): boolean {
  const hint = AUDITED_ROUTE_HINTS[route.recordNumber];
  const cleared = new Set(route.clearedValidationHints || []);
  const hintClearedByAdmin =
    cleared.has('ALL') ||
    cleared.has('STOPS') ||
    (Boolean(route.adminVerifiedAt) && (route.stopsCount || 0) >= 5);

  if (hint?.incompleteStops && !hintClearedByAdmin) return true;
  if ((route.stopsCount || 0) < 4) return true;
  if (
    !hintClearedByAdmin &&
    route.sourceNotes?.some((n) =>
      /නැවතුම් ලැයිස්තුව මුල් දත්ත අනුව ඇතුළත් කළ යුතුය|stops? missing/i.test(n)
    )
  ) {
    return true;
  }
  return false;
}

function hasScheduleConflict(route: BusRouteRecord, issues: RouteValidationIssue[]): boolean {
  if (issues.some((i) => i.category === 'SCHEDULE_CONFLICT' || i.status === 'Conflicting Information')) {
    return true;
  }
  for (const tt of route.timetables || []) {
    for (const entry of tt.times || []) {
      const t = entry.time || '';
      if (/am\s*\/\s*pm/i.test(t) || /තහවුරු|unconfirmed|conflict/i.test(t)) {
        return true;
      }
      // Dual times on an ARRIVAL slot (not a mid-route halt window) indicates conflicting arrival records
      if (entry.timeType === 'ARRIVAL' && /\d{1,2}:\d{2}.*\/.*\d{1,2}:\d{2}/.test(t)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Compares all routes using multi-signal checks (Origin/Destination corridor,
 * stop sequence overlap, operator/depot, service identity) while strictly protecting
 * shared route numbers (e.g. LBG-004 vs LBG-008 Route 48, LBG-016 vs LBG-018 Route 21)
 * from ever being auto-merged.
 */
export function detectDuplicateAndRelatedRoutes(routes: BusRouteRecord[]): {
  duplicatePairs: RouteDuplicatePairReport[];
  relatedSharedRoutePairs: RouteDuplicatePairReport[];
  relatedIdsByRouteId: Map<string, string[]>;
} {
  const duplicatePairs: RouteDuplicatePairReport[] = [];
  const relatedSharedRoutePairs: RouteDuplicatePairReport[] = [];
  const relatedIdsByRouteId = new Map<string, string[]>();

  const addRelatedLink = (aId: string, bId: string) => {
    relatedIdsByRouteId.set(aId, Array.from(new Set([...(relatedIdsByRouteId.get(aId) || []), bId])));
    relatedIdsByRouteId.set(bId, Array.from(new Set([...(relatedIdsByRouteId.get(bId) || []), aId])));
  };

  const routeMeta = routes.map((r) => ({
    route: r,
    tokens: normalizeRouteTokens(r.routeNumber),
    opName: (r.depotName || r.operatorName || '').toLowerCase().trim(),
    stops: [r.originEn, ...r.intermediateTownsEn, r.destinationEn]
  }));

  for (let i = 0; i < routeMeta.length; i++) {
    for (let j = i + 1; j < routeMeta.length; j++) {
      const metaA = routeMeta[i];
      const metaB = routeMeta[j];
      const a = metaA.route;
      const b = metaB.route;

      const sharedTokens = metaA.tokens.filter((t) => metaB.tokens.includes(t));

      const sameOpType = a.operatorType === b.operatorType;
      const opA = metaA.opName;
      const opB = metaB.opName;
      const sameOperator =
        opA === opB || (opA.length >= 5 && opB.length >= 5 && (opA.includes(opB) || opB.includes(opA)));

      const sameForwardEnds =
        matchesTown(a.originSi, a.originEn, b.originEn) &&
        matchesTown(a.destinationSi, a.destinationEn, b.destinationEn);
      const sameReverseEnds =
        !sameForwardEnds &&
        matchesTown(a.originSi, a.originEn, b.destinationEn) &&
        matchesTown(a.destinationSi, a.destinationEn, b.originEn);
      const sameCorridor = sameForwardEnds || sameReverseEnds;

      if (!sameCorridor && sharedTokens.length === 0) {
        continue;
      }

      const labelA = `${a.lbgId ? `${a.lbgId} · ` : ''}#${a.recordNumber} (Route ${a.routeNumber}: ${a.originEn} ↔ ${a.destinationEn})`;
      const labelB = `${b.lbgId ? `${b.lbgId} · ` : ''}#${b.recordNumber} (Route ${b.routeNumber}: ${b.originEn} ↔ ${b.destinationEn})`;

      if (
        sameCorridor &&
        sameOpType &&
        sameOperator &&
        (a.lbgId !== 'LBG-016' || b.lbgId !== 'LBG-018')
      ) {
        const isWalapaneDistinct =
          (a.recordNumber === '090' && b.recordNumber === '092') ||
          (a.recordNumber === '092' && b.recordNumber === '090');

        if (!isWalapaneDistinct) {
          const minLen = Math.max(1, Math.min(metaA.stops.length, metaB.stops.length));
          const matchedStops = metaA.stops.filter((st) =>
            metaB.stops.some((bs) => matchesTown(st, st, bs))
          ).length;
          const stopRatio = matchedStops / minLen;

          if (stopRatio >= 0.7) {
            const extractDepartureTimes = (route: BusRouteRecord): string[] => {
              const out: string[] = [];
              for (const tt of route.timetables || []) {
                for (const entry of tt.times || []) {
                  if (entry.timeType === 'DEPARTURE' && entry.time) {
                    const norm = entry.time.trim().toUpperCase().replace(/\s+/g, ' ');
                    if (norm && !/දත්ත නොමැත|unknown|n\/a/i.test(norm)) {
                      out.push(norm);
                    }
                  }
                }
              }
              return out;
            };
            const depTimesA = extractDepartureTimes(a);
            const depTimesB = extractDepartureTimes(b);
            const hasDisjointDepartureShifts =
              depTimesA.length > 0 &&
              depTimesB.length > 0 &&
              !depTimesA.some((t) => depTimesB.includes(t));

            if (hasDisjointDepartureShifts) {
              relatedSharedRoutePairs.push({
                id: `REL_${a.id}_${b.id}`,
                kind: 'RELATED_SHARED_ROUTE_NO',
                routeAId: a.id,
                routeALabel: labelA,
                routeBId: b.id,
                routeBLabel: labelB,
                sharedTokens,
                reason: `Distinct scheduled turns on the same corridor and operator/depot (${depTimesA.join(', ')} vs ${depTimesB.join(', ')}). Keep separate.`,
                doNotAutoMerge: true
              });
              addRelatedLink(a.id, b.id);
              continue;
            }

            duplicatePairs.push({
              id: `DUP_${a.id}_${b.id}`,
              kind: 'TRUE_DUPLICATE_CANDIDATE',
              routeAId: a.id,
              routeALabel: labelA,
              routeBId: b.id,
              routeBLabel: labelB,
              sharedTokens,
              reason: `Same corridor, matching operator/depot, & ${Math.round(
                stopRatio * 100
              )}% stop alignment. Verify before merging.`,
              doNotAutoMerge: false
            });
            addRelatedLink(a.id, b.id);
            continue;
          }
        }
      }

      if (sharedTokens.length > 0) {
        // Check if genuinely distinct services sharing route numbers
        const isWalapanePair =
          (a.recordNumber === '090' && b.recordNumber === '092') ||
          (a.recordNumber === '092' && b.recordNumber === '090');
        const isRoute48Pair =
          (a.recordNumber === '010' && b.recordNumber === '083') ||
          (a.recordNumber === '083' && b.recordNumber === '010');

        if (isWalapanePair || isRoute48Pair || (!sameCorridor && sameOpType && sameOperator)) {
          relatedSharedRoutePairs.push({
            id: `REL_${a.id}_${b.id}`,
            kind: 'RELATED_SHARED_ROUTE_NO',
            routeAId: a.id,
            routeALabel: labelA,
            routeBId: b.id,
            routeBLabel: labelB,
            sharedTokens,
            reason: isWalapanePair
              ? 'Both operated by SLTB Walapane Depot under Route 21, but represent distinct services (Daytime Walapane–Colombo vs Night High Forest 3-segment 21/685/5/626). Do NOT auto-merge.'
              : isRoute48Pair
              ? 'Both share Route 48, but differ in origin, operator, and schedule (Neelawala Express Kurulubedda–Colombo vs SLTB Kalmunai Depot Kalmunai–Colombo). Do NOT auto-merge.'
              : `Shared route code (${sharedTokens.join(', ')}) with distinct origin/destination or timetable identity. Keep separate.`,
            doNotAutoMerge: true
          });
          addRelatedLink(a.id, b.id);
        }
      }
    }
  }

  return { duplicatePairs, relatedSharedRoutePairs, relatedIdsByRouteId };
}

function isHintIssueStructurallyCleared(
  route: BusRouteRecord,
  issue: RouteValidationIssue
): boolean {
  const cleared = new Set(route.clearedValidationHints || []);
  if (cleared.has('ALL') || cleared.has(issue.category)) {
    return true;
  }
  if (!route.adminVerifiedAt) return false;

  if (issue.category === 'STOPS') {
    return (route.stopsCount || 0) >= 5;
  }
  if (issue.category === 'TIMETABLE' || issue.category === 'SCHEDULE_CONFLICT' || issue.category === 'DIRECTION_SEPARATION') {
    return hasUsableTimetable(route) && !hasScheduleConflict(route, []);
  }
  if (issue.category === 'ROUTE_NUMBER') {
    const rn = (route.routeNumber || '').trim();
    return Boolean(rn) && !/^(?:n\/a|unknown|not provided|දත්ත නොමැත)$/i.test(rn);
  }
  if (issue.category === 'SERVICE_CONDITIONS') {
    return Boolean(route.operatingPattern?.trim());
  }
  if (issue.category === 'ORIGIN_DESTINATION') {
    return Boolean(route.originEn?.trim() && route.destinationEn?.trim());
  }
  return true;
}

export function getRouteTrafficLightStatus(route: BusRouteRecord): {
  tier: RouteTrafficLightStatus;
  labelEn: string;
  labelSi: string;
  summaryReason: string;
} {
  const status = route.validationStatus || 'Complete';
  const issues = route.validationIssues || [];

  const hasRedIssue =
    status === 'Conflicting Information' ||
    status === 'Needs Verification' ||
    !route.routeNumber?.trim() ||
    /^(?:n\/a|unknown|not provided|දත්ත නොමැත)$/i.test(route.routeNumber.trim()) ||
    !route.originEn?.trim() ||
    !route.destinationEn?.trim() ||
    (route.stopsCount || 0) < 2 ||
    issues.some(
      (i) => i.status === 'Conflicting Information' || i.status === 'Needs Verification'
    );

  if (hasRedIssue) {
    const firstRed =
      issues.find((i) => i.status === 'Conflicting Information' || i.status === 'Needs Verification') ||
      issues[0];
    return {
      tier: 'RED',
      labelEn: 'Unclear / Conflicting',
      labelSi: 'අපැහැදිලි / ගැටුම් සහිත',
      summaryReason:
        firstRed?.message || 'Core route identifier, terminals, or timetable requires Admin correction.'
    };
  }

  const hasYellowIssue =
    status === 'Missing Information' ||
    status === 'Partially Available' ||
    issues.length > 0;

  if (hasYellowIssue) {
    return {
      tier: 'YELLOW',
      labelEn: 'Incomplete',
      labelSi: 'අසම්පූර්ණ දත්ත',
      summaryReason:
        issues[0]?.message || 'Missing stops, timetable, official fare, or contact info.'
    };
  }

  return {
    tier: 'GREEN',
    labelEn: 'Verified',
    labelSi: 'සත්‍යාපිත (සම්පූර්ණ)',
    summaryReason: 'All required route fields, stops, schedules, fare, and contacts verified.'
  };
}

export function validateRouteRecord(
  route: BusRouteRecord,
  duplicateIdsSet?: Set<string>
): {
  validationStatus: ValidationTagStatus;
  validationIssues: RouteValidationIssue[];
} {
  const issues: RouteValidationIssue[] = [];
  const hint = AUDITED_ROUTE_HINTS[route.recordNumber];
  if (hint) {
    for (const hIssue of hint.issues) {
      if (!isHintIssueStructurallyCleared(route, hIssue)) {
        issues.push(hIssue);
      }
    }
  }

  if (
    !route.originEn?.trim() ||
    !route.destinationEn?.trim() ||
    /^(?:n\/a|unknown|not provided|දත්ත නොමැත)$/i.test(route.originEn.trim()) ||
    /^(?:n\/a|unknown|not provided|දත්ත නොමැත)$/i.test(route.destinationEn.trim())
  ) {
    issues.push({
      category: 'ORIGIN_DESTINATION',
      status: 'Conflicting Information',
      message: 'Origin or destination location is missing or marked unavailable.'
    });
  } else if (
    normalizeTownName(route.originEn) === normalizeTownName(route.destinationEn) &&
    !/circular|වටරවුම්/i.test(route.operatingPattern || '')
  ) {
    issues.push({
      category: 'ORIGIN_DESTINATION',
      status: 'Needs Verification',
      message: 'Starting point and destination are identical without circular service pattern.'
    });
  }

  const cleanRouteNo = (route.routeNumber || '').trim();
  if (!cleanRouteNo || /^(?:n\/a|unknown|not provided|දත්ත නොමැත)$/i.test(cleanRouteNo)) {
    issues.push({
      category: 'ROUTE_NUMBER',
      status: 'Needs Verification',
      message: 'Official route number is missing or recorded as unavailable (දත්ත නොමැත).'
    });
  }

  if (!route.operatorName?.trim() || /^(?:n\/a|unknown|දත්ත නොමැත)$/i.test(route.operatorName.trim())) {
    issues.push({
      category: 'OPERATOR_DEPOT',
      status: 'Missing Information',
      message: 'Operator or depot name is missing.'
    });
  }

  if (hasMissingOrIncompleteStops(route) && !issues.some((i) => i.category === 'STOPS')) {
    issues.push({
      category: 'STOPS',
      status: (route.stopsCount || 0) < 2 ? 'Conflicting Information' : 'Missing Information',
      message: `Only ${route.stopsCount} stops recorded; full intermediate stop list requires completion.`
    });
  }

  if (!hasUsableTimetable(route) && !issues.some((i) => i.category === 'TIMETABLE')) {
    issues.push({
      category: 'TIMETABLE',
      status: 'Missing Information',
      message: 'No departure or arrival times recorded.'
    });
  }

  if (hasScheduleConflict(route, issues) && !issues.some((i) => i.category === 'SCHEDULE_CONFLICT')) {
    issues.push({
      category: 'SCHEDULE_CONFLICT',
      status: 'Conflicting Information',
      message: 'Timetable contains ambiguous or conflicting time entries requiring Admin review.'
    });
  }

  if (route.fareLkr === null || route.fareLkr === undefined) {
    if (route.maxApprovedFareLkr !== null && route.maxApprovedFareLkr !== undefined) {
      issues.push({
        category: 'FARE',
        status: 'Partially Available',
        message: `Maximum approved fare LKR ${route.maxApprovedFareLkr} recorded; charged ticket fare not separately specified.`
      });
    } else {
      issues.push({
        category: 'FARE',
        status: 'Missing Information',
        message: 'Official bus fare (LKR) not provided in source documents.'
      });
    }
  }

  if (!hasValidContacts(route)) {
    issues.push({
      category: 'CONTACT',
      status: 'Missing Information',
      message: 'Operator / depot contact number not provided.'
    });
  }

  if (duplicateIdsSet?.has(route.id)) {
    issues.push({
      category: 'DUPLICATE_RISK',
      status: 'Needs Verification',
      message: 'Shares corridor and stop alignment with another route — verify duplicate risk.'
    });
  }

  let validationStatus: ValidationTagStatus = 'Complete';
  if (issues.some((i) => i.status === 'Conflicting Information')) {
    validationStatus = 'Conflicting Information';
  } else if (issues.some((i) => i.status === 'Needs Verification')) {
    validationStatus = 'Needs Verification';
  } else if (
    !hasUsableTimetable(route) ||
    hasMissingOrIncompleteStops(route) ||
    issues.some((i) => i.status === 'Missing Information')
  ) {
    validationStatus = 'Missing Information';
  } else if (issues.length > 0) {
    validationStatus = 'Partially Available';
  }

  return { validationStatus, validationIssues: issues };
}

export function computeDatabaseHealthReport(state: AppDatabaseState): DatabaseHealthReport {
  const routes = state.routes || [];
  const { duplicatePairs, relatedSharedRoutePairs } = detectDuplicateAndRelatedRoutes(routes);
  const dupRouteIdSet = new Set<string>();
  for (const p of duplicatePairs) {
    dupRouteIdSet.add(p.routeAId);
    dupRouteIdSet.add(p.routeBId);
  }

  const completeRoutes: BusRouteRecord[] = [];
  const missingTimetables: BusRouteRecord[] = [];
  const missingStops: BusRouteRecord[] = [];
  const missingFares: BusRouteRecord[] = [];
  const missingContacts: BusRouteRecord[] = [];
  const potentialDuplicates: BusRouteRecord[] = [];
  const conflictingTimetables: BusRouteRecord[] = [];
  const requiringVerification: BusRouteRecord[] = [];
  const partiallyAvailable: BusRouteRecord[] = [];

  for (const r of routes) {
    const { validationStatus, validationIssues } = validateRouteRecord(r, dupRouteIdSet);
    const enriched: BusRouteRecord = {
      ...r,
      validationStatus,
      validationIssues
    };

    if (!hasUsableTimetable(enriched)) missingTimetables.push(enriched);
    if (hasMissingOrIncompleteStops(enriched)) missingStops.push(enriched);
    if (enriched.fareLkr === null || enriched.fareLkr === undefined) missingFares.push(enriched);
    if (!hasValidContacts(enriched)) missingContacts.push(enriched);
    if (dupRouteIdSet.has(enriched.id)) potentialDuplicates.push(enriched);
    if (hasScheduleConflict(enriched, validationIssues)) conflictingTimetables.push(enriched);
    if (
      validationStatus === 'Needs Verification' ||
      validationStatus === 'Conflicting Information' ||
      validationIssues.some((i) => i.status === 'Needs Verification' || i.status === 'Conflicting Information')
    ) {
      requiringVerification.push(enriched);
    }
    if (validationStatus === 'Partially Available') {
      partiallyAvailable.push(enriched);
    }
    if (validationStatus === 'Complete') {
      completeRoutes.push(enriched);
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    completenessRuleDescription: COMPLETENESS_RULE_DESCRIPTION,
    nextSequentialLbgId: getNextLbgId(routes),
    counts: {
      totalRoutes: routes.length,
      completeRoutes: completeRoutes.length,
      missingTimetables: missingTimetables.length,
      missingStops: missingStops.length,
      missingFares: missingFares.length,
      missingContacts: missingContacts.length,
      potentialDuplicates: duplicatePairs.length,
      conflictingTimetables: conflictingTimetables.length,
      requiringVerification: requiringVerification.length,
      partiallyAvailable: partiallyAvailable.length
    },
    lists: {
      completeRoutes,
      missingTimetables,
      missingStops,
      missingFares,
      missingContacts,
      potentialDuplicates,
      conflictingTimetables,
      requiringVerification,
      partiallyAvailable
    },
    duplicatePairs,
    relatedSharedRoutePairs
  };
}
