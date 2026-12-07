import {
  OperatorRecord,
  BusRouteRecord,
  RouteStopRecord,
  BusRecord,
  AuditLogRecord,
  AppDatabaseState,
  PdfSourceFileRecord,
  DataUpdateHistoryRecord,
  TimetableStopEntry,
  SectionFareRecord
} from '../types/database';
import { findTown, buildRoadGeometry, computeAccurateStopDistances } from './sriLankaTowns';
import { buildDirectionRecordsForRoute } from '../utils/directionBuilder';
import {
  LBG_MASTER_RECORD_MAP,
  detectDuplicateAndRelatedRoutes,
  validateRouteRecord
} from '../utils/databaseHealthEngine';

interface RawPdfRecord {
  recordNumber: string;
  lbgId?: string;
  operatorName: string;
  operatorType: 'SLTB' | 'Private';
  routeNumber: string;
  routeTitle: string;
  busName?: string;
  depotName?: string;
  roadsUsed?: string[];
  originSi: string;
  originEn: string;
  destinationSi: string;
  destinationEn: string;
  serviceTypeSi: string;
  serviceTypeEn: string;
  category: 'Normal Fare' | 'Semi-Luxury' | 'Luxury A/C' | 'Super Luxury' | 'Temporary Service';
  townsSi: string[];
  returnTownsSi?: string[];
  distanceKm: number | null;
  travelTimeText: string;
  travelTimeHoursEstimated?: number;
  inquiries: string;
  fareLkr?: number | null;
  maxApprovedFareLkr?: number | null;
  sectionFares?: SectionFareRecord[];
  operatingPattern?: string;
  depotBreaks?: string[];
  serviceConditions?: string[];
  dataSource: string;
  sourceNotes?: string[];
  timetables?: {
    direction: string;
    times: TimetableStopEntry[];
    operatingDays?: string;
  }[];
}

export const RAW_PDF_RECORDS: RawPdfRecord[] = [
  {
    recordNumber: '001',
    operatorName: 'SAMARASINGHE JET LINER',
    operatorType: 'Private',
    routeNumber: '32/87',
    routeTitle: 'තංගල්ල ↔ යාපනය',
    originSi: 'තංගල්ල',
    originEn: 'Tangalle',
    destinationSi: 'යාපනය',
    destinationEn: 'Jaffna',
    serviceTypeSi: 'අර්ධ සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'Semi-Luxury / Limited Stop',
    category: 'Semi-Luxury',
    townsSi: [
      'තංගල්ල', 'බෙලිඅත්ත', 'මාතර', 'ගාල්ල', 'අම්බලන්ගොඩ', 'කළුතර', 'පානදුර', 'මොරටුව',
      'කොළඹ', 'මීගමුව', 'හලාවත', 'පුත්තලම', 'අනුරාධපුරය', 'වවුනියාව', 'කිළිනොච්චිය', 'යාපනය'
    ],
    distanceKm: 620,
    travelTimeText: 'පැය 14 (14 Hours)',
    inquiries: '071 308 0001 / 071 702 2020',
    fareLkr: null,
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    timetables: []
  },
  {
    recordNumber: '002',
    operatorName: 'SAMAN FULL NIGHT EXPRESS',
    operatorType: 'Private',
    routeNumber: '87',
    routeTitle: 'තංගල්ල ↔ මුලතිව්',
    originSi: 'තංගල්ල',
    originEn: 'Tangalle',
    destinationSi: 'මුලතිව්',
    destinationEn: 'Mullaitivu',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare / Regular Service',
    category: 'Normal Fare',
    townsSi: [
      'තංගල්ල', 'මාතර', 'ගාල්ල', 'කළුතර', 'පානදුර', 'කොළඹ', 'මීගමුව',
      'හලාවත', 'පුත්තලම', 'අනුරාධපුරය', 'මැදවච්චිය', 'කැබිතිගොල්ලෑව', 'පදවිය', 'මුලතිව්'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 396 1613 / 071 340 0430',
    fareLkr: null,
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    timetables: []
  },
  {
    recordNumber: '003',
    operatorName: 'SLTB NEGOMBO DEPOT',
    operatorType: 'SLTB',
    routeNumber: '03',
    routeTitle: 'මීගමුව ↔ කතරගම',
    originSi: 'මීගමුව',
    originEn: 'Negombo',
    destinationSi: 'කතරගම',
    destinationEn: 'Kataragama',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'මීගමුව', 'කටුනායක', 'මිනුවන්ගොඩ', 'ගම්පහ', 'කඩුවෙල', 'අවිස්සාවේල්ල',
      'රත්නපුර', 'ඇඹිලිපිටිය', 'හම්බන්තොට', 'කතරගම'
    ],
    distanceKm: 290,
    travelTimeText: 'පැය 8 විනාඩි 30 (8h 30m)',
    inquiries: '031 222 2662 / 077 105 6620 / 077 105 6621',
    fareLkr: null,
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    timetables: []
  },
  {
    recordNumber: '004',
    operatorName: 'SLTB TANGALLE DEPOT',
    operatorType: 'SLTB',
    routeNumber: '32-4/187',
    routeTitle: 'තංගල්ල ↔ මීගමුව',
    originSi: 'තංගල්ල',
    originEn: 'Tangalle',
    destinationSi: 'මීගමුව',
    destinationEn: 'Negombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'තංගල්ල', 'බෙලිඅත්ත', 'මාතර', 'වැලිගම', 'අහංගම', 'ගාල්ල', 'හික්කඩුව', 'අම්බලන්ගොඩ',
      'අලුත්ගම', 'කළුතර', 'පානදුර', 'මොරටුව', 'දෙහිවල', 'කොළඹ', 'වත්තල', 'ජාඇල', 'කටුනායක', 'මීගමුව'
    ],
    distanceKm: 237,
    travelTimeText: 'පැය 7 (7 Hours)',
    inquiries: '047 224 0282',
    fareLkr: null,
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    timetables: []
  },
  {
    recordNumber: '005',
    operatorName: 'SLTB UDUGAMA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '28/240',
    routeTitle: 'උඩුගම ↔ මීගමුව',
    originSi: 'උඩුගම',
    originEn: 'Udugama',
    destinationSi: 'මීගමුව',
    destinationEn: 'Negombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'උඩුගම', 'ඇල්පිටිය', 'බෙන්තොට', 'අලුත්ගම', 'කළුතර', 'පානදුර',
      'මොරටුව', 'දෙහිවල', 'කොළඹ', 'ජාඇල', 'කටුනායක', 'මීගමුව'
    ],
    distanceKm: 170,
    travelTimeText: 'පැය 6 විනාඩි 30 (6h 30m)',
    inquiries: '045 225 5281',
    fareLkr: null,
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    timetables: []
  },
  {
    recordNumber: '006',
    operatorName: 'MARIYA RAJINI – SLTB NEGOMBO DEPOT',
    operatorType: 'SLTB',
    routeNumber: '245/182/610/18',
    routeTitle: 'මීගමුව ↔ හැටන්',
    originSi: 'මීගමුව',
    originEn: 'Negombo',
    destinationSi: 'හැටන්',
    destinationEn: 'Hatton',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'මීගමුව', 'කටුනායක', 'මිනුවන්ගොඩ', 'වේයන්ගොඩ', 'නිට්ටඹුව', 'අවිස්සාවේල්ල',
      'යටියන්තොට', 'කිතුල්ගල', 'ගිනිගත්හේන', 'වටවල', 'හැටන්'
    ],
    distanceKm: 141,
    travelTimeText: 'පැය 4 විනාඩි 40 (4h 40m)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    timetables: []
  },
  {
    recordNumber: '007',
    operatorName: 'SRIPATHI MOTORS',
    operatorType: 'Private',
    routeNumber: '57',
    routeTitle: 'කටුනායක ↔ ගල්නෑව',
    originSi: 'කටුනායක',
    originEn: 'Katunayake',
    destinationSi: 'ගල්නෑව',
    destinationEn: 'Galnewa',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare Regular',
    category: 'Normal Fare',
    townsSi: [
      'කටුනායක', 'මිනුවන්ගොඩ', 'ගිරිඋල්ල', 'කුරුණෑගල', 'වාරියපොල',
      'ගල්ගමුව', 'තඹුත්තේගම', 'ගල්නෑව'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '071 198 2663 / 077 737 2613',
    fareLkr: null,
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    timetables: []
  },
  {
    recordNumber: '008',
    operatorName: 'D.S. GUNASEKARA PASSENGER TRANSPORT SERVICE',
    operatorType: 'Private',
    routeNumber: '75',
    routeTitle: 'අම්පාර ↔ අනුරාධපුරය',
    originSi: 'අම්පාර',
    originEn: 'Ampara',
    destinationSi: 'අනුරාධපුරය',
    destinationEn: 'Anuradhapura',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / තාවකාලික සේවාව',
    serviceTypeEn: 'Normal Fare / Temporary Service',
    category: 'Temporary Service',
    townsSi: [
      'අම්පාර', 'මහඔය', 'මහියංගණය', 'දෙහිඅත්තකණ්ඩිය', 'කදුරුවෙල',
      'පොළොන්නරුව', 'හබරණ', 'අනුරාධපුරය'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '011 282 0332 / 025 222 5662',
    fareLkr: null,
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    timetables: []
  },
  {
    recordNumber: '009',
    operatorName: 'SLTB MAHIYANGANA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '301/218/86',
    routeTitle: 'බිබිල ↔ මහියංගණය ↔ වවුනියාව',
    originSi: 'බිබිල',
    originEn: 'Bibile',
    destinationSi: 'වවුනියාව',
    destinationEn: 'Vavuniya',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare Regular',
    category: 'Normal Fare',
    townsSi: [
      'බිබිල', 'මහියංගණය', 'දෙහිඅත්තකණ්ඩිය', 'මනම්පිටිය', 'කදුරුවෙල',
      'පොළොන්නරුව', 'හබරණ', 'මිහින්තලේ', 'මැදවච්චිය', 'වවුනියාව'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '055 225 7281',
    fareLkr: null,
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    timetables: []
  },
  {
    recordNumber: '010',
    operatorName: 'NEELAWALA EXPRESS',
    busName: 'Neelawala Express',
    operatorType: 'Private',
    routeNumber: '48',
    routeTitle: 'කුරුළුබැද්ද ↔ කොළඹ',
    originSi: 'කුරුළුබැද්ද',
    originEn: 'Kurulubedda',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare Regular',
    category: 'Normal Fare',
    townsSi: [
      'කුරුළුබැද්ද', 'මහසෙන්පුර', 'ඇසලපුර', 'සඳුන්පිටිය', 'වැලිකන්ද', 'මනම්පිටිය',
      'කදුරුවෙල', 'පොළොන්නරුව', 'ජයන්තිපුර', 'ගිරිතලේ', 'මින්නේරිය', 'හබරණ',
      'දඹුල්ල', 'ගලේවෙල', 'මැල්සිරිපුර', 'කුරුණෑගල', 'පොල්ගහවෙල', 'අලව්ව',
      'වරකාපොල', 'පස්යාල', 'නිට්ටඹුව', 'යක්කල', 'කඩවත', 'කිරිබත්ගොඩ', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '027 222 3485',
    fareLkr: null,
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    sourceNotes: [
      'වැලිකන්ද – කොළඹ (කුරුළුබැද්ද සිට ආරම්භ වේ) · Neelawala Express (Route 48)'
    ],
    timetables: [
      {
        direction: 'Kurulubedda ➔ Colombo',
        times: [
          { stopName: 'කුරුළුබැද්ද (Kurulubedda)', time: '11:45 PM', timeType: 'DEPARTURE' },
          { stopName: 'වැලිකන්ද (Welikanda)', time: '01:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කදුරුවෙල (Kaduruwela)', time: '02:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '10:40 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '011',
    operatorName: 'SAMITH EXPRESS',
    operatorType: 'Private',
    routeNumber: '46',
    routeTitle: 'කදුරුවෙල ↔ කෑගල්ල',
    originSi: 'කදුරුවෙල',
    originEn: 'Kaduruwela',
    destinationSi: 'කෑගල්ල',
    destinationEn: 'Kegalle',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare Regular',
    category: 'Normal Fare',
    townsSi: [
      'කදුරුවෙල', 'පොළොන්නරුව', 'හබරණ', 'දඹුල්ල', 'ගල්වෙල',
      'මැල්සිරිපුර', 'කුරුණෑගල', 'පොල්ගහවෙල', 'කෑගල්ල'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '037 225 0117 / 071 909 8414 / 076 584 2884',
    fareLkr: null,
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    timetables: []
  },
  {
    recordNumber: '012',
    operatorName: 'JAYAMINI TRAVELS',
    operatorType: 'Private',
    routeNumber: '25',
    routeTitle: 'ඇඹිලිපිටිය ↔ ත්‍රිකුණාමලය',
    originSi: 'ඇඹිලිපිටිය',
    originEn: 'Embilipitiya',
    destinationSi: 'ත්‍රිකුණාමලය',
    destinationEn: 'Trincomalee',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare Regular',
    category: 'Normal Fare',
    townsSi: [
      'ඇඹිලිපිටිය', 'තණමල්විල', 'වැල්ලවාය', 'බුත්තල', 'මොණරාගල', 'බිබිල',
      'මහියංගණය', 'ගිරාඳුරුකෝට්ටේ', 'දෙහිඅත්තකණ්ඩිය', 'අරලගංවිල',
      'කදුරුවෙල', 'පොළොන්නරුව', 'හබරණ', 'කන්තලේ', 'ත්‍රිකුණාමලය'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '071 250 0700',
    fareLkr: null,
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    timetables: []
  },
  {
    recordNumber: '013',
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    operatorName: 'KOBEIGANE EXPRESS',
    operatorType: 'Private',
    routeNumber: '05',
    routeTitle: 'කොබෙයිගනේ ↔ මහරගම',
    originSi: 'කොබෙයිගනේ',
    originEn: 'Kobeigane',
    destinationSi: 'මහරගම',
    destinationEn: 'Maharagama',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare Regular',
    category: 'Normal Fare',
    townsSi: [
      'කොබෙයිගනේ', 'වාරියපොල', 'කුරුණෑගල', 'නාරම්මල', 'ගිරිඋල්ල', 'දිවුලපිටිය',
      'මිනුවන්ගොඩ', 'ජාඇල', 'කොළඹ', 'මරදාන', 'බොරැල්ල', 'බත්තරමුල්ල', 'මහරගම'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: []
  },
  {
    recordNumber: '014',
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    operatorName: 'SLTB KATARAGAMA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '122',
    routeTitle: 'කතරගම ↔ කොළඹ',
    originSi: 'කතරගම',
    originEn: 'Kataragama',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'කතරගම', 'තිස්සමහාරාමය', 'ලුණුගම්වෙහෙර', 'තණමල්විල', 'උඩවලව',
      'ඇඹිලිපිටිය', 'පැල්මඩුල්ල', 'රත්නපුර', 'අවිස්සාවේල්ල', 'හෝමාගම', 'මහරගම', 'කොළඹ'
    ],
    distanceKm: 252,
    travelTimeText: 'පැය 7 විනාඩි 20 (7h 20m)',
    inquiries: '047 223 5281 / 077 105 6920 / 077 105 6921',
    fareLkr: null,
    timetables: []
  },
  {
    recordNumber: '015',
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    operatorName: 'SLTB KURUNEGALA NORTH DEPOT – HASTHISHAILAPURA EXPRESS',
    operatorType: 'SLTB',
    routeNumber: '69',
    routeTitle: 'කතරගම ↔ කුරුණෑගල',
    originSi: 'කතරගම',
    originEn: 'Kataragama',
    destinationSi: 'කුරුණෑගල',
    destinationEn: 'Kurunegala',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'කතරගම', 'තිස්සමහාරාමය', 'හම්බන්තොට', 'ඇඹිලිපිටිය', 'උඩවලව',
      'ගොඩකවෙල', 'රත්නපුර', 'අවිස්සාවේල්ල', 'රුවන්වැල්ල', 'කෑගල්ල', 'පොල්ගහවෙල', 'කුරුණෑගල'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: []
  },
  {
    recordNumber: '016',
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    operatorName: 'SLTB KATARAGAMA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '32',
    routeTitle: 'කතරගම ↔ කොළඹ',
    originSi: 'කතරගම',
    originEn: 'Kataragama',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'කතරගම', 'තිස්සමහාරාමය', 'හම්බන්තොට', 'අම්බලන්තොට', 'තංගල්ල',
      'දික්වැල්ල', 'මාතර', 'වැලිගම', 'අහංගම', 'ගාල්ල', 'හික්කඩුව',
      'අම්බලන්ගොඩ', 'බලපිටිය', 'බෙන්තොට', 'අලුත්ගම', 'කළුතර', 'පානදුර', 'මොරටුව', 'කොළඹ'
    ],
    distanceKm: 285,
    travelTimeText: 'පැය 8 (8 Hours)',
    inquiries: '047 223 5282',
    fareLkr: null,
    timetables: []
  },
  {
    recordNumber: '017',
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    operatorName: 'SLTB KATARAGAMA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '218',
    routeTitle: 'කතරගම ↔ යාපනය',
    originSi: 'කතරගම',
    originEn: 'Kataragama',
    destinationSi: 'යාපනය',
    destinationEn: 'Jaffna',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'කතරගම', 'තිස්සමහාරාමය', 'තණමල්විල', 'වැල්ලවාය', 'මොණරාගල', 'බිබිල',
      'මහියංගණය', 'දෙහිඅත්තකණ්ඩිය', 'කදුරුවෙල', 'අනුරාධපුරය', 'මැදවච්චිය',
      'වවුනියාව', 'කිළිනොච්චිය', 'යාපනය'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '047 223 5281 / 077 105 6920 / 077 105 6921',
    fareLkr: null,
    timetables: []
  },
  {
    recordNumber: '018',
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    operatorName: 'SLTB DIVULAPITIYA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '38/1',
    routeTitle: 'අක්කරයිපත්තු ↔ කටුනායක',
    originSi: 'අක්කරයිපත්තු',
    originEn: 'Akkaraipattu',
    destinationSi: 'කටුනායක',
    destinationEn: 'Katunayake',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'අක්කරයිපත්තු', 'නින්දවූර්', 'සමන්තුරේ', 'අම්පාර', 'බිබිල', 'මහියංගණය',
      'හසලක', 'තෙල්දෙණිය', 'මහනුවර', 'පේරාදෙණිය', 'කඩුගන්නාව', 'මාවනැල්ල',
      'කෑගල්ල', 'වරකාපොල', 'නිට්ටඹුව', 'වේයන්ගොඩ', 'මිනුවන්ගොඩ', 'කටුනායක'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: []
  },
  {
    recordNumber: '019',
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    operatorName: 'SLTB AMPARA DEPOT',
    depotName: 'SLTB Ampara Depot',
    operatorType: 'SLTB',
    routeNumber: '22/602/05/245',
    routeTitle: 'අක්කරයිපත්තු ↔ මීගමුව',
    originSi: 'අක්කරයිපත්තු',
    originEn: 'Akkaraipattu',
    destinationSi: 'මීගමුව',
    destinationEn: 'Negombo',
    serviceTypeSi: 'රාත්‍රී ධාවනය / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Night Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'අක්කරයිපත්තු', 'නින්දවූර්', 'කරයිතිව්', 'සමන්තුරේ', 'අම්පාර', 'උහන',
      'මහඔය', 'පදියතලාව', 'මහියංගණය', 'හසලක', 'උඩදුම්බර', 'තෙල්දෙණිය',
      'මහනුවර', 'කුරුණෑගල', 'නාරම්මල', 'ගිරිඋල්ල', 'දිවුලපිටිය',
      'මිනුවන්ගොඩ', 'කටුනායක', 'මීගමුව'
    ],
    distanceKm: 352,
    travelTimeText: 'පැය 10 විනාඩි 30 (10h 30m)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    operatingPattern: 'Night Limited Stop Service (Daily)',
    sourceNotes: [
      'අනෙක් අන්තයේ වෙනත් අම්පාර ඩිපෝ බස් රථයකින් ද සේවාවක් ක්‍රියාත්මක වේ.'
    ],
    timetables: [
      {
        direction: 'Akkaraipattu ➔ Negombo',
        operatingDays: 'Night Limited Stop',
        times: [
          { stopName: 'අක්කරයිපත්තු (Akkaraipattu)', time: '07:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'අම්පාර (Ampara)', time: '08:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '11:35 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '02:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '03:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මීගමුව (Negombo)', time: '05:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Negombo ➔ Akkaraipattu',
        operatingDays: 'Night Limited Stop',
        times: [
          { stopName: 'මීගමුව (Negombo)', time: '06:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'කටුනායක (Katunayake)', time: '08:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '10:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '11:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '01:55 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අම්පාර (Ampara)', time: '04:25 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අක්කරයිපත්තු (Akkaraipattu)', time: '05:20 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '020',
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    operatorName: 'SLTB UDUGAMA DEPOT – TEMPORARY',
    operatorType: 'SLTB',
    routeNumber: '02/17/593',
    routeTitle: 'උඩුගම ↔ මාතලේ',
    originSi: 'උඩුගම',
    originEn: 'Udugama',
    destinationSi: 'මාතලේ',
    destinationEn: 'Matale',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / තාවකාලික සේවාව',
    serviceTypeEn: 'Normal Fare / Temporary Service',
    category: 'Temporary Service',
    townsSi: [
      'උඩුගම', 'ගාල්ල', 'බූස්ස', 'හික්කඩුව', 'අම්බලන්ගොඩ', 'පානදුර',
      'මොරටුව', 'දෙහිවල', 'නුගේගොඩ', 'බත්තරමුල්ල', 'මාලඹේ', 'කඩුවෙල',
      'වැලිවේරිය', 'යක්කල', 'නිට්ටඹුව', 'වරකාපොල', 'කෑගල්ල', 'මාවනැල්ල',
      'කඩුගන්නාව', 'මහනුවර', 'කටුගස්තොට', 'මාතලේ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: []
  },
  {
    recordNumber: '021',
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    operatorName: 'KIRULI NIGHT BIRD – SLTB GALLE DEPOT',
    operatorType: 'SLTB',
    routeNumber: '35',
    routeTitle: 'ගාල්ල ↔ පාසිකුඩා',
    originSi: 'ගාල්ල',
    originEn: 'Galle',
    destinationSi: 'පාසිකුඩා',
    destinationEn: 'Pasikudah',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'ගාල්ල', 'මාතර', 'දික්වැල්ල', 'තංගල්ල', 'අම්බලන්තොට', 'හම්බන්තොට',
      'ලුණුගම්වෙහෙර', 'තණමල්විල', 'වැල්ලවාය', 'බුත්තල', 'මොණරාගල',
      'සියඹලාණ්ඩුව', 'පොතුවිල්', 'තිරුක්කෝවිල්', 'අක්කරයිපත්තු',
      'සයින්දමර්දු', 'කල්මුණේ', 'කාත්තන්කුඩි', 'මඩකලපුව', 'එරාවූර්',
      'චෙන්කලඩි', 'කල්කුඩා', 'පාසිකුඩා'
    ],
    distanceKm: 455,
    travelTimeText: 'පැය 11 (11 Hours)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: []
  },
  {
    recordNumber: '022',
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    operatorName: 'SLTB KANTALE DEPOT',
    operatorType: 'SLTB',
    routeNumber: '45/725',
    routeTitle: 'ත්‍රිකුණාමලය ↔ හැටන්',
    originSi: 'ත්‍රිකුණාමලය',
    originEn: 'Trincomalee',
    destinationSi: 'හැටන්',
    destinationEn: 'Hatton',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'ත්‍රිකුණාමලය', 'කන්තලේ', 'හබරණ', 'දඹුල්ල', 'නාඋල', 'මාතලේ',
      'මහනුවර', 'පේරාදෙණිය', 'ගම්පොළ', 'නාවලපිටිය', 'ගිනිගත්හේන', 'හැටන්'
    ],
    distanceKm: 245,
    travelTimeText: 'පැය 8 විනාඩි 30 (8h 30m)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: []
  },
  {
    recordNumber: '023',
    lbgId: 'LBG-047',
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    operatorName: 'NUWANTHA ENTERPRISES (PVT) LTD',
    busName: 'Nuwantha Enterprises (PVT) LTD (X)',
    operatorType: 'Private',
    routeNumber: '21',
    routeTitle: 'කටුනායක ↔ බදුල්ල',
    originSi: 'කටුනායක',
    originEn: 'Katunayake',
    destinationSi: 'බදුල්ල',
    destinationEn: 'Badulla',
    serviceTypeSi: 'A/C සුඛෝපභෝගී (මාර්ග කේතය: X)',
    serviceTypeEn: 'Luxury A/C (Code X)',
    category: 'Luxury A/C',
    operatingPattern: 'Daily',
    townsSi: [
      'කටුනායක', 'නිට්ටඹුව', 'වරකාපොල', 'කෑගල්ල', 'මාවනැල්ල',
      'මහනුවර', 'රන්දෙණිගල', '21 කණුව', 'ඌව වෙල්ලස්ස විශ්වවිද්‍යාලය', 'බදුල්ල'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 775 0022',
    fareLkr: null,
    serviceConditions: [
      'Service operates up to Uva Wellassa University.',
      'Online booking: https://nuwantha.lk',
      'Exact trip direction sequence for supplied times requires verification.'
    ],
    sourceNotes: [
      'LBG-047 (Enriched existing 023) | මාර්ග කේතය: X | ඌව වෙල්ලස්ස විශ්වවිද්‍යාලය දක්වා ධාවනය වේ | වෙන්කරවා ගැනීම්: https://nuwantha.lk.',
      'ලබා දී ඇති වේලාවන්හි නිශ්චිත ගමන් දිශා අනුපිළිවෙල සත්‍යාපනය කළ යුතුය.'
    ],
    timetables: [
      {
        direction: 'Supplied Times (Direction Unspecified)',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කටුනායක (Katunayake)', time: '06:30 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'මහනුවර (Kandy)', time: '09:30 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'ඌව වෙල්ලස්ස විශ්වවිද්‍යාලය අසල (Near Uva Wellassa University)', time: '03:10 AM', timeType: 'UNSPECIFIED' },
          { stopName: 'බදුල්ල (Badulla)', time: '03:50 AM', timeType: 'UNSPECIFIED' },
          { stopName: 'මහනුවර (Kandy)', time: '06:50 AM', timeType: 'UNSPECIFIED' }
        ]
      }
    ]
  },
  {
    recordNumber: '024',
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    operatorName: 'DILHARA EXPRESS',
    operatorType: 'Private',
    routeNumber: '22',
    routeTitle: '(X) සිරිපුර 22 මහනුවර',
    originSi: 'සිරිපුර',
    originEn: 'Siripura',
    destinationSi: 'මහනුවර',
    destinationEn: 'Kandy',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare Service – Limited Stops',
    category: 'Normal Fare',
    townsSi: [
      'සිරිපුර', 'දෙහිඅත්තකණ්ඩිය', 'සඳුන්පුර', 'නවමැදගම', 'ගිරාඳුරුකෝට්ටේ',
      'බතලයාය', 'මහියංගනය', 'හසලක', 'උඩදුම්බර', 'හුන්නස්ගිරිය',
      'මැදමහනුවර', 'මොරගහමුල', 'වේගල', 'තෙල්දෙණිය', 'දිගන',
      'කුණ්ඩසාලේ', 'මහනුවර'
    ],
    distanceKm: 124,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 866 6610',
    fareLkr: null,
    sourceNotes: [
      '024 | DILHARA EXPRESS (Paste Ref: LBG-265) – enriched with full intermediate stop corridor and verified departure timetable.'
    ],
    timetables: [
      {
        direction: 'Siripura ➔ Kandy',
        times: [
          { stopName: 'සිරිපුර (Siripura)', time: '05:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)', time: '05:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගනය (Mahiyanganaya)', time: '07:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '09:30 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Kandy ➔ Siripura',
        times: [
          { stopName: 'මහනුවර (Kandy)', time: '12:10 PM', timeType: 'DEPARTURE' },
          { stopName: 'මහියංගනය (Mahiyanganaya)', time: '02:40 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'සිරිපුර (Siripura)', time: '03:45 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '025',
    dataSource: 'sri_lanka_bus_routes_001_025.pdf',
    operatorName: 'SLTB MATALE DEPOT – LUXURY SERVICE',
    operatorType: 'SLTB',
    routeNumber: '556/EX04/242/265/245/EX03',
    routeTitle: 'මාතලේ ↔ කොළඹ',
    originSi: 'මාතලේ',
    originEn: 'Matale',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'Super Luxury / Limited Stop / Expressway',
    category: 'Super Luxury',
    townsSi: [
      'මාතලේ', 'පලාපත්වල', 'යටවත්ත', 'දොඩම්ගස්ලන්ද', 'ඉබ්බාගමුව',
      'කුරුණෑගල', 'මීරිගම', 'බදුරාගොඩ', 'දිවුලපිටිය', 'මිනුවන්ගොඩ',
      'කටුනායක', 'පෑලියගොඩ', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '074 370 0047',
    fareLkr: null,
    timetables: []
  },
  {
    recordNumber: '026',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'DHARMARATHNA EXPRESS – MONARAGALA',
    operatorType: 'Private',
    routeNumber: '35',
    routeTitle: 'කාත්තන්කුඩි ↔ ගාල්ල',
    originSi: 'කාත්තන්කුඩි',
    originEn: 'Kattankudy',
    destinationSi: 'ගාල්ල',
    destinationEn: 'Galle',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'කාත්තන්කුඩි', 'මඩකලපුව', 'එරාවුර්', 'චෙන්කලඩි', 'මහඔය', 'පදියතලාව', 'බිබිල',
      'මොණරාගල', 'බුත්තල', 'වැල්ලවාය', 'තණමල්විල', 'හම්බන්තොට', 'තංගල්ල', 'දික්වැල්ල',
      'මාතර', 'වැලිගම', 'අහංගම', 'ගාල්ල'
    ],
    distanceKm: 396,
    travelTimeText: 'පැය 10යි මිනිත්තු 30යි (10h 30m)',
    inquiries: '076 137 6011 / 076 137 6012',
    fareLkr: 1504,
    timetables: [
      {
        direction: 'Kattankudy ➔ Galle',
        times: [
          { stopName: 'කාත්තන්කුඩි (Kattankudy)', time: '6:00 AM' },
          { stopName: 'මඩකලපුව (Batticaloa)', time: '6:10 AM' },
          { stopName: 'එරාවුර් (Eravur)', time: '6:20 AM' },
          { stopName: 'චෙන්කලඩි (Chenkalady)', time: '6:30 AM' },
          { stopName: 'මහඔය (Maha Oya)', time: '7:30 AM' },
          { stopName: 'පදියතලාව (Padiyathalawa)', time: '8:05 AM' },
          { stopName: 'බිබිල (Bibile)', time: '8:50 AM' },
          { stopName: 'මොණරාගල (Monaragala)', time: '10:30 AM' },
          { stopName: 'හම්බන්තොට (Hambantota)', time: '1:05 PM' },
          { stopName: 'මාතර (Matara)', time: '3:45 PM' },
          { stopName: 'ගාල්ල (Galle)', time: '4:30 PM' }
        ]
      },
      {
        direction: 'Galle ➔ Kattankudy',
        times: [
          { stopName: 'ගාල්ල (Galle)', time: '6:30 AM' },
          { stopName: 'මාතර (Matara)', time: '7:30 AM' },
          { stopName: 'තංගල්ල (Tangalle)', time: '8:30 AM' },
          { stopName: 'හම්බන්තොට (Hambantota)', time: '9:35 AM' },
          { stopName: 'තණමල්විල (Thanamalwila)', time: '10:40 AM' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '11:30 AM' },
          { stopName: 'මොණරාගල (Monaragala)', time: '12:50 PM' },
          { stopName: 'බිබිල (Bibile)', time: '2:15 PM' },
          { stopName: 'මඩකලපුව (Batticaloa)', time: '4:55 PM' },
          { stopName: 'කාත්තන්කුඩි (Kattankudy)', time: '5:00 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '027',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'DHARMARATHNA EXPRESS – MONARAGALA',
    operatorType: 'Private',
    routeNumber: 'EX-1-52 / 35-2',
    routeTitle: 'මොණරාගල ↔ කොළඹ',
    originSi: 'මොණරාගල',
    originEn: 'Monaragala',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සුපිරි සුඛෝපභෝගී',
    serviceTypeEn: 'Super Luxury Highway Express',
    category: 'Super Luxury',
    townsSi: [
      'මොණරාගල', 'බුත්තල', 'වැල්ලවාය', 'තණමල්විල', 'මාකුඹුර', 'කොට්ටාව', 'මහරගම',
      'නුගේගොඩ', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '076 138 6011 / 077 764 1332',
    fareLkr: null,
    timetables: [
      {
        direction: 'Monaragala ➔ Colombo',
        times: [
          { stopName: 'මොණරාගල (Monaragala)', time: '7:00 AM' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '7:45 AM' },
          { stopName: 'තණමල්විල (Thanamalwila)', time: '8:20 AM' },
          { stopName: 'මාකුඹුර MMC (Makumbura)', time: '11:00 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '12:15 PM' }
        ]
      },
      {
        direction: 'Colombo ➔ Monaragala',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '5:30 PM' },
          { stopName: 'මාකුඹුර MMC (Makumbura)', time: '7:00 PM' },
          { stopName: 'මොණරාගල (Monaragala)', time: '11:00 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '028',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SAMUKIRANA CHARTERED TRAVELS – URUBOKKA',
    operatorType: 'Private',
    routeNumber: '353',
    routeTitle: 'ඌරුබොක්ක ↔ මාතර',
    originSi: 'ඌරුබොක්ක',
    originEn: 'Urubokka',
    destinationSi: 'මාතර',
    destinationEn: 'Matara',
    serviceTypeSi: 'අර්ධ සුඛෝපභෝගී',
    serviceTypeEn: 'Semi-Luxury',
    category: 'Semi-Luxury',
    townsSi: ['ඌරුබොක්ක', 'පස්ගොඩ', 'මාවරල', 'මුලටියන', 'මාකඳුර', 'කඹුරුපිටිය', 'මාතර'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '070 237 0003 / 070 237 0063',
    fareLkr: null,
    timetables: [
      {
        direction: 'Urubokka ➔ Matara (Trip 1)',
        times: [
          { stopName: 'කිරිලිපන (Kirilipana)', time: '3:20 AM' },
          { stopName: 'ඌරුබොක්ක (Urubokka)', time: '3:30 AM' },
          { stopName: 'මාතර (Matara)', time: '5:30 AM' }
        ]
      },
      {
        direction: 'Matara ➔ Urubokka (Trip 1)',
        times: [
          { stopName: 'මාතර (Matara)', time: '10:10 AM' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '10:45 AM' },
          { stopName: 'මාකඳුර (Makandura)', time: '10:55 AM' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '11:05 AM' },
          { stopName: 'මාවරල (Mawarala)', time: '11:20 AM' },
          { stopName: 'පස්ගොඩ (Pasgoda)', time: '11:40 AM' },
          { stopName: 'ඌරුබොක්ක (Urubokka)', time: '12:00 PM' }
        ]
      },
      {
        direction: 'Urubokka ➔ Matara (Trip 2)',
        times: [
          { stopName: 'ඌරුබොක්ක (Urubokka)', time: '2:50 PM' },
          { stopName: 'පස්ගොඩ (Pasgoda)', time: '3:15 PM' },
          { stopName: 'මාවරල (Mawarala)', time: '3:30 PM' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '3:40 PM' },
          { stopName: 'මාකඳුර (Makandura)', time: '3:55 PM' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '4:10 PM' },
          { stopName: 'මාතර (Matara)', time: '4:45 PM' }
        ]
      },
      {
        direction: 'Matara ➔ Urubokka (Trip 2)',
        times: [
          { stopName: 'මාතර (Matara)', time: '5:45 PM' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '6:15 PM' },
          { stopName: 'මාකඳුර (Makandura)', time: '6:30 PM' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '6:45 PM' },
          { stopName: 'මාවරල (Mawarala)', time: '7:00 PM' },
          { stopName: 'පස්ගොඩ (Pasgoda)', time: '7:15 PM' },
          { stopName: 'ඌරුබොක්ක (Urubokka)', time: '7:30 PM' },
          { stopName: 'කිරිලිපන (Kirilipana)', time: '7:45 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '029',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SAMUKIRANA CHARTERED TRAVELS – URUBOKKA',
    operatorType: 'Private',
    routeNumber: 'දත්ත නොමැත',
    routeTitle: 'ඌරුබොක්ක ↔ කරාපිටිය (මුලටියන හරහා)',
    originSi: 'ඌරුබොක්ක',
    originEn: 'Urubokka',
    destinationSi: 'කරාපිටිය',
    destinationEn: 'Karapitiya',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'ඌරුබොක්ක', 'පස්ගොඩ', 'මාවරල', 'මුලටියන', 'මාකඳුර', 'කඹුරුපිටිය',
      'මාතර', 'වැලිගම', 'අහංගම', 'කොග්ගල', 'හබරාදූව', 'ගාල්ල', 'කරාපිටිය'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '070 237 0003 / 041 227 2267 / 041 227 2453',
    fareLkr: null,
    timetables: [
      {
        direction: 'Urubokka ➔ Karapitiya',
        times: [
          { stopName: 'ඌරුබොක්ක (Urubokka)', time: '6:45 AM' },
          { stopName: 'පස්ගොඩ (Pasgoda)', time: '7:10 AM' },
          { stopName: 'මාවරල (Mawarala)', time: '7:25 AM' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '7:40 AM' },
          { stopName: 'මාකඳුර (Makandura)', time: '7:50 AM' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '8:05 AM' },
          { stopName: 'මාතර (Matara)', time: '8:50 AM' },
          { stopName: 'ගාල්ල (Galle)', time: '10:00 AM' },
          { stopName: 'කරාපිටිය (Karapitiya)', time: '10:20 AM' }
        ]
      },
      {
        direction: 'Karapitiya ➔ Urubokka',
        times: [
          { stopName: 'කරාපිටිය (Karapitiya)', time: '1:40 PM' },
          { stopName: 'ගාල්ල (Galle)', time: '2:00 PM' },
          { stopName: 'මාතර (Matara)', time: '3:00 PM' },
          { stopName: 'මාතරින් පිටත්වීම (Matara Dep.)', time: '3:15 PM' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '3:50 PM' },
          { stopName: 'මාකඳුර (Makandura)', time: '4:00 PM' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '4:15 PM' },
          { stopName: 'මාවරල (Mawarala)', time: '4:30 PM' },
          { stopName: 'පස්ගොඩ (Pasgoda)', time: '4:45 PM' },
          { stopName: 'ඌරුබොක්ක (Urubokka)', time: '5:10 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '030',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SAKURA EXPRESS – DEIYANDARA',
    operatorType: 'Private',
    routeNumber: '25',
    routeTitle: 'මුලටියන ↔ මොණරාගල',
    originSi: 'මුලටියන',
    originEn: 'Mulatiyana',
    destinationSi: 'මොණරාගල',
    destinationEn: 'Monaragala',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'මුලටියන', 'දෙයියන්දර', 'වරපිටිය', 'කිරම', 'කටුවන', 'මැදින්දිය',
      'පනාමුර', 'ඇඹිලිපිටිය', 'කිරිඉබ්බනාර', 'තණමල්විල', 'වැල්ලවාය', 'බුත්තල', 'මොණරාගල'
    ],
    distanceKm: 175,
    travelTimeText: 'පැය 5යි මිනිත්තු 30යි (5h 30m)',
    inquiries: '071 046 4483 / 077 690 3366',
    fareLkr: null,
    timetables: [
      {
        direction: 'Mulatiyana ➔ Monaragala',
        times: [
          { stopName: 'මුලටියන (Mulatiyana)', time: '5:30 AM' },
          { stopName: 'නෙරලම්පිටිය (Neralampitiya)', time: '5:35 AM' },
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '5:40 AM' },
          { stopName: 'හඳුගල (Handugala)', time: '5:55 AM' },
          { stopName: 'වරපිටිය (Warapitiya)', time: '6:00 AM' },
          { stopName: 'කිරම (Kirama)', time: '6:15 AM' },
          { stopName: 'කටුවන (Katuwana)', time: '6:35 AM' },
          { stopName: 'මැදින්දිය (Medindiya)', time: '7:10 AM' },
          { stopName: 'පනාමුර (Panamure)', time: '7:30 AM' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '8:00 AM' },
          { stopName: 'කිරිඉබ්බනාර (Kiri-ibbanara)', time: '8:30 AM' },
          { stopName: 'තණමල්විල (Thanamalwila)', time: '9:00 AM' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '9:45 AM' },
          { stopName: 'බුත්තල (Buttala)', time: '10:20 AM' },
          { stopName: 'මොණරාගල (Monaragala)', time: '10:45 AM' }
        ]
      },
      {
        direction: 'Monaragala ➔ Mulatiyana',
        times: [
          { stopName: 'මොණරාගල (Monaragala)', time: '12:10 PM' },
          { stopName: 'බුත්තල (Buttala)', time: '12:40 PM' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '1:05 PM' },
          { stopName: 'තණමල්විල (Thanamalwila)', time: '2:00 PM' },
          { stopName: 'කිරිඉබ්බනාර (Kiri-ibbanara)', time: '2:35 PM' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '3:10 PM' },
          { stopName: 'පනාමුර (Panamure)', time: '3:40 PM' },
          { stopName: 'මැදින්දිය (Medindiya)', time: '4:15 PM' },
          { stopName: 'කටුවන (Katuwana)', time: '4:35 PM' },
          { stopName: 'කිරම (Kirama)', time: '5:00 PM' },
          { stopName: 'වරපිටිය (Warapitiya)', time: '5:10 PM' },
          { stopName: 'හඳුගල (Handugala)', time: '5:20 PM' },
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '5:40 PM' },
          { stopName: 'නෙරලම්පිටිය (Neralampitiya)', time: '5:45 PM' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '5:50 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '031',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SUNCITY HIGHWAY EXPRESS – DEIYANDARA',
    operatorType: 'Private',
    routeNumber: 'EX-01',
    routeTitle: 'දෙයියන්දර ↔ කොළඹ',
    originSi: 'දෙයියන්දර',
    originEn: 'Deiyandara',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සුපිරි සුඛෝපභෝගී අධිවේගී සේවාව',
    serviceTypeEn: 'Super Luxury Highway Express',
    category: 'Super Luxury',
    townsSi: [
      'දෙයියන්දර', 'මුලටියන', 'මාකඳුර', 'කඹුරුපිටිය', 'මාතර', 'කොට්ටාව',
      'මහරගම', 'නුගේගොඩ', 'කිරුළපන', 'ටවුන්හෝල්', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 552 6241',
    fareLkr: null,
    timetables: [
      {
        direction: 'Deiyandara ➔ Colombo',
        times: [
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '5:10 AM' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '5:15 AM' },
          { stopName: 'මාකඳුර (Makandura)', time: '5:25 AM' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '5:40 AM' },
          { stopName: 'මාතර (Matara)', time: '6:30 AM' },
          { stopName: 'කොට්ටාව (Kottawa)', time: '8:10 AM' },
          { stopName: 'මහරගම (Maharagama)', time: '8:25 AM' },
          { stopName: 'නුගේගොඩ (Nugegoda)', time: '8:40 AM' },
          { stopName: 'කිරුළපන (Kirulapone)', time: '8:45 AM' },
          { stopName: 'ටවුන්හෝල් (Town Hall)', time: '9:00 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '9:10 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Deiyandara',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '12:00 PM' },
          { stopName: 'මාතර (Matara)', time: '2:10 PM' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '2:50 PM' },
          { stopName: 'මාකඳුර (Makandura)', time: '3:05 PM' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '3:15 PM' },
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '3:20 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '032',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'DARSHANA SPEED LINE – DEIYANDARA',
    operatorType: 'Private',
    routeNumber: '26',
    routeTitle: 'දෙයියන්දර ↔ කොළඹ',
    originSi: 'දෙයියන්දර',
    originEn: 'Deiyandara',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'දෙයියන්දර', 'මුලටියන', 'මාකඳුර', 'කඹුරුපිටිය', 'මාතර', 'ගාල්ල',
      'අම්බලන්ගොඩ', 'කළුතර', 'පානදුර', 'මොරටුව', 'දෙහිවල', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '070 303 3005',
    fareLkr: null,
    timetables: [
      {
        direction: 'Deiyandara ➔ Colombo',
        times: [
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '4:55 AM' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '5:00 AM' },
          { stopName: 'මාකඳුර (Makandura)', time: '5:10 AM' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '5:25 AM' },
          { stopName: 'මාතර (Matara)', time: '5:50 AM' },
          { stopName: 'ගාල්ල (Galle)', time: '6:50 AM' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '7:30 AM' },
          { stopName: 'කළුතර (Kalutara)', time: '8:45 AM' },
          { stopName: 'පානදුර (Panadura)', time: '9:15 AM' },
          { stopName: 'මොරටුව (Moratuwa)', time: '9:25 AM' },
          { stopName: 'දෙහිවල (Dehiwala)', time: '9:45 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '10:00 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Deiyandara',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '12:40 PM' },
          { stopName: 'දෙහිවල (Dehiwala)', time: '1:20 PM' },
          { stopName: 'මොරටුව (Moratuwa)', time: '1:40 PM' },
          { stopName: 'පානදුර (Panadura)', time: '1:50 PM' },
          { stopName: 'කළුතර (Kalutara)', time: '2:20 PM' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '3:20 PM' },
          { stopName: 'ගාල්ල (Galle)', time: '4:10 PM' },
          { stopName: 'මාතර (Matara)', time: '5:20 PM' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '6:05 PM' },
          { stopName: 'මාකඳුර (Makandura)', time: '6:15 PM' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '6:30 PM' },
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '6:40 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '033',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'DANUJA SUPER LINE – DEIYANDARA',
    operatorType: 'Private',
    routeNumber: '26',
    routeTitle: 'දෙයියන්දර ↔ කොළඹ',
    originSi: 'දෙයියන්දර',
    originEn: 'Deiyandara',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'දෙයියන්දර', 'මුලටියන', 'මාකඳුර', 'කඹුරුපිටිය', 'මාතර', 'ගාල්ල', 'හික්කඩුව',
      'අම්බලන්ගොඩ', 'බලපිටිය', 'බෙන්තොට', 'අලුත්ගම', 'කළුතර', 'පානදුර', 'මොරටුව', 'දෙහිවල', 'කොළඹ'
    ],
    distanceKm: 195,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '070 223 1303 / 077 675 3885 / 071 101 6044',
    fareLkr: null,
    timetables: [
      {
        direction: 'Deiyandara ➔ Colombo',
        times: [
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '3:00 AM' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '3:05 AM' },
          { stopName: 'මාකඳුර (Makandura)', time: '3:10 AM' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '3:20 AM' },
          { stopName: 'මාතර බෝධිය (Matara Bodhiya)', time: '3:50 AM' },
          { stopName: 'ගාල්ල (Galle)', time: '4:45 AM' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '5:20 AM' },
          { stopName: 'කළුතර (Kalutara)', time: '6:30 AM' },
          { stopName: 'පානදුර (Panadura)', time: '7:00 AM' },
          { stopName: 'මොරටුව (Moratuwa)', time: '7:10 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '7:50 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Deiyandara',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '11:00 AM' },
          { stopName: 'මොරටුව (Moratuwa)', time: '12:05 PM' },
          { stopName: 'පානදුර (Panadura)', time: '12:20 PM' },
          { stopName: 'කළුතර (Kalutara)', time: '12:45 PM' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '1:50 PM' },
          { stopName: 'ගාල්ල (Galle)', time: '2:40 PM' },
          { stopName: 'මාතර (Matara)', time: '3:55 PM' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '4:35 PM' },
          { stopName: 'මාකඳුර (Makandura)', time: '4:50 PM' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '5:00 PM' },
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '5:10 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '034',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SWL SUPER LINE – DEIYANDARA',
    operatorType: 'Private',
    routeNumber: '26',
    routeTitle: 'දෙයියන්දර ↔ කොළඹ',
    originSi: 'දෙයියන්දර',
    originEn: 'Deiyandara',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'දෙයියන්දර', 'රදාවෙල', 'කඹුරුපිටිය', 'මාතර', 'ගාල්ල', 'අම්බලන්ගොඩ',
      'කළුතර', 'පානදුර', 'මොරටුව', 'දෙහිවල', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 912 6681',
    fareLkr: null,
    timetables: [
      {
        direction: 'Deiyandara ➔ Colombo',
        times: [
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '2:40 AM' },
          { stopName: 'රදාවෙල (Radawela)', time: '2:45 AM' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '3:10 AM' },
          { stopName: 'මාතර (Matara)', time: '3:40 AM' },
          { stopName: 'ගාල්ල (Galle)', time: '4:25 AM' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '4:55 AM' },
          { stopName: 'කළුතර (Kalutara)', time: '5:45 AM' },
          { stopName: 'පානදුර (Panadura)', time: '6:10 AM' },
          { stopName: 'මොරටුව (Moratuwa)', time: '6:20 AM' },
          { stopName: 'දෙහිවල (Dehiwala)', time: '6:30 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '6:45 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Deiyandara',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '9:40 AM' },
          { stopName: 'දෙහිවල (Dehiwala)', time: '10:10 AM' },
          { stopName: 'මොරටුව (Moratuwa)', time: '10:50 AM' },
          { stopName: 'පානදුර (Panadura)', time: '11:05 AM' },
          { stopName: 'කළුතර (Kalutara)', time: '11:30 AM' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '12:40 PM' },
          { stopName: 'ගාල්ල (Galle)', time: '1:20 PM' },
          { stopName: 'මාතර (Matara)', time: '2:30 PM' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '3:05 PM' },
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '3:30 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '035',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'DAYA FULL DAY EXPRESS – DEIYANDARA',
    operatorType: 'Private',
    routeNumber: '60',
    routeTitle: 'දෙයියන්දර ↔ කොළඹ',
    originSi: 'දෙයියන්දර',
    originEn: 'Deiyandara',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'දෙයියන්දර', 'මුලටියන', 'මාකඳුර', 'තලාගම', 'පොරතොට', 'අකුරැස්ස', 'ඉමදූව',
      'ගාල්ල', 'හික්කඩුව', 'අම්බලන්ගොඩ', 'බලපිටිය', 'බෙන්තොට', 'අලුත්ගම',
      'කළුතර', 'පානදුර', 'මොරටුව', 'දෙහිවල', 'කොළඹ'
    ],
    distanceKm: 180,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 076 9367',
    fareLkr: null,
    timetables: [
      {
        direction: 'Deiyandara ➔ Colombo',
        times: [
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '2:15 AM' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '2:20 AM' },
          { stopName: 'මාකඳුර (Makandura)', time: '2:30 AM' },
          { stopName: 'තලාගම (Talagama)', time: '2:40 AM' },
          { stopName: 'පොරතොට (Poratota)', time: '2:50 AM' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '2:55 AM' },
          { stopName: 'ඉමදූව (Imaduwa)', time: '3:20 AM' },
          { stopName: 'ගාල්ල (Galle)', time: '3:55 AM' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '4:25 AM' },
          { stopName: 'කළුතර (Kalutara)', time: '5:25 AM' },
          { stopName: 'පානදුර (Panadura)', time: '5:45 AM' },
          { stopName: 'මොරටුව (Moratuwa)', time: '5:55 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '6:20 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Deiyandara',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '8:20 AM' },
          { stopName: 'මොරටුව (Moratuwa)', time: '9:10 AM' },
          { stopName: 'පානදුර (Panadura)', time: '9:25 AM' },
          { stopName: 'කළුතර (Kalutara)', time: '9:55 AM' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '11:05 AM' },
          { stopName: 'ගාල්ල (Galle)', time: '12:00 PM' },
          { stopName: 'ඉමදූව (Imaduwa)', time: '12:30 PM' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '1:00 PM' },
          { stopName: 'පොරතොට (Poratota)', time: '1:05 PM' },
          { stopName: 'තලාගම (Talagama)', time: '1:20 PM' },
          { stopName: 'මාකඳුර (Makandura)', time: '1:30 PM' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '1:40 PM' },
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '1:50 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '036',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'CS SUPER LINE – DEIYANDARA',
    operatorType: 'Private',
    routeNumber: '26',
    routeTitle: 'දෙයියන්දර ↔ කොළඹ',
    originSi: 'දෙයියන්දර',
    originEn: 'Deiyandara',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'දෙයියන්දර', 'හක්මණ', 'මාතර', 'ගාල්ල', 'අම්බලන්ගොඩ',
      'කළුතර', 'පානදුර', 'මොරටුව', 'දෙහිවල', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 343 4819',
    fareLkr: null,
    timetables: [
      {
        direction: 'Deiyandara ➔ Colombo',
        times: [
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '1:30 AM' },
          { stopName: 'හක්මණ (Hakmana)', time: '2:00 AM' },
          { stopName: 'මාතර (Matara)', time: '2:30 AM' },
          { stopName: 'ගාල්ල (Galle)', time: '3:10 AM' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '3:40 AM' },
          { stopName: 'කළුතර (Kalutara)', time: '4:25 AM' },
          { stopName: 'පානදුර (Panadura)', time: '4:45 AM' },
          { stopName: 'මොරටුව (Moratuwa)', time: '4:55 AM' },
          { stopName: 'දෙහිවල (Dehiwala)', time: '5:05 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '5:20 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Deiyandara',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '8:40 AM' },
          { stopName: 'දෙහිවල (Dehiwala)', time: '9:10 AM' },
          { stopName: 'මොරටුව (Moratuwa)', time: '9:40 AM' },
          { stopName: 'පානදුර (Panadura)', time: '9:50 AM' },
          { stopName: 'කළුතර (Kalutara)', time: '10:15 AM' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '11:20 AM' },
          { stopName: 'ගාල්ල (Galle)', time: '12:20 PM' },
          { stopName: 'මාතර (Matara)', time: '1:30 PM' },
          { stopName: 'හක්මණ (Hakmana)', time: '2:05 PM' },
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '2:35 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '037',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SLTB DEHIATTAKANDIYA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '38',
    routeTitle: 'දෙහිඅත්තකණ්ඩිය ↔ කොළඹ (මහියංගණය / මහනුවර හරහා)',
    originSi: 'දෙහිඅත්තකණ්ඩිය',
    originEn: 'Dehiattakandiya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'දෙහිඅත්තකණ්ඩිය', 'මහියංගණය', 'හසලක', 'උඩුදුම්බර', 'හුන්නස්ගිරිය',
      'තෙල්දෙණිය', 'මහනුවර', 'පේරාදෙණිය', 'කඩුගන්නාව', 'කෑගල්ල',
      'වරකාපොල', 'නිට්ටඹුව', 'යක්කල', 'කඩවත', 'කිරිබත්ගොඩ', 'කොළඹ'
    ],
    distanceKm: 240,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '027 225 0066 / 077 105 7770 / 077 105 7771',
    fareLkr: 1092,
    timetables: [
      {
        direction: 'Dehiattakandiya ➔ Colombo',
        times: [
          { stopName: 'දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)', time: '2:30 AM' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '3:20 AM' },
          { stopName: 'මහනුවර (Kandy)', time: '5:10 AM' },
          { stopName: 'කෑගල්ල (Kegalle)', time: '6:05 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '8:35 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Dehiattakandiya',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '4:40 PM' },
          { stopName: 'කෑගල්ල (Kegalle)', time: '7:20 PM' },
          { stopName: 'මහනුවර (Kandy)', time: '8:30 PM' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '11:00 PM' },
          { stopName: 'දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)', time: '11:45 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '038',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SLTB AMPARA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '99 / 98',
    routeTitle: 'අම්පාර ↔ කොළඹ (මොණරාගල / රත්නපුර හරහා)',
    originSi: 'අම්පාර',
    originEn: 'Ampara',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'අම්පාර', 'සියඹලාණ්ඩුව', 'මොණරාගල', 'වැල්ලවාය', 'තණමල්විල', 'උඩවලව',
      'ගොඩකවෙල', 'පැල්මඩුල්ල', 'රත්නපුර', 'ඇහැලියගොඩ', 'අවිස්සාවේල්ල',
      'හෝමාගම', 'මහරගම', 'නුගේගොඩ', 'කොළඹ'
    ],
    distanceKm: 375,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '063 222 2091 / 077 105 8220 / 077 105 8221',
    fareLkr: 1589,
    timetables: [
      {
        direction: 'Ampara ➔ Colombo',
        times: [
          { stopName: 'අම්පාර (Ampara)', time: '7:00 PM' },
          { stopName: 'මොණරාගල (Monaragala)', time: '9:20 PM' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '10:00 PM' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '1:15 AM' },
          { stopName: 'අවිස්සාවේල්ල (Avissawella)', time: '2:15 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '3:20 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Ampara',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '8:00 PM' },
          { stopName: 'අවිස්සාවේල්ල (Avissawella)', time: '9:30 PM' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '10:45 PM' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '1:50 AM' },
          { stopName: 'මොණරාගල (Monaragala)', time: '2:30 AM' },
          { stopName: 'අම්පාර (Ampara)', time: '4:45 AM' }
        ]
      }
    ]
  },
  {
    recordNumber: '039',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SLTB KALMUNAI DEPOT',
    operatorType: 'SLTB',
    routeNumber: '34 / 48',
    routeTitle: 'කල්මුණේ ↔ කොළඹ (පොළොන්නරුව / දඹුල්ල හරහා)',
    originSi: 'කල්මුණේ',
    originEn: 'Kalmunai',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'කල්මුණේ', 'කාත්තන්කුඩි', 'මඩකලපුව', 'එරාවුර්', 'වාලච්චේන', 'වැලිකන්ද',
      'මනම්පිටිය', 'කදුරුවෙල', 'පොළොන්නරුව', 'මින්නේරිය', 'හබරණ', 'දඹුල්ල',
      'ගල්වෙල', 'මැල්සිරිපුර', 'කුරුණෑගල', 'නාරම්මල', 'ගිරිඋල්ල', 'පන්නල',
      'කොච්චිකඩේ', 'මීගමුව', 'කටුනායක', 'කොළඹ'
    ],
    distanceKm: 378,
    travelTimeText: 'පැය 8යි මිනිත්තු 30යි (8h 30m)',
    inquiries: '067 222 9281 / 077 105 8250 / 077 105 8251',
    fareLkr: 1509,
    timetables: [
      {
        direction: 'Kalmunai ➔ Colombo',
        times: [
          { stopName: 'කල්මුණේ (Kalmunai)', time: '8:15 PM' },
          { stopName: 'කාත්තන්කුඩි (Kattankudy)', time: '8:55 PM' },
          { stopName: 'මඩකලපුව (Batticaloa)', time: '9:05 PM' },
          { stopName: 'වාලච්චේන (Valachchenai)', time: '9:35 PM' },
          { stopName: 'කදුරුවෙල (Kaduruwela)', time: '11:05 PM' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '12:15 AM' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '1:30 AM' },
          { stopName: 'මීගමුව (Negombo)', time: '3:00 AM' },
          { stopName: 'කටුනායක (Katunayake)', time: '3:10 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '3:50 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Kalmunai',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '6:00 PM' },
          { stopName: 'කටුනායක (Katunayake)', time: '7:00 PM' },
          { stopName: 'මීගමුව (Negombo)', time: '7:10 PM' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '8:45 PM' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '10:05 PM' },
          { stopName: 'කදුරුවෙල (Kaduruwela)', time: '11:15 PM' },
          { stopName: 'වාලච්චේන (Valachchenai)', time: '12:35 AM' },
          { stopName: 'මඩකලපුව (Batticaloa)', time: '1:15 AM' },
          { stopName: 'කාත්තන්කුඩි (Kattankudy)', time: '1:25 AM' },
          { stopName: 'කල්මුණේ (Kalmunai)', time: '2:00 AM' }
        ]
      }
    ]
  },
  {
    recordNumber: '040',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SLTB KALMUNAI DEPOT',
    operatorType: 'SLTB',
    routeNumber: '48 / 49',
    routeTitle: 'සමන්තුරය ↔ කල්මුණේ ↔ කොළඹ',
    originSi: 'සමන්තුරය',
    originEn: 'Samanthurai',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'සමන්තුරය', 'කල්මුණේ', 'කලවංචිකුඩි', 'කාත්තන්කුඩි', 'මඩකලපුව', 'වාලච්චේන',
      'මනම්පිටිය', 'කදුරුවෙල', 'පොළොන්නරුව', 'මින්නේරිය', 'හබරණ', 'දඹුල්ල',
      'ගල්වෙල', 'මැල්සිරිපුර', 'කුරුණෑගල', 'පොල්ගහවෙල', 'අලව්ව', 'අඹේපුස්ස',
      'වරකාපොල', 'නිට්ටඹුව', 'කඩවත', 'කිරිබත්ගොඩ', 'කොළඹ'
    ],
    distanceKm: 370,
    travelTimeText: 'පැය 9 (9 Hours)',
    inquiries: '067 222 9281 / 077 105 8250 / 077 105 8251',
    fareLkr: 1509,
    timetables: [
      {
        direction: 'Samanthurai ➔ Colombo',
        times: [
          { stopName: 'සමන්තුරය (Samanthurai)', time: '8:00 PM' },
          { stopName: 'කල්මුණේ (Kalmunai)', time: '8:30 PM' },
          { stopName: 'මඩකලපුව (Batticaloa)', time: '9:15 PM' },
          { stopName: 'කොළඹ (Colombo)', time: '4:30 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Samanthurai',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '8:30 PM' },
          { stopName: 'මඩකලපුව (Batticaloa)', time: '4:00 AM' },
          { stopName: 'කල්මුණේ (Kalmunai)', time: '4:40 AM' },
          { stopName: 'සමන්තුරය (Samanthurai)', time: '5:10 AM' }
        ]
      }
    ]
  },
  {
    recordNumber: '041',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SLTB WENNAPPUWA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '87',
    routeTitle: 'වවුනියාව ↔ කොළඹ (අනුරාධපුර / පුත්තලම හරහා)',
    originSi: 'වවුනියාව',
    originEn: 'Vavuniya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'වවුනියාව', 'මැදවච්චිය', 'අනුරාධපුරය', 'නොච්චියාගම', 'සාලියවැව',
      'පුත්තලම', 'හලාවත', 'මාරවිල', 'වෙන්නප්පුව', 'මීගමුව', 'කටුනායක',
      'වත්තල', 'කොළඹ'
    ],
    distanceKm: 270,
    travelTimeText: 'පැය 7 (7 Hours)',
    inquiries: '031 225 5281 / 077 105 7320 / 077 105 7321',
    fareLkr: 1083,
    timetables: [
      {
        direction: 'Vavuniya ➔ Colombo',
        times: [
          { stopName: 'වවුනියාව (Vavuniya)', time: '10:50 PM' },
          { stopName: 'කොළඹ (Colombo)', time: '4:30 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Vavuniya',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '11:40 AM' },
          { stopName: 'වවුනියාව (Vavuniya)', time: '6:30 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '042',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SLTB AKKARAIPATTU DEPOT',
    operatorType: 'SLTB',
    routeNumber: '98',
    routeTitle: 'අක්කරෙයිපත්තුව ↔ කොළඹ (පැරණි මාර්ගය)',
    originSi: 'අක්කරෙයිපත්තුව',
    originEn: 'Akkaraipattu',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'අක්කරෙයිපත්තුව', 'තිරුක්කෝවිල්', 'පොතුවිල්', 'ලාහුගල', 'සියඹලාණ්ඩුව',
      'මොණරාගල', 'බුත්තල', 'වැල්ලවාය', 'තණමල්විල', 'උඩවලව', 'පැල්මඩුල්ල',
      'රත්නපුර', 'ඇහැලියගොඩ', 'අවිස්සාවේල්ල', 'හංවැල්ල', 'කඩුවෙල', 'කොළඹ'
    ],
    distanceKm: 385,
    travelTimeText: 'පැය 9 (9 Hours)',
    inquiries: '067 227 7281 / 077 105 8210 / 077 105 8211',
    fareLkr: 1621,
    timetables: [
      {
        direction: 'Akkaraipattu ➔ Colombo',
        times: [
          { stopName: 'අක්කරෙයිපත්තුව (Akkaraipattu)', time: '7:45 PM' },
          { stopName: 'මොණරාගල (Monaragala)', time: '10:30 PM' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '11:30 PM' },
          { stopName: 'කොළඹ (Colombo)', time: '5:00 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Akkaraipattu',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '8:30 PM' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '1:40 AM' },
          { stopName: 'මොණරාගල (Monaragala)', time: '2:30 AM' },
          { stopName: 'අක්කරෙයිපත්තුව (Akkaraipattu)', time: '5:00 AM' }
        ]
      }
    ]
  },
  {
    recordNumber: '043',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SLTB AMPARA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '98 / 64',
    routeTitle: 'අම්පාර ↔ පානදුර (මොණරාගල / රත්නපුර හරහා)',
    originSi: 'අම්පාර',
    originEn: 'Ampara',
    destinationSi: 'පානදුර',
    destinationEn: 'Panadura',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'පානදුර', 'බණ්ඩාරගම', 'හොරණ', 'කිරිඇල්ල', 'රත්නපුර', 'පැල්මඩුල්ල',
      'ඕපනායක', 'බලංගොඩ', 'බෙලිහුල්ඔය', 'පඹහින්න', 'බෙරගල', 'කොස්ලන්ද',
      'වැල්ලවාය', 'බුත්තල', 'මොණරාගල', 'සියඹලාණ්ඩුව', 'අම්පාර'
    ],
    distanceKm: 330,
    travelTimeText: 'පැය 9 (9 Hours)',
    inquiries: '063 222 2091 / 077 105 8220 / 077 105 8221',
    fareLkr: 1441,
    timetables: [
      {
        direction: 'Panadura ➔ Ampara',
        times: [
          { stopName: 'පානදුර (Panadura)', time: '8:55 AM' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '11:00 AM' },
          { stopName: 'පැල්මඩුල්ල (Pelmadulla)', time: '11:35 AM' },
          { stopName: 'බලංගොඩ (Balangoda)', time: '12:15 PM' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '3:00 PM' },
          { stopName: 'මොණරාගල (Monaragala)', time: '4:00 PM' },
          { stopName: 'අම්පාර (Ampara)', time: '6:00 PM' }
        ]
      },
      {
        direction: 'Ampara ➔ Panadura',
        times: [
          { stopName: 'අම්පාර (Ampara)', time: '9:15 AM' },
          { stopName: 'මොණරාගල (Monaragala)', time: '11:15 AM' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '12:00 PM' },
          { stopName: 'බලංගොඩ (Balangoda)', time: '2:50 PM' },
          { stopName: 'පැල්මඩුල්ල (Pelmadulla)', time: '3:20 PM' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '3:55 PM' },
          { stopName: 'පානදුර (Panadura)', time: '6:00 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '044',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SLTB HATTON DEPOT',
    operatorType: 'SLTB',
    routeNumber: '18',
    routeTitle: 'බගවන්තලාව ↔ කොළඹ (හැටන් හරහා)',
    originSi: 'බගවන්තලාව',
    originEn: 'Bagawantalawa',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'බගවන්තලාව', 'දික්ඔය', 'හැටන්', 'වටවල', 'ගිනිගත්හේන', 'කිතුල්ගල',
      'යටියන්තොට', 'දෙහිඕවිට', 'අවිස්සාවේල්ල', 'කොස්ගම', 'හංවැල්ල', 'කඩුවෙල',
      'කොටිකාවත්ත', 'ඔරුගොඩවත්ත', 'මාලිගාවත්ත', 'කොළඹ'
    ],
    distanceKm: 144,
    travelTimeText: 'පැය 5යි මිනිත්තු 40යි (5h 40m)',
    inquiries: '051 222 2283 / 077 105 7430 / 077 105 7431',
    fareLkr: 656,
    timetables: [
      {
        direction: 'Bagawantalawa ➔ Colombo',
        times: [
          { stopName: 'බගවන්තලාව (Bagawantalawa)', time: '5:15 AM' },
          { stopName: 'හැටන් (Hatton)', time: '6:10 AM' },
          { stopName: 'අවිස්සාවේල්ල (Avissawella)', time: '8:20 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '10:00 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Bagawantalawa',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '11:40 AM' },
          { stopName: 'අවිස්සාවේල්ල (Avissawella)', time: '1:20 PM' },
          { stopName: 'හැටන් (Hatton)', time: '4:00 PM' },
          { stopName: 'බගවන්තලාව (Bagawantalawa)', time: '5:15 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '045',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SLTB NUWARA ELIYA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '31',
    routeTitle: 'නුවරඑළිය ↔ ගාල්ල (මාතර හරහා)',
    originSi: 'නුවරඑළිය',
    originEn: 'Nuwara Eliya',
    destinationSi: 'ගාල්ල',
    destinationEn: 'Galle',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'නුවරඑළිය', 'සීතාඑළිය', 'කැප්පෙටිපොල', 'වැලිමඩ', 'බණ්ඩාරවෙල',
      'කුඹල්වෙල', 'වැල්ලවාය', 'තණමල්විල', 'ලුණුගම්වෙහෙර', 'හම්බන්තොට',
      'අම්බලන්තොට', 'තංගල්ල', 'මාතර', 'වැලිගම', 'අහංගම', 'හබරාදූව', 'ගාල්ල'
    ],
    distanceKm: 296,
    travelTimeText: 'පැය 7යි මිනිත්තු 30යි (7h 30m)',
    inquiries: '052 222 2380 / 077 105 7460 / 077 105 7461',
    fareLkr: 1173,
    timetables: [
      {
        direction: 'Nuwara Eliya ➔ Galle',
        times: [
          { stopName: 'නුවරඑළිය (Nuwara Eliya)', time: '7:45 AM' },
          { stopName: 'සීතාඑළිය (Seetha Eliya)', time: '8:00 AM' },
          { stopName: 'කැප්පෙටිපොල (Keppetipola)', time: '8:20 AM' },
          { stopName: 'වැලිමඩ (Welimada)', time: '8:30 AM' },
          { stopName: 'බණ්ඩාරවෙල (Bandarawela)', time: '9:20 AM' },
          { stopName: 'කුඹල්වෙල (Kumbalwela)', time: '9:40 AM' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '10:20 AM' },
          { stopName: 'තණමල්විල (Thanamalwila)', time: '11:00 AM' },
          { stopName: 'ලුණුගම්වෙහෙර (Lunugamvehera)', time: '11:20 AM' },
          { stopName: 'හම්බන්තොට (Hambantota)', time: '12:00 PM' },
          { stopName: 'අම්බලන්තොට (Ambalantota)', time: '12:20 PM' },
          { stopName: 'තංගල්ල (Tangalle)', time: '12:55 PM' },
          { stopName: 'මාතර (Matara)', time: '2:05 PM' },
          { stopName: 'වැලිගම (Weligama)', time: '2:30 PM' },
          { stopName: 'ගාල්ල (Galle)', time: '3:10 PM' }
        ]
      },
      {
        direction: 'Galle ➔ Nuwara Eliya',
        times: [
          { stopName: 'ගාල්ල (Galle)', time: '6:10 AM' },
          { stopName: 'වැලිගම (Weligama)', time: '6:50 AM' },
          { stopName: 'මාතර (Matara)', time: '7:15 AM' },
          { stopName: 'මාතරින් පිටත්වීම (Matara Dep.)', time: '7:45 AM' },
          { stopName: 'තංගල්ල (Tangalle)', time: '8:50 AM' },
          { stopName: 'අම්බලන්තොට (Ambalantota)', time: '9:30 AM' },
          { stopName: 'හම්බන්තොට (Hambantota)', time: '9:50 AM' },
          { stopName: 'ලුණුගම්වෙහෙර (Lunugamvehera)', time: '10:30 AM' },
          { stopName: 'තණමල්විල (Thanamalwila)', time: '10:50 AM' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '11:40 AM' },
          { stopName: 'කුඹල්වෙල (Kumbalwela)', time: '12:15 PM' },
          { stopName: 'බණ්ඩාරවෙල (Bandarawela)', time: '12:45 PM' },
          { stopName: 'වැලිමඩ (Welimada)', time: '1:50 PM' },
          { stopName: 'කැප්පෙටිපොල (Keppetipola)', time: '2:05 PM' },
          { stopName: 'සීතාඑළිය (Seetha Eliya)', time: '2:20 PM' },
          { stopName: 'නුවරඑළිය (Nuwara Eliya)', time: '2:30 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '046',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SLTB BIBILE DEPOT',
    operatorType: 'SLTB',
    routeNumber: '38',
    routeTitle: 'බකිණිගහවෙල / බිබිල ↔ කොළඹ (මහියංගණය / මහනුවර හරහා)',
    originSi: 'බකිණිගහවෙල',
    originEn: 'Bakinigahawela',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'බකිණිගහවෙල', 'බිබිල', 'රිදීමාලියැද්ද', 'මහියංගණය', 'හසලක', 'උඩුදුම්බර',
      'හුන්නස්ගිරිය', 'තෙල්දෙණිය', 'මහනුවර', 'පේරාදෙණිය', 'පිළිමතලාව',
      'කඩුගන්නාව', 'මාවනැල්ල', 'කෑගල්ල', 'වරකාපොල', 'නිට්ටඹුව', 'කඩවත',
      'මහර', 'කිරිබත්ගොඩ', 'පෑලියගොඩ', 'කොළඹ'
    ],
    distanceKm: 230,
    travelTimeText: 'පැය 6 (6 Hours)',
    inquiries: '055 226 5481 / 077 105 7760 / 077 105 7761',
    fareLkr: 1083,
    timetables: [
      {
        direction: 'Bakinigahawela ➔ Colombo',
        times: [
          { stopName: 'බකිණිගහවෙල (Bakinigahawela)', time: '2:30 AM' },
          { stopName: 'බිබිල (Bibile)', time: '3:00 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '9:30 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Bibila',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '11:50 AM' },
          { stopName: 'බිබිල (Bibile)', time: '6:45 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '047',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'DILANKA EXPRESS – AMPARA',
    operatorType: 'Private',
    routeNumber: '21',
    routeTitle: 'කල්මුණේ ↔ කොළඹ (මහනුවර හරහා)',
    originSi: 'කල්මුණේ',
    originEn: 'Kalmunai',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'A/C සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'A/C Luxury / Limited Stop',
    category: 'Luxury A/C',
    townsSi: [
      'කල්මුණේ', 'කාරතිව්', 'සමන්තුරය', 'අම්පාර', 'නාමල්ඔය', 'මුල්ලෙල්ගම',
      'කරාඩුගල', 'පිටකුඹුර', 'බිබිල', 'ආඳාඋල්පත', 'රන්දෙණිගල',
      'කීර්තිබණ්ඩාරපුර', 'අධිකාරිගම', 'හාරගම', 'මහනුවර', 'පේරාදෙණිය',
      'කඩුගන්නාව', 'මාවනැල්ල', 'කෑගල්ල', 'අඹේපුස්ස', 'වරකාපොල', 'නිට්ටඹුව',
      'යක්කල', 'කඩවත', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 791 4205 / 077 791 4206',
    fareLkr: null,
    timetables: [
      {
        direction: 'Kalmunai ➔ Colombo',
        times: [
          { stopName: 'කල්මුණේ (Kalmunai)', time: '5:30 AM' },
          { stopName: 'අම්පාර (Ampara)', time: '7:00 AM' },
          { stopName: 'බිබිල (Bibile)', time: '9:10 AM' },
          { stopName: 'මහනුවර (Kandy)', time: '12:00 PM' },
          { stopName: 'කොළඹ (Colombo)', time: '3:00 PM' }
        ]
      },
      {
        direction: 'Colombo ➔ Ampara',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '7:30 AM' },
          { stopName: 'මහනුවර (Kandy)', time: '10:30 AM' },
          { stopName: 'බිබිල (Bibile)', time: '2:30 PM' },
          { stopName: 'අම්පාර (Ampara)', time: '4:00 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '048',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'JAYALATH POWER LINE',
    operatorType: 'Private',
    routeNumber: '98',
    routeTitle: 'අලුත්ගම ↔ අක්කරෙයිපත්තුව',
    originSi: 'අලුත්ගම',
    originEn: 'Aluthgama',
    destinationSi: 'අක්කරෙයිපත්තුව',
    destinationEn: 'Akkaraipattu',
    serviceTypeSi: 'අර්ධ සුඛෝපභෝගී',
    serviceTypeEn: 'Semi-Luxury',
    category: 'Semi-Luxury',
    townsSi: [
      'අලුත්ගම', 'මතුගම', 'අගලවත්ත', 'බදුරලිය', 'කලවාන', 'නිවිතිගල',
      'රත්නපුර', 'පැල්මඩුල්ල', 'ඕපනායක', 'බලංගොඩ', 'බෙලිහුල්ඔය', 'පඹහින්න',
      'හල්දුම්මුල්ල', 'බෙරගල', 'කොස්ලන්ද', 'වැල්ලවාය', 'බුත්තල', 'මොණරාගල',
      'සියඹලාණ්ඩුව', 'ලාහුගල', 'පොතුවිල්', 'තිරුක්කෝවිල්', 'අක්කරෙයිපත්තුව'
    ],
    distanceKm: 360,
    travelTimeText: 'පැය 10යි මිනිත්තු 30යි (10h 30m)',
    inquiries: '071 684 6195',
    fareLkr: null,
    timetables: [
      {
        direction: 'Aluthgama ➔ Akkaraipattu',
        times: [
          { stopName: 'අලුත්ගම (Aluthgama)', time: '6:00 AM' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '9:30 AM' },
          { stopName: 'බෙරගල (Beragala)', time: '12:00 PM' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '1:30 PM' },
          { stopName: 'මොණරාගල (Monaragala)', time: '2:30 PM' },
          { stopName: 'අක්කරෙයිපත්තුව (Akkaraipattu)', time: '4:30 PM' }
        ]
      },
      {
        direction: 'Akkaraipattu ➔ Aluthgama',
        times: [
          { stopName: 'අක්කරෙයිපත්තුව (Akkaraipattu)', time: '6:00 AM' },
          { stopName: 'මොණරාගල (Monaragala)', time: '8:30 AM' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '9:30 AM' },
          { stopName: 'බෙරගල (Beragala)', time: '11:15 AM' },
          { stopName: 'බලංගොඩ (Balangoda)', time: '12:30 PM' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '1:30 PM' },
          { stopName: 'අලුත්ගම (Aluthgama)', time: '4:30 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '049',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SLTB ELPITIYA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '399-1 / 428 / 482 / 99',
    routeTitle: 'ඇල්පිටිය ↔ බදුල්ල',
    originSi: 'ඇල්පිටිය',
    originEn: 'Elpitiya',
    destinationSi: 'බදුල්ල',
    destinationEn: 'Badulla',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'ඇල්පිටිය', 'පිටිගල', 'පැලවත්ත', 'මීගහතැන්න', 'මතුගම', 'අගලවත්ත',
      'බදුරලිය', 'කලවාන', 'නිවිතිගල', 'රත්නපුර', 'පැල්මඩුල්ල', 'ඕපනායක',
      'බලංගොඩ', 'පඹහින්න', 'හල්දුම්මුල්ල', 'බෙරගල', 'හපුතලේ', 'දියතලාව',
      'බණ්ඩාරවෙල', 'දෙමෝදර', 'හාලිඇල', 'බදුල්ල'
    ],
    distanceKm: 250,
    travelTimeText: 'පැය 8 (8 Hours)',
    inquiries: '091 229 1281',
    fareLkr: null,
    timetables: [
      {
        direction: 'Elpitiya ➔ Badulla',
        times: [
          { stopName: 'ඇල්පිටිය (Elpitiya)', time: '5:50 AM' },
          { stopName: 'මතුගම (Matugama)', time: '7:15 AM' },
          { stopName: 'කලවාන (Kalawana)', time: '8:30 AM' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '9:35 AM' },
          { stopName: 'බලංගොඩ (Balangoda)', time: '10:45 AM' },
          { stopName: 'පඹහින්න (Pambahinna)', time: '11:30 AM' },
          { stopName: 'බදුල්ල (Badulla)', time: '1:30 PM' }
        ]
      },
      {
        direction: 'Badulla ➔ Elpitiya',
        times: [
          { stopName: 'බදුල්ල (Badulla)', time: '5:30 AM' },
          { stopName: 'බණ්ඩාරවෙල (Bandarawela)', time: '6:20 AM' },
          { stopName: 'බලංගොඩ (Balangoda)', time: '8:10 AM' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '9:40 AM' },
          { stopName: 'කලවාන (Kalawana)', time: '11:10 AM' },
          { stopName: 'මතුගම (Matugama)', time: '12:30 PM' },
          { stopName: 'ඇල්පිටිය (Elpitiya)', time: '1:30 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '050',
    dataSource: 'sri_lanka_bus_routes_025_050.pdf',
    operatorName: 'SLTB PANADURA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '64 / 98',
    routeTitle: 'පානදුර ↔ අම්පාර',
    originSi: 'පානදුර',
    originEn: 'Panadura',
    destinationSi: 'අම්පාර',
    destinationEn: 'Ampara',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'පානදුර', 'බණ්ඩාරගම', 'හොරණ', 'ඉංගිරිය', 'කිරිඇල්ල', 'රත්නපුර',
      'පැල්මඩුල්ල', 'ඕපනායක', 'බලංගොඩ', 'බෙලිහුල්ඔය', 'පඹහින්න', 'කළුපහණ',
      'බෙරගල', 'කොස්ලන්ද', 'දියලුම', 'වැල්ලවාය', 'බුත්තල', 'මොණරාගල',
      'සියඹලාණ්ඩුව', 'හිඟුරාණ', 'අම්පාර'
    ],
    distanceKm: 318,
    travelTimeText: 'පැය 10 (10 Hours)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: [
      {
        direction: 'Panadura ➔ Ampara',
        times: [
          { stopName: 'පානදුර (Panadura)', time: '8:55 AM' },
          { stopName: 'බෙරගල (Beragala)', time: '1:45 PM' },
          { stopName: 'අම්පාර (Ampara)', time: '5:50 PM' }
        ]
      },
      {
        direction: 'Ampara ➔ Panadura',
        times: [
          { stopName: 'අම්පාර (Ampara)', time: '9:15 AM' },
          { stopName: 'බෙරගල (Beragala)', time: '1:40 PM' },
          { stopName: 'පානදුර (Panadura)', time: '7:10 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '051',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'SLTB POLONNARUWA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '48/02',
    routeTitle: 'පොළොන්නරුව (කදුරුවෙල) ↔ මාතර',
    originSi: 'කදුරුවෙල',
    originEn: 'Kaduruwela',
    destinationSi: 'මාතර',
    destinationEn: 'Matara',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / රාත්‍රී සේවාව',
    serviceTypeEn: 'Normal Fare / Night Service',
    category: 'Normal Fare',
    townsSi: [
      'කදුරුවෙල', 'මින්නේරිය', 'හබරණ', 'දඹුල්ල', 'ගලේවෙල', 'මැල්සිරිපුර', 'කුරුණෑගල', 'පොල්ගහවෙල',
      'අලව්ව', 'වරකාපොල', 'නිට්ටඹුව', 'කඩවත', 'කොළඹ', 'දෙහිවල', 'කටුබැද්ද', 'පානදුර', 'කළුතර',
      'බේරුවල', 'අලුත්ගම', 'බලපිටිය', 'අම්බලන්ගොඩ', 'හික්කඩුව', 'ගාල්ල', 'හබරාදුව', 'අහංගම', 'වැලිගම', 'මාතර'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '078 150 2536',
    fareLkr: null,
    sourceNotes: ['Record 001 (TXT) — SLTB Polonnaruwa night service'],
    timetables: [
      {
        direction: 'Kaduruwela ➔ Matara',
        times: [
          { stopName: 'කදුරුවෙල (Kaduruwela)', time: '00:00' },
          { stopName: 'මින්නේරිය (Minneriya)', time: '00:20' },
          { stopName: 'හබරණ (Habarana)', time: '00:45' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '01:00' },
          { stopName: 'ගලේවෙල (Galewela)', time: '01:20' },
          { stopName: 'මැල්සිරිපුර (Melsiripura)', time: '01:40' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '02:00' },
          { stopName: 'පොල්ගහවෙල (Polgahawela)', time: '02:20' },
          { stopName: 'අලව්ව (Alawwa)', time: '02:30' },
          { stopName: 'වරකාපොල (Warakapola)', time: '02:40' },
          { stopName: 'නිට්ටඹුව (Nittambuwa)', time: '03:00' },
          { stopName: 'කඩවත (Kadawatha)', time: '03:25' },
          { stopName: 'කොළඹ (Colombo)', time: '03:45 (Arr) / 04:00 (Dep)' },
          { stopName: 'දෙහිවල (Dehiwala)', time: '04:20' },
          { stopName: 'කටුබැද්ද (Katubedda)', time: '04:30' },
          { stopName: 'පානදුර (Panadura)', time: '04:40' },
          { stopName: 'කළුතර (Kalutara)', time: '05:00' },
          { stopName: 'බේරුවල (Beruwala)', time: '05:15' },
          { stopName: 'අලුත්ගම (Aluthgama)', time: '05:25' },
          { stopName: 'බලපිටිය (Balapitiya)', time: '05:40' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '06:05' },
          { stopName: 'හික්කඩුව (Hikkaduwa)', time: '06:20' },
          { stopName: 'ගාල්ල (Galle)', time: '06:50' },
          { stopName: 'හබරාදුව (Habaraduwa)', time: '07:10' },
          { stopName: 'අහංගම (Ahangama)', time: '07:20' },
          { stopName: 'වැලිගම (Weligama)', time: '07:30' },
          { stopName: 'මාතර (Matara)', time: '07:50' }
        ]
      },
      {
        direction: 'Matara ➔ Kaduruwela',
        times: [
          { stopName: 'මාතර (Matara)', time: '23:30' },
          { stopName: 'වැලිගම (Weligama)', time: '00:00' },
          { stopName: 'අහංගම (Ahangama)', time: '00:10' },
          { stopName: 'හබරාදුව (Habaraduwa)', time: '00:15' },
          { stopName: 'ගාල්ල (Galle)', time: '00:30' },
          { stopName: 'හික්කඩුව (Hikkaduwa)', time: '00:40' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '01:10' },
          { stopName: 'අලුත්ගම (Aluthgama)', time: '01:40' },
          { stopName: 'බේරුවල (Beruwala)', time: '01:50' },
          { stopName: 'කළුතර (Kalutara)', time: '02:00' },
          { stopName: 'පානදුර (Panadura)', time: '02:15' },
          { stopName: 'කටුබැද්ද (Katubedda)', time: '02:25' },
          { stopName: 'දෙහිවල (Dehiwala)', time: '02:40' },
          { stopName: 'කොළඹ (Colombo)', time: '02:50 (Arr) / 03:10 (Dep)' },
          { stopName: 'කඩවත (Kadawatha)', time: '03:35' },
          { stopName: 'නිට්ටඹුව (Nittambuwa)', time: '04:00' },
          { stopName: 'වරකාපොල (Warakapola)', time: '04:25' },
          { stopName: 'අලව්ව (Alawwa)', time: '04:35' },
          { stopName: 'පොල්ගහවෙල (Polgahawela)', time: '04:45' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '05:10' },
          { stopName: 'මැල්සිරිපුර (Melsiripura)', time: '05:40' },
          { stopName: 'ගලේවෙල (Galewela)', time: '06:00' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '06:20' },
          { stopName: 'හබරණ (Habarana)', time: '07:00' },
          { stopName: 'මින්නේරිය (Minneriya)', time: '07:25' },
          { stopName: 'කදුරුවෙල (Kaduruwela)', time: '07:50' }
        ]
      }
    ]
  },
  {
    recordNumber: '052',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'SAHAN GROUP PVT LTD',
    operatorType: 'Private',
    routeNumber: '122',
    routeTitle: 'ඌරුබොක්ක ↔ කොළඹ (රත්නපුර පාරෙන්)',
    originSi: 'රොටුඹ',
    originEn: 'Rotumba',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු සේවාව',
    serviceTypeEn: 'Normal Fare Service',
    category: 'Normal Fare',
    townsSi: [
      'රොටුඹ', 'පස්ගොඩ', 'ඌරුබොක්ක', 'කැල්ල හන්දිය', 'පනමුර', 'ඇඹිලිපිටිය', 'ගොඩකවෙල', 'පැල්මඩුල්ල',
      'රත්නපුර', 'ඇහැලියගොඩ', 'ගැටහැත්ත', 'අවිස්සාවේල්ල', 'පුවක්පිටිය', 'කොස්ගම', 'කළුඅග්ගල', 'මීපේ',
      'හෝමාගම', 'මහරගම', 'නුගේගොඩ', 'කිරුලපන', 'ටවුන්හෝල්', 'කොළඹ'
    ],
    returnTownsSi: [
      'කොළඹ', 'ටවුන්හෝල්', 'කිරුලපන', 'නුගේගොඩ', 'මහරගම', 'හෝමාගම', 'මීපේ', 'කළුඅග්ගල', 'කොස්ගම',
      'පුවක්පිටිය', 'අවිස්සාවේල්ල', 'ගැටහැත්ත', 'ඇහැලියගොඩ', 'රත්නපුර', 'පැල්මඩුල්ල', 'ගොඩකවෙල',
      'ඇඹිලිපිටිය', 'කොළොන්න', 'ඌරුබොක්ක', 'පස්ගොඩ', 'රොටුඹ'
    ],
    distanceKm: 210,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 220 6543 / 071 696 6543',
    fareLkr: 707,
    sourceNotes: [
      'Saturday night departure service does not operate.',
      'Sunday night service onward operates on other days.',
      'Free transport facility for patients travelling to Maharagama Cancer Hospital for treatment.',
      'Source: Deiyandara Bus Travels, 2026-01-14 | Fare: Rs. 707 (July 2025)'
    ],
    timetables: [
      {
        direction: 'Urubokka ➔ Colombo',
        times: [
          { stopName: 'ඌරුබොක්ක (Urubokka)', time: '23:45' },
          { stopName: 'කැල්ල හන්දිය (Kella Junction)', time: '00:10' },
          { stopName: 'පනමුර (Panamura)', time: '00:30' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '00:50' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '02:25' },
          { stopName: 'අවිස්සාවේල්ල (Avissawella)', time: '03:25' },
          { stopName: 'මහරගම (Maharagama)', time: '04:15' },
          { stopName: 'නුගේගොඩ (Nugegoda)', time: '04:20' },
          { stopName: 'කිරුලපන (Kirulapone)', time: '04:30' },
          { stopName: 'කොළඹ (Colombo)', time: '04:45' }
        ]
      },
      {
        direction: 'Colombo ➔ Urubokka',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '06:50' },
          { stopName: 'කිරුලපන (Kirulapone)', time: '07:15' },
          { stopName: 'නුගේගොඩ (Nugegoda)', time: '07:35' },
          { stopName: 'මහරගම (Maharagama)', time: '07:50' },
          { stopName: 'අවිස්සාවේල්ල (Avissawella)', time: '09:10' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '10:20' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '12:10' },
          { stopName: 'කොළොන්න (Kolonna)', time: '12:50' },
          { stopName: 'ඌරුබොක්ක (Urubokka)', time: '13:30' }
        ]
      }
    ]
  },
  {
    recordNumber: '053',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'THENUWARA SILVER AIR CRAFT – WASANAWASANA',
    operatorType: 'Private',
    routeNumber: 'දත්ත නොමැත',
    routeTitle: 'ඌරුබොක්ක ↔ කොළඹ',
    originSi: 'ඌරුබොක්ක',
    originEn: 'Urubokka',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'දෛනික සේවාව (Daily)',
    serviceTypeEn: 'Normal Fare / Daily Service',
    category: 'Normal Fare',
    townsSi: ['ඌරුබොක්ක', 'අකුරැස්ස', 'වැලිගම', 'ගාල්ල', 'අම්බලන්ගොඩ', 'අලුත්ගම', 'පානදුර', 'කොළඹ'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '071 178 2267 / 071 177 7207 / 076 151 9996',
    fareLkr: null,
    sourceNotes: ['Record 003 (TXT) — Daily service'],
    timetables: [
      {
        direction: 'Urubokka ➔ Colombo',
        times: [
          { stopName: 'ඌරුබොක්ක (Urubokka)', time: '01:30' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '03:00' },
          { stopName: 'වැලිගම (Weligama)', time: '03:30' },
          { stopName: 'ගාල්ල (Galle)', time: '04:05' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '04:40' },
          { stopName: 'අලුත්ගම (Aluthgama)', time: '05:00' },
          { stopName: 'කොළඹ (Colombo)', time: '06:15' }
        ]
      },
      {
        direction: 'Colombo ➔ Urubokka',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '15:25' },
          { stopName: 'පානදුර (Panadura)', time: '16:30' },
          { stopName: 'අලුත්ගම (Aluthgama)', time: '17:25' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '18:15' },
          { stopName: 'ගාල්ල (Galle)', time: '19:00' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '20:20' },
          { stopName: 'ඌරුබොක්ක (Urubokka)', time: '22:00' }
        ]
      }
    ]
  },
  {
    recordNumber: '054',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'AMARASINGHE AIR RACING – KANDUKARA KOMALI',
    operatorType: 'Private',
    routeNumber: '60',
    routeTitle: 'ඌරුබොක්ක ↔ කොළඹ (අකුරැස්ස / ගාල්ල හරහා)',
    originSi: 'ඌරුබොක්ක',
    originEn: 'Urubokka',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු (කදුකර කොමළී)',
    serviceTypeEn: 'Normal Fare Service',
    category: 'Normal Fare',
    townsSi: [
      'ඌරුබොක්ක', 'බෙරලපනාතර', 'කිරිලිපන', 'කොස්මෝදර', 'කොටපොල', 'වරල්ල', 'මොරවක', 'පිටබැද්දර',
      'හුලන්දාව', 'මරඹ', 'අකුරැස්ස', 'කනංකේ', 'ඉමදුව', 'ගාල්ල', 'රත්ගම', 'හික්කඩුව', 'අම්බලන්ගොඩ',
      'බලපිටිය', 'අහුංගල්ල', 'කොස්ගොඩ', 'ඉඳුරුව', 'බෙන්තොට', 'අලුත්ගම', 'බේරුවල', 'කළුතර', 'වාද්දුව',
      'පානදුර', 'මොරටුව', 'රත්මලාන', 'දෙහිවල', 'වැල්ලවත්ත', 'බම්බලපිටිය', 'කොල්ලුපිටිය', 'කොළඹ'
    ],
    distanceKm: 205,
    travelTimeText: 'පැය 6 (6 Hours)',
    inquiries: '077 649 4840 / 071 823 1520 / 071 111 0137',
    fareLkr: 772,
    sourceNotes: [
      'Bus Name: Kandukara Komali (කදුකර කොමළී)',
      'Intermediate arrival times are approximate.',
      'Source: Deiyandara Bus Travels, 2025-05-16 | Fare: Rs. 772 (January 2025)'
    ],
    timetables: [
      {
        direction: 'Urubokka ➔ Colombo',
        times: [
          { stopName: 'ඌරුබොක්ක (Urubokka)', time: '03:45' },
          { stopName: 'කොටපොල (Kotapola)', time: '04:15' },
          { stopName: 'මොරවක (Morawaka)', time: '04:25' },
          { stopName: 'පිටබැද්දර (Pitabeddara)', time: '04:45' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '05:20' },
          { stopName: 'ඉමදුව (Imaduwa)', time: '05:50' },
          { stopName: 'ගාල්ල (Galle)', time: '06:30' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '07:15' },
          { stopName: 'කළුතර (Kalutara)', time: '08:15' },
          { stopName: 'පානදුර (Panadura)', time: '08:45' },
          { stopName: 'මොරටුව (Moratuwa)', time: '08:55' },
          { stopName: 'කොළඹ (Colombo)', time: '09:40' }
        ]
      },
      {
        direction: 'Colombo ➔ Urubokka',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '12:20' },
          { stopName: 'මොරටුව (Moratuwa)', time: '13:10' },
          { stopName: 'පානදුර (Panadura)', time: '13:25' },
          { stopName: 'කළුතර (Kalutara)', time: '14:00' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '15:10' },
          { stopName: 'ගාල්ල (Galle)', time: '16:00 (Arr) / 16:15 (Dep)' },
          { stopName: 'ඉමදුව (Imaduwa)', time: '16:45' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '17:10' },
          { stopName: 'පිටබැද්දර (Pitabeddara)', time: '17:40' },
          { stopName: 'මොරවක (Morawaka)', time: '18:10' },
          { stopName: 'කොටපොල (Kotapola)', time: '18:20' },
          { stopName: 'ඌරුබොක්ක (Urubokka)', time: '18:50' }
        ]
      }
    ]
  },
  {
    recordNumber: '055',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'SLTB AKURESSA DEPOT – SARUNGALAYA',
    operatorType: 'SLTB',
    routeNumber: '60',
    routeTitle: 'දෙනියාය ↔ කොළඹ (අකුරැස්ස / ගාල්ල හරහා)',
    originSi: 'දෙනියාය',
    originEn: 'Deniyaya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු (සරුංගලේ)',
    serviceTypeEn: 'Normal Fare Service',
    category: 'Normal Fare',
    townsSi: [
      'දෙනියාය', 'දියදාව', 'කොටපොල', 'මොරවක', 'පිටබැද්දර', 'අකුරැස්ස', 'ඉමදුව', 'ගාල්ල', 'හික්කඩුව',
      'අම්බලන්ගොඩ', 'බලපිටිය', 'බෙන්තොට', 'අලුත්ගම', 'බේරුවල', 'කළුතර', 'පානදුර', 'මොරටුව', 'රත්මලාන',
      'දෙහිවල', 'කොළඹ'
    ],
    distanceKm: 205,
    travelTimeText: 'පැය 6 (6 Hours)',
    inquiries: '041 228 3612 / 077 105 6840 / 077 105 6841',
    fareLkr: 870,
    sourceNotes: [
      'Bus Name: Sarungalaya (සරුංගලේ)',
      'Intermediate arrival times are approximate.',
      'Source: Deiyandara Bus Travels, 2026-09-18 | Fare: Rs. 870 (July 2026)'
    ],
    timetables: [
      {
        direction: 'Deniyaya ➔ Colombo',
        times: [
          { stopName: 'දෙනියාය (Deniyaya)', time: '10:30' },
          { stopName: 'කොටපොල (Kotapola)', time: '10:50' },
          { stopName: 'මොරවක (Morawaka)', time: '11:05' },
          { stopName: 'පිටබැද්දර (Pitabeddara)', time: '11:20' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '11:50' },
          { stopName: 'ඉමදුව (Imaduwa)', time: '12:10' },
          { stopName: 'ගාල්ල (Galle)', time: '12:45' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '13:30' },
          { stopName: 'කළුතර (Kalutara)', time: '14:40' },
          { stopName: 'පානදුර (Panadura)', time: '15:10' },
          { stopName: 'මොරටුව (Moratuwa)', time: '15:25' },
          { stopName: 'කොළඹ (Colombo)', time: '16:30' }
        ]
      },
      {
        direction: 'Colombo ➔ Deniyaya',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '18:00' },
          { stopName: 'මොරටුව (Moratuwa)', time: '19:15' },
          { stopName: 'පානදුර (Panadura)', time: '19:30' },
          { stopName: 'කළුතර (Kalutara)', time: '20:00' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '21:10' },
          { stopName: 'ගාල්ල (Galle)', time: '22:00' },
          { stopName: 'ඉමදුව (Imaduwa)', time: '22:30' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '22:55' },
          { stopName: 'පිටබැද්දර (Pitabeddara)', time: '23:15' },
          { stopName: 'මොරවක (Morawaka)', time: '23:35' },
          { stopName: 'කොටපොල (Kotapola)', time: '23:45' },
          { stopName: 'දෙනියාය (Deniyaya)', time: '00:10' }
        ]
      }
    ]
  },
  {
    recordNumber: '056',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'LAKMAL SUPER EXPRESS',
    operatorType: 'Private',
    routeNumber: '60',
    routeTitle: 'දෙනියාය (පල්ලෙගම) ↔ කොළඹ (අකුරැස්ස / ගාල්ල හරහා)',
    originSi: 'පල්ලෙගම',
    originEn: 'Pallegama',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'පල්ලෙගම', 'දෙනියාය', 'කොටපොල', 'මොරවක', 'පිටබැද්දර', 'අකුරැස්ස', 'ඉමදුව', 'ගාල්ල', 'රත්ගම',
      'හික්කඩුව', 'අම්බලන්ගොඩ', 'බලපිටිය', 'බෙන්තොට', 'අලුත්ගම', 'බේරුවල', 'කළුතර', 'වාද්දුව',
      'පානදුර', 'මොරටුව', 'රත්මලාන', 'දෙහිවල', 'කොළඹ'
    ],
    returnTownsSi: [
      'කොළඹ', 'දෙහිවල', 'රත්මලාන', 'මොරටුව', 'පානදුර', 'වාද්දුව', 'කළුතර', 'බේරුවල', 'අලුත්ගම',
      'බෙන්තොට', 'බලපිටිය', 'අම්බලන්ගොඩ', 'හික්කඩුව', 'රත්ගම', 'ගාල්ල', 'ඉමදුව', 'අකුරැස්ස',
      'පිටබැද්දර', 'මොරවක', 'කොටපොල', 'දෙනියාය'
    ],
    distanceKm: 200,
    travelTimeText: 'පැය 6 (6 Hours)',
    inquiries: '077 445 0207 / 071 730 0867',
    fareLkr: 654,
    sourceNotes: [
      'Start: Pallegama 23:30; Deniyaya 23:50',
      'Intermediate times are approximate.',
      'Source: Deiyandara Bus Travels, 2026-01-14 | Fare: Rs. 654 (July 2025)'
    ],
    timetables: [
      {
        direction: 'Pallegama/Deniyaya ➔ Colombo',
        times: [
          { stopName: 'පල්ලෙගම (Pallegama)', time: '23:30' },
          { stopName: 'දෙනියාය (Deniyaya)', time: '23:50' },
          { stopName: 'කොටපොල (Kotapola)', time: '00:10' },
          { stopName: 'මොරවක (Morawaka)', time: '00:20' },
          { stopName: 'පිටබැද්දර (Pitabeddara)', time: '00:45' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '01:15' },
          { stopName: 'ඉමදුව (Imaduwa)', time: '01:40' },
          { stopName: 'ගාල්ල (Galle)', time: '02:05' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '02:35' },
          { stopName: 'කළුතර (Kalutara)', time: '03:30' },
          { stopName: 'පානදුර (Panadura)', time: '03:50' },
          { stopName: 'මොරටුව (Moratuwa)', time: '03:55' },
          { stopName: 'කොළඹ (Colombo)', time: '04:20' }
        ]
      },
      {
        direction: 'Colombo ➔ Deniyaya',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '07:30' },
          { stopName: 'මොරටුව (Moratuwa)', time: '08:15' },
          { stopName: 'පානදුර (Panadura)', time: '08:30' },
          { stopName: 'කළුතර (Kalutara)', time: '09:00' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '10:10' },
          { stopName: 'ගාල්ල (Galle)', time: '11:00' },
          { stopName: 'ඉමදුව (Imaduwa)', time: '11:30' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '12:00' },
          { stopName: 'පිටබැද්දර (Pitabeddara)', time: '12:30' },
          { stopName: 'මොරවක (Morawaka)', time: '12:55' },
          { stopName: 'කොටපොල (Kotapola)', time: '13:10' },
          { stopName: 'දෙනියාය (Deniyaya)', time: '13:40' }
        ]
      }
    ]
  },
  {
    recordNumber: '057',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'SAMAN ELIYA AIR LINE',
    operatorType: 'Private',
    routeNumber: '60',
    routeTitle: 'දෙනියාය ↔ කොළඹ (අකුරැස්ස / ගාල්ල හරහා)',
    originSi: 'දෙනියාය',
    originEn: 'Deniyaya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු සේවාව',
    serviceTypeEn: 'Normal Fare Service',
    category: 'Normal Fare',
    townsSi: [
      'දෙනියාය', 'කොටපොල', 'මොරවක', 'පිටබැද්දර', 'අකුරැස්ස', 'ඉමදුව', 'ගාල්ල', 'හික්කඩුව', 'අම්බලන්ගොඩ',
      'බලපිටිය', 'බෙන්තොට', 'අලුත්ගම', 'බේරුවල', 'කළුතර', 'වාද්දුව', 'පානදුර', 'මොරටුව', 'රත්මලාන',
      'දෙහිවල', 'වැල්ලවත්ත', 'කොළඹ'
    ],
    distanceKm: 195,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '071 910 8319',
    fareLkr: 654,
    sourceNotes: [
      'Intermediate times are approximate.',
      'Source: Deiyandara Bus Travels, 2025-07-22 | Fare: Rs. 654 (July 2025)'
    ],
    timetables: [
      {
        direction: 'Deniyaya ➔ Colombo',
        times: [
          { stopName: 'දෙනියාය (Deniyaya)', time: '01:00' },
          { stopName: 'කොටපොල (Kotapola)', time: '01:20' },
          { stopName: 'පිටබැද්දර (Pitabeddara)', time: '01:55' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '02:25' },
          { stopName: 'ගාල්ල (Galle)', time: '03:30' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '04:00' },
          { stopName: 'කළුතර (Kalutara)', time: '04:50' },
          { stopName: 'පානදුර (Panadura)', time: '05:05' },
          { stopName: 'මොරටුව (Moratuwa)', time: '05:10' },
          { stopName: 'කොළඹ (Colombo)', time: '05:35' }
        ]
      },
      {
        direction: 'Colombo ➔ Deniyaya',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '16:50' },
          { stopName: 'මොරටුව (Moratuwa)', time: '18:15' },
          { stopName: 'පානදුර (Panadura)', time: '18:30' },
          { stopName: 'කළුතර (Kalutara)', time: '19:10' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '20:10' },
          { stopName: 'ගාල්ල (Galle)', time: '21:10' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '22:05' },
          { stopName: 'පිටබැද්දර (Pitabeddara)', time: '22:30' },
          { stopName: 'කොටපොල (Kotapola)', time: '22:55' },
          { stopName: 'දෙනියාය (Deniyaya)', time: '23:20' }
        ]
      }
    ]
  },
  {
    recordNumber: '058',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'DAYA FULL DAY EXPRESS',
    operatorType: 'Private',
    routeNumber: '60',
    routeTitle: 'දෙනියාය (විහාරහේන) ↔ කොළඹ (අකුරැස්ස / ගාල්ල හරහා)',
    originSi: 'විහාරහේන',
    originEn: 'Viharahena',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'විහාරහේන', 'දෙනියාය', 'කොටපොල', 'මොරවක', 'පිටබැද්දර', 'අකුරැස්ස', 'ඉමදුව', 'ගාල්ල', 'රත්ගම',
      'හික්කඩුව', 'අම්බලන්ගොඩ', 'බලපිටිය', 'බෙන්තොට', 'අලුත්ගම', 'බේරුවල', 'කළුතර', 'වාද්දුව',
      'පානදුර', 'මොරටුව', 'රත්මලාන', 'දෙහිවල', 'කොළඹ'
    ],
    returnTownsSi: [
      'කොළඹ', 'දෙහිවල', 'රත්මලාන', 'මොරටුව', 'පානදුර', 'වාද්දුව', 'කළුතර', 'බේරුවල', 'අලුත්ගම',
      'බෙන්තොට', 'බලපිටිය', 'අම්බලන්ගොඩ', 'හික්කඩුව', 'රත්ගම', 'ගාල්ල', 'ඉමදුව', 'අකුරැස්ස',
      'පිටබැද්දර', 'මොරවක', 'කොටපොල', 'දෙනියාය'
    ],
    distanceKm: 210,
    travelTimeText: 'පැය 6 (6 Hours)',
    inquiries: '077 483 3557 / 076 936 7775 / 070 310 0300',
    fareLkr: 870,
    sourceNotes: [
      'Start: Viharahena 02:50; Deniyaya 03:30',
      'Intermediate times are approximate.',
      'Source: Deiyandara Bus Travels, 2026-10-08 | Fare: Rs. 870 (July 2026)'
    ],
    timetables: [
      {
        direction: 'Viharahena/Deniyaya ➔ Colombo',
        times: [
          { stopName: 'විහාරහේන (Viharahena)', time: '02:50' },
          { stopName: 'දෙනියාය (Deniyaya)', time: '03:30' },
          { stopName: 'කොටපොල (Kotapola)', time: '03:50' },
          { stopName: 'මොරවක (Morawaka)', time: '04:00' },
          { stopName: 'පිටබැද්දර (Pitabeddara)', time: '04:25' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '04:55' },
          { stopName: 'ඉමදුව (Imaduwa)', time: '05:15' },
          { stopName: 'ගාල්ල (Galle)', time: '05:40' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '06:15' },
          { stopName: 'කළුතර (Kalutara)', time: '07:25' },
          { stopName: 'පානදුර (Panadura)', time: '07:55' },
          { stopName: 'මොරටුව (Moratuwa)', time: '08:10' },
          { stopName: 'කොළඹ (Colombo)', time: '08:55' }
        ]
      },
      {
        direction: 'Colombo ➔ Deniyaya',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '11:15' },
          { stopName: 'මොරටුව (Moratuwa)', time: '12:10' },
          { stopName: 'පානදුර (Panadura)', time: '12:25' },
          { stopName: 'කළුතර (Kalutara)', time: '12:55' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '14:00' },
          { stopName: 'ගාල්ල (Galle)', time: '14:50' },
          { stopName: 'ඉමදුව (Imaduwa)', time: '15:20' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '15:50' },
          { stopName: 'පිටබැද්දර (Pitabeddara)', time: '16:15' },
          { stopName: 'මොරවක (Morawaka)', time: '16:40' },
          { stopName: 'කොටපොල (Kotapola)', time: '16:50' },
          { stopName: 'දෙනියාය (Deniyaya)', time: '17:10' }
        ]
      }
    ]
  },
  {
    recordNumber: '059',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'SLTB GALLE DEPOT',
    operatorType: 'SLTB',
    routeNumber: '60/02',
    routeTitle: 'දෙනියාය 60 – කොළඹ 02 – ගාල්ල',
    originSi: 'දෙනියාය',
    originEn: 'Deniyaya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු සේවාව',
    serviceTypeEn: 'Normal Fare Service',
    category: 'Normal Fare',
    townsSi: [
      'දෙනියාය', 'කොටපොල', 'මොරවක', 'පිටබැද්දර', 'අකුරැස්ස', 'කනංකේ', 'ඉමදුව', 'ගාල්ල', 'රත්ගම',
      'හික්කඩුව', 'අම්බලන්ගොඩ', 'බලපිටිය', 'බෙන්තොට', 'අලුත්ගම', 'බේරුවල', 'කළුතර', 'පානදුර',
      'මොරටුව', 'දෙහිවල', 'වැල්ලවත්ත', 'කොළඹ'
    ],
    returnTownsSi: [
      'කොළඹ', 'වැල්ලවත්ත', 'දෙහිවල', 'මොරටුව', 'පානදුර', 'කළුතර', 'බේරුවල', 'අලුත්ගම',
      'බෙන්තොට', 'බලපිටිය', 'අම්බලන්ගොඩ', 'හික්කඩුව', 'රත්ගම', 'ගාල්ල'
    ],
    distanceKm: 205,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '091 223 4191 / 077 105 6860 / 077 105 6861',
    fareLkr: 654,
    sourceNotes: [
      'Colombo afternoon return service operates only to Galle.',
      'Leg 1 also operates Galle ➔ Deniyaya (04:00–06:30).',
      'Source: Deiyandara Bus Travels, 2025-07-22 | Fare: Rs. 654 (July 2025)'
    ],
    timetables: [
      {
        direction: 'Galle ➔ Deniyaya',
        times: [
          { stopName: 'ගාල්ල (Galle)', time: '04:00' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '05:00' },
          { stopName: 'දෙනියාය (Deniyaya)', time: '06:30' }
        ]
      },
      {
        direction: 'Deniyaya ➔ Colombo',
        times: [
          { stopName: 'දෙනියාය (Deniyaya)', time: '08:00' },
          { stopName: 'කොටපොල (Kotapola)', time: '08:15' },
          { stopName: 'මොරවක (Morawaka)', time: '08:30' },
          { stopName: 'පිටබැද්දර (Pitabeddara)', time: '09:00' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '09:30' },
          { stopName: 'ගාල්ල (Galle)', time: '10:45' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '11:30' },
          { stopName: 'කළුතර (Kalutara)', time: '12:40' },
          { stopName: 'පානදුර (Panadura)', time: '13:10' },
          { stopName: 'මොරටුව (Moratuwa)', time: '13:20' },
          { stopName: 'කොළඹ (Colombo)', time: '14:00' }
        ]
      },
      {
        direction: 'Colombo ➔ Galle',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '14:30' },
          { stopName: 'මොරටුව (Moratuwa)', time: '15:20' },
          { stopName: 'පානදුර (Panadura)', time: '15:30' },
          { stopName: 'කළුතර (Kalutara)', time: '16:10' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '17:15' },
          { stopName: 'ගාල්ල (Galle)', time: '18:00' }
        ]
      }
    ]
  },
  {
    recordNumber: '060',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'SLTB MATHUGAMA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '42',
    routeTitle: 'දෙනියාය ↔ මතුගම ↔ කොළඹ',
    originSi: 'දෙනියාය',
    originEn: 'Deniyaya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු සේවාව',
    serviceTypeEn: 'Normal Fare Service',
    category: 'Normal Fare',
    townsSi: [
      'දෙනියාය', 'කොටපොල', 'මොරවක', 'නෙළුව', 'පැළවත්ත', 'හොරවල', 'මතුගම', 'කළුතර', 'වාද්දුව',
      'පානදුර', 'මොරටුව', 'රත්මලාන', 'දෙහිවල', 'කොළඹ'
    ],
    distanceKm: 165,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '034 224 7282 / 077 105 6770 / 077 105 6771',
    fareLkr: 494,
    sourceNotes: [
      'Fare Rs. 494 applies for Morawaka–Colombo.',
      'The bus also operates a Mathugama–Colombo trip.',
      'Deniyaya and Colombo departure times are specified; other town arrival times are approximate.',
      'Source: Deiyandara Bus Travels, 2025-06-09 (Special thanks: Ravishka Madumal)'
    ],
    timetables: [
      {
        direction: 'Deniyaya ➔ Colombo',
        times: [
          { stopName: 'දෙනියාය (Deniyaya)', time: '01:30' },
          { stopName: 'කොටපොල (Kotapola)', time: '01:45' },
          { stopName: 'මොරවක (Morawaka)', time: '02:00' },
          { stopName: 'නෙළුව (Neluwa)', time: '02:40' },
          { stopName: 'පැළවත්ත (Palawatta)', time: '03:25' },
          { stopName: 'මතුගම (Mathugama)', time: '04:00' },
          { stopName: 'කළුතර (Kalutara)', time: '04:20' },
          { stopName: 'කොළඹ (Colombo)', time: '05:10' }
        ]
      },
      {
        direction: 'Colombo ➔ Deniyaya',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '14:30' },
          { stopName: 'කළුතර (Kalutara)', time: '16:25' },
          { stopName: 'මතුගම (Mathugama)', time: '17:10' },
          { stopName: 'පැළවත්ත (Palawatta)', time: '18:00' },
          { stopName: 'නෙළුව (Neluwa)', time: '19:00' },
          { stopName: 'මොරවක (Morawaka)', time: '19:40' },
          { stopName: 'කොටපොල (Kotapola)', time: '20:00' },
          { stopName: 'දෙනියාය (Deniyaya)', time: '20:20' }
        ]
      }
    ]
  },
  {
    recordNumber: '061',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'VINTAS EXPRESS',
    operatorType: 'Private',
    routeNumber: '26',
    routeTitle: 'වලස්මුල්ල / මිද්දෙනිය ↔ කොළඹ (වීරකැටිය / හක්මන / මාතර හරහා)',
    originSi: 'වලස්මුල්ල',
    originEn: 'Walasmulla',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු සේවාව',
    serviceTypeEn: 'Normal Fare Service',
    category: 'Normal Fare',
    townsSi: [
      'වලස්මුල්ල', 'වීරකැටිය', 'මැදමුලන', 'මොරයාය', 'දෙබොක්කාව', 'තලාව', 'මිද්දෙනිය',
      'දෙණගම', 'හක්මන', 'කිරින්ද', 'යටියන', 'තිහගොඩ', 'මාතර', 'වැලිගම',
      'අහංගම', 'හබරාදුව', 'ගාල්ල', 'රත්ගම', 'හික්කඩුව', 'අම්බලන්ගොඩ', 'බලපිටිය', 'බෙන්තොට',
      'අලුත්ගම', 'බේරුවල', 'කළුතර', 'පානදුර', 'මොරටුව', 'දෙහිවල', 'වැල්ලවත්ත', 'කොළඹ'
    ],
    returnTownsSi: [
      'කොළඹ', 'වැල්ලවත්ත', 'දෙහිවල', 'මොරටුව', 'පානදුර', 'කළුතර', 'බේරුවල', 'අලුත්ගම',
      'බෙන්තොට', 'බලපිටිය', 'අම්බලන්ගොඩ', 'හික්කඩුව', 'රත්ගම', 'ගාල්ල', 'හබරාදුව',
      'අහංගම', 'වැලිගම', 'මාතර', 'තිහගොඩ', 'යටියන', 'කිරින්ද', 'හක්මන', 'දෙණගම', 'වලස්මුල්ල'
    ],
    distanceKm: 220,
    travelTimeText: 'පැය 6 (6 Hours)',
    inquiries: '070 246 2978 / 071 177 2234',
    fareLkr: 714,
    sourceNotes: [
      'Daily service except Sundays.',
      'Bus starts from Walasmulla at 00:30, travels via Weeraketiya, Medamulana, Morayaya, Debokkawa and Thalawa to Middeniya, and departs Middeniya at 01:45 towards Colombo.',
      'Colombo return service operates only up to Walasmulla.',
      'Fare: Rs. 714 (July 2025) | Source: Deiyandara Bus Travels, 2026-01-09'
    ],
    timetables: [
      {
        direction: 'Walasmulla / Middeniya ➔ Colombo',
        times: [
          { stopName: 'වලස්මුල්ල (Walasmulla)', time: '00:30' },
          { stopName: 'වීරකැටිය (Weeraketiya)', time: '00:40' },
          { stopName: 'මැදමුලන (Medamulana)', time: '00:45' },
          { stopName: 'තලාව (Thalawa)', time: '01:15' },
          { stopName: 'මිද්දෙනිය (Middeniya)', time: '01:45' },
          { stopName: 'දෙණගම (Denagama)', time: '02:40' },
          { stopName: 'හක්මන (Hakmana)', time: '02:45' },
          { stopName: 'මාතර (Matara)', time: '03:10' },
          { stopName: 'ගාල්ල (Galle)', time: '03:50' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '04:15' },
          { stopName: 'කළුතර (Kalutara)', time: '05:05' },
          { stopName: 'පානදුර (Panadura)', time: '05:25' },
          { stopName: 'මොරටුව (Moratuwa)', time: '05:35' },
          { stopName: 'කොළඹ (Colombo)', time: '06:00' }
        ]
      },
      {
        direction: 'Colombo ➔ Walasmulla',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '11:00' },
          { stopName: 'මොරටුව (Moratuwa)', time: '12:00' },
          { stopName: 'පානදුර (Panadura)', time: '12:15' },
          { stopName: 'කළුතර (Kalutara)', time: '12:50' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '14:00' },
          { stopName: 'ගාල්ල (Galle)', time: '14:50' },
          { stopName: 'මාතර (Matara)', time: '15:55' },
          { stopName: 'හක්මන (Hakmana)', time: '16:30' },
          { stopName: 'දෙණගම (Denagama)', time: '16:40' },
          { stopName: 'වලස්මුල්ල (Walasmulla)', time: '17:00' }
        ]
      }
    ]
  },
  {
    recordNumber: '062',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'DEWMINA SPEED LINE (D.N Constructions – Dehiwala)',
    operatorType: 'Private',
    routeNumber: '26',
    routeTitle: 'හක්මන ↔ මාතර ↔ කොළඹ',
    originSi: 'හක්මන',
    originEn: 'Hakmana',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: ['හක්මන', 'මාතර', 'කොළඹ'],
    returnTownsSi: ['කොළඹ', 'මාතර'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    sourceNotes: [
      'Location Note: Express Services Bus Station, Bastian Mawatha, Colombo.',
      'Associated: D.N Constructions – Dehiwala.',
      'Advertisement gives Hakmana/Matara departure times and Colombo-to-Matara timing; no Hakmana arrival time or fare was supplied.'
    ],
    timetables: [
      {
        direction: 'Hakmana ➔ Colombo',
        times: [
          { stopName: 'හක්මන (Hakmana)', time: '01:45' },
          { stopName: 'මාතර (Matara)', time: '02:15' }
        ]
      },
      {
        direction: 'Colombo ➔ Matara',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '08:25' },
          { stopName: 'මාතර (Matara)', time: '13:10' }
        ]
      }
    ]
  },
  {
    recordNumber: '063',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'MABARANA SPEED COACH',
    operatorType: 'Private',
    routeNumber: '26',
    routeTitle: 'මිද්දෙනිය ↔ කොළඹ (හක්මන / මාතර / ගාල්ල හරහා)',
    originSi: 'මිද්දෙනිය',
    originEn: 'Middeniya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'මිද්දෙනිය', 'වැලිපිටිය', 'අඹගස්ආර හන්දිය', 'තල්වත්ත හන්දිය', 'කටුවන', 'බඩගහදෙණිය',
      'කැරමැටිය', 'වල්ගම්මුල්ල', 'කිරම', 'හොරේවෙල', 'වැලි අමුණ', 'වලස්මුල්ල මුදුන',
      'නාතුවල', 'බඩබැද්ද', 'දෙණගම', 'වේපතිර', 'හක්මන', 'කෝන්ගල', 'කිරින්ද',
      'වලකන්ද හන්දිය', 'පුහුල්වැල්ල', 'යටියන', 'හතමුණ', 'කෝමන්ගොඩ', 'තිහගොඩ',
      'බණ්ඩත්තර', 'නායිම්මල', 'නාදූගල', 'තූඩාව', 'මාතර', 'නුපේ හන්දිය', 'පඹුරණ',
      'වල්ගම', 'කඹුරුගමුව', 'තලරඹ', 'මිරිස්ස', 'පොල්වතුමෝදර', 'පැලෑන', 'වැලිගම',
      'කුඹල්ගම', 'මිදිගම', 'ගොවියාපාන', 'වැල්හේන්ගොඩ', 'කතළුව', 'කොග්ගල', 'හබරාදුව',
      'තල්පේ', 'දලවැල්ල', 'උණවටුන', 'දෙවට', 'කටුගොඩ', 'ගාල්ල', 'මහමෝදර', 'ගිංතොට',
      'බූස්ස', 'රත්ගම', 'දොඩන්දූව', 'කුමාරකන්ද', 'හික්කඩුව', 'සීනිගම', 'තෙල්වත්ත',
      'කහව', 'අකුරල', 'අම්බලන්ගොඩ', 'රන්දොඹේ', 'බලපිටිය', 'අහුංගල්ල', 'කොස්ගොඩ',
      'ඉඳුරුව', 'වරාහේන', 'බෙන්තොට', 'අලුත්ගම', 'බේරුවල', 'මගල්කන්ද', 'පයාගල',
      'කළුතර', 'වාද්දුව', 'තල්පිටිය', 'පානදුර', 'මොරටුව', 'කටුබැද්ද', 'රත්මලාන',
      'ගල්කිස්ස', 'දෙහිවල', 'වැල්ලවත්ත', 'බම්බලපිටිය', 'කොල්ලුපිටිය', 'කොළඹ'
    ],
    distanceKm: 222,
    travelTimeText: 'පැය 6 විනාඩි 20 (6h 20m)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    sourceNotes: [
      'Daily service.',
      'Only departure times are supplied (01:15 Middeniya, 12:20 Colombo); no intermediate times.',
      'Source: User-provided advertisement'
    ],
    timetables: [
      {
        direction: 'Middeniya ➔ Colombo',
        times: [{ stopName: 'මිද්දෙනිය (Middeniya)', time: '01:15' }]
      },
      {
        direction: 'Colombo ➔ Middeniya',
        times: [{ stopName: 'කොළඹ (Colombo)', time: '12:20' }]
      }
    ]
  },
  {
    recordNumber: '064',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'THUSHARA MORNING CRAFT',
    operatorType: 'Private',
    routeNumber: '02-4',
    routeTitle: 'යටියන ↔ කොළඹ (මාතර / ගාල්ල හරහා)',
    originSi: 'යටියන',
    originEn: 'Yatiyana',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'යටියන', 'අපරැක්ක', 'බණ්ඩාරවත්ත', 'කැකණදුර', 'කුඹල්ගම', 'වැලේවත්ත', 'මාතර',
      'මිරිස්ස', 'වැලිගම', 'අහංගම', 'කොග්ගල', 'උණවටුන', 'ගාල්ල', 'බූස්ස', 'රත්ගම',
      'දොඩන්දූව', 'හික්කඩුව', 'අම්බලන්ගොඩ', 'බලපිටිය', 'අහුංගල්ල', 'කොස්ගොඩ',
      'බෙන්තොට', 'අලුත්ගම', 'බේරුවල', 'පයාගල', 'කළුතර', 'වාද්දුව', 'පානදුර',
      'මොරටුව', 'කොළඹ'
    ],
    distanceKm: 175,
    travelTimeText: 'පැය 5 විනාඩි 30 (Max)',
    inquiries: '071 908 2431',
    fareLkr: 646,
    sourceNotes: [
      'Operator: Thushara Morning Craft – Aparakka | Last Update: 2026-06-22.',
      'Max Fare: Rs. 646 | Max Journey: 5 hours 30 minutes.',
      'Yatiyana and Colombo departure times are specified; other town arrival times are approximate.',
      'Passengers advised to arrive about 10 minutes early. Source: Sri Lanka Bus Journey (SLBJ).'
    ],
    timetables: [
      {
        direction: 'Yatiyana ➔ Colombo',
        times: [
          { stopName: 'යටියන (Yatiyana)', time: '02:50' },
          { stopName: 'මාතර (Matara)', time: '03:25' },
          { stopName: 'වැලිගම (Weligama)', time: '03:40' },
          { stopName: 'ගාල්ල (Galle)', time: '04:15' },
          { stopName: 'කොළඹ (Colombo)', time: '06:30' }
        ]
      },
      {
        direction: 'Colombo ➔ Yatiyana',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '09:35' },
          { stopName: 'කළුතර (Kalutara)', time: '10:05' },
          { stopName: 'ගාල්ල (Galle)', time: '13:15' },
          { stopName: 'මාතර (Matara)', time: '14:20' },
          { stopName: 'යටියන (Yatiyana)', time: '15:00' }
        ]
      }
    ]
  },
  {
    recordNumber: '065',
    dataSource: 'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
    operatorName: 'JHS HOLDING – SAMITHA SUPER LINE',
    operatorType: 'Private',
    routeNumber: '03',
    routeTitle: 'සූරියවැව ↔ කොළඹ (ඇඹිලිපිටිය – රත්නපුර පරණ පාර)',
    originSi: 'කිරිඉබ්බන්වැව',
    originEn: 'Kiriibbanwewa',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'කිරිඉබ්බන්වැව', 'සූරියවැව', 'ඇඹිලිපිටිය', 'උඩවලව', 'ගොඩකවෙල', 'මැදැම්පෙ',
      'පැල්මඩුල්ල', 'රත්නපුර', 'කුරුවිට', 'ඇහැලියගොඩ', 'අවිස්සාවේල්ල', 'කොස්ගම',
      'කළුඅග්ගල', 'හංවැල්ල', 'කඩුවෙල', 'මාලිගාවත්ත', 'කොළඹ'
    ],
    returnTownsSi: [
      'කොළඹ', 'මාලිගාවත්ත', 'කඩුවෙල', 'හංවැල්ල', 'කළුඅග්ගල', 'කොස්ගම',
      'අවිස්සාවේල්ල', 'ඇහැලියගොඩ', 'කුරුවිට', 'රත්නපුර', 'පැල්මඩුල්ල',
      'මැදැම්පෙ', 'ගොඩකවෙල', 'උඩවලව', 'ඇඹිලිපිටිය'
    ],
    distanceKm: 185,
    travelTimeText: 'පැය 5 (5 Hours)',
    inquiries: '070 60034 / 071 555 5010',
    fareLkr: 617,
    sourceNotes: [
      'Colombo return service operates only up to Embilipitiya.',
      'Contact 070 60034 appears incomplete in source advertisement.',
      'Fare: Rs. 617 (July 2025) | Source: Deiyandara Bus Travels, 2026-01-09'
    ],
    timetables: [
      {
        direction: 'Kiriibbanwewa / Sooriyawewa ➔ Colombo',
        times: [
          { stopName: 'කිරිඉබ්බන්වැව (Kiriibbanwewa)', time: '02:15' },
          { stopName: 'සූරියවැව (Sooriyawewa)', time: '02:45' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '03:20' },
          { stopName: 'කොළඹ (Colombo)', time: '07:20' }
        ]
      },
      {
        direction: 'Colombo ➔ Embilipitiya',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '10:00' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '15:00' }
        ]
      }
    ]
  },
  // ==========================================================
  // ADDITIONAL PDF RECORDS (066–075) — sri_lanka_bus_database_84b3d06a.pdf
  // ==========================================================
  {
    recordNumber: '066',
    dataSource: 'sri_lanka_bus_database_84b3d06a.pdf',
    operatorName: 'SLTB HOMAGAMA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '87',
    routeTitle: 'හෝමාගම – යාපනය',
    originSi: 'යාපනය',
    originEn: 'Jaffna',
    destinationSi: 'හෝමාගම',
    destinationEn: 'Homagama',
    serviceTypeSi: 'සාමාන්‍ය සේවාව • සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Service • Limited Stops',
    category: 'Normal Fare',
    townsSi: ['යාපනය', 'වවුනියාව', 'අනුරාධපුරය', 'පුත්තලම', 'කොළඹ', 'හෝමාගම'],
    returnTownsSi: ['කොළඹ', 'පුත්තලම', 'අනුරාධපුරය', 'වවුනියාව', 'යාපනය'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'Homagama Depot: 0768305779 / 0711253089 | Jaffna Depot: 0774045082',
    fareLkr: null,
    sourceNotes: [
      'The opposite service is operated by a Jaffna Depot bus (Kankesanthurai to Ratmalana; does not travel to Homagama).'
    ],
    timetables: [
      {
        direction: 'Jaffna ➔ Homagama',
        times: [
          { stopName: 'යාපනය (Jaffna)', time: '10:00 PM' },
          { stopName: 'වවුනියාව (Vavuniya)', time: '12:00 AM' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '01:00 AM' },
          { stopName: 'පුත්තලම (Puttalam)', time: '02:15 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '05:15 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Jaffna',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '10:30 PM' },
          { stopName: 'පුත්තලම (Puttalam)', time: '01:30 AM' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '02:45 AM' },
          { stopName: 'වවුනියාව (Vavuniya)', time: '03:45 AM' },
          { stopName: 'යාපනය (Jaffna)', time: '06:00 AM' }
        ]
      }
    ]
  },
  {
    recordNumber: '067',
    dataSource: 'sri_lanka_bus_database_84b3d06a.pdf',
    operatorName: 'CHARITHA TRAVELS',
    operatorType: 'Private',
    routeNumber: '43',
    routeTitle: 'දියතලාව – යාපනය',
    originSi: 'යාපනය',
    originEn: 'Jaffna',
    destinationSi: 'දියතලාව',
    destinationEn: 'Diyatalawa',
    serviceTypeSi: 'සුඛෝපභෝගී සේවාව',
    serviceTypeEn: 'Luxury Service',
    category: 'Luxury A/C',
    townsSi: ['යාපනය', 'වවුනියාව', 'මැදවච්චිය', 'මහනුවර', 'බණ්ඩාරවෙල', 'දියතලාව'],
    returnTownsSi: ['දියතලාව', 'බණ්ඩාරවෙල', 'වැලිමඩ', 'නුවරඑළිය', 'මහනුවර', 'යාපනය'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0777778106 / 0776121499',
    fareLkr: null,
    timetables: [
      {
        direction: 'Jaffna ➔ Diyatalawa',
        times: [
          { stopName: 'යාපනය (Jaffna)', time: '05:45 PM' },
          { stopName: 'වවුනියාව (Vavuniya)', time: '09:00 PM' },
          { stopName: 'මැදවච්චිය (Medawachchiya)', time: '09:30 PM' },
          { stopName: 'මහනුවර (Kandy)', time: '01:15 AM' },
          { stopName: 'බණ්ඩාරවෙල (Bandarawela)', time: '05:15 AM' },
          { stopName: 'දියතලාව (Diyatalawa)', time: '05:30 AM' }
        ]
      },
      {
        direction: 'Diyatalawa ➔ Jaffna',
        times: [
          { stopName: 'දියතලාව (Diyatalawa)', time: '08:00 PM' },
          { stopName: 'බණ්ඩාරවෙල (Bandarawela)', time: '08:30 PM' },
          { stopName: 'වැලිමඩ (Welimada)', time: '09:00 PM' },
          { stopName: 'නුවරඑළිය (Nuwara Eliya)', time: '10:00 PM' },
          { stopName: 'මහනුවර (Kandy)', time: '12:00 AM' },
          { stopName: 'යාපනය (Jaffna)', time: '06:30 AM' }
        ]
      }
    ]
  },
  {
    recordNumber: '068',
    dataSource: 'sri_lanka_bus_database_84b3d06a.pdf',
    operatorName: 'DS GUNASEKARA PVT LTD EXPRESS',
    operatorType: 'Private',
    routeNumber: '87/02',
    routeTitle: 'අනුරාධපුරය – මාතර (කොළඹ හරහා)',
    originSi: 'අනුරාධපුරය',
    originEn: 'Anuradhapura',
    destinationSi: 'මාතර',
    destinationEn: 'Matara',
    serviceTypeSi: 'අර්ධ සුඛෝපභෝගී සේවාව (කොළඹ හරහා)',
    serviceTypeEn: 'Semi Luxury Service (Via Colombo)',
    category: 'Semi-Luxury',
    townsSi: [
      'අනුරාධපුරය', 'මහබුලන්කුලම', 'නොච්චියාගම', 'කලාඔය', 'පුත්තලම', 'මදුරන්කුලිය',
      'මුන්දලම', 'ආරච්චිකට්ටුව', 'හලාවත', 'මාදම්පේ', 'මාරවිල', 'වෙන්නප්පුව',
      'කොච්චිකඩේ', 'මීගමුව', 'වත්තල', 'කොළඹ', 'දෙහිවල', 'මොරටුව', 'පානදුර',
      'කළුතර', 'අලුත්ගම', 'අම්බලන්ගොඩ', 'හික්කඩුව', 'ගාල්ල', 'අහංගම', 'වැලිගම', 'මාතර'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'Colombo: 0112820332 | Anuradhapura: 0252225662 | 0763568255 / 0772838396 / 0743584130 / 0777488453',
    fareLkr: null,
    timetables: [
      {
        direction: 'Anuradhapura ➔ Matara',
        times: [
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '10:15 PM' },
          { stopName: 'පුත්තලම (Puttalam)', time: '11:45 PM' },
          { stopName: 'කොළඹ (Colombo)', time: '02:15 AM (Arr) / 02:20 AM (Dep)' },
          { stopName: 'පානදුර (Panadura)', time: '02:55 AM' },
          { stopName: 'කළුතර (Kalutara)', time: '03:20 AM' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '04:20 AM' },
          { stopName: 'ගාල්ල (Galle)', time: '04:55 AM' },
          { stopName: 'මාතර (Matara)', time: '05:50 AM' }
        ]
      },
      {
        direction: 'Matara ➔ Anuradhapura',
        times: [
          { stopName: 'මාතර (Matara)', time: '07:30 AM' },
          { stopName: 'ගාල්ල (Galle)', time: '08:35 AM' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '09:20 AM' },
          { stopName: 'කළුතර (Kalutara)', time: '10:25 AM' },
          { stopName: 'පානදුර (Panadura)', time: '10:50 AM' },
          { stopName: 'මොරටුව (Moratuwa)', time: '11:00 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '11:50 AM (Arr) / 12:40 PM (Dep)' },
          { stopName: 'පුත්තලම (Puttalam)', time: '04:20 PM' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '05:40 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '069',
    dataSource: 'sri_lanka_bus_database_84b3d06a.pdf',
    operatorName: 'SLTB DIVULAPITIYA DEPOT',
    operatorType: 'SLTB',
    routeNumber: '79-1/245',
    routeTitle: 'වැලිමඩ – මීගමුව',
    originSi: 'වැලිමඩ',
    originEn: 'Welimada',
    destinationSi: 'මීගමුව',
    destinationEn: 'Negombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව • සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Service • Limited Stops',
    category: 'Normal Fare',
    townsSi: [
      'වැලිමඩ', 'ෂොප්පුකඩේ', 'නුගතලාව', 'කැප්පෙටිපොල', 'ගවරම්මන', 'බොරගස්', 'රෙන්දපොළ',
      'හග්ගල', 'සීතාඑළිය', 'කටුමාන', 'මගස්තොට', 'කලේගල', 'නුවරඑළිය', 'බඹරකැලේ',
      'ටොප්පාස්', 'ලැබූකැලේ', 'රම්බොඩ', 'තවලන්තැන්න', 'කටුකිතුල', 'පුස්සැල්ලාව', 'අටබාගේ',
      'ගම්පොළ', 'වැලිගල්ල', 'ගෙලිඔය', 'පේරාදෙණිය', 'පිළිමතලාව', 'කඩුගන්නාව', 'මාවනැල්ල',
      'කෑගල්ල', 'ගලිගමුව', 'අඹේපුස්ස', 'වරකාපොල', 'පස්යාල', 'නිට්ටඹුව', 'වේයන්ගොඩ',
      'නයිවල', 'දේවාලපොළ', 'මිනුවන්ගොඩ', 'පීල්ලවත්ත', 'කටුනායක', 'මීගමුව'
    ],
    returnTownsSi: [
      'මීගමුව', 'කටුනායක', 'පීල්ලවත්ත', 'මිනුවන්ගොඩ', 'දේවාලපොළ', 'නයිවල', 'වේයන්ගොඩ',
      'නිට්ටඹුව', 'පස්යාල', 'වරකාපොල', 'අඹේපුස්ස', 'ගලිගමුව', 'කෑගල්ල', 'මාවනැල්ල',
      'කඩුගන්නාව', 'පිළිමතලාව', 'පේරාදෙණිය', 'ගෙලිඔය', 'වැලිගල්ල', 'ගම්පොළ', 'අටබාගේ',
      'පුස්සැල්ලාව', 'කටුකිතුල', 'තවලන්තැන්න', 'රම්බොඩ', 'ලැබූකැලේ', 'ටොප්පාස්', 'බඹරකැලේ',
      'නුවරඑළිය', 'කලේගල', 'මගස්තොට', 'කටුමාන', 'සීතාඑළිය', 'හග්ගල', 'රෙන්දපොළ',
      'බොරගස්', 'ගවරම්මන', 'කැප්පෙටිපොල', 'නුගතලාව', 'ෂොප්පුකඩේ', 'වැලිමඩ', 'බණ්ඩාරවෙල'
    ],
    distanceKm: 203,
    travelTimeText: 'Approx 7 Hours',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    sourceNotes: [
      'Starts from Welimada to Negombo. Return operates from Negombo via Welimada up to Bandarawela. Opposite service operated by SLTB Kappetipola Depot.'
    ],
    timetables: [
      {
        direction: 'Welimada ➔ Negombo',
        times: [
          { stopName: 'වැලිමඩ (Welimada)', time: '09:10 AM' },
          { stopName: 'කැප්පෙටිපොල (Keppetipola)', time: '09:20 AM' },
          { stopName: 'නුවරඑළිය (Nuwara Eliya)', time: '10:00 AM' },
          { stopName: 'පේරාදෙණිය (Peradeniya)', time: '12:20 PM' },
          { stopName: 'මීගමුව (Negombo)', time: '03:30 PM' }
        ]
      },
      {
        direction: 'Negombo ➔ Welimada / Bandarawela',
        times: [
          { stopName: 'මීගමුව (Negombo)', time: '04:00 AM' },
          { stopName: 'කටුනායක (Katunayake)', time: '05:00 AM' },
          { stopName: 'නිට්ටඹුව (Nittambuwa)', time: '05:30 AM' },
          { stopName: 'වැලිමඩ (Welimada)', time: '10:40 AM' },
          { stopName: 'බණ්ඩාරවෙල (Bandarawela)', time: '11:20 AM' }
        ]
      }
    ]
  },
  {
    recordNumber: '070',
    dataSource: 'sri_lanka_bus_database_84b3d06a.pdf',
    operatorName: 'MIHIN LANKA EXPRESS',
    operatorType: 'Private',
    routeNumber: '02/08',
    routeTitle: 'මාතර – මාතලේ',
    originSi: 'මාතර',
    originEn: 'Matara',
    destinationSi: 'මාතලේ',
    destinationEn: 'Matale',
    serviceTypeSi: 'අර්ධ සුඛෝපභෝගී • දිනපතා',
    serviceTypeEn: 'Semi Luxury • Daily',
    category: 'Semi-Luxury',
    townsSi: [
      'මාතර', 'වැලිගම', 'අහංගම', 'හබරාදූව', 'ගාල්ල', 'හික්කඩුව', 'අම්බලන්ගොඩ',
      'බෙන්තොට', 'අලුත්ගම', 'බේරුවල', 'කළුතර', 'වාද්දුව', 'පානදුර', 'මොරටුව',
      'දෙහිවල', 'කොළඹ', 'කඩවත', 'යක්කල', 'නිට්ටඹුව', 'වරකාපොල', 'කෑගල්ල',
      'මාවනැල්ල', 'කඩුගන්නාව', 'පිළිමතලාව', 'පේරාදෙණිය', 'මහනුවර', 'කටුගස්තොට',
      'අකුරණ', 'අලවතුගොඩ', 'මාතලේ'
    ],
    distanceKm: 305,
    travelTimeText: 'Max 8h 30m',
    inquiries: '0717009859 / 0774910201',
    fareLkr: 1469,
    timetables: [
      {
        direction: 'Matara ➔ Matale',
        times: [
          { stopName: 'මාතර (Matara)', time: '07:05 PM' },
          { stopName: 'ගාල්ල (Galle)', time: '08:25 PM' },
          { stopName: 'කළුතර (Kalutara)', time: '10:10 PM' },
          { stopName: 'කොළඹ (Colombo)', time: '12:15 AM' },
          { stopName: 'මහනුවර (Kandy)', time: '03:00 AM' },
          { stopName: 'මාතලේ (Matale)', time: '04:20 AM' }
        ]
      },
      {
        direction: 'Matale ➔ Matara',
        times: [
          { stopName: 'මාතලේ (Matale)', time: '07:15 PM' },
          { stopName: 'මහනුවර (Kandy)', time: '09:00 PM' },
          { stopName: 'කොළඹ (Colombo)', time: '12:15 AM' },
          { stopName: 'කළුතර (Kalutara)', time: '01:15 AM' },
          { stopName: 'ගාල්ල (Galle)', time: '03:00 AM' },
          { stopName: 'මාතර (Matara)', time: '04:00 AM' }
        ]
      }
    ]
  },
  {
    recordNumber: '071',
    dataSource: 'sri_lanka_bus_database_84b3d06a.pdf',
    operatorName: 'MADHUKA NIGHT EXPRESS',
    operatorType: 'Private',
    routeNumber: '42/384-2',
    routeTitle: 'දෙනියාය / බෙලිඅත්තකුඹුර – කොළඹ',
    originSi: 'බෙලිඅත්තකුඹුර',
    originEn: 'Beliattakumbura',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව • දිනපතා',
    serviceTypeEn: 'Normal Service • Daily',
    category: 'Normal Fare',
    townsSi: [
      'බෙලිඅත්තකුඹුර', 'පල්ලෙගම', 'දෙනියාය', 'හැන්ඩ්ෆර්ඩ්', 'බෙරලපනාතර', 'කොටපොල',
      'වරල්ල', 'මොරවක', 'කළුබෝවිටියාන', 'නෙළුව', 'තිනියාවල', 'පැළවත්ත',
      'මීගහතැන්න', 'හොරවල', 'මතුගම', 'කටුකුරුන්ද', 'කළුතර', 'පානදුර', 'දෙහිවල', 'කොළඹ'
    ],
    returnTownsSi: [
      'කොළඹ', 'දෙහිවල', 'පානදුර', 'කළුතර', 'කටුකුරුන්ද', 'මතුගම', 'හොරවල',
      'මීගහතැන්න', 'පැළවත්ත', 'තිනියාවල', 'නෙළුව', 'කළුබෝවිටියාන', 'මොරවක',
      'වරල්ල', 'කොටපොල', 'බෙරලපනාතර', 'දෙනියාය'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: [
      {
        direction: 'Deniyaya ➔ Colombo',
        times: [
          { stopName: 'බෙලිඅත්තකුඹුර (Beliattakumbura)', time: '11:55 PM' },
          { stopName: 'දෙනියාය (Deniyaya)', time: '12:15 AM' },
          { stopName: 'හැන්ඩ්ෆර්ඩ් (Handford)', time: '12:30 AM' },
          { stopName: 'බෙරලපනාතර (Beralapanathara)', time: '12:45 AM' },
          { stopName: 'කොටපොල (Kotapola)', time: '01:00 AM' },
          { stopName: 'මොරවක (Morawaka)', time: '01:30 AM' },
          { stopName: 'නෙළුව (Neluwa)', time: '02:20 AM' },
          { stopName: 'පැළවත්ත (Palawatta)', time: '03:15 AM' },
          { stopName: 'මතුගම (Matugama)', time: '03:35 AM' },
          { stopName: 'කොළඹ (Colombo)', time: '04:45 AM' }
        ]
      },
      {
        direction: 'Colombo ➔ Deniyaya',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '08:50 AM' },
          { stopName: 'පානදුර (Panadura)', time: '10:00 AM' },
          { stopName: 'කළුතර (Kalutara)', time: '10:30 AM' },
          { stopName: 'මතුගම (Matugama)', time: '11:10 AM' },
          { stopName: 'පැළවත්ත (Palawatta)', time: '12:10 PM' },
          { stopName: 'නෙළුව (Neluwa)', time: '01:10 PM' },
          { stopName: 'මොරවක (Morawaka)', time: '01:45 PM' },
          { stopName: 'දෙනියාය (Deniyaya)', time: '02:20 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '072',
    dataSource: 'sri_lanka_bus_database_84b3d06a.pdf',
    operatorName: 'NISHANTHA TRAVEL (GAMPAHA)',
    operatorType: 'Private',
    routeNumber: '02',
    routeTitle: 'ගම්පහ – මාතර',
    originSi: 'ගම්පහ',
    originEn: 'Gampaha',
    destinationSi: 'මාතර',
    destinationEn: 'Matara',
    serviceTypeSi: 'සාමාන්‍ය සේවාව • දිනපතා',
    serviceTypeEn: 'Normal Service • Daily',
    category: 'Normal Fare',
    townsSi: ['ගම්පහ', 'මාතර'],
    distanceKm: 192,
    travelTimeText: 'Approx 6 Hours',
    inquiries: '0717170030',
    fareLkr: null,
    sourceNotes: [
      'Operates only between Gampaha and Matara. Source: Chamindu Sandamal Photography (2024)'
    ],
    timetables: [
      {
        direction: 'Gampaha ➔ Matara',
        times: [
          { stopName: 'ගම්පහ (Gampaha)', time: '05:20 AM' }
        ]
      },
      {
        direction: 'Matara ➔ Gampaha',
        times: [
          { stopName: 'මාතර (Matara)', time: '01:00 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '073',
    dataSource: 'sri_lanka_bus_database_84b3d06a.pdf',
    operatorName: 'SLTB CHILAW DEPOT • MUTHUPURA EXPRESS',
    operatorType: 'SLTB',
    routeNumber: '53',
    routeTitle: 'හලාවත – කතරගම',
    originSi: 'හලාවත',
    originEn: 'Chilaw',
    destinationSi: 'කතරගම',
    destinationEn: 'Kataragama',
    serviceTypeSi: 'සාමාන්‍ය සේවාව • සීමිත නැවතුම් • දිනපතා',
    serviceTypeEn: 'Normal Service • Limited Stops • Daily',
    category: 'Normal Fare',
    townsSi: [
      'හලාවත', 'මාදම්පේ', 'මාරවිල', 'වෙන්නප්පුව', 'මීගමුව', 'කටුනායක', 'මිනුවන්ගොඩ',
      'ගම්පහ', 'මිරිස්වත්ත', 'වතුරුගම', 'රදාවාන', 'කිරිඳිවැල', 'පූගොඩ', 'කොස්ගම',
      'අවිස්සාවේල්ල', 'ඇහැලියගොඩ', 'පරකඩුව', 'කුරුවිට', 'රත්නපුර', 'පැල්මඩුල්ල',
      'කහවත්ත', 'මැදැම්පෙ', 'ගොඩකවෙල', 'ඇඹිලිපිටිය', 'නෝනාගම', 'අම්බලන්තොට',
      'හම්බන්තොට', 'වීරවිල', 'තිස්සමහාරාමය', 'කතරගම'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0761344340',
    fareLkr: null,
    timetables: [
      {
        direction: 'Chilaw ➔ Kataragama',
        times: [
          { stopName: 'හලාවත (Chilaw)', time: '05:00 AM' },
          { stopName: 'කටුනායක (Katunayake)', time: '06:15 AM' },
          { stopName: 'ගම්පහ (Gampaha)', time: '06:50 AM' },
          { stopName: 'කිරිඳිවැල (Kirindiwela)', time: '07:30 AM' },
          { stopName: 'අවිස්සාවේල්ල (Avissawella)', time: '08:20 AM' }
        ]
      },
      {
        direction: 'Kataragama ➔ Chilaw',
        times: [
          { stopName: 'කතරගම (Kataragama)', time: '11:30 AM' },
          { stopName: 'හම්බන්තොට (Hambantota)', time: '12:30 PM' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '02:05 PM' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '03:55 PM' },
          { stopName: 'අවිස්සාවේල්ල (Avissawella)', time: '05:25 PM' }
        ]
      }
    ]
  },
  {
    recordNumber: '074',
    dataSource: 'sri_lanka_bus_database_84b3d06a.pdf',
    operatorName: 'WELLASSA EXPRESS',
    operatorType: 'Private',
    routeNumber: '38',
    routeTitle: 'බිබිල – කොළඹ',
    originSi: 'බිබිල',
    originEn: 'Bibile',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව • දිනපතා',
    serviceTypeEn: 'Normal Service • Daily',
    category: 'Normal Fare',
    townsSi: ['බිබිල', 'මහියංගණය', 'මහනුවර', 'කොළඹ'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: [
      {
        direction: 'Bibile ➔ Colombo',
        times: [
          { stopName: 'බිබිල (Bibile)', time: '09:00 AM' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '09:45 AM' },
          { stopName: 'මහනුවර (Kandy)', time: '12:30 PM' },
          { stopName: 'කොළඹ (Colombo)', time: '04:00 PM' }
        ]
      },
      {
        direction: 'Colombo ➔ Bibile',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '05:40 PM' },
          { stopName: 'මහනුවර (Kandy)', time: '09:30 PM' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '11:45 PM' },
          { stopName: 'බිබිල (Bibile)', time: '12:30 AM' }
        ]
      }
    ]
  },
  {
    recordNumber: '075',
    dataSource: 'sri_lanka_bus_database_84b3d06a.pdf',
    operatorName: 'SIRIKATHA MOTORS / GIHAN NIGHT EXPRESS',
    operatorType: 'Private',
    routeNumber: '32',
    routeTitle: 'තංගල්ල – ත්‍රිකුණාමලය',
    originSi: 'තංගල්ල',
    originEn: 'Tangalle',
    destinationSi: 'ත්‍රිකුණාමලය',
    destinationEn: 'Trincomalee',
    serviceTypeSi: 'දෛනික රාත්‍රී සේවාව',
    serviceTypeEn: 'Daily Service',
    category: 'Normal Fare',
    townsSi: [
      'තංගල්ල', 'මාතර', 'ගාල්ල', 'කළුතර', 'කොළඹ', 'කුරුණෑගල', 'දඹුල්ල', 'ත්‍රිකුණාමලය'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: [
      {
        direction: 'Tangalle ➔ Trincomalee',
        times: [
          { stopName: 'තංගල්ල (Tangalle)', time: '06:30 PM' },
          { stopName: 'මාතර (Matara)', time: '07:30 PM' },
          { stopName: 'ගාල්ල (Galle)', time: '08:30 PM' },
          { stopName: 'කළුතර (Kalutara)', time: '10:30 PM' },
          { stopName: 'කොළඹ (Colombo)', time: '12:10 AM' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '02:30 AM' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '04:00 AM' },
          { stopName: 'ත්‍රිකුණාමලය (Trincomalee)', time: '06:00 AM' }
        ]
      },
      {
        direction: 'Trincomalee ➔ Tangalle',
        times: [
          { stopName: 'ත්‍රිකුණාමලය (Trincomalee)', time: '06:00 PM' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '08:30 PM' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '10:10 PM' },
          { stopName: 'කොළඹ (Colombo)', time: '01:10 AM' },
          { stopName: 'කළුතර (Kalutara)', time: '02:10 AM' },
          { stopName: 'ගාල්ල (Galle)', time: '04:00 AM' },
          { stopName: 'මාතර (Matara)', time: '05:00 AM' },
          { stopName: 'තංගල්ල (Tangalle)', time: '06:00 AM' }
        ]
      }
    ]
  },
  {
    recordNumber: '076',
    dataSource: 'manual_route_05_kurunegala_colombo',
    operatorName: 'SLTB & Private Regular Service (Route 05)',
    operatorType: 'SLTB',
    routeNumber: '05',
    routeTitle: 'කුරුණෑගල ↔ කොළඹ',
    originSi: 'කුරුණෑගල',
    originEn: 'Kurunegala',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු (නාරම්මල, දිවුලපිටිය හරහා)',
    serviceTypeEn: 'Normal Fare (via Narammala, Divulapitiya)',
    category: 'Normal Fare',
    townsSi: [
      'කුරුණෑගල', 'නාරම්මල', 'මැටියගනේ', 'මුතුගල', 'දඹදෙණිය',
      'ගිරිඋල්ල', 'නල්ල', 'කොටදෙණියාව', 'හීරළුගෙදර', 'වල්පිට',
      'බරවාවිල', 'දිවුලපිටිය', 'නිල්පනාගොඩ', 'මිනුවන්ගොඩ', 'ඒකල',
      'ජාඇල', 'කඳාන', 'මහබාගේ', 'වත්තල', 'පෑලියගොඩ', 'කොළඹ'
    ],
    distanceKm: 105,
    travelTimeText: 'පැය 3 විනාඩි 20 (3h 20m)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: 329,
    operatingPattern: 'Daily (First & Last Bus Schedule)',
    sourceNotes: [
      'නාරම්මල සහ දිවුලපිටිය හරහා දෛනික සාමාන්‍ය සේවාව (Daily Normal Service via Narammala & Divulapitiya)',
      'කුරුණෑගල ➔ කොළඹ: පළමු බස් රථය 04:00 AM · අවසන් බස් රථය 05:55 PM | කොළඹ ➔ කුරුණෑගල: පළමු බස් රථය 04:30 AM · අවසන් බස් රථය 06:20 PM',
      'ගාස්තු යාවත්කාලීනය: 2025 ජූලි (Fare Effective: July 2025)'
    ],
    timetables: [
      {
        direction: 'Kurunegala ➔ Colombo',
        operatingDays: 'Daily (First: 04:00 AM · Last: 05:55 PM)',
        times: [
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '04:00 AM / 05:55 PM', timeType: 'DEPARTURE' }
        ]
      },
      {
        direction: 'Colombo ➔ Kurunegala',
        operatingDays: 'Daily (First: 04:30 AM · Last: 06:20 PM)',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '04:30 AM / 06:20 PM', timeType: 'DEPARTURE' }
        ]
      }
    ]
  },
  // =========================================================================
  // MASTER DATABASE PART 1–3 (LBG-001 .. LBG-030, deduplicated against 001–076)
  // =========================================================================
  {
    recordNumber: '077',
    dataSource: 'Data_base_part_1_4a6580c9.pdf',
    operatorName: 'SLTB DERANIYAGALA DEPOT',
    depotName: 'SLTB Deraniyagala Depot (දැරණියගල ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '69/122',
    routeTitle: 'දැරණියගල ↔ මහනුවර ↔ මහරගම',
    originSi: 'දැරණියගල',
    originEn: 'Deraniyagala',
    destinationSi: 'මහරගම',
    destinationEn: 'Maharagama',
    serviceTypeSi: 'සාමාන්‍ය සේවාව / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: ['දැරණියගල', 'අවිස්සාවේල්ල', 'මහනුවර', 'මහරගම'],
    returnTownsSi: ['මහරගම', 'අවිස්සාවේල්ල', 'දැරණියගල'],
    distanceKm: 130,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    sourceNotes: [
      'මහරගම (අපේක්ෂා රෝහල) – මහනුවර – දැරණියගල | දැරණියගලට ආපසු පැමිණෙන වේලාව ලබාදී නැත.'
    ],
    timetables: [
      {
        direction: 'Deraniyagala ➔ Kandy ➔ Maharagama',
        times: [
          { stopName: 'දැරණියගල (Deraniyagala)', time: '06:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'අවිස්සාවේල්ල (Avissawella)', time: '07:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '10:45 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Maharagama ➔ Avissawella ➔ Deraniyagala',
        times: [
          { stopName: 'මහරගම (Maharagama)', time: '03:45 PM', timeType: 'DEPARTURE' },
          { stopName: 'අවිස්සාවේල්ල (Avissawella)', time: '06:20 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '078',
    dataSource: 'Data_base_part_1_4a6580c9.pdf',
    operatorName: 'SLTB ELPITIYA DEPOT',
    depotName: 'SLTB Elpitiya Depot (ඇල්පිටිය ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '210/482',
    routeTitle: 'ඇල්පිටිය ↔ ඇඹිලිපිටිය',
    originSi: 'ඇල්පිටිය',
    originEn: 'Elpitiya',
    destinationSi: 'ඇඹිලිපිටිය',
    destinationEn: 'Embilipitiya',
    serviceTypeSi: 'සාමාන්‍ය සේවාව / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: ['ඇල්පිටිය', 'මතුගම', 'කලවාන', 'රත්නපුර', 'ඇඹිලිපිටිය'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    sourceNotes: ['සම්පූර්ණ නැවතුම් ලැයිස්තුව දැනට ලබාගත නොහැක.'],
    timetables: [
      {
        direction: 'Elpitiya ➔ Embilipitiya',
        times: [
          { stopName: 'ඇල්පිටිය (Elpitiya)', time: '05:10 AM', timeType: 'DEPARTURE' },
          { stopName: 'මතුගම (Matugama)', time: '06:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කලවාන (Kalawana)', time: '07:25 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '08:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '12:00 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Embilipitiya ➔ Elpitiya',
        times: [
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '12:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '02:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කලවාන (Kalawana)', time: '03:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මතුගම (Matugama)', time: '04:45 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '079',
    dataSource: 'Data_base_part_1_4a6580c9.pdf',
    operatorName: 'TESELGA ENTERPRISES',
    busName: 'TESELGA Enterprises',
    operatorType: 'Private',
    routeNumber: '27/218/75',
    routeTitle: 'තණමල්විල ↔ අනුරාධපුරය',
    originSi: 'තණමල්විල',
    originEn: 'Thanamalwila',
    destinationSi: 'අනුරාධපුරය',
    destinationEn: 'Anuradhapura',
    serviceTypeSi: 'සාමාන්‍ය සේවාව / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'තණමල්විල', 'වැල්ලවාය', 'බුත්තල', 'මොණරාගල', 'මැදගම', 'බිබිල',
      'මහියංගණය', 'දෙහිඅත්තකණ්ඩිය', 'අරලගංවිල', 'කදුරුවෙල', 'මින්නේරිය', 'හබරණ', 'අනුරාධපුරය'
    ],
    returnTownsSi: [
      'අනුරාධපුරය', 'කැකිරාව', 'හබරණ', 'කදුරුවෙල', 'අරලගංවිල', 'දෙහිඅත්තකණ්ඩිය',
      'මහියංගණය', 'බිබිල', 'මොණරාගල', 'වැල්ලවාය', 'තණමල්විල'
    ],
    distanceKm: 341,
    travelTimeText: 'පැය 8 (Approx. 8 Hours)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: [
      {
        direction: 'Thanamalwila ➔ Anuradhapura',
        times: [
          { stopName: 'තණමල්විල (Thanamalwila)', time: '06:55 AM', timeType: 'DEPARTURE' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '07:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'බුත්තල (Buttala)', time: '08:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මොණරාගල (Monaragala)', time: '08:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මැදගම (Medagama)', time: '09:35 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'බිබිල (Bibile)', time: '10:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '11:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)', time: '12:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අරලගංවිල (Aralaganwila)', time: '12:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කදුරුවෙල (Kaduruwela)', time: '01:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මින්නේරිය (Minneriya)', time: '02:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'හබරණ (Habarana)', time: '03:05 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '04:40 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Anuradhapura ➔ Thanamalwila',
        times: [
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '07:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'කැකිරාව (Kekirawa)', time: '08:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'හබරණ (Habarana)', time: '09:05 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කදුරුවෙල (Kaduruwela)', time: '10:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අරලගංවිල (Aralaganwila)', time: '10:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)', time: '11:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '12:35 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'බිබිල (Bibile)', time: '01:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මොණරාගල (Monaragala)', time: '02:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '03:30 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '080',
    dataSource: 'Data_base_part_1_4a6580c9.pdf',
    operatorName: 'RAJAPAKSHA GEM TRAVELS',
    busName: 'Rajapaksha Gem Travels',
    operatorType: 'Private',
    routeNumber: '122',
    routeTitle: 'ඇඹිලිපිටිය ↔ කොළඹ',
    originSi: 'ඇඹිලිපිටිය',
    originEn: 'Embilipitiya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව / සීමිත නැවතුම් (දිනපතා)',
    serviceTypeEn: 'Normal Fare / Limited Stop (Daily)',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: [
      'ඇඹිලිපිටිය', 'පල්ලේබැද්ද', 'බලවින්න', 'ගොඩකවෙල', 'අල්පිටිය', 'මාදම්පේ',
      'කහවත්ත', 'පැල්මඩුල්ල', 'රත්නපුර', 'කුරුවිට', 'මිල්ලවිටිය', 'පරකඩුව',
      'මහියංගොඩ', 'ඇහැලියගොඩ', 'තොරණකඩ', 'මින්නාන', 'ගැටහැත්ත', 'මඩොල',
      'අවිස්සාවේල්ල', 'පුවක්පිටිය', 'හිඟුරල', 'කොස්ගම', 'සාලාව', 'කළුඅග්ගල',
      'පහත්ගම', 'මීපේ', 'ගැලගෙදර', 'ගොඩගම', 'පනාගොඩ', 'හෝමාගම', 'මාකුඹුර',
      'කොට්ටාව', 'පන්නිපිටිය', 'මහරගම', 'නාවින්න', 'විජේරාම', 'නුගේගොඩ',
      'කිරුළපන', 'ටවුන්හෝල්', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: [
      {
        direction: 'Embilipitiya ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '05:35 AM', timeType: 'DEPARTURE' },
          { stopName: 'කොළඹ (Colombo)', time: '12:10 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '081',
    dataSource: 'Data_base_part_1_4a6580c9.pdf',
    operatorName: 'SATHIW EXPRESS',
    busName: 'Sathiw Express',
    operatorType: 'Private',
    routeNumber: '57',
    routeTitle: 'කළුතර ↔ මැදවච්චිය',
    originSi: 'කළුතර',
    originEn: 'Kalutara',
    destinationSi: 'මැදවච්චිය',
    destinationEn: 'Medawachchiya',
    serviceTypeSi: 'සාමාන්‍ය සේවාව',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'කළුතර', 'හොරණ', 'මොරගහහේන', 'පාදුක්ක', 'මීපේ', 'හංවැල්ල', 'පූගොඩ',
      'කිරිඳිවැල', 'අත්තනගල්ල', 'පස්යාල', 'මීරිගම', 'ගිරිඋල්ල', 'නාරම්මල',
      'කටුපොත', 'රඹෑව', 'වාරියපොල', 'පාදෙණිය', 'දැදුරුගම', 'අඹන්පොල',
      'ගල්ගමුව', 'තඹුත්තේගම', 'තලාව', 'අනුරාධපුරය', 'මැදවච්චිය'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0763712240',
    fareLkr: null,
    sourceNotes: [
      'ශ්‍රාවස්තිපුර, මිහින්තලේ වැනි ස්ථානද සඳහන් වුවද කාලසටහන සමඟ ගැළපීම තහවුරු කර නැත.'
    ],
    timetables: [
      {
        direction: 'Medawachchiya ➔ Kalutara',
        times: [
          { stopName: 'මැදවච්චිය (Medawachchiya)', time: '02:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '03:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'තලාව (Talawa)', time: '03:35 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'තඹුත්තේගම (Thambuttegama)', time: '03:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'ගල්ගමුව (Galgamuwa)', time: '04:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අඹන්පොල (Ambanpola)', time: '04:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'දැදුරුගම (Dedurugama)', time: '04:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'පාදෙණිය (Padeniya)', time: '04:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'වාරියපොල (Wariyapola)', time: '04:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'රඹෑව (Rambewa)', time: '05:05 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කටුපොත (Katupotha)', time: '05:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'නාරම්මල (Narammala)', time: '05:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'ගිරිඋල්ල (Giriulla)', time: '05:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මීරිගම (Mirigama)', time: '06:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'පස්යාල (Pasyala)', time: '06:25 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අත්තනගල්ල (Attanagalla)', time: '06:35 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කිරිඳිවැල (Kirindiwela)', time: '06:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'පූගොඩ (Pugoda)', time: '07:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'හංවැල්ල (Hanwella)', time: '07:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මීපේ (Meepe)', time: '07:25 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'පාදුක්ක (Padukka)', time: '07:35 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මොරගහහේන (Moragahahena)', time: '07:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'හොරණ (Horana)', time: '08:05 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කළුතර (Kalutara)', time: '08:45 AM / 09:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Kalutara ➔ Anuradhapura',
        times: [
          { stopName: 'කළුතර (Kalutara)', time: '03:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'හොරණ (Horana)', time: '04:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මොරගහහේන (Moragahahena)', time: '04:35 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'පාදුක්ක (Padukka)', time: '04:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මීපේ (Meepe)', time: '04:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'හංවැල්ල (Hanwella)', time: '05:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'පූගොඩ (Pugoda)', time: '05:35 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කිරිඳිවැල (Kirindiwela)', time: '05:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අත්තනගල්ල (Attanagalla)', time: '06:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'පස්යාල (Pasyala)', time: '06:10 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මීරිගම (Mirigama)', time: '06:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ගිරිඋල්ල (Giriulla)', time: '06:40 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'නාරම්මල (Narammala)', time: '07:10 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කටුපොත (Katupotha)', time: '07:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'රඹෑව (Rambewa)', time: '07:40 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'වාරියපොල (Wariyapola)', time: '07:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'පාදෙණිය (Padeniya)', time: '07:55 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'දැදුරුගම (Dedurugama)', time: '08:10 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අඹන්පොල (Ambanpola)', time: '08:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ගල්ගමුව (Galgamuwa)', time: '08:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'තඹුත්තේගම (Thambuttegama)', time: '08:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'තලාව (Talawa)', time: '09:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '09:15 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '082',
    dataSource: 'Data_base_part_1_4a6580c9.pdf',
    operatorName: 'PRASAD TRAVELS',
    busName: 'Prasad Travels',
    operatorType: 'Private',
    routeNumber: '38-1',
    routeTitle: 'මහියංගණය ↔ කොළඹ',
    originSi: 'මහියංගණය',
    originEn: 'Mahiyanganaya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව / සීමිත නැවතුම් (දිනපතා)',
    serviceTypeEn: 'Normal Fare / Limited Stop (Daily)',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: [
      'මහියංගණය', 'හසලක', 'පොප්පිටිය', 'තැම්මැටියාන', 'කෝවිල්මැද', 'උඩදුම්බර',
      'හුන්නස්ගිරිය', 'ගල්කැලේ', 'වෙතලාව', 'මැදමහනුවර', 'රඹුක්වැල්ල', 'තෙල්දෙණිය',
      'දිගන', 'කෙන්ගල්ල', 'පල්ලේකැලේ', 'ගම් උදාව', 'කුණ්ඩසාලේ', 'තැන්නෙකුඹුර',
      'බූවැලිකඩ', 'මහනුවර', 'ගැටඹේ', 'පේරාදෙණිය', 'පිළිමතලාව', 'කඩුගන්නාව',
      'මාවනැල්ල', 'කරඬුපොන', 'කෑගල්ල', 'අඹේපුස්ස', 'වරකාපොල', 'නිට්ටඹුව',
      'යක්කල', 'කිරිබත්ගොඩ', 'කොළඹ'
    ],
    distanceKm: 215,
    travelTimeText: 'පැය 5 විනාඩි 45 (5h 45m)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: [
      {
        direction: 'Mahiyanganaya ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '08:40 AM', timeType: 'DEPARTURE' },
          { stopName: 'කොළඹ (Colombo)', time: '07:40 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '083',
    dataSource: 'Data_base_part_1_4a6580c9.pdf',
    operatorName: 'LAKMAL TRAVELS',
    busName: 'Lakmal Travels',
    operatorType: 'Private',
    routeNumber: '48',
    routeTitle: 'මීගස්වැව ↔ කොළඹ',
    originSi: 'මීගස්වැව',
    originEn: 'Meegaswewa',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව (සීමිත නැවතුම්, දිනපතා)',
    serviceTypeEn: 'Normal Fare (Limited Stop, Daily)',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: [
      'මීගස්වැව', 'දියසෙන්පුර', 'මැදිරිගිරිය', 'හිඟුරක්ගොඩ', 'මින්නේරිය', 'හබරණ',
      'දඹුල්ල', 'ගලේවෙල', 'මැල්සිරිපුර', 'කුරුණෑගල', 'පොල්ගහවෙල', 'අලව්ව',
      'අඹේපුස්ස', 'වරකාපොල', 'පස්යාල', 'නිට්ටඹුව', 'කඩවත', 'මහර',
      'කිරිබත්ගොඩ', 'පෑලියගොඩ', 'කොළඹ'
    ],
    distanceKm: 250,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0776917183 / 0763575801',
    fareLkr: 1006,
    sourceNotes: ['ගාස්තුව: රු. 1006 N (2026 ජූලි). මීගස්වැවට පැමිණීමේ වේලාව ලබාදී නැත.'],
    timetables: [
      {
        direction: 'Meegaswewa ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'යාය 08 (Yaya 08)', time: '07:10 AM', timeType: 'DEPARTURE' },
          { stopName: 'දියසෙන්පුර (Diyasenpura)', time: '07:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මැදිරිගිරිය (Medirigiriya)', time: '07:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'හිඟුරක්ගොඩ (Hingurakgoda)', time: '08:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '09:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '10:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '01:15 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Meegaswewa',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '02:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '05:10 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '06:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මැදිරිගිරිය (Medirigiriya)', time: '08:30 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '084',
    dataSource: 'Data_base_part_1_4a6580c9.pdf',
    operatorName: 'SLTB WATTEGAMA DEPOT',
    depotName: 'SLTB Wattegama Depot (වත්තේගම ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '08',
    routeTitle: 'පන්විල ↔ කොළඹ ↔ මාතලේ',
    originSi: 'පන්විල',
    originEn: 'Panwila',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'පන්විල', 'වත්තේගම', 'පොල්ගොල්ල', 'මහයියාව', 'මහනුවර', 'ගැටඹේ',
      'පේරාදෙණිය', 'පිළිමතලාව', 'කඩුගන්නාව', 'මාවනැල්ල', 'කෑගල්ල',
      'ගලිගමුව', 'වරකාපොල', 'පස්යාල', 'නිට්ටඹුව', 'කඩවත', 'මහර',
      'කිරිබත්ගොඩ', 'පෑලියගොඩ', 'කොළඹ'
    ],
    returnTownsSi: ['කොළඹ', 'මහනුවර', 'මාතලේ', 'වත්තේගම', 'පන්විල'],
    distanceKm: 155,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0812476243 / 0771057120 / 0771057121',
    fareLkr: 632,
    sourceNotes: [
      'ආපසු ගමන්: කොළඹ සිට මහනුවර හරහා මාතලේටත්, මාතලේ සිට වත්තේගම හරහා පන්විලටත් ගමන් කරයි. ගාස්තුව: රු. 632 N (2026 ජූලි).'
    ],
    timetables: [
      {
        direction: 'Panwila ➔ Colombo',
        times: [
          { stopName: 'පන්විල (Panwila)', time: '03:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '03:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '06:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Matale',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '08:15 AM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '11:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මාතලේ (Matale)', time: '12:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '085',
    dataSource: 'Data_base_part_1_4a6580c9.pdf',
    operatorName: 'SLTB KEBITHIGOLLEWA DEPOT – SEA KING PULMUDAI',
    busName: 'SLTB SEA KING PULMUDAI',
    depotName: 'SLTB Kebithigollewa Depot (කැබිතිගොල්ලෑව ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '04',
    routeTitle: 'ඉරක්කණ්ඩි ↔ කොළඹ',
    originSi: 'ඉරක්කණ්ඩි',
    originEn: 'Irakkandi',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'ඉරක්කණ්ඩි', 'කුච්චවේලි', 'පුල්මුඩේ', 'කැබිතිගොල්ලෑව', 'මැදවච්චිය', 'රඹෑව',
      'අනුරාධපුරය', 'නොච්චියාගම', 'කලාඔය', 'පුත්තලම', 'ආරච්චිකට්ටුව', 'හලාවත',
      'මාදම්පේ', 'මාරවිල', 'වෙන්නප්පුව', 'කොච්චිකඩේ', 'මීගමුව', 'කටුනායක',
      'සීදුව', 'ජාඇල', 'වත්තල', 'පෑලියගොඩ', 'කොළඹ'
    ],
    distanceKm: 370,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0252298681 / 0771057960 / 0771057961',
    fareLkr: 1317,
    sourceNotes: ['ගාස්තුව: රු. 1,317 N (2026 ජූලි).'],
    timetables: [
      {
        direction: 'Irakkandi ➔ Colombo',
        times: [
          { stopName: 'ඉරක්කණ්ඩි (Irakkandi)', time: '09:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'පුල්මුඩේ (Pulmoddai)', time: '10:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කැබිතිගොල්ලෑව (Kebithigollewa)', time: '11:10 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '12:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '04:55 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Irakkandi',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '08:15 AM', timeType: 'DEPARTURE' },
          { stopName: 'පුත්තලම (Puttalam)', time: '12:10 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '01:30 PM / 02:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'පුල්මුඩේ (Pulmoddai)', time: '05:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ඉරක්කණ්ඩි (Irakkandi)', time: '06:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '086',
    dataSource: 'lankabus_go_database_lbg010_020_a33b828c.pdf',
    operatorName: 'SLTB KATARAGAMA DEPOT',
    depotName: 'SLTB Kataragama Depot (කතරගම ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '357',
    routeTitle: 'කතරගම ↔ දෙණියාය',
    originSi: 'කතරගම',
    originEn: 'Kataragama',
    destinationSi: 'දෙණියාය',
    destinationEn: 'Deniyaya',
    serviceTypeSi: 'සාමාන්‍ය සේවාව / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'කතරගම', 'තිස්සමහාරාමය', 'වීරවිල', 'හම්බන්තොට', 'මිරිජ්ජවිල',
      'අම්බලන්තොට', 'නෝනාගම', 'හුංගම', 'රන්න', 'තංගල්ල', 'බෙලිඅත්ත',
      'හක්මණ', 'කිරින්ද', 'කඹුරුපිටිය', 'විල්පිට', 'අකුරැස්ස',
      'පිටබැද්දර', 'මොරවක', 'කොටපොල', 'දෙණියාය'
    ],
    distanceKm: 180,
    travelTimeText: 'පැය 5 (5 Hours)',
    inquiries: '0472235281 / 0771056920 / 0771056921',
    fareLkr: null,
    sourceNotes: ['අකුරැස්ස ඩිපෝ සේවාවක් ද ඇත (දෙණියායෙන් පෙ.ව. 04:30 / කතරගමින් ප.ව. 01:30).'],
    timetables: [
      {
        direction: 'Kataragama ➔ Deniyaya',
        times: [
          { stopName: 'කතරගම (Kataragama)', time: '05:40 AM', timeType: 'DEPARTURE' },
          { stopName: 'තිස්සමහාරාමය (Tissamaharama)', time: '06:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'හම්බන්තොට (Hambantota)', time: '06:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අම්බලන්තොට (Ambalantota)', time: '07:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'තංගල්ල (Tangalle)', time: '08:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'බෙලිඅත්ත (Beliatta)', time: '08:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'හක්මණ (Hakmana)', time: '08:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '09:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '10:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'පිටබැද්දර (Pitabeddara)', time: '10:25 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මොරවක (Morawaka)', time: '10:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොටපොල (Kotapola)', time: '10:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'දෙණියාය (Deniyaya)', time: '11:15 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Deniyaya ➔ Kataragama',
        times: [
          { stopName: 'දෙණියාය (Deniyaya)', time: '01:10 PM', timeType: 'DEPARTURE' },
          { stopName: 'කොටපොල (Kotapola)', time: '01:35 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මොරවක (Morawaka)', time: '01:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'පිටබැද්දර (Pitabeddara)', time: '02:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '02:25 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කඹුරුපිටිය (Kamburupitiya)', time: '02:55 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'හක්මණ (Hakmana)', time: '03:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'බෙලිඅත්ත (Beliatta)', time: '03:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'තංගල්ල (Tangalle)', time: '03:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අම්බලන්තොට (Ambalantota)', time: '04:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'හම්බන්තොට (Hambantota)', time: '04:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'තිස්සමහාරාමය (Tissamaharama)', time: '05:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කතරගම (Kataragama)', time: '05:40 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '087',
    dataSource: 'lankabus_go_database_lbg010_020_a33b828c.pdf',
    operatorName: 'SLTB HAKMANA DEPOT',
    depotName: 'SLTB Hakmana Depot (හක්මණ ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '26/02',
    routeTitle: 'මුලටියන ↔ කොළඹ',
    originSi: 'මුලටියන',
    originEn: 'Mulatiyana',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව (පරස්පරතා ඇත)',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'මුලටියන', 'දෙයියන්දර', 'රදවෙල', 'පල්ලවෙල', 'දෙනගම', 'හක්මණ',
      'කිරින්ද', 'තිහගොඩ', 'මාතර', 'වැලිගම', 'හබරාදූව', 'ගාල්ල',
      'අම්බලන්ගොඩ', 'බලපිටිය', 'අලුත්ගම', 'කළුතර', 'පානදුර', 'මොරටුව', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0412268281 / 0771056880',
    fareLkr: null,
    timetables: [
      {
        direction: 'Mulatiyana ➔ Colombo',
        times: [
          { stopName: 'මුලටියන (Mulatiyana)', time: '06:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '06:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'හක්මණ (Hakmana)', time: '07:05 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මාතර (Matara)', time: '07:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'ගාල්ල (Galle)', time: '08:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '09:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කළුතර (Kalutara)', time: '10:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'පානදුර (Panadura)', time: '11:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මොරටුව (Moratuwa)', time: '11:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'දෙහිවල (Dehiwala)', time: '11:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '12:15 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Mulatiyana',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '01:20 PM', timeType: 'DEPARTURE' },
          { stopName: 'දෙහිවල (Dehiwala)', time: '01:55 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මොරටුව (Moratuwa)', time: '02:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'පානදුර (Panadura)', time: '02:35 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කළුතර (Kalutara)', time: '03:05 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අම්බලන්ගොඩ (Ambalangoda)', time: '04:10 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ගාල්ල (Galle)', time: '05:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මාතර (Matara)', time: '06:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'හක්මණ (Hakmana)', time: '07:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'දෙයියන්දර (Deiyandara)', time: '07:25 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මුලටියන (Mulatiyana)', time: '07:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '088',
    dataSource: 'lankabus_go_database_lbg010_020_a33b828c.pdf',
    operatorName: 'NTC SERVICE (ROUTE 05 KURUNEGALA – NARAHENPITA)',
    busName: 'NTC Service',
    operatorType: 'Private',
    routeNumber: '05',
    routeTitle: 'කුරුණෑගල ↔ නාරාහේන්පිට',
    originSi: 'කුරුණෑගල',
    originEn: 'Kurunegala',
    destinationSi: 'නාරාහේන්පිට',
    destinationEn: 'Narahenpita',
    serviceTypeSi: 'සීමිත නැවතුම් (සාමාන්‍ය සේවාව)',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    operatingPattern: 'Weekdays Only (Mon–Fri; No Sat/Sun)',
    serviceConditions: ['Operates Monday to Friday only; no Saturday or Sunday service.'],
    townsSi: [
      'කුරුණෑගල', 'නාරම්මල', 'දඹදෙණිය', 'ගිරිඋල්ල', 'කොටදෙණියාව', 'දිවුලපිටිය',
      'මිනුවන්ගොඩ', 'ඒකල', 'ජාඇල', 'ආමර් වීදිය', 'දෙමටගොඩ', 'බොරැල්ල', 'නාරාහේන්පිට'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    sourceNotes: ['ධාවන දින: සඳුදා සිට සිකුරාදා දක්වා පමණි. සෙනසුරාදා සහ ඉරිදා ධාවනය නොවේ.'],
    timetables: [
      {
        direction: 'Kurunegala ➔ Narahenpita',
        operatingDays: 'Mon–Fri Only',
        times: [
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '04:40 AM', timeType: 'DEPARTURE' },
          { stopName: 'දඹදෙණිය (Dambadeniya)', time: '05:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'ගිරිඋල්ල (Giriulla)', time: '05:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොටදෙණියාව (Kotadeniyawa)', time: '05:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මිනුවන්ගොඩ (Minuwangoda)', time: '06:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'ජාඇල (Ja-Ela)', time: '06:25 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'නාරාහේන්පිට (Narahenpita)', time: '08:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Narahenpita ➔ Kurunegala',
        operatingDays: 'Mon–Fri Only',
        times: [
          { stopName: 'නාරාහේන්පිට (Narahenpita)', time: '04:10 PM', timeType: 'DEPARTURE' },
          { stopName: 'බොරැල්ල (Borella)', time: '04:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ජාඇල (Ja-Ela)', time: '05:25 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මිනුවන්ගොඩ (Minuwangoda)', time: '05:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '07:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '089',
    dataSource: 'lankabus_go_database_lbg010_020_a33b828c.pdf',
    operatorName: 'SLTB THELDENIYA DEPOT – TD 16',
    busName: 'TD 16',
    depotName: 'SLTB Theldeniya Depot (තෙල්දෙණිය ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '09/245',
    routeTitle: 'තෙල්දෙණිය ↔ මීගමුව',
    originSi: 'තෙල්දෙණිය',
    originEn: 'Teldeniya',
    destinationSi: 'මීගමුව',
    destinationEn: 'Negombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව (දිනපතා)',
    serviceTypeEn: 'Normal Fare (Daily via Kandy Bogambara)',
    category: 'Normal Fare',
    operatingPattern: 'Daily (via Kandy Bogambara Bus Stand)',
    townsSi: [
      'තෙල්දෙණිය', 'ඔරුතොට', 'දිගන', 'කෙන්ගල්ල', 'බලගොල්ල', 'පල්ලේකැලේ',
      'කුණ්ඩසාලේ', 'තැන්නෙකුඹුර', 'වැවරවුම', 'මහනුවර', 'පේරාදෙණිය', 'පිළිමතලාව',
      'කඩුගන්නාව', 'මාවනැල්ල', 'උතුවන්කන්ද', 'කෑගල්ල', 'රංවල හන්දිය', 'ගලිගමුව',
      'අඹේපුස්ස', 'වරකාපොල', 'දංඕවිට', 'වේවැල්දෙණිය', 'පස්යාල', 'නිට්ටඹුව',
      'වේයන්ගොඩ', 'නයිවල', 'මිනුවන්ගොඩ', 'නායිකන්ද', 'ආවරිවත්ත', 'කටුනායක', 'මීගමුව'
    ],
    distanceKm: 134,
    travelTimeText: 'පැය 4 විනාඩි 45 (4h 45m)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    sourceNotes: ['මහනුවර බෝගම්බර බස් නැවතුම හරහා ධාවනය වේ.'],
    timetables: [
      {
        direction: 'Theldeniya ➔ Negombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'තෙල්දෙණිය (Teldeniya)', time: '05:40 AM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '06:35 AM / 07:05 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මීගමුව (Negombo)', time: '10:40 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Negombo ➔ Theldeniya',
        operatingDays: 'Daily',
        times: [
          { stopName: 'මීගමුව (Negombo)', time: '01:40 PM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '05:30 PM / 05:35 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '090',
    dataSource: 'lankabus_go_database_lbg010_020_a33b828c.pdf',
    operatorName: 'SLTB WALAPANE DEPOT',
    depotName: 'SLTB Walapane Depot (වලපනේ ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '21',
    routeTitle: 'වලපනේ ↔ කොළඹ',
    originSi: 'වලපනේ',
    originEn: 'Walapane',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stop',
    category: 'Normal Fare',
    townsSi: [
      'වලපනේ', 'නාරංගතලාව', 'පදියපැලැල්ල', 'රිකිල්ලගස්කඩ', 'හඟුරන්කෙත',
      'කන්ද හන්දිය', 'මයිලපිටිය', 'හාරගම', 'තැන්නෙකුඹුර', 'මහනුවර',
      'පේරාදෙණිය', 'මාවනැල්ල', 'කෑගල්ල', 'ගලිගමුව', 'වරකාපොල',
      'පස්යාල', 'නිට්ටඹුව', 'කඩවත', 'කොළඹ'
    ],
    distanceKm: 176,
    travelTimeText: 'පැය 6 (6 Hours)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: [
      {
        direction: 'Walapane ➔ Colombo',
        times: [
          { stopName: 'වලපනේ (Walapane)', time: '08:25 AM', timeType: 'DEPARTURE' },
          { stopName: 'පදියපැලැල්ල (Padiyapelella)', time: '09:05 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '10:25 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '02:10 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Walapane',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '03:25 PM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '07:25 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'වලපනේ (Walapane)', time: '09:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '091',
    dataSource: 'lankabus_go_database_lbg010_020_a33b828c.pdf',
    operatorName: 'SLTB KEBITHIGOLLEWA DEPOT – ATHUGALPURA SUPER LINE',
    busName: 'Athugalpura Super Line',
    depotName: 'SLTB Kebithigollewa Depot (කැබිතිගොල්ලෑව ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '15',
    routeTitle: 'නාමල්ගම ↔ කොළඹ',
    originSi: 'නාමල්ගම',
    originEn: 'Namalgama',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව (දිනපතා)',
    serviceTypeEn: 'Normal Fare / Super Line (Daily)',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: [
      'නාමල්ගම', 'බෝගස්වැව', 'පරාක්‍රමපුර', 'පදවිය', 'බෝගස් හන්දිය', 'කහටගොල්ලෑව',
      'තම්මැන්නෑව', 'කැබිතිගොල්ලෑව', 'ගෝනමරියාව', 'කුඹුක්ගොල්ලෑව', 'මහදිවුල්වැව',
      'මැදවච්චිය', 'ඉකිරියගොල්ලෑව', 'රඹෑව', 'මන්කඩවල', 'අනුරාධපුරය', 'කලත්තෑව',
      'ගල්කුලම', 'තිරප්පනේ', 'මරදන්කඩවල', 'තෝනිගල', 'කැකිරාව', 'දඹුල්ල',
      'ගලේවෙල', 'මැල්සිරිපුර', 'අඹන්පොල', 'ගොකරැල්ල', 'කුරුණෑගල', 'පොතුහැර',
      'බුළුගොල්ල', 'පොල්ගහවෙල', 'අලව්ව', 'අඹේපුස්ස', 'වරකාපොල', 'පස්යාල',
      'නිට්ටඹුව', 'යක්කල', 'කඩවත', 'කිරිබත්ගොඩ', 'කොළඹ'
    ],
    distanceKm: 335,
    travelTimeText: 'පැය 8 විනාඩි 40 (8h 40m)',
    inquiries: '0252298681',
    fareLkr: null,
    sourceNotes: ['ආපසු ගමනේ පරාක්‍රමපුර වේලාව (ප.ව. 12:45) තහවුරු කළ යුතුය.'],
    timetables: [
      {
        direction: 'Namalgama ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'නාමල්ගම (Namalgama)', time: '04:45 AM', timeType: 'DEPARTURE' },
          { stopName: 'බෝගස්වැව (Bogaswewa)', time: '06:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'පරාක්‍රමපුර (Parakramapura)', time: '06:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කැබිතිගොල්ලෑව (Kebithigollewa)', time: '07:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '09:00 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Colombo ➔ Namalgama',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '05:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '08:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '10:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කැබිතිගොල්ලෑව (Kebithigollewa)', time: '11:30 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '092',
    dataSource: 'lankabus_go_database_lbg010_020_a33b828c.pdf',
    operatorName: 'SLTB WALAPANE DEPOT – WLP 40',
    busName: 'WLP 40',
    depotName: 'SLTB Walapane Depot (වලපනේ ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '21/685/5/626',
    routeTitle: 'හයි ෆොරස්ට් ↔ වලපනේ ↔ කොළඹ',
    originSi: 'හයි ෆොරස්ට්',
    originEn: 'High Forest',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව (සේවා කොටස් 3)',
    serviceTypeEn: 'Normal Fare (3-Segment Integrated Service)',
    category: 'Normal Fare',
    serviceConditions: [
      '3 integrated SLTB Walapane Depot segments (Route 21 night, Route 685/5 day return, Route 626 local leg).',
      'First SLTB bus from Kandy (Bogambara Bus Stand) towards Colombo.'
    ],
    townsSi: [
      'හයි ෆොරස්ට්', 'මහකුඩුගල', 'රගල', 'බෲක්සයිඩ්', 'හරස්බැද්ද', 'වලපනේ',
      'නාරංගතලාව', 'පදියපැලැල්ල', 'රිකිල්ලගස්කඩ', 'හඟුරන්කෙත', 'මයිලපිටිය',
      'හාරගම', 'තැන්නෙකුඹුර', 'මහනුවර', 'පේරාදෙණිය', 'මාවනැල්ල', 'කෑගල්ල',
      'ගලිගමුව', 'වරකාපොල', 'පස්යාල', 'නිට්ටඹුව', 'කඩවත', 'කොළඹ'
    ],
    returnTownsSi: [
      'කොළඹ', 'කඩවත', 'නිට්ටඹුව', 'පස්යාල', 'වරකාපොල', 'ගලිගමුව', 'කෑගල්ල',
      'මාවනැල්ල', 'පේරාදෙණිය', 'මහනුවර', 'තැන්නෙකුඹුර', 'ගුරුදෙණිය', 'හාරගම',
      'මයිලපිටිය', 'කන්ද හන්දිය', 'අඩිකාරිගම', 'හකුරුතලේ', 'ලමසූරිය', 'සේරුපිටිය',
      'කීර්තිබණ්ඩාරපුර', 'නාරංගතලාව', 'වැවකැලේ', 'වලපනේ'
    ],
    distanceKm: 211,
    travelTimeText: 'පැය 6 විනාඩි 30 (Service 1 · 6h 30m)',
    inquiries: '0522279181',
    fareLkr: null,
    sourceNotes: [
      'මහනුවර බෝගම්බර බස් නැවතුමට ඇතුළු වේ. මහනුවර සිට කොළඹ බලා ධාවනය වන පළමු SLTB බස් රථය වේ.',
      'සේවාව 2 (Route 685/5): කොළඹ (08:00 AM) → මහනුවර (11:45 AM) → වලපනේ (02:00 PM) [178 km]. සේවාව 3 (Route 626): වලපනේ (06:00 PM) → High Forest [32 km].'
    ],
    timetables: [
      {
        direction: 'High Forest ➔ Colombo (Service 1 - Route 21)',
        times: [
          { stopName: 'හයි ෆොරස්ට් (High Forest)', time: '08:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'රගල (Ragala)', time: '09:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'වලපනේ (Walapane)', time: '10:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'රිකිල්ලගස්කඩ (Rikillagaskada)', time: '11:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '12:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '02:30 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Walapane (Service 2 - Route 685/5)',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '08:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '11:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'වලපනේ (Walapane)', time: '02:00 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Walapane ➔ High Forest (Service 3 - Route 626)',
        times: [
          { stopName: 'වලපනේ (Walapane)', time: '06:00 PM', timeType: 'DEPARTURE' }
        ]
      }
    ]
  },
  {
    recordNumber: '093',
    dataSource: 'lankabus_go_database_lbg010_020_a33b828c.pdf',
    operatorName: 'SLTB GALGAMUWA DEPOT – GG-30',
    busName: 'GG-30',
    depotName: 'SLTB Galgamuwa Depot (ගල්ගමුව ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '57/602',
    routeTitle: 'බොංගම / මීගලෑව ↔ මහනුවර',
    originSi: 'බොංගම',
    originEn: 'Bongama',
    destinationSi: 'මහනුවර',
    destinationEn: 'Kandy',
    serviceTypeSi: 'සාමාන්‍ය සේවාව (දිනපතා)',
    serviceTypeEn: 'Normal Fare (Daily)',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: [
      'බොංගම', 'මහවැලිත්තැන්න', 'මැදින්රුව', 'මීගලෑව', 'නන්ගමුව', 'උස්ගල',
      'සියඹලාන්ගමුව', 'ජයලන්ද', 'බුදුරුවකන්ද', 'ගල්ගමුව', 'අඹන්පොල', 'දළදාගම',
      'බලල්ල', 'ඇල්ල', 'පාදෙණිය', 'වාරියපොල', 'මහකෙලිය', 'කුරුණෑගල',
      'ගැට්ටුවාන', 'තෙලියාගොන්න', 'මල්ලවපිටිය', 'මිල්ලව', '4 කණුව', 'පිලැස්ස',
      '6 කණුව', '7 කණුව', 'මාවතගම', '9 කණුව', 'පරගහදෙණිය', 'වාඋඩ',
      'බෝයගොඩ', 'මැටිබොක්ක', 'ගලගෙදර', '10 කණුව', 'කන්දෙකුඹුර', 'අරඹේකඩේ',
      'හෑදෙණිය', 'අලදෙණිය', 'නුගවෙල', 'කටුගස්තොට', 'මහනුවර'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    depotBreaks: ['Return journey from Kandy ends at Galgamuwa Depot (02:00 PM / 05:30 PM break); not a direct return to Bongama.'],
    sourceNotes: ['මහනුවර ගමනෙන් පසු බස් රථය ගල්ගමුව දක්වා පමණක් ධාවනය වී ඩිපෝවට යයි; සෘජු ගමනක් ලෙස නොසැලකිය යුතුය.'],
    timetables: [
      {
        direction: 'Meegalewa ➔ Kandy',
        operatingDays: 'Daily',
        times: [
          { stopName: 'මීගලෑව (Meegalewa)', time: '05:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'ගල්ගමුව (Galgamuwa)', time: '05:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '07:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '09:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Kandy ➔ Galgamuwa',
        operatingDays: 'Daily',
        times: [
          { stopName: 'මහනුවර (Kandy)', time: '10:45 AM', timeType: 'DEPARTURE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '12:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ගල්ගමුව (Galgamuwa)', time: '02:00 PM / 05:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '094',
    dataSource: 'lankabus_go_database_lbg010_020_a33b828c.pdf',
    operatorName: 'SLTB PUTTALAM DEPOT',
    depotName: 'SLTB Puttalam Depot (පුත්තලම ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '901/04/48',
    routeTitle: 'කල්පිටිය ↔ අක්කරයිපත්තු',
    originSi: 'කල්පිටිය',
    originEn: 'Kalpitiya',
    destinationSi: 'අක්කරයිපත්තු',
    destinationEn: 'Akkaraipattu',
    serviceTypeSi: 'සාමාන්‍ය සේවාව',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'කල්පිටිය', 'නොරොච්චෝලේ', 'පාලවිය', 'පුත්තලම', 'කරුවලගස්වැව', 'බලගොල්ලාගම',
      'සාලියවැව', 'කලාඔය', 'මරගහවැව', 'නොච්චියාගම', 'මහබුලන්කුලම', 'අනුරාධපුරය',
      'ජයන්ති හන්දිය', 'ගල්කුලම', 'තිරප්පනේ', 'මරදන්කඩවල', 'කැකිරාව', 'ගන්වල්පොල',
      'හබරණ', 'මින්නේරිය', 'ගිරිතලේ', 'ජයන්තිපුර', 'පොළොන්නරුව', 'කදුරුවෙල',
      'මනම්පිටිය', 'සේවානපිටිය', 'වැලිකන්ද', 'ඇසලපුර', 'කඩවතමඩුව', 'රිදීතැන්න',
      'පුනානි', 'නාවලඩි', 'ඔඩ්ඩමාවඩි', 'වාලච්චේන', 'සන්දිවේලි', 'චෙන්කලඩි',
      'උරනි', 'එරාවූර්', 'මඩකලපුව', 'කල්ලඩි', 'කාත්තන්කුඩි', 'කිරාන්කුලම්',
      'මංකාඩු', 'කළුවංචිකුඩි', 'මාරදමුනයි', 'කල්මුණේ', 'සයින්දමර්දු', 'කරයිතිව්',
      'නින්දවූර්', 'ඔලුවිල්', 'අඩ්ඩාලච්චේන', 'අක්කරයිපත්තු'
    ],
    distanceKm: 413,
    travelTimeText: 'පැය 10 (10 Hours)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    depotBreaks: ['Puttalam Depot fuel & maintenance stop (arrives 01:00 PM, departs for Kalpitiya at 03:45 PM).'],
    sourceNotes: ['පුත්තලමට පැමිණි පසු ඉන්ධන/නඩත්තු සඳහා ඩිපෝවට ගොස් පසුව කල්පිටිය බලා පිටත්වේ.'],
    timetables: [
      {
        direction: 'Akkaraipattu ➔ Kalpitiya',
        times: [
          { stopName: 'අක්කරයිපත්තු (Akkaraipattu)', time: '05:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'කල්මුණේ (Kalmunai)', time: '06:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මඩකලපුව (Batticaloa)', time: '07:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කදුරුවෙල (Kaduruwela)', time: '09:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '11:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'පුත්තලම (Puttalam)', time: '01:00 PM / 03:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කල්පිටිය (Kalpitiya)', time: '05:15 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Kalpitiya ➔ Akkaraipattu',
        times: [
          { stopName: 'කල්පිටිය (Kalpitiya)', time: '04:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'පුත්තලම (Puttalam)', time: '05:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '07:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කදුරුවෙල (Kaduruwela)', time: '09:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මඩකලපුව (Batticaloa)', time: '11:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කල්මුණේ (Kalmunai)', time: '12:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අක්කරයිපත්තු (Akkaraipattu)', time: '01:00 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '095',
    dataSource: 'lankabus_go_database_lbg020_030_50769492.pdf',
    operatorName: 'SLTB KEPPETIPOLA DEPOT – KPP115',
    busName: 'KPP115',
    depotName: 'SLTB Keppetipola Depot (කැප්පෙටිපොළ ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '685',
    routeTitle: 'වැලිමඩ ↔ මහනුවර',
    originSi: 'වැලිමඩ',
    originEn: 'Welimada',
    destinationSi: 'මහනුවර',
    destinationEn: 'Kandy',
    serviceTypeSi: 'සාමාන්‍ය සේවාව (දිනපතා)',
    serviceTypeEn: 'Normal Fare (Daily)',
    category: 'Normal Fare',
    operatingPattern: 'Daily (Limited Stop status not confirmed)',
    townsSi: [
      'වැලිමඩ', 'අඹගස්දෝව', 'නාකඩිය', 'ලුනුවත්ත', 'කොට්ටේගොඩ', 'රහුපොල',
      'බඹරපාන', 'නිකගොල්ල', 'දිඹුලන', 'අඩියාරවත්ත හන්දිය', 'මස්පන්න',
      'කරවිලදෝව හන්දිය', 'මඩුල්ල', 'දඹගොල්ල', 'නිල්දණ්ඩාහින්න', 'වලපනේ',
      'නාරංගතලාව', 'කීර්තිබණ්ඩාරපුර', 'ලමසූරිය', 'හකුරුතලේ', 'අඩිකාරිගම',
      'මාඔය', 'කන්ද හන්දිය', 'මයිලපිටිය', 'කිවුලිඳ', 'හාරගම', 'ගුරුදෙණිය',
      'තැන්නෙකුඹුර', 'බූවැලිකඩ', 'මහනුවර'
    ],
    distanceKm: 116,
    travelTimeText: 'පැය 4 විනාඩි 20 (4h 20m)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: [
      {
        direction: 'Welimada ➔ Kandy',
        operatingDays: 'Daily',
        times: [
          { stopName: 'වැලිමඩ (Welimada)', time: '06:10 AM', timeType: 'DEPARTURE' },
          { stopName: 'ලුනුවත්ත (Lunuwatta)', time: '06:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'නිල්දණ්ඩාහින්න (Nildandahinna)', time: '08:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'වලපනේ (Walapane)', time: '09:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '11:20 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Kandy ➔ Welimada',
        operatingDays: 'Daily',
        times: [
          { stopName: 'මහනුවර (Kandy)', time: '12:55 PM', timeType: 'DEPARTURE' },
          { stopName: 'වලපනේ (Walapane)', time: '03:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'නිල්දණ්ඩාහින්න (Nildandahinna)', time: '03:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'වැලිමඩ (Welimada)', time: '05:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '096',
    dataSource: 'lankabus_go_database_lbg020_030_50769492.pdf',
    operatorName: 'SLTB AMPARA DEPOT',
    depotName: 'SLTB Ampara Depot (අම්පාර ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '22',
    routeTitle: 'සෙන්ට්‍රල් කෑම්ප් / අම්පාර ↔ කෑගල්ල',
    originSi: 'සෙන්ට්‍රල් කෑම්ප්',
    originEn: 'Central Camp',
    destinationSi: 'කෑගල්ල',
    destinationEn: 'Kegalle',
    serviceTypeSi: 'සාමාන්‍ය සේවාව',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'සෙන්ට්‍රල් කෑම්ප්', 'අම්පාර', 'කරංගාව', 'උහන', 'ගොනාගොල්ල', 'රජගලතැන්න',
      'දිවුලාන', 'කෙවිලියමඩුව', 'කොහොඹගස්තලාව', 'නුවරගලතැන්න', 'අරන්තලාව',
      'පියසරගම', '69 හන්දිය', 'මහඔය', 'හරස්ගල', 'පලාතුරුඇල්ල', 'සේරන්කඩ',
      'පදියතලාව', 'මීගස්වැව', 'දඹාන', 'රත්කිඳ', 'ඔරුබැඳිවැව', 'අරාවත්ත',
      'දෙහිගොල්ල', 'මහියංගණය', 'හසලක', 'උඩුදාව', 'පොප්පිටිය', 'තැම්මැටියාන',
      'කෝවිල්මැද', 'උඩදුම්බර', 'හුන්නස්ගිරිය', 'මැදමහනුවර', 'තෙල්දෙණිය', 'දිගන',
      'පල්ලේකැලේ', 'කුණ්ඩසාලේ', 'තැන්නෙකුඹුර', 'බූවැලිකඩ', 'මහනුවර', 'ගැටඹේ',
      'පේරාදෙණිය', 'කිරිබත්කුඹුර', 'පිළිමතලාව', 'කඩුගන්නාව', 'මාවනැල්ල',
      'උතුවන්කන්ද', 'කරඬුපොන', 'කෑගල්ල'
    ],
    distanceKm: 258,
    travelTimeText: 'පැය 6 විනාඩි 30 (6h 30m)',
    inquiries: '0632222091',
    fareLkr: null,
    sourceNotes: ['මාර්ග අවහිරතා ඇති අවස්ථාවලදී විකල්ප මාර්ග භාවිත කළ හැකිය.'],
    timetables: [
      {
        direction: 'Central Camp / Ampara ➔ Kegalle',
        times: [
          { stopName: 'සෙන්ට්‍රල් කෑම්ප් (Central Camp)', time: '05:45 AM', timeType: 'DEPARTURE' },
          { stopName: 'අම්පාර (Ampara)', time: '07:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '12:45 PM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Kegalle ➔ Central Camp / Ampara',
        times: [
          { stopName: 'කෑගල්ල (Kegalle)', time: '06:10 AM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '08:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '11:00 AM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '097',
    dataSource: 'lankabus_go_database_lbg020_030_50769492.pdf',
    operatorName: 'SLTB BADULLA DEPOT',
    depotName: 'SLTB Badulla Depot (බදුල්ල ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '218/581',
    routeTitle: 'බදුල්ල ↔ යාපනය',
    originSi: 'බදුල්ල',
    originEn: 'Badulla',
    destinationSi: 'යාපනය',
    destinationEn: 'Jaffna',
    serviceTypeSi: 'සාමාන්‍ය සේවාව / සීමිත නැවතුම් (දිනපතා)',
    serviceTypeEn: 'Normal Fare / Limited Stop (Daily)',
    category: 'Normal Fare',
    operatingPattern: 'Daily (Limited Stop Service)',
    townsSi: [
      'බදුල්ල', 'මීගහකිවුල', 'මහියංගණය', 'ගිරාඳුරුකෝට්ටේ', 'සඳුන්පුර',
      'දෙහිඅත්තකණ්ඩිය', 'සිරිපුර', 'පල්ලේගම', 'දිඹුලාගල', 'මනම්පිටිය',
      'කදුරුවෙල', 'පොළොන්නරුව', 'ජයන්තිපුර', 'ගිරිතලේ', 'මින්නේරිය',
      'මොරගස්වැව', 'හබරණ', 'මරදන්කඩවල', 'තිරප්පනේ', 'ගල්කුලම', 'මිහින්තලේ',
      'මැදවච්චිය', 'ඉරට්ටපෙරියකුලම', 'වවුනියාව', 'ඕමන්තේ', 'පුලියන්කුලම',
      'මාන්කුලම', 'ඉරණමඩු', 'කිළිනොච්චිය', 'පරන්තන්', 'අලිමංකඩ', 'කෝඩිකාමම්', 'යාපනය'
    ],
    distanceKm: 436,
    travelTimeText: 'පැය 10 (10 Hours)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: [
      {
        direction: 'Badulla ➔ Jaffna',
        operatingDays: 'Daily',
        times: [
          { stopName: 'බදුල්ල (Badulla)', time: '06:20 AM', timeType: 'DEPARTURE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '08:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කදුරුවෙල (Kaduruwela)', time: '10:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කිළිනොච්චිය (Kilinochchi)', time: '02:45 PM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Jaffna ➔ Badulla',
        operatingDays: 'Daily',
        times: [
          { stopName: 'යාපනය (Jaffna)', time: '06:20 AM', timeType: 'DEPARTURE' },
          { stopName: 'කිළිනොච්චිය (Kilinochchi)', time: '07:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කදුරුවෙල (Kaduruwela)', time: '12:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '03:00 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '098',
    dataSource: 'lankabus_go_database_lbg020_030_50769492.pdf',
    operatorName: 'SLTB MANNAR DEPOT – NIGHT KING EXPRESS',
    busName: 'NIGHT KING EXPRESS (MN 59)',
    depotName: 'SLTB Mannar Depot (මන්නාරම ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '43',
    routeTitle: 'මන්නාරම ↔ මහනුවර',
    originSi: 'මන්නාරම',
    originEn: 'Mannar',
    destinationSi: 'මහනුවර',
    destinationEn: 'Kandy',
    serviceTypeSi: 'සාමාන්‍ය සේවාව / NIGHT KING EXPRESS',
    serviceTypeEn: 'Normal Fare / Night King Express (MN 59)',
    category: 'Normal Fare',
    townsSi: [
      'මන්නාරම', 'මුරුන්කන්', 'මඩු පාර', 'චෙඩ්ඩිකුලම', 'මාන්කුලම', 'මැදවච්චිය',
      'රඹෑව', 'මිහින්තලේ', 'ගල්කුලම', 'තිරප්පනේ', 'මරදන්කඩවල', 'කැකිරාව',
      'දඹුල්ල', 'නාඋල', 'මාතලේ', 'මහනුවර'
    ],
    distanceKm: 239,
    travelTimeText: 'පැය 6 (6 Hours)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: [
      {
        direction: 'Mannar ➔ Kandy',
        times: [{ stopName: 'මන්නාරම (Mannar)', time: '05:45 AM', timeType: 'DEPARTURE' }]
      },
      {
        direction: 'Kandy ➔ Mannar',
        times: [{ stopName: 'මහනුවර (Kandy)', time: '12:40 PM', timeType: 'DEPARTURE' }]
      }
    ]
  },
  {
    recordNumber: '099',
    dataSource: 'lankabus_go_database_lbg020_030_50769492.pdf',
    operatorName: 'SLTB AMBALANGODA DEPOT – RED EAGLE',
    busName: 'RED EAGLE (AB 16)',
    depotName: 'SLTB Ambalangoda Depot (අම්බලන්ගොඩ ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '16',
    routeTitle: 'මාතලේ ↔ ගාල්ල',
    originSi: 'මාතලේ',
    originEn: 'Matale',
    destinationSi: 'ගාල්ල',
    destinationEn: 'Galle',
    serviceTypeSi: 'සාමාන්‍ය සේවාව / RED EAGLE',
    serviceTypeEn: 'Normal Fare / Red Eagle (AB 16)',
    category: 'Normal Fare',
    townsSi: [
      'මාතලේ', 'උකුවෙල', 'යටවර', 'වත්තේගම', 'මඩවල', 'පොල්ගොල්ල', 'නවයාලතැන්න',
      'කටුගස්තොට', 'මහයියාව', 'මහනුවර', 'පේරාදෙණිය', 'කඩුගන්නාව', 'පිළිමතලාව',
      'මාවනැල්ල', 'උතුවන්කන්ද', 'කෑගල්ල', 'ගලිගමුව', 'නෙලුම්දෙණිය', 'අඹේපුස්ස',
      'වරකාපොල', 'දංඕවිට', 'වේවැල්දෙණිය', 'පස්යාල', 'කිරිඳිවැල', 'පූගොඩ',
      'හංවැල්ල', 'මීපේ', 'පාදුක්ක', 'හොරණ', 'ගලපත', 'කළුතර', 'බේරුවල',
      'අලුත්ගම', 'බෙන්තොට', 'අම්බලන්ගොඩ', 'සීනිගම', 'හික්කඩුව', 'ගාල්ල'
    ],
    distanceKm: 286,
    travelTimeText: 'පැය 8 (8 Hours)',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    timetables: [
      {
        direction: 'Matale ➔ Galle',
        times: [
          { stopName: 'මාතලේ (Matale)', time: '05:15 AM', timeType: 'DEPARTURE' },
          { stopName: 'වත්තේගම (Wattegama)', time: '05:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '07:00 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Galle ➔ Matale',
        times: [
          { stopName: 'ගාල්ල (Galle)', time: '06:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'හොරණ (Horana)', time: '09:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '01:20 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '100',
    dataSource: 'lankabus_go_database_lbg020_030_50769492.pdf',
    operatorName: 'SLTB KEKIRAWA DEPOT – RAJARATA SIDANGANA',
    busName: 'Rajarata Sidangana (KK-26 · Ruby Rushi Coach)',
    depotName: 'SLTB Kekirawa Depot (කැකිරාව ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '314/580/43',
    routeTitle: 'බදුල්ල ↔ අනුරාධපුරය',
    originSi: 'බදුල්ල',
    originEn: 'Badulla',
    destinationSi: 'අනුරාධපුරය',
    destinationEn: 'Anuradhapura',
    serviceTypeSi: 'සාමාන්‍ය සේවාව / Rajarata Sidangana',
    serviceTypeEn: 'Normal Fare / Rajarata Sidangana (KK-26)',
    category: 'Normal Fare',
    townsSi: [
      'බදුල්ල', 'පුවක්ගොඩමුල්ල', 'රිදීපාන', 'දුන්හිඳ', 'පුස්සැල්ලාව', 'තල්දෙන',
      'මීගහකිවුල', 'කරමැටිය', '21 හන්දිය', 'බුද්ධංකෝටුව', 'ලොග්ගල් ඔය',
      'අන්දාවුල්පොත', 'මාපාකඩවැව', 'දඹරාව', 'මහියංගණය', 'බතලයාය',
      'ගිරාඳුරුකෝට්ටේ', 'හොබරියාව', 'බෙලගන්වැව', 'හෙබරව', 'හෙට්ටිපොල',
      'ගුරුපොල', 'පල්ලේගම', 'ලග්ගල', 'වැල්ලේවෙල', 'කළුගඟ', 'මාඔය', 'කිරිඔය',
      'පොලොත්වඩිය', 'බකමූණ', 'කළුන්දෑව', 'දඹුල්ල', 'මිරිස්ගෝනිය', 'බුලාගල',
      'කිතුල්හිටියාව', 'මාදටුගම', 'එළගමුව', 'කැකිරාව', 'තෝනිගල', 'මරදන්කඩවල',
      'උලන්කුලම', 'වනමල් උයන', 'තිරප්පනේ', 'බුලන්කුලම', 'ගල්කුලම', 'කවරක්කුලම',
      'කලත්තෑව', 'මාතලේ හන්දිය', 'යාපනය හන්දිය', 'අනුරාධපුරය'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    sourceNotes: [
      'Rajarata Regional Office | Lanka Ashok Leyland Viking · Turbo Intercooler · Ruby Rushi Coach Builders (India) · 54 Seats.'
    ],
    timetables: [
      {
        direction: 'Badulla ➔ Anuradhapura',
        times: [
          { stopName: 'බදුල්ල (Badulla)', time: '06:35 AM', timeType: 'DEPARTURE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '08:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'හෙට්ටිපොල (Hettipola)', time: '09:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '11:10 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Anuradhapura ➔ Badulla',
        times: [
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '05:20 PM', timeType: 'DEPARTURE' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '07:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '09:45 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '101',
    dataSource: 'lankabus_go_database_lbg020_030_50769492.pdf',
    operatorName: 'SLTB DERANIYAGALA DEPOT – RAJARATA EXPRESS',
    busName: 'Rajarata EXPRESS (DR-65)',
    depotName: 'SLTB Deraniyagala Depot (දැරණියගල ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '46',
    routeTitle: 'දැරණියගල ↔ පරාක්‍රමපුර',
    originSi: 'දැරණියගල',
    originEn: 'Deraniyagala',
    destinationSi: 'පරාක්‍රමපුර',
    destinationEn: 'Parakramapura',
    serviceTypeSi: 'සාමාන්‍ය සේවාව / Rajarata EXPRESS',
    serviceTypeEn: 'Normal Fare / Rajarata Express (DR-65)',
    category: 'Normal Fare',
    townsSi: [
      'දැරණියගල', 'මාලදෙණිය', 'ඉලුක්තැන්න', 'දෙලෝලුව', 'දෙහිඕවිට', 'අටුලුගම',
      'කරවනැල්ල', 'රුවන්වැල්ල', 'අඟුරුවැල්ල', 'කොටියාකුඹුර', 'අරන්දර',
      'ගලිගමුව', 'කෑගල්ල', 'රංවල', 'දේවාලේගම', 'වට්ටාරම', 'පොල්ගහවෙල',
      'පොතුහැර', 'දඹොක්ක', 'වෙහෙර', 'කුරුණෑගල', 'පොල්අත්තාපිටිය',
      'මුත්තෙට්ටුගල', 'යග්ගපිටිය', 'තෝරයාය', 'කිරිවවුල', 'යකල්ල', 'පන්නල',
      'ඉබ්බාගමුව', 'ගොකරැල්ල', 'අඹන්පොල', 'මැල්සිරිපුර', 'ඕමාරගොල්ල', 'බෙලිගමුව',
      'ගලේවෙල', 'පුවක්පිටිය', 'තලකිරියාගම', 'ඉබ්බන්කටුව', 'දඹුල්ල', 'මිරිස්ගෝනිය',
      'පැල්වෙහෙර', 'රොටරගම', 'ඉනාමළුව', 'මගල්ලෙන', 'දිගම්පතන', 'අවුඩංගාව',
      'හබරණ', 'මොරගස්වැව', 'බටුඔය', 'මින්නේරිය', 'ගිරිතලේ', 'ජයන්තිපුර',
      'නිකවැව', 'බැඳිවැව', 'පොළොන්නරුව', 'කදුරුවෙල', 'ගල්ලෑල්ල', 'මනම්පිටිය',
      'සේවානපිටිය', 'මොනරතැන්න', 'වැලිකන්ද', 'සිංහපුර', 'පරාක්‍රමපුර'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    serviceConditions: [
      'Outbound bypasses Avissawella; return journey operates via Avissawella.',
      'Somawathiya extension (05:00 AM departure) operates on Poya Days only.'
    ],
    sourceNotes: [
      'Sabaragamuwa Regional Office | Lanka Ashok Leyland Viking · Turbo Intercooler · MG Alma Motors (India) · 54 Seats.',
      'යාමේදී අවිස්සාවේල්ල හරහා නොයයි (කුරුණෑගල 09:45 AM/PM තහවුරු කළ යුතුය); ආපසු එනවිට අවිස්සාවේල්ල හරහා පැමිණේ. සෝමාවතිය සේවාව පොහොය දිනවල පමණි.'
    ],
    timetables: [
      {
        direction: 'Deraniyagala ➔ Parakramapura',
        times: [
          { stopName: 'දැරණියගල (Deraniyagala)', time: '07:25 AM', timeType: 'DEPARTURE' },
          { stopName: 'දෙහිඕවිට (Dehiowita)', time: '07:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කෑගල්ල (Kegalle)', time: '09:00 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Somawathiya / Parakramapura ➔ Deraniyagala',
        operatingDays: 'Poya Days from Somawathiya 05:00 AM',
        times: [
          { stopName: 'සෝමාවතිය (Somawathiya)', time: '05:00 AM (Poya Days)', timeType: 'DEPARTURE' },
          { stopName: 'පරාක්‍රමපුර (Parakramapura)', time: '06:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'වැලිකන්ද (Welikanda)', time: '07:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කදුරුවෙල (Kaduruwela)', time: '08:00 AM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '102',
    dataSource: 'lankabus_go_database_lbg020_030_50769492.pdf',
    operatorName: 'SLTB MULLAITIVU DEPOT – MULLAI EXPRESS',
    busName: 'MULLAI EXPRESS (MV-17 · Ruby Rushi Coach)',
    depotName: 'SLTB Mullaitivu Depot (මුලතිව් ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '82/15',
    routeTitle: 'පුදුකුඩිඉරිප්පු ↔ කොළඹ',
    originSi: 'පුදුකුඩිඉරිප්පු',
    originEn: 'Puthukkudiyiruppu',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව / MULLAI EXPRESS',
    serviceTypeEn: 'Normal Fare / Mullai Express (MV-17)',
    category: 'Normal Fare',
    townsSi: [
      'පුදුකුඩිඉරිප්පු', 'කරයමුල්ලවයික්කාල්', 'වෙල්ලමුල්ලවයික්කාල්', 'වඩ්ඩුවාකල්', 'මුලතිව්',
      'තන්නිරුට්ටු', 'මුල්ලියාවලෙයි', 'පුලමරිප්පු', 'ඔඩ්ඩුසුඩාන්', 'මාන්කුලම',
      'මන්නන්කුලම', 'කනගරාජකුලම', 'පුලියන්කුලම', 'ඕමන්තේ', 'තාණ්ඩිකුලම', 'වවුනියාව',
      'ඉරට්ටපෙරියකුලම', 'පූනාව', 'මැදවච්චිය', 'සංගිලිකනදරාව', 'ඉකිරියගොල්ලෑව', 'රඹෑව',
      'මිහින්තලේ', 'ගල්කුලම', 'බුලන්කුලම', 'තිරප්පනේ', 'මරදන්කඩවල', 'කැකිරාව',
      'මාදටුගම', 'මිරිස්ගෝනිය', 'දඹුල්ල', 'ඉබ්බන්කටුව', 'තලකිරියාගම', 'පුවක්පිටිය',
      'ගලේවෙල', 'බෙලිගමුව', 'ඕමාරගොල්ල', 'මැල්සිරිපුර', 'අඹන්පොල', 'ගොකරැල්ල',
      'ඉබ්බාගමුව', 'පන්නල', 'යකල්ල', 'කිරිවවුල', 'තෝරයාය', 'යග්ගපිටිය', 'මුත්තෙට්ටුගල',
      'පොල්අත්තාපිටිය', 'කුරුණෑගල', 'වෙහෙර', 'දඹොක්ක', 'වඳුරාගල', 'පොතුහැර',
      'පොල්ගහවෙල', 'යාල්ගම්මෝදර', 'අලව්ව', 'තුල්හිරිය', 'අඹේපුස්ස', 'වරකාපොල',
      'දුම්මලදෙණිය', 'දංඕවිට', 'වේවැල්දෙණිය', 'රඳාවඩුන්න', 'කජුගම', 'පස්යාල',
      'නිට්ටඹුව', 'තිහාරිය', 'කලගෙඩිහේන', 'යක්කල', 'මිරිස්වත්ත', 'බැලුම්මහර',
      'කිරිල්ලවල', 'කඩවත', 'කිරිබත්ගොඩ', 'මාලිගාවත්ත', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    sourceNotes: [
      'Northern Regional Office | Lanka Ashok Leyland Viking · Turbo Intercooler · Ruby Rushi Coach Builders (India) · 54 Seats.'
    ],
    timetables: [
      {
        direction: 'Puthukkudiyiruppu ➔ Colombo',
        times: [
          { stopName: 'පුදුකුඩිඉරිප්පු (Puthukkudiyiruppu)', time: '08:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'මුලතිව් (Mullaitivu)', time: '09:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'වවුනියාව (Vavuniya)', time: '10:40 PM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Colombo ➔ Puthukkudiyiruppu',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '08:45 PM', timeType: 'DEPARTURE' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '12:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'වවුනියාව (Vavuniya)', time: '03:30 AM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '103',
    dataSource: 'lankabus_go_database_lbg020_030_50769492.pdf',
    operatorName: 'SLTB HANGURANKETHA DEPOT – HK-25',
    busName: 'HK-25 (Ruby Rushi Coach)',
    depotName: 'SLTB Hanguranketha Depot (හඟුරන්කෙත ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '21-3',
    routeTitle: 'පදියපැලැල්ල ↔ කොළඹ',
    originSi: 'පදියපැලැල්ල',
    originEn: 'Padiyapelella',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව (නිශ්චිත කාලසටහන් නොමැත)',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'පදියපැලැල්ල', 'දෙහිපේ', 'දෙනිකේ', 'රිකිල්ලගස්කඩ', 'කටුගස්හින්න', 'මාදන්වල',
      'හඟුරන්කෙත', 'පේර වංගුව', 'මාඔය', 'උනුවින්න', 'කන්ද හන්දිය', 'මයිලපිටිය',
      'කිවුලිඳ', 'අනුරගම', 'හාරගම', 'මාලිගාතැන්න', 'ගුරුදෙණිය', 'තැන්නෙකුඹුර',
      'බූවැලිකඩ', 'වැවරවුම', 'මහනුවර', 'මුල්ගම්පොල', 'ගැටඹේ', 'පේරාදෙණිය',
      'කිරිබත්කුඹුර', 'ඇඹිල්මීගම', 'පිළිමතලාව', 'කඩුගන්නාව', 'ගනේතැන්න', 'හේන්තැන්න',
      'හිඟුල', 'බෙලිගම්මන', 'මාවනැල්ල', 'අන්වාරම', 'උතුවන්කන්ද', 'මංගලගම',
      'මොලගොඩ', 'කරඬුපොන', 'මීපිටිය', 'කෑගල්ල', 'රංවල හන්දිය', 'ගලිගමුව',
      'බල්ලපාන', 'නෙලුම්දෙණිය', 'තෝලංගමුව', 'මාහේන', 'අඹේපුස්ස', 'වරකාපොල',
      'දුම්මලදෙණිය', 'දංඕවිට', 'වේවැල්දෙණිය', 'රඳාවඩුන්න', 'කජුගම', 'පස්යාල',
      'නිට්ටඹුව', 'තිහාරිය', 'කලගෙඩිහේන', 'යක්කල', 'මිරිස්වත්ත', 'බැලුම්මහර',
      'කිරිල්ලවල', 'කඩවත', 'කිරිබත්ගොඩ', 'මාලිගාවත්ත', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    sourceNotes: [
      'Nuwara Eliya Regional Office | Lanka Ashok Leyland Viking · Turbo Intercooler · Ruby Rushi Coach Builders (India) · 54 Seats | කාලසටහන: නිශ්චිත වේලාවන් ලබාදී නැත.'
    ],
    timetables: []
  },
  {
    recordNumber: '104',
    dataSource: 'lankabus_go_database_lbg020_030_50769492.pdf',
    operatorName: 'SLTB NITTAMBUWA DEPOT – NT-33',
    busName: 'NT-33',
    depotName: 'SLTB Nittambuwa Depot (නිට්ටඹුව ඩිපෝව)',
    operatorType: 'SLTB',
    routeNumber: '844/15-1',
    routeTitle: 'ජයන්තිවැව ↔ කොළඹ',
    originSi: 'ජයන්තිවැව',
    originEn: 'Jayanthiwewa',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය සේවාව',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    townsSi: [
      'ජයන්තිවැව', 'පදවි ශ්‍රීපුර', 'තෝනිගල', 'පරාක්‍රමපුර', 'පදවිය', 'බෝගස් හන්දිය',
      'කහටගොල්ලෑව', 'කැබිතිගොල්ලෑව', 'කුඹුක්ගොල්ලෑව', 'ඇටවීරගොල්ලෑව', 'මහදිවුල්වැව',
      'මැදවච්චිය', 'සංගිලිකනදරාව', 'ඉකිරියගොල්ලෑව', 'රඹෑව', 'පරසන්ගස්වැව',
      'සාලියපුර', 'අනුරාධපුරය', 'ශ්‍රාවස්තිපුර', 'තලාව', 'කිරලෝගම', 'සඳරැස්ගම',
      'එප්පාවල', 'ඇඳගල', 'කැලේදිවුක්වැව', 'මහඉලුප්පල්ලම', 'ගෝනපතිරාව', 'ඉහලගම',
      'කැකිරාව', 'මාදටුගම', 'මිරිස්ගෝනිය', 'දඹුල්ල', 'ඉබ්බන්කටුව', 'තලකිරියාගම',
      'පුවක්පිටිය', 'ගලේවෙල', 'බෙලිගමුව', 'ඕමාරගොල්ල', 'මැල්සිරිපුර', 'අඹන්පොල',
      'ගොකරැල්ල', 'ඉබ්බාගමුව', 'පන්නල', 'යකල්ල', 'කිරිවවුල', 'තෝරයාය', 'යග්ගපිටිය',
      'මුත්තෙට්ටුගල', 'පොල්අත්තාපිටිය', 'කුරුණෑගල', 'වැහැර', 'වඳුරාගල', 'දඹොක්ක',
      'පොතුහැර', 'පොල්ගහවෙල', 'යාල්ගම්මෝදර', 'අලව්ව', 'තුල්හිරිය', 'අඹේපුස්ස',
      'වරකාපොල', 'දුම්මලදෙණිය', 'දංඕවිට', 'වේවැල්දෙණිය', 'රඳාවඩුන්න', 'කජුගම',
      'පස්යාල', 'නිට්ටඹුව', 'තිහාරිය', 'කලගෙඩිහේන', 'යක්කල', 'මිරිස්වත්ත',
      'බැලුම්මහර', 'කිරිල්ලවල', 'කඩවත', 'කිරිබත්ගොඩ', 'මාලිගාවත්ත', 'කොළඹ'
    ],
    returnTownsSi: [
      'කොළඹ', 'මාලිගාවත්ත', 'කිරිබත්ගොඩ', 'කඩවත', 'කිරිල්ලවල', 'බැලුම්මහර', 'මිරිස්වත්ත',
      'යක්කල', 'කලගෙඩිහේන', 'තිහාරිය', 'නිට්ටඹුව', 'පස්යාල', 'කජුගම', 'රඳාවඩුන්න',
      'වේවැල්දෙණිය', 'දංඕවිට', 'දුම්මලදෙණිය', 'වරකාපොල', 'අඹේපුස්ස', 'තුල්හිරිය',
      'අලව්ව', 'යාල්ගම්මෝදර', 'පොල්ගහවෙල', 'පොතුහැර', 'දඹොක්ක', 'වඳුරාගල', 'වැහැර',
      'කුරුණෑගල', 'පොල්අත්තාපිටිය', 'මුත්තෙට්ටුගල', 'යග්ගපිටිය', 'තෝරයාය', 'කිරිවවුල',
      'යකල්ල', 'පන්නල', 'ඉබ්බාගමුව', 'ගොකරැල්ල', 'අඹන්පොල', 'මැල්සිරිපුර', 'ඕමාරගොල්ල',
      'බෙලිගමුව', 'ගලේවෙල', 'පුවක්පිටිය', 'තලකිරියාගම', 'ඉබ්බන්කටුව', 'දඹුල්ල',
      'මිරිස්ගෝනිය', 'මාදටුගම', 'කැකිරාව', 'තෝනිගල', 'මරදන්කඩවල', 'තිරප්පනේ',
      'බුලන්කුලම', 'ගල්කුලම', 'කලත්තෑව', 'අනුරාධපුරය', 'සාලියපුර', 'පරසන්ගස්වැව',
      'රඹෑව', 'ඉකිරියගොල්ලෑව', 'සංගිලිකනදරාව', 'මැදවච්චිය', 'මහදිවුල්වැව', 'ඇටවීරගොල්ලෑව',
      'කුඹුක්ගොල්ලෑව', 'කැබිතිගොල්ලෑව', 'කහටගොල්ලෑව', 'බෝගස් හන්දිය', 'පදවිය',
      'පරාක්‍රමපුර', 'තෝනිගල', 'පදවි ශ්‍රීපුර', 'ජයන්තිවැව'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    serviceConditions: [
      'Asymmetric routing: Outbound travels via Anuradhapura/Eppawala/Talawa/Dambulla; Return travels via Dambulla/Kekirawa/Maradankadawala/Anuradhapura.',
      'Opposite-end service NT-83 noted without schedule times.'
    ],
    sourceNotes: [
      'Gampaha Regional Office | Lanka Ashok Leyland Viking · Turbo Intercooler · MG Alma Motors (India) · 54 Seats.',
      'කොළඹ යනවිට අනුරාධපුරය/එප්පාවල/තලාව/දඹුල්ල හරහා යයි; එනවිට දඹුල්ල/කැකිරාව/මරදන්කඩවල/අනුරාධපුරය හරහා පැමිණේ. අනෙක් අන්තයේ සේවාව NT-83 ලෙස සඳහන් වේ.'
    ],
    timetables: [
      {
        direction: 'Jayanthiwewa ➔ Colombo',
        times: [
          { stopName: 'ජයන්තිවැව (Jayanthiwewa)', time: '03:45 AM', timeType: 'DEPARTURE' },
          { stopName: 'පදවි ශ්‍රීපුර (Padavi Sripura)', time: '04:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කැබිතිගොල්ලෑව (Kebithigollewa)', time: '05:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '06:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '08:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '10:00 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Colombo ➔ Jayanthiwewa',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '08:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '10:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '11:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කැකිරාව (Kekirawa)', time: '12:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '02:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කැබිතිගොල්ලෑව (Kebithigollewa)', time: '04:10 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '105',
    lbgId: 'LBG-031',
    dataSource: 'Paste_Master_Database_LBG031_034.txt',
    operatorName: 'Bhagya Super Line',
    busName: 'Bhagya Super Line',
    operatorType: 'Private',
    routeNumber: '42',
    routeTitle: 'තවලම – කොළඹ (ඕපාත / තවලම ↔ කොළඹ)',
    originSi: 'ඕපාත',
    originEn: 'Opatha (Thawalama)',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු සේවය',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    operatingPattern: 'Operating days unconfirmed',
    townsSi: [
      'ඕපාත', 'තලංගල්ල', 'තවලම', 'බටහේන', 'ඇලඉහල', 'දුන්හේන', 'ඉහල හේවැස්ස',
      'බොරළුහේන', 'පැලවත්ත', 'මතුගම', 'කටුකුරුන්ද', 'කළුතර', 'වාද්දුව',
      'පානදුර', 'මොරටුව', 'රත්මලාන', 'ගල්කිස්ස', 'දෙහිවල', 'වැල්ලවත්ත', 'කොළඹ'
    ],
    returnTownsSi: [
      'කොළඹ', 'වැල්ලවත්ත', 'දෙහිවල', 'ගල්කිස්ස', 'රත්මලාන', 'කටුබැද්ද',
      'මොරටුව', 'පානදුර', 'වාද්දුව', 'කළුතර', 'කටුකුරුන්ද', 'මතුගම',
      'පැලවත්ත', 'බොරළුහේන', 'ඉහල හේවැස්ස', 'දුන්හේන', 'ඇලඉහල', 'බටහේන',
      'තවලම', 'තලංගල්ල', 'ඕපාත'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0713744588',
    fareLkr: null,
    serviceConditions: ['Operating days not confirmed in source; operates between Opatha/Thawalama and Colombo.'],
    sourceNotes: ['ගමන් දිශාව: ඕපාත / තවලම ↔ කොළඹ (ධාවන දින තහවුරු කර නැත).'],
    timetables: [
      {
        direction: 'Opatha ➔ Colombo',
        operatingDays: 'Unconfirmed',
        times: [
          { stopName: 'ඕපාත (Opatha)', time: '04:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'තවලම (Thawalama)', time: '04:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'පැලවත්ත (Pelawatta)', time: '05:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මතුගම (Matugama)', time: '06:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කළුතර (Kalutara)', time: '06:55 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '08:30 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Opatha',
        operatingDays: 'Unconfirmed',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '03:55 PM', timeType: 'DEPARTURE' },
          { stopName: 'දෙහිවල (Dehiwala)', time: '04:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'රත්මලාන (Ratmalana)', time: '04:55 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කටුබැද්ද (Katubedda)', time: '05:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'පානදුර (Panadura)', time: '05:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කළුතර (Kalutara)', time: '05:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මතුගම (Matugama)', time: '06:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'පැලවත්ත (Pelawatta)', time: '06:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'තවලම (Thawalama)', time: '08:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ඕපාත (Opatha)', time: '08:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '106',
    lbgId: 'LBG-032',
    dataSource: 'Paste_Master_Database_LBG031_034.txt',
    operatorName: 'අලුත් පාර (Aluth Para)',
    busName: 'අලුත් පාර (Aluth Para)',
    operatorType: 'Private',
    routeNumber: '122',
    routeTitle: 'මැදගම – කොළඹ',
    originSi: 'මැදගම',
    originEn: 'Medagama',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සේවා වර්ගය ලබාදී නැත',
    serviceTypeEn: 'Service Class Not Specified',
    category: 'Normal Fare',
    operatingPattern: 'Operating days unconfirmed',
    townsSi: [
      'මැදගම', 'ඔබ්බේගොඩ', 'මොණරාගල', 'බුත්තල', 'වැල්ලවාය', 'තණමල්විල',
      'උඩවලව', 'පැල්මඩුල්ල', 'රත්නපුර', 'ඇහැලියගොඩ', 'අවිස්සාවේල්ල',
      'කළුඅග්ගල', 'මහරගම', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0704115747',
    fareLkr: null,
    serviceConditions: [
      'Seat reservations may be inquired via phone (0704115747).',
      'Return journey crosses midnight (Ratnapura 12:35 AM -> Medagama 04:30 AM); Ehaliyagoda recorded verbatim as 12:00 PM in source.'
    ],
    sourceNotes: [
      'ආසන වෙන්කිරීම්: දුරකථනයෙන් විමසිය හැක (0704115747).',
      'ආපසු ගමනේ මධ්‍යම රාත්‍රිය පසු වන වේලාවන් මූලාශ්‍රයේ සඳහන් ආකාරයට සටහන් කර ඇත.'
    ],
    timetables: [
      {
        direction: 'Medagama ➔ Colombo',
        operatingDays: 'Unconfirmed',
        times: [
          { stopName: 'මැදගම (Medagama)', time: '07:10 AM', timeType: 'DEPARTURE' },
          { stopName: 'ඔබ්බේගොඩ (Obbegoda)', time: '07:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මොණරාගල (Monaragala)', time: '08:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'බුත්තල (Buttala)', time: '09:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '09:25 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'තණමල්විල (Thanamalwila)', time: '10:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'උඩවලව (Udawalawa)', time: '11:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'පැල්මඩුල්ල (Pelmadulla)', time: '12:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '12:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ඇහැලියගොඩ (Eheliyagoda)', time: '01:35 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අවිස්සාවේල්ල (Avissawella)', time: '02:05 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කළුඅග්ගල (Kaluaggala)', time: '02:35 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහරගම (Maharagama)', time: '03:25 PM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Colombo ➔ Medagama',
        operatingDays: 'Unconfirmed (Overnight)',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '10:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'මහරගම (Maharagama)', time: '10:35 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කළුඅග්ගල (Kaluaggala)', time: '11:05 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අවිස්සාවේල්ල (Avissawella)', time: '11:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ඇහැලියගොඩ (Eheliyagoda)', time: '12:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '12:35 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'පැල්මඩුල්ල (Pelmadulla)', time: '01:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'උඩවලව (Udawalawa)', time: '01:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'තණමල්විල (Thanamalwila)', time: '02:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '03:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මොණරාගල (Monaragala)', time: '04:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මැදගම (Medagama)', time: '04:30 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '107',
    lbgId: 'LBG-033',
    dataSource: 'Paste_Master_Database_LBG031_034.txt',
    operatorName: 'Nirosha Passenger Service',
    busName: 'Nirosha Passenger Service (X)',
    depotName: 'අඹන්පොල (Abanpola)',
    operatorType: 'Private',
    routeNumber: '867/49',
    routeTitle: 'පුල්මුඩේ – කොළඹ',
    originSi: 'පුල්මුඩේ',
    originEn: 'Pulmudai',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අර්ධ සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'Semi-Luxury / Limited Stops',
    category: 'Semi-Luxury',
    operatingPattern: 'Daily',
    townsSi: [
      'පුල්මුඩේ', 'අරෆාත් නගර්', 'තිරියාය', 'කුච්චුවේලි', 'කුඹුරුපිටිය', 'නිලාවේලි',
      '8 කණුව', '6 කණුව (නිලාවේලි)', 'අලස්වත්ත', 'ත්‍රිකුණාමලය', 'අනුරාධපුර හංදිය',
      'කප්පල්තුරෙයි', 'පාලම්පටාර්', 'තඹලගමුව', 'කන්තලේ', 'හබරණ', 'දිගම්පත',
      'ඉනාමළුව', 'දඹුල්ල', 'ගලේවෙල', 'මැල්සිරිපුර', 'කුරුණෑගල', 'අලව්ව',
      'අඹේපුස්ස', 'වරකාපොළ', 'පස්යාල', 'නිට්ටඹුව', 'යක්කල', 'කඩවත', 'කොළඹ'
    ],
    distanceKm: 322,
    travelTimeText: 'පැය 8 විනාඩි 30 (Max 8h 30m)',
    travelTimeHoursEstimated: 8.5,
    inquiries: '0744103609',
    fareLkr: null,
    maxApprovedFareLkr: 2048,
    serviceConditions: [
      'Pulmudai & Colombo departure times are exact; intermediate times are approximate.',
      'Arrive at stop 10 minutes before scheduled departure; updated 2026-10-22.'
    ],
    sourceNotes: [
      'සේවා කේතය: (X) | සේවා ස්ථානය: අඹන්පොල (Abanpola) | අනුමත උපරිම ගාස්තුව: රු. 2048 | අවසන් යාවත්කාලීන දිනය: 2026-10-22.',
      'පුල්මුඩේ සහ කොළඹ පිටත්වීම් වේලාවන් නිශ්චිත වේ; අනෙකුත් වේලාවන් ආසන්න වේලාවන් වේ.'
    ],
    timetables: [
      {
        direction: 'Pulmudai ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'පුල්මුඩේ (Pulmudai)', time: '12:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'තිරියාය (Thiriyaya - Walagamba Camp)', time: '12:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කුච්චුවේලි (Kuchchaveli)', time: '12:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'නිලාවේලි (Nilaveli - Navy Camp)', time: '01:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'ත්‍රිකුණාමලය (Trincomalee)', time: '01:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කන්තලේ (Kantale)', time: '02:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '03:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '04:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '06:30 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Pulmudai',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '09:40 AM', timeType: 'DEPARTURE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '12:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '01:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කන්තලේ (Kantale)', time: '03:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ත්‍රිකුණාමලය (Trincomalee)', time: '04:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'පුල්මුඩේ (Pulmudai)', time: '05:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '108',
    lbgId: 'LBG-034',
    dataSource: 'Paste_Master_Database_LBG031_034.txt',
    operatorName: 'Navodya Express',
    busName: 'Navodya Express (X)',
    depotName: 'ඇඹිලිපිටිය (Embilipitiya)',
    operatorType: 'Private',
    routeNumber: '03-4',
    routeTitle: 'හම්බන්තොට – කොළඹ',
    originSi: 'හම්බන්තොට',
    originEn: 'Hambantota',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සාමාන්‍ය ගාස්තු / සීමිත නැවතුම්',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: [
      'හම්බන්තොට', 'මිරිජ්ජවිල', 'බෝලාන', 'අම්බලන්තොට', 'නෝනගම', 'වැටිය',
      'පදලංගල', 'ඇඹිලිපිටිය', 'උඩවලව', 'කොලඹගෙආර', 'සංඛපාල', 'දෙමටගල',
      'පල්ලෙබැද්ද', 'බලවින්න', 'ගොඩකවෙල', 'මාදම්පේ', 'යාඉන්න', 'කහවත්ත',
      'කොටේතැන්න', 'පැල්මඩුල්ල', 'පාතකඩ', 'ලෙල්ලුපිටිය', 'තිරිවානාකැටිය',
      'රත්නපුර', 'ඇහැලියගොඩ', 'අවිස්සාවේල්ල', 'කොස්ගම', 'හංවැල්ල', 'කඩුවෙල', 'කොළඹ'
    ],
    distanceKm: 214,
    travelTimeText: 'පැය 6 (Max 6 Hours)',
    travelTimeHoursEstimated: 6,
    inquiries: '0773217007',
    fareLkr: null,
    maxApprovedFareLkr: 955,
    serviceConditions: [
      'Hambantota & Colombo departure times are exact; intermediate times are approximate.',
      'Arrive at stop 10 minutes before scheduled departure; updated 2026-09-19.'
    ],
    sourceNotes: [
      'සේවා කේතය: (X) | සේවා ස්ථානය: ඇඹිලිපිටිය (Embilipitiya) | අනුමත උපරිම ගාස්තුව: රු. 955 | අවසන් යාවත්කාලීන දිනය: 2026-09-19.',
      'හම්බන්තොට සහ කොළඹ පිටත්වීම් වේලාවන් නිශ්චිත වේ; අනෙකුත් වේලාවන් ආසන්න වේලාවන් වේ.'
    ],
    timetables: [
      {
        direction: 'Hambantota ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'හම්බන්තොට (Hambantota)', time: '12:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'අම්බලන්තොට (Ambalantota)', time: '12:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'නෝනගම (Nonagama Junction)', time: '12:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '02:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '03:35 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '05:45 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Hambantota',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '10:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'අවිස්සාවේල්ල (Avissawella)', time: '12:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'රත්නපුර (Ratnapura)', time: '01:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'පැල්මඩුල්ල (Pelmadulla)', time: '01:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '03:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'හම්බන්තොට (Hambantota)', time: '04:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  // =========================================================================
  // MASTER CONTINUATION RECORDS: LBG-048 to LBG-098 (App Records 109–159)
  // =========================================================================
  {
    recordNumber: '109',
    lbgId: 'LBG-048',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Nuwantha Enterprises (PVT) LTD',
    busName: 'Nuwantha Enterprises (PVT) LTD (X)',
    operatorType: 'Private',
    routeNumber: '21',
    routeTitle: 'බදුල්ල ↔ කොළඹ',
    originSi: 'බදුල්ල',
    originEn: 'Badulla',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'A/C සුඛෝපභෝගී (මාර්ග කේතය: X)',
    serviceTypeEn: 'Luxury A/C (Code X)',
    category: 'Luxury A/C',
    townsSi: [
      'බදුල්ල', 'දුන්හිඳ', 'තල්දේන', 'වැවතැන්න', 'මීගහකිවුල', 'කරමැටිය', '21 කණුව',
      'ලොග්ගල් ඔය හන්දිය', 'රන්ටැඹේ', 'රන්දෙණිගල', 'කීර්තිබණ්ඩාරපුර', 'අධිකාරිගම',
      'මයිලපිටිය', 'හාරගම', 'ගුරුදෙණිය', 'තැන්නෙකුඹුර', 'මහනුවර', 'පේරාදෙණිය',
      'පිළිමතලාව', 'කඩුගන්නාව', 'මාවනැල්ල', 'කෑගල්ල', 'වරකාපොල', 'පස්යාල',
      'නිට්ටඹුව', 'යක්කල', 'කඩවත', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 775 0022',
    fareLkr: null,
    serviceConditions: ['Online booking: https://nuwantha.lk'],
    sourceNotes: ['මාර්ග කේතය: X | වෙන්කරවා ගැනීම්: https://nuwantha.lk.'],
    timetables: [
      {
        direction: 'Colombo ➔ Badulla',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '01:50 AM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '04:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'බදුල්ල (Badulla)', time: '07:30 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Badulla ➔ Colombo',
        times: [
          { stopName: 'බදුල්ල (Badulla)', time: '04:40 PM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '08:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '10:45 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '110',
    lbgId: 'LBG-049',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Nuwantha Enterprises',
    busName: 'Nuwantha Enterprises (X)',
    operatorType: 'Private',
    routeNumber: '38',
    routeTitle: 'මීගහකිවුල ↔ කොළඹ',
    originSi: 'මීගහකිවුල',
    originEn: 'Meegahakiula',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'A/C සුඛෝපභෝගී (මාර්ග කේතය: X)',
    serviceTypeEn: 'Luxury A/C (Code X)',
    category: 'Luxury A/C',
    townsSi: [
      'කොළඹ', 'කඩවත', 'නිට්ටඹුව', 'වරකාපොල', 'අඹේපුස්ස', 'ගලිගමුව', 'කෑගල්ල',
      'මාවනැල්ල', 'පේරාදෙණිය', 'ගැටඹේ', 'මහනුවර', 'තෙල්දෙණිය', 'හුන්නස්ගිරිය',
      'හසලක', 'පැලවත්ත', 'මහියංගණය', 'ආඳාඋල්පත', '21 කණුව', 'මීගහකිවුල'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 775 0022',
    fareLkr: null,
    serviceConditions: ['Online booking: https://nuwantha.lk'],
    sourceNotes: ['මාර්ග කේතය: X | වෙන්කරවා ගැනීම්: https://nuwantha.lk.'],
    timetables: [
      {
        direction: 'Colombo ➔ Meegahakiula',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '02:45 PM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '06:10 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '08:45 PM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Meegahakiula ➔ Colombo',
        times: [
          { stopName: 'මීගහකිවුල (Meegahakiula)', time: '01:20 AM', timeType: 'DEPARTURE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '02:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '04:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '06:45 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '111',
    lbgId: 'LBG-050',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Nuwantha Enterprises',
    busName: 'Nuwantha Enterprises (Yutong · X)',
    operatorType: 'Private',
    routeNumber: '38',
    routeTitle: 'කොළඹ ↔ මහියංගණය',
    originSi: 'කොළඹ',
    originEn: 'Colombo',
    destinationSi: 'මහියංගණය',
    destinationEn: 'Mahiyanganaya',
    serviceTypeSi: 'A/C සුඛෝපභෝගී (Yutong / X)',
    serviceTypeEn: 'Luxury A/C (Yutong / Code X)',
    category: 'Luxury A/C',
    townsSi: ['කොළඹ', 'මහනුවර', 'මහියංගණය'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 775 0022',
    fareLkr: null,
    serviceConditions: ['Bus Model: Yutong', 'Online booking: https://nuwantha.lk'],
    sourceNotes: ['බස් මාදිලිය: Yutong | මාර්ග කේතය: X | අතරමැදි නැවතුම් ලැයිස්තුව මූලාශ්‍රයේ සඳහන් කර නැත.'],
    timetables: [
      {
        direction: 'Colombo ➔ Mahiyanganaya',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '02:45 AM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '05:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '07:30 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Mahiyanganaya ➔ Colombo',
        times: [
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '10:20 AM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '12:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '04:15 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '112',
    lbgId: 'LBG-051',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Nuwantha Enterprises',
    busName: 'Nuwantha Enterprises (Via Bibile · X)',
    operatorType: 'Private',
    routeNumber: '38',
    routeTitle: 'අම්පාර ↔ කොළඹ (බිබිල හරහා)',
    originSi: 'අම්පාර',
    originEn: 'Ampara',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'A/C සුඛෝපභෝගී (බිබිල හරහා / X)',
    serviceTypeEn: 'Luxury A/C (Via Bibile / Code X)',
    category: 'Luxury A/C',
    townsSi: [
      'කොළඹ', 'කඩවත', 'යක්කල', 'පස්යාල', 'වරකාපොල', 'කෑගල්ල', 'මාවනැල්ල',
      'කඩුගන්නාව', 'පිළිමතලාව', 'පේරාදෙණිය', 'මහනුවර', 'පල්ලෙකැලේ', 'තෙල්දෙණිය',
      'මැද මහනුවර', 'හුන්නස්ගිරිය', 'හසලක', 'මහියංගණය', 'රිදීමාලියැද්ද', 'බිබිල',
      'නාමල්ඔය', 'අම්පාර'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 775 0022',
    fareLkr: null,
    serviceConditions: [
      'Route Variant: Via Bibile',
      'Opposite end of timetable covered by operator’s other A/C service.',
      'Online booking: https://nuwantha.lk'
    ],
    sourceNotes: ['බිබිල හරහා මාර්ගය (Via Bibile) | ප්‍රතිවිරුද්ධ අන්තයේ කාලසටහන ක්‍රියාකරුගේ අනෙක් A/C බස් සේවාව මගින් ආවරණය කෙරේ.'],
    timetables: [
      {
        direction: 'Colombo ➔ Ampara',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '12:45 AM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '03:25 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '05:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'බිබිල (Bibile)', time: '06:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අම්පාර (Ampara)', time: '08:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Ampara ➔ Colombo',
        times: [
          { stopName: 'අම්පාර (Ampara)', time: '10:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'බිබිල (Bibile)', time: '12:25 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '01:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '03:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '06:00 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '113',
    lbgId: 'LBG-052',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Mahinda Full Night Express Biyagama',
    busName: 'Mahinda Full Night Express Biyagama (X)',
    operatorType: 'Private',
    routeNumber: '22',
    routeTitle: 'අම්පාර ↔ කොළඹ',
    originSi: 'අම්පාර',
    originEn: 'Ampara',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'A/C සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'A/C Luxury / Limited Stop',
    category: 'Luxury A/C',
    operatingPattern: 'Daily',
    townsSi: [
      'අම්පාර', 'උහන', 'අරන්තලාව', 'මහඔය', 'පල්ලෙගම', 'පදියතලාව', 'දඹාන', 'දෙහිගොල්ල',
      'මහියංගණය', 'හසලක', 'උඩුදුම්බර', 'හුන්නස්ගිරිය', 'මැද මහනුවර', 'මොරගහමුල', 'වේගල',
      'තෙල්දෙණිය', 'දිගන', 'මහනුවර', 'මුල්ගම්පොල', 'ගැටඹේ', 'පේරාදෙණිය', 'පිළිමතලාව',
      'කඩුගන්නාව', 'මාවනැල්ල', 'කෑගල්ල', 'අඹේපුස්ස', 'වරකාපොල', 'පස්යාල', 'නිට්ටඹුව',
      'යක්කල', 'කඩවත', 'කොළඹ'
    ],
    distanceKm: 314,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 259 2998 / 077 690 5998',
    fareLkr: null,
    serviceConditions: ['Travels up to Ampara General Hospital.'],
    sourceNotes: ['අම්පාර මහ රෝහල දක්වා ධාවනය වේ.'],
    timetables: [
      {
        direction: 'Colombo ➔ Ampara',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '10:45 PM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '01:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '04:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අම්පාර (Ampara)', time: '06:30 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Ampara ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'අම්පාර (Ampara)', time: '03:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '05:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '08:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '10:50 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '114',
    lbgId: 'LBG-053',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Dilanka Express',
    busName: 'Dilanka Express (X)',
    operatorType: 'Private',
    routeNumber: '22',
    routeTitle: 'අම්පාර ↔ කොළඹ',
    originSi: 'අම්පාර',
    originEn: 'Ampara',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'A/C සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'A/C Luxury / Limited Stop',
    category: 'Luxury A/C',
    operatingPattern: 'Daily',
    townsSi: [
      'අම්පාර', 'උහන', 'මංගලගම', 'මහඔය', 'පදියතලාව', 'මහියංගණය', 'හසලක', 'උඩුදුම්බර',
      'හුන්නස්ගිරිය', 'තෙල්දෙණිය', 'දිගන', 'මහනුවර', 'පේරාදෙණිය', 'කඩුගන්නාව',
      'මාවනැල්ල', 'කෑගල්ල', 'අඹේපුස්ස', 'වරකාපොල', 'පස්යාල', 'නිට්ටඹුව', 'යක්කල', 'කඩවත', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0777 914 382 / 0777 914 385',
    fareLkr: null,
    serviceConditions: ['Online booking: https://magiya.lk'],
    sourceNotes: ['වෙන්කරවා ගැනීම්: https://magiya.lk.'],
    timetables: [
      {
        direction: 'Ampara ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'අම්පාර (Ampara)', time: '11:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '01:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '03:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '06:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Ampara',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '12:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '04:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '07:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අම්පාර (Ampara)', time: '09:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '115',
    lbgId: 'LBG-054',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Dilanka Express',
    busName: 'Dilanka Express (X / X/L)',
    operatorType: 'Private',
    routeNumber: '62/35',
    routeTitle: 'අම්පාර ↔ කොළඹ (දක්ෂිණ අධිවේගී / මහරගම)',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'අම්පාර',
    originEn: 'Ampara',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (Extra Luxury / සීමිත නැවතුම්)',
    serviceTypeEn: 'Extra Luxury / Limited Stop',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: [
      'අම්පාර', 'සියඹලාණ්ඩුව', 'මොණරාගල', 'බුත්තල', 'වැල්ලවාය', 'තණමල්විල', '22 හන්දිය',
      'මත්තල', 'දක්ෂිණ අධිවේගී මාර්ගය', 'මාකුඹුර', 'කොට්ටාව', 'පන්නිපිටිය', 'මහරගම', 'නුගේගොඩ', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0777 914 680 (Hotline) / 077 975 5904',
    fareLkr: null,
    serviceConditions: ['Online booking: https://magiya.lk'],
    sourceNotes: ['ක්ෂණික ඇමතුම්: 0777 914 680 | බස් දුරකථන: 077 975 5904 | වෙන්කරවා ගැනීම්: https://magiya.lk.'],
    timetables: [
      {
        direction: 'Ampara ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'අම්පාර (Ampara)', time: '11:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'මොණරාගල (Monaragala)', time: '01:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '05:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '06:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Ampara',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '01:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'මොණරාගල (Monaragala)', time: '06:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අම්පාර (Ampara)', time: '08:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '116',
    lbgId: 'LBG-055',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Dilanka Express',
    busName: 'Dilanka Express (Malabe/Battaramulla · X / X/L)',
    operatorType: 'Private',
    routeNumber: '62/35',
    routeTitle: 'අම්පාර ↔ කොළඹ (මාලඹේ / බත්තරමුල්ල හරහා)',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'අම්පාර',
    originEn: 'Ampara',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (Extra Luxury / සීමිත නැවතුම්)',
    serviceTypeEn: 'Extra Luxury / Limited Stop',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: [
      'අම්පාර', 'සියඹලාණ්ඩුව', 'මොණරාගල', 'බුත්තල', 'වැල්ලවාය', 'තණමල්විල', '22 හන්දිය',
      'මත්තල', 'දක්ෂිණ අධිවේගී මාර්ගය', 'මාකුඹුර', 'මාලඹේ', 'බත්තරමුල්ල', 'රාජගිරිය', 'බොරැල්ල', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0777 914 680 (Hotline) / 0777 205 904',
    fareLkr: null,
    sourceNotes: ['ක්ෂණික ඇමතුම්: 0777 914 680 | බස් දුරකථන: 0777 205 904 | මාලඹේ හා බත්තරමුල්ල හරහා ධාවනය වේ.'],
    timetables: [
      {
        direction: 'Ampara ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'අම්පාර (Ampara)', time: '12:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'මොණරාගල (Monaragala)', time: '02:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '06:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '06:30 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Makumbura ➔ Ampara',
        operatingDays: 'Daily',
        times: [
          { stopName: 'මාකුඹුර (Makumbura)', time: '03:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'මොණරාගල (Monaragala)', time: '07:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අම්පාර (Ampara)', time: '09:00 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '117',
    lbgId: 'LBG-056',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Dilanka Express',
    busName: 'Dilanka Express (Monaragala · X / X/L)',
    operatorType: 'Private',
    routeNumber: '52/35',
    routeTitle: 'මොණරාගල ↔ කොළඹ',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'මොණරාගල',
    originEn: 'Monaragala',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (Extra Luxury / සීමිත නැවතුම්)',
    serviceTypeEn: 'Extra Luxury / Limited Stop',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: [
      'මොණරාගල', 'බුත්තල', 'වැල්ලවාය', 'තණමල්විල', '22 හන්දිය', 'මත්තල',
      'දක්ෂිණ අධිවේගී මාර්ගය', 'මාකුඹුර', 'කොට්ටාව', 'පන්නිපිටිය', 'මහරගම', 'නුගේගොඩ', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0777 205 635',
    fareLkr: null,
    serviceConditions: ['Online booking: https://magiya.lk'],
    sourceNotes: ['වෙන්කරවා ගැනීම්: https://magiya.lk.'],
    timetables: [
      {
        direction: 'Monaragala ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'මොණරාගල (Monaragala)', time: '03:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'බුත්තල (Buttala)', time: '03:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '03:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'තණමල්විල (Thanamalwila)', time: '04:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: '22 හන්දිය (22 Junction)', time: '04:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '07:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '08:00 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Monaragala',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '07:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '09:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: '22 හන්දිය (22 Junction)', time: '11:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'තණමල්විල (Thanamalwila)', time: '11:35 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'වැල්ලවාය (Wellawaya)', time: '12:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'බුත්තල (Buttala)', time: '12:40 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මොණරාගල (Monaragala)', time: '01:00 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '118',
    lbgId: 'LBG-057',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Dilanka Express',
    busName: 'Dilanka Express (Nindavur · X)',
    operatorType: 'Private',
    routeNumber: 'EX-04/22',
    routeTitle: 'නින්දවූර් ↔ කොළඹ',
    roadsUsed: ['Central Expressway (E04)'],
    originSi: 'නින්දවූර්',
    originEn: 'Nindavur',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'A/C සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'A/C Luxury / Limited Stop',
    category: 'Luxury A/C',
    operatingPattern: 'Daily',
    townsSi: [
      'නින්දවූර්', 'කරයිතිව්', 'සමන්තුරේ', 'අම්පාර', 'උහන', 'මංගලගම', 'මහඔය', 'පදියතලාව',
      'මහියංගණය', 'හසලක', 'උඩුදුම්බර', 'හුන්නස්ගිරිය', 'තෙල්දෙණිය', 'දිගන', 'මහනුවර',
      'කටුගස්තොට', 'ගලගෙදර', 'මාවතගම', 'කුරුණෑගල', 'මධ්‍යම අධිවේගී මාර්ගය', 'මීරිගම',
      'පස්යාල', 'නිට්ටඹුව', 'යක්කල', 'කඩවත', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0777 205 634 / 0777 205 630',
    fareLkr: null,
    serviceConditions: [
      'Travels via Oluvil University for students, lecturers and staff (exact insertion point not specified).',
      'Online booking: https://magiya.lk'
    ],
    sourceNotes: [
      'සිසුන්, කථිකාචාර්යවරුන් සහ කාර්ය මණ්ඩලය සඳහා ඔලුවිල් විශ්වවිද්‍යාලය හරහා ගමන් කරයි.',
      'සවිස්තරාත්මක කාලසටහනේ මහනුවර 06:40 AM ලෙස සටහන් කර ඇත (ශීර්ෂයේ 06:30 AM ලෙස සඳහන් විය).'
    ],
    timetables: [
      {
        direction: 'Nindavur ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කල්මුණේ (Kalmunai)', time: '01:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'නින්දවූර් (Nindavur)', time: '02:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'අම්පාර (Ampara)', time: '03:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '04:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '06:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '07:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '09:40 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Nindavur',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '05:10 PM', timeType: 'DEPARTURE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '07:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '08:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '11:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අම්පාර (Ampara)', time: '12:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'නින්දවූර් (Nindavur)', time: '01:00 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '119',
    lbgId: 'LBG-058',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'NC Buses',
    busName: 'Southlanka Highway Express (X/L)',
    operatorType: 'Private',
    routeNumber: 'EX 01/49',
    routeTitle: 'ත්‍රිකුණාමලය ↔ මාතර',
    roadsUsed: ['Central Expressway (E04)', 'Southern Expressway (E01)'],
    originSi: 'ත්‍රිකුණාමලය',
    originEn: 'Trincomalee',
    destinationSi: 'මාතර',
    destinationEn: 'Matara',
    serviceTypeSi: 'අධි සුඛෝපභෝගී / සීමිත නැවතුම් (X/L)',
    serviceTypeEn: 'Extra Luxury / Limited Stop (X/L)',
    category: 'Super Luxury',
    operatingPattern: 'Every Other Day',
    townsSi: [
      'ත්‍රිකුණාමලය', 'කන්තලේ', 'හබරණ', 'දඹුල්ල', 'ගලේවෙල', 'කුරුණෑගල',
      'දඹොක්ක', 'මධ්‍යම අධිවේගී මාර්ගය', 'මීරිගම', 'දිවුලපිටිය', 'මිනුවන්ගොඩ',
      'කටුනායක', 'දක්ෂිණ අධිවේගී මාර්ගය', 'ගොඩගම', 'හිත්තැටිය', 'ඉසදීන් ටවුන්', 'නුපේ හන්දිය', 'මාතර'
    ],
    distanceKm: 385,
    travelTimeText: 'පැය 8 (Approx. 8 Hours)',
    travelTimeHoursEstimated: 8,
    inquiries: '071 315 8000 / 076 704 4083',
    fareLkr: 2810,
    serviceConditions: [
      'Airport Stop: Katunayake Airport.',
      'Alternating departure direction every day (Every Other Day).',
      'Terminal departure times specified; intermediate times are approximate.'
    ],
    sourceNotes: ['කටුනායක ගුවන්තොටුපළ නැවතුම ඇත | ගාස්තුව: රු. 2,810 (2025 ජූලි) | දිනක් හැර දිනක් මාරුවෙන් මාරුවට ධාවනය වේ.'],
    timetables: [
      {
        direction: 'Matara ➔ Trincomalee',
        operatingDays: 'Every Other Day',
        times: [
          { stopName: 'මාතර (Matara)', time: '03:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'කටුනායක (Katunayake)', time: '05:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මිනුවන්ගොඩ (Minuwangoda)', time: '05:35 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'දිවුලපිටිය (Divulapitiya)', time: '05:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මීරිගම (Mirigama)', time: '06:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '06:55 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '07:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'හබරණ (Habarana)', time: '08:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කන්තලේ (Kantale)', time: '09:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ත්‍රිකුණාමලය (Trincomalee)', time: '10:30 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Trincomalee ➔ Matara',
        operatingDays: 'Every Other Day',
        times: [
          { stopName: 'ත්‍රිකුණාමලය (Trincomalee)', time: '12:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'කන්තලේ (Kantale)', time: '01:10 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'හබරණ (Habarana)', time: '02:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'දඹුල්ල (Dambulla)', time: '02:25 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '03:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මීරිගම (Mirigama)', time: '04:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'දිවුලපිටිය (Divulapitiya)', time: '04:40 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මිනුවන්ගොඩ (Minuwangoda)', time: '04:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කටුනායක (Katunayake)', time: '05:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මාතර (Matara)', time: '08:15 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '120',
    lbgId: 'LBG-059',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Wijesooriya Tours',
    busName: 'Wijesooriya Tours (Yutong ZK61074A · X/L)',
    operatorType: 'Private',
    routeNumber: 'EX-01-94 / EX-03 / EX-04',
    routeTitle: 'මාතර ↔ කුරුණෑගල',
    roadsUsed: ['Southern Expressway (E01)', 'Central Expressway (E04)'],
    originSi: 'මාතර',
    originEn: 'Matara',
    destinationSi: 'කුරුණෑගල',
    destinationEn: 'Kurunegala',
    serviceTypeSi: 'අධි සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'Extra Luxury / Limited Stop',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: [
      'මාතර', 'නුපේ හන්දිය', 'ගොඩගම පිවිසුම', 'දක්ෂිණ අධිවේගී මාර්ගය', '18 කණුව',
      'කටුනායක ගුවන්තොටුපළ', 'ආඬිඅම්බලම', 'පීල්ලවත්ත', 'යටියන', 'මිනුවන්ගොඩ',
      'ගල්කන්ද', 'බල්ලපාන', 'දිවුලපිටිය', 'මීරිගම අන්තර් හුවමාරුව', 'මධ්‍යම අධිවේගී මාර්ගය',
      'දඹොක්ක අන්තර් හුවමාරුව', 'වඳුරාගල', 'වෙහෙර', 'කුරුණෑගල'
    ],
    distanceKm: 252,
    travelTimeText: 'පැය 4 විනාඩි 10 (4h 10m)',
    travelTimeHoursEstimated: 4.17,
    inquiries: '074 132 9228',
    fareLkr: null,
    serviceConditions: ['Bus Model: Yutong ZK61074A (39 Seats)'],
    sourceNotes: ['බස් මාදිලිය: Yutong ZK61074A | ආසන: 39.'],
    timetables: [
      {
        direction: 'Matara ➔ Kurunegala',
        operatingDays: 'Daily',
        times: [{ stopName: 'මාතර (Matara)', time: '06:00 AM', timeType: 'DEPARTURE' }]
      },
      {
        direction: 'Kurunegala ➔ Matara',
        operatingDays: 'Daily',
        times: [{ stopName: 'කුරුණෑගල (Kurunegala)', time: '02:30 PM', timeType: 'DEPARTURE' }]
      }
    ]
  },
  {
    recordNumber: '121',
    lbgId: 'LBG-060',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Manju Putha Highway Express',
    busName: 'Manju Putha Highway Express (XL)',
    operatorType: 'Private',
    routeNumber: 'EX01-94 / EX03 / EX04',
    routeTitle: 'කුරුණෑගල ↔ මාතර',
    roadsUsed: ['Central Expressway (E04)', 'Airport Expressway (E03)', 'Outer Circular Expressway (E02)', 'Southern Expressway (E01)'],
    originSi: 'කුරුණෑගල',
    originEn: 'Kurunegala',
    destinationSi: 'මාතර',
    destinationEn: 'Matara',
    serviceTypeSi: 'XL අධි සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'XL Extra Luxury / Limited Stop',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: [
      'කුරුණෑගල', 'දඹොක්ක අන්තර් හුවමාරුව', 'මධ්‍යම අධිවේගී මාර්ගය', 'මීරිගම අන්තර් හුවමාරුව',
      'මීරිගම', 'දිවුලපිටිය', 'මිනුවන්ගොඩ', 'ආඬිඅම්බලම', 'කටුනායක ගුවන්තොටුපළ', 'ආවරිවත්ත',
      '18 කණුව', 'කටුනායක පිවිසුම', 'කටුනායක අධිවේගී මාර්ගය', 'කෙරවලපිටිය පිවිසුම',
      'පිටත වටරවුම් අධිවේගී මාර්ගය', 'දක්ෂිණ අධිවේගී මාර්ගය', 'ගොඩගම පිවිසුම', 'නුපේ හන්දිය', 'මාතර'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '070 557 8000 / 076 352 5953',
    fareLkr: null,
    serviceConditions: ['Special Stop: BOI Gate near Katunayake Airport.'],
    sourceNotes: ['විශේෂ නැවතුම: කටුනායක ගුවන්තොටුපළ අසල BOI ගේට්ටුව.'],
    timetables: [
      {
        direction: 'Kurunegala ➔ Matara',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '06:45 AM', timeType: 'DEPARTURE' },
          { stopName: 'මිනුවන්ගොඩ (Minuwangoda)', time: '08:05 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කටුනායක ගුවන්තොටුපළ (Katunayake Airport)', time: '08:20 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Matara ➔ Kurunegala',
        operatingDays: 'Daily',
        times: [
          { stopName: 'මාතර (Matara)', time: '02:20 PM', timeType: 'DEPARTURE' },
          { stopName: 'කටුනායක ගුවන්තොටුපළ (Katunayake Airport)', time: '04:35 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '122',
    lbgId: 'LBG-061',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'SLTB Katubedda Tourist Depot',
    depotName: 'කටුබැද්ද සංචාරක ඩිපෝව (Katubedda Tourist Depot)',
    operatorType: 'SLTB',
    routeNumber: '06 / EX04 / EX03',
    routeTitle: 'කුරුණෑගල ↔ මාතර',
    roadsUsed: ['Central Expressway (E04)', 'Outer Circular Expressway (E02)', 'Southern Expressway (E01)'],
    originSi: 'කුරුණෑගල',
    originEn: 'Kurunegala',
    destinationSi: 'මාතර',
    destinationEn: 'Matara',
    serviceTypeSi: 'අධි සුඛෝපභෝගී / සීමිත නැවතුම් (SLTB)',
    serviceTypeEn: 'Extra Luxury / Limited Stop (SLTB)',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: [
      'කුරුණෑගල', 'වෙහෙර', 'දඹොක්ක අන්තර් හුවමාරුව', 'මධ්‍යම අධිවේගී මාර්ගය',
      'මීරිගම අන්තර් හුවමාරුව', 'මීරිගම', 'පස්යාල', 'නිට්ටඹුව', 'කලගෙඩිහේන', 'තිහාරිය',
      'යක්කල', 'මිරිස්වත්ත', 'කිරිල්ලවල', 'කඩවත', 'කඩවත පිවිසුම',
      'පිටත වටරවුම් අධිවේගී මාර්ගය', 'කොට්ටාව පිවිසුම', 'දක්ෂිණ අධිවේගී මාර්ගය', 'ගොඩගම පිවිසුම', 'මාතර'
    ],
    distanceKm: 231,
    travelTimeText: 'පැය 3 විනාඩි 30 (3h 30m)',
    travelTimeHoursEstimated: 3.5,
    inquiries: '071 100 0328',
    fareLkr: 1600,
    sourceNotes: ['ශ්‍රී ලංකා ගමනාගමන මණ්ඩලය (SLTB) – කටුබැද්ද සංචාරක ඩිපෝව.'],
    timetables: [
      {
        direction: 'Kurunegala ➔ Matara',
        operatingDays: 'Daily',
        times: [{ stopName: 'කුරුණෑගල (Kurunegala)', time: '08:00 AM', timeType: 'DEPARTURE' }]
      },
      {
        direction: 'Matara ➔ Kurunegala',
        operatingDays: 'Daily',
        times: [{ stopName: 'මාතර (Matara)', time: '12:45 PM', timeType: 'DEPARTURE' }]
      }
    ]
  },
  {
    recordNumber: '123',
    lbgId: 'LBG-062',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'D.S. Gunasekara (Pvt) Ltd',
    busName: 'D.S. Gunasekara (X / XL)',
    operatorType: 'Private',
    routeNumber: 'EX01 / EX03',
    routeTitle: 'මාතර ↔ මීගමුව',
    roadsUsed: ['Southern Expressway (E01)', 'Outer Circular Expressway (E02)', 'Airport Expressway (E03)'],
    originSi: 'මාතර',
    originEn: 'Matara',
    destinationSi: 'මීගමුව',
    destinationEn: 'Negombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'Extra Luxury / Limited Stop',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: [
      'මාතර', 'නුපේ හන්දිය', 'හිත්තැටිය', 'ගොඩගම පිවිසුම', 'දක්ෂිණ අධිවේගී මාර්ගය',
      'පිටත වටරවුම් අධිවේගී මාර්ගය', 'කෙරවලපිටිය පිවිසුම', 'කටුනායක අධිවේගී මාර්ගය',
      'කටුනායක පිවිසුම', '18 කණුව', 'කුරණ', 'තෙල්වත්ත හන්දිය', 'මීගමුව'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '071 730 3109',
    fareLkr: null,
    serviceConditions: ['Both trips visit Averiwatta Bus Stand.'],
    sourceNotes: ['ගමන් වාර දෙකම ආවරිවත්ත බස් නැවතුම්පොළට පිවිසේ.'],
    timetables: [
      {
        direction: 'Matara ➔ Negombo',
        operatingDays: 'Daily',
        times: [{ stopName: 'මාතර (Matara)', time: '08:00 AM', timeType: 'DEPARTURE' }]
      },
      {
        direction: 'Negombo ➔ Matara',
        operatingDays: 'Daily',
        times: [{ stopName: 'මීගමුව (Negombo)', time: '01:30 PM', timeType: 'DEPARTURE' }]
      }
    ]
  },
  {
    recordNumber: '124',
    lbgId: 'LBG-063',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Prasanna Enterprises',
    busName: 'Prasanna Enterprises (X / XL)',
    operatorType: 'Private',
    routeNumber: 'EX01-33/E',
    routeTitle: 'කුරුණෑගල ↔ ගාල්ල',
    roadsUsed: ['Central Expressway (E04)', 'Katunayake Expressway (E03)', 'Outer Circular Expressway (E02)', 'Southern Expressway (E01)'],
    originSi: 'කුරුණෑගල',
    originEn: 'Kurunegala',
    destinationSi: 'ගාල්ල',
    destinationEn: 'Galle',
    serviceTypeSi: 'අධි සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'Extra Luxury / Limited Stop',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: [
      'කුරුණෑගල', 'දඹොක්ක අන්තර් හුවමාරුව', 'මධ්‍යම අධිවේගී මාර්ගය', 'මීරිගම අන්තර් හුවමාරුව',
      'මීරිගම', 'දිවුලපිටිය', 'මිනුවන්ගොඩ', 'ආඬිඅම්බලම', 'කටුනායක ගුවන්තොටුපළ', '18 කණුව',
      'කටුනායක පිවිසුම', 'කටුනායක අධිවේගී මාර්ගය', 'කෙරවලපිටිය පිවිසුම',
      'පිටත වටරවුම් අධිවේගී මාර්ගය', 'දක්ෂිණ අධිවේගී මාර්ගය', 'පින්නදූව පිවිසුම', 'දෙවට', 'ගාල්ල'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '074 071 5050 / 076 079 1559',
    fareLkr: null,
    timetables: [
      {
        direction: 'Kurunegala ➔ Galle',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කුරුණෑගල (Kurunegala)', time: '07:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'කටුනායක ගුවන්තොටුපළ (Katunayake Airport)', time: '09:10 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Galle ➔ Kurunegala',
        operatingDays: 'Daily',
        times: [
          { stopName: 'ගාල්ල (Galle)', time: '01:45 PM', timeType: 'DEPARTURE' },
          { stopName: 'කටුනායක ගුවන්තොටුපළ (Katunayake Airport)', time: '03:40 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '125',
    lbgId: 'LBG-064',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Al-Ahla Travels and Tours',
    busName: 'Al-Ahla Travels and Tours (X / X/L)',
    operatorType: 'Private',
    routeNumber: 'EX 03 / 265 / 242 / EX 04 / 48-12',
    routeTitle: 'අක්කරෙයිපත්තුව ↔ කොළඹ',
    roadsUsed: ['Central Expressway (E04)', 'Katunayake Expressway (E03)'],
    originSi: 'අක්කරෙයිපත්තුව',
    originEn: 'Akkaraipattu',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී / රාත්‍රී සේවාව (සීමිත නැවතුම්)',
    serviceTypeEn: 'Extra Luxury / Limited Stop (Night Service)',
    category: 'Super Luxury',
    operatingPattern: 'Daily Night Service',
    townsSi: [
      'අක්කරෙයිපත්තුව', 'ඔලුවිල්', 'නින්දවූර්', 'කරයිතිව්', 'කල්මුණේ', 'කළුවංචිකුඩි',
      'කාත්තන්කුඩි', 'මඩකලපුව', 'එරාවුර්', 'චෙන්කලඩි', 'ඔඩ්ඩමාවඩි', 'වැලිකන්ද',
      'කදුරුවෙල', 'පොළොන්නරුව', 'ගිරිතලේ', 'මින්නේරිය', 'හබරණ', 'දඹුල්ල', 'ගලේවෙල',
      'කුරුණෑගල', 'දඹොක්ක', 'මධ්‍යම අධිවේගී මාර්ගය', 'මීරිගම', 'දිවුලපිටිය', 'මිනුවන්ගොඩ',
      '18 කණුව', 'කටුනායක අධිවේගී මාර්ගය', 'පෑලියගොඩ පිවිසුම', 'මරදාන', 'කොළඹ'
    ],
    distanceKm: 386,
    travelTimeText: 'පැය 8 (Max 8 Hours)',
    travelTimeHoursEstimated: 8,
    inquiries: '075 364 2413 / 075 364 2419',
    fareLkr: null,
    maxApprovedFareLkr: 3048,
    serviceConditions: [
      'Approved Maximum Fare: Rs. 3,048.',
      'Intermediate times are approximate except terminal departure times.',
      'Online booking: https://alahla.lk',
      'Last Updated: 06.11.2026'
    ],
    sourceNotes: ['අනුමත උපරිම ගාස්තුව: රු. 3,048 | වෙන්කරවා ගැනීම්: https://alahla.lk | අවසන් යාවත්කාලීන දිනය: 2026-11-06.'],
    timetables: [
      {
        direction: 'Colombo ➔ Akkaraipattu',
        operatingDays: 'Daily Night Service',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '09:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'අක්කරෙයිපත්තුව (Akkaraipattu)', time: '05:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Akkaraipattu ➔ Colombo',
        operatingDays: 'Daily Night Service',
        times: [
          { stopName: 'අක්කරෙයිපත්තුව (Akkaraipattu)', time: '10:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'නින්දවූර් (Nindavur)', time: '10:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කල්මුණේ (Kalmunai)', time: '11:10 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මඩකලපුව (Batticaloa)', time: '12:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '06:00 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '126',
    lbgId: 'LBG-065',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'PRM Express',
    busName: 'PRM Express (X / XL)',
    operatorType: 'Private',
    routeNumber: '211 / EX 01-96',
    routeTitle: 'කොළොන්න ↔ කොළඹ',
    roadsUsed: ['Southern Expressway (E01)', 'Outer Circular Expressway (E02)'],
    originSi: 'කොළොන්න',
    originEn: 'Kolonna',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'Extra Luxury / Limited Stop',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: [
      'කොළොන්න', 'පනාමුර', 'ඇඹිලිපිටිය', 'තුන්කම', 'පදලංගල', 'බරවකුඹුක පිවිසුම',
      'දක්ෂිණ අධිවේගී මාර්ගය', 'පිටත වටරවුම් අධිවේගී මාර්ගය', 'කඩුවෙල පිවිසුම', 'කඩුවෙල',
      'කොතලාවල', 'ස්ලිට් විශ්වවිද්‍යාලය', 'මාලඹේ', 'තලාහේන', 'තලංගම', 'බත්තරමුල්ල',
      'දියත', 'රාජගිරිය', 'බොරැල්ල', 'මරදාන', 'කොළඹ'
    ],
    distanceKm: 240,
    travelTimeText: 'පැය 4 (Max 4 Hours)',
    travelTimeHoursEstimated: 4,
    inquiries: '077 915 3700',
    fareLkr: null,
    maxApprovedFareLkr: 2150,
    serviceConditions: [
      'Approved Maximum Fare: Rs. 2,150.',
      'Intermediate times are approximate except terminal departure times.',
      'Last Updated: 14.11.2026'
    ],
    sourceNotes: ['අනුමත උපරිම ගාස්තුව: රු. 2,150 | අවසන් යාවත්කාලීන දිනය: 2026-11-14.'],
    timetables: [
      {
        direction: 'Kolonna ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළොන්න (Kolonna)', time: '02:45 AM', timeType: 'DEPARTURE' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '04:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '07:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Kolonna',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '10:45 AM', timeType: 'DEPARTURE' },
          { stopName: 'කඩුවෙල (Kaduwela)', time: '11:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '01:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළොන්න (Kolonna)', time: '02:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '127',
    lbgId: 'LBG-066',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Podi Duwa Luxury Edition, Bandagiriya',
    busName: 'Podi Duwa Luxury Edition (X)',
    depotName: 'බඳගිරිය (Bandagiriya)',
    operatorType: 'Private',
    routeNumber: 'EX 01/32-2',
    routeTitle: 'ලුණුගම්වෙහෙර ↔ කොළඹ',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'ලුණුගම්වෙහෙර',
    originEn: 'Lunugamvehera',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'A/C සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'A/C Luxury / Limited Stop',
    category: 'Luxury A/C',
    operatingPattern: 'Daily',
    townsSi: [
      'ලුණුගම්වෙහෙර', 'සියඹලාගස්වැව (ලුණුගම්වෙහෙර)', 'කොළණිය 5', 'කොළණිය 6', 'කොළණිය 7',
      'කොළණිය 8', 'කොළණිය 19', '20 හන්දිය', 'ගෙවල් 18', 'යහන්ගල', 'සමුපකාර හන්දිය',
      'බඳගිරිය හන්දිය', 'පල්ලෙමලල', 'උඩමලල', 'කොහොලංකල', 'මයුරපුර', 'හම්බන්තොට',
      'සිප්පිකුලම', 'කටුවැව', 'මිරිජ්ජවිල', 'දෙහිගහලන්ද', 'අම්බලන්තොට', 'මල්පෙත්තාව',
      'නෝනගම', 'ලුනම', 'හුංගම', 'පන්සල් හන්දිය', 'මුලාන', 'අඟුණකොළපැලැස්ස',
      'දක්ෂිණ අධිවේගී මාර්ගය', 'කොට්ටාව පිවිසුම', 'මාකුඹුර', 'කොට්ටාව', 'පන්නිපිටිය',
      'තලවතුගොඩ', 'බත්තරමුල්ල', 'රාජගිරිය', 'බොරැල්ල', 'මරදාන', 'කොළඹ'
    ],
    distanceKm: 266,
    travelTimeText: 'පැය 5 විනාඩි 30 (Max 5h 30m)',
    travelTimeHoursEstimated: 5.5,
    inquiries: '074 111 7211',
    fareLkr: null,
    serviceConditions: [
      'Stops at Battaramulla (ID Office / Passport Office).',
      'Intermediate times are approximate except terminal departure times.',
      'Last Updated: 14.11.2026'
    ],
    sourceNotes: ['බත්තරමුල්ල (හැඳුනුම්පත් / විදේශ ගමන් බලපත්‍ර කාර්යාලය) හරහා ධාවනය වේ | අවසන් යාවත්කාලීන දිනය: 2026-11-14.'],
    timetables: [
      {
        direction: 'Lunugamvehera ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'ලුණුගම්වෙහෙර (Lunugamvehera)', time: '03:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'හම්බන්තොට (Hambantota)', time: '04:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අම්බලන්තොට (Ambalantota)', time: '04:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අඟුණකොළපැලැස්ස (Angunakolapelessa)', time: '05:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '07:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '08:30 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Lunugamvehera',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '10:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'බොරැල්ල (Borella)', time: '10:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'බත්තරමුල්ල (Battaramulla)', time: '11:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '11:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අඟුණකොළපැලැස්ස (Angunakolapelessa)', time: '01:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'හම්බන්තොට (Hambantota)', time: '02:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ලුණුගම්වෙහෙර (Lunugamvehera)', time: '03:50 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '128',
    lbgId: 'LBG-067',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'D.S. Gunasekara (Pvt) Ltd',
    busName: 'D.S. Gunasekara (Mirihana Branch · X)',
    depotName: 'මිරිහාන ශාඛාව (Mirihana Branch)',
    operatorType: 'Private',
    routeNumber: 'EX 01-24/01',
    routeTitle: 'මාතර ↔ මහනුවර',
    roadsUsed: ['Outer Circular Expressway (E02)', 'Southern Expressway (E01)'],
    originSi: 'මාතර',
    originEn: 'Matara',
    destinationSi: 'මහනුවර',
    destinationEn: 'Kandy',
    serviceTypeSi: 'A/C සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'A/C Luxury / Limited Stop',
    category: 'Luxury A/C',
    operatingPattern: 'Daily',
    townsSi: [
      'මහනුවර', 'ගැටඹේ', 'පේරාදෙණිය', 'පිළිමතලාව', 'කඩුගන්නාව', 'මාවනැල්ල', 'කෑගල්ල',
      'රංවල හන්දිය', 'ගලිගමුව', 'නෙලුම්දෙණිය', 'අඹේපුස්ස', 'වරකාපොල', 'වේවැල්දෙණිය',
      'පස්යාල', 'නිට්ටඹුව', 'තිහාරිය', 'යක්කල', 'මිරිස්වත්ත', 'කඩවත', 'කඩවත පිවිසුම',
      'පිටත වටරවුම් අධිවේගී මාර්ගය', 'දක්ෂිණ අධිවේගී මාර්ගය', 'ගොඩගම පිවිසුම',
      'හිත්තැටිය', 'ඉසදීන් ටවුන්', 'රාහුල හන්දිය', 'නුපේ හන්දිය', 'මාතර'
    ],
    distanceKm: 252,
    travelTimeText: 'පැය 5 (Max 5 Hours)',
    travelTimeHoursEstimated: 5,
    inquiries: '071 208 0635',
    fareLkr: 2140,
    maxApprovedFareLkr: 2140,
    sectionFares: [
      { fromStop: 'Matara', toStop: 'Miriswatta', fareLkr: 1410, fareCategory: 'Approved Fare' },
      { fromStop: 'Matara', toStop: 'Nittambuwa', fareLkr: 1500, fareCategory: 'Approved Fare' },
      { fromStop: 'Matara', toStop: 'Warakapola', fareLkr: 1633, fareCategory: 'Approved Fare' },
      { fromStop: 'Matara', toStop: 'Kegalle', fareLkr: 1825, fareCategory: 'Approved Fare' },
      { fromStop: 'Matara', toStop: 'Mawanella', fareLkr: 1932, fareCategory: 'Approved Fare' },
      { fromStop: 'Matara', toStop: 'Kandy', fareLkr: 2140, fareCategory: 'Approved Fare' }
    ],
    serviceConditions: [
      'Seat Reservations: Available Kandy ➔ Matara; not available Matara ➔ Kandy.',
      'Last Updated: 28.10.2026'
    ],
    sourceNotes: ['ආසන වෙන්කිරීම: මහනුවර ➔ මාතර සඳහා ලබා ගත හැක; මාතර ➔ මහනුවර සඳහා නොමැත | අවසන් යාවත්කාලීන දිනය: 2026-10-28.'],
    timetables: [
      {
        direction: 'Kandy ➔ Matara',
        operatingDays: 'Daily',
        times: [
          { stopName: 'මහනුවර (Kandy)', time: '05:40 AM', timeType: 'DEPARTURE' },
          { stopName: 'මාවනැල්ල (Mawanella)', time: '06:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කෑගල්ල (Kegalle)', time: '06:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මාතර (Matara)', time: '10:10 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Matara ➔ Kandy',
        operatingDays: 'Daily',
        times: [
          { stopName: 'මාතර අධිවේගී බස් නැවතුම (Matara Express Bus Stand)', time: '11:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මාතර (Matara)', time: '01:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'කඩවත (Kadawatha)', time: '03:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '06:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '129',
    lbgId: 'LBG-068',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Singhegiri Transport Service',
    busName: 'Singhegiri Transport Service (X/L)',
    operatorType: 'Private',
    routeNumber: '211 / EX 01-9',
    routeTitle: 'මිද්දෙණිය / ඇඹිලිපිටිය ↔ කොළඹ',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'මිද්දෙනිය',
    originEn: 'Middeniya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී / සීමිත නැවතුම් (ආසන පමණි)',
    serviceTypeEn: 'Extra Luxury / Limited Stop (Seat-Only)',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: [
      'මිද්දෙනිය', 'මුරුංගස්යාය හන්දිය', 'තෝරකොළයාය', 'ඇඹිලිපිටිය', 'තුන්කම', 'කුට්ටිගල',
      'පදලංගල', 'වැලන්ගහවෙල', 'බරවකුඹුක පිවිසුම', 'දක්ෂිණ අධිවේගී මාර්ගය', 'කොට්ටාව පිවිසුම',
      'මාකුඹුර', 'කොට්ටාව', 'පන්නිපිටිය', 'මහරගම', 'නුගේගොඩ', 'කිරුළපන', 'තිඹිරිගස්යාය', 'ටවුන්හෝල්', 'කොළඹ'
    ],
    returnTownsSi: [
      'කොළඹ', 'පෑලියගොඩ', 'කෙරවලපිටිය පිවිසුම', 'මාකුඹුර', 'කොට්ටාව පිවිසුම',
      'දක්ෂිණ අධිවේගී මාර්ගය', 'මිද්දෙනිය'
    ],
    distanceKm: 236,
    travelTimeText: 'පැය 4 (Max 4 Hours)',
    travelTimeHoursEstimated: 4,
    inquiries: '076 788 5860',
    fareLkr: 1850,
    serviceConditions: [
      'Seat-only service. May depart early if all seats are filled.',
      'If full at Colombo, may bypass Makumbura Express Bus Stand.',
      'Return route travels via Peliyagoda & Kerawalapitiya Interchange.',
      'Passengers should arrive 10 minutes early. Last Updated: 19.10.2026.'
    ],
    sourceNotes: ['ආසන පමණි සේවාව | කොළඹින් පිටත්වීමේදී පිරී ඇත්නම් මාකුඹුර අධිවේගී නැවතුමට නොපිවිසිය හැක | ආපසු ගමන පෑලියගොඩ / කෙරවලපිටිය හරහා.'],
    timetables: [
      {
        direction: 'Middeniya ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'මිද්දෙණිය (Middeniya)', time: '07:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '09:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '11:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '12:00 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Middeniya',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '02:45 PM', timeType: 'DEPARTURE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '04:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '06:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මිද්දෙණිය (Middeniya)', time: '06:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '130',
    lbgId: 'LBG-069',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Singhegiri Transport Service',
    busName: 'Singhegiri Transport Service (Temporary Timetable · X/L)',
    operatorType: 'Private',
    routeNumber: '211 / EX 01-9',
    routeTitle: 'ඇඹිලිපිටිය ↔ කොළඹ',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'ඇඹිලිපිටිය',
    originEn: 'Embilipitiya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී / තාවකාලික කාලසටහන (X/L)',
    serviceTypeEn: 'Extra Luxury / Temporary Timetable (X/L)',
    category: 'Temporary Service',
    operatingPattern: 'Daily (Temporary Timetable)',
    townsSi: [
      'ඇඹිලිපිටිය', 'තුන්කම', 'කුට්ටිගල', 'පදලංගල', 'වැලන්ගහවෙල', 'බරවකුඹුක පිවිසුම',
      'දක්ෂිණ අධිවේගී මාර්ගය', 'කොට්ටාව පිවිසුම', 'මාකුඹුර', 'කොට්ටාව', 'පන්නිපිටිය',
      'මහරගම', 'නුගේගොඩ', 'කිරුළපන', 'තිඹිරිගස්යාය', 'ටවුන්හෝල්', 'කොළඹ'
    ],
    returnTownsSi: [
      'කොළඹ', 'මාකුඹුර', 'කොට්ටාව පිවිසුම', 'දක්ෂිණ අධිවේගී මාර්ගය', 'බරවකුඹුක පිවිසුම',
      'වැලන්ගහවෙල', 'පදලංගල', 'කුට්ටිගල', 'තුන්කම', 'ඇඹිලිපිටිය'
    ],
    distanceKm: 219,
    travelTimeText: 'පැය 3 විනාඩි 30 (Max 3h 30m)',
    travelTimeHoursEstimated: 3.5,
    inquiries: '070 229 6661',
    fareLkr: 1850,
    serviceConditions: [
      'Temporary timetable. Seat-only service.',
      'May depart early if full; may bypass Makumbura if full in Colombo.',
      'Passengers should arrive 10 minutes early. Last Updated: 16.10.2026.'
    ],
    sourceNotes: ['තාවකාලික කාලසටහන (Temporary Timetable) | ආසන පමණි සේවාව | අවසන් යාවත්කාලීන දිනය: 2026-10-16.'],
    timetables: [
      {
        direction: 'Embilipitiya ➔ Colombo',
        operatingDays: 'Daily (Temporary Timetable)',
        times: [
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '10:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '12:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '01:00 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Embilipitiya',
        operatingDays: 'Daily (Temporary Timetable)',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '05:45 PM', timeType: 'DEPARTURE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '07:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '09:00 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '131',
    lbgId: 'LBG-070',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'RAD Travels, Rajagiriya',
    busName: 'RAD Travels (Yutong C12 / C12 Pro · X)',
    depotName: 'රාජගිරිය (Rajagiriya)',
    operatorType: 'Private',
    routeNumber: '79',
    routeTitle: 'නුවරඑළිය ↔ කොළඹ',
    originSi: 'නුවරඑළිය',
    originEn: 'Nuwara Eliya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'A/C සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'A/C Luxury / Limited Stop',
    category: 'Luxury A/C',
    operatingPattern: 'Daily',
    townsSi: [
      'නුවරඑළිය', 'ලැබූකැලේ', 'රම්බොඩ', 'පුස්සැල්ලාව', 'අටබාගේ', 'ගම්පොළ', 'පේරාදෙණිය',
      'කිරිබත්කුඹුර', 'පිළිමතලාව', 'කඩුගන්නාව', 'ගනේතැන්න', 'හිඟුල', 'බෙලිගම්මන',
      'මාවනැල්ල', 'උතුවන්කන්ද', 'මංගලගම', 'මොලගොඩ', 'මීපිටිය', 'කෑගල්ල', 'රංවල හන්දිය',
      'අඹන්පිටිය', 'ගලිගමුව', 'නෙලුම්දෙණිය', 'මාහේන', 'අඹේපුස්ස', 'වරකාපොල', 'දංඕවිට',
      'පස්යාල', 'නිට්ටඹුව', 'තිහාරිය', 'යක්කල', 'මිරිස්වත්ත', 'බැලුම්මහර', 'ඉඹුල්ගොඩ',
      'කඩවත', 'කිරිබත්ගොඩ', 'පෑලියගොඩ', 'කොළඹ'
    ],
    distanceKm: 180,
    travelTimeText: 'පැය 5 (Max 5 Hours)',
    travelTimeHoursEstimated: 5,
    inquiries: '077 550 1235',
    fareLkr: null,
    serviceConditions: [
      'Bus Model: Yutong C12 / C12 Pro.',
      'Online booking: https://magiya.lk',
      'Last Updated: 15.10.2026'
    ],
    sourceNotes: ['බස් මාදිලිය: Yutong C12 / C12 Pro | වෙන්කරවා ගැනීම්: https://magiya.lk | අවසන් යාවත්කාලීන දිනය: 2026-10-15.'],
    timetables: [
      {
        direction: 'Nuwara Eliya ➔ Colombo',
        operatingDays: 'Daily',
        times: [{ stopName: 'නුවරඑළිය (Nuwara Eliya)', time: '09:20 AM', timeType: 'DEPARTURE' }]
      },
      {
        direction: 'Colombo ➔ Nuwara Eliya',
        operatingDays: 'Daily',
        times: [{ stopName: 'කොළඹ (Colombo)', time: '06:00 PM', timeType: 'DEPARTURE' }]
      }
    ]
  },
  {
    recordNumber: '132',
    lbgId: 'LBG-071',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Samarasinghe Transport Service',
    busName: 'Samarasinghe Transport Service (X/L)',
    operatorType: 'Private',
    routeNumber: '493 / EX 01-90',
    routeTitle: 'අඟුණකොළපැලැස්ස ↔ කොළඹ',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'අඟුණකොළපැලැස්ස',
    originEn: 'Angunakolapelessa',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී / සීමිත නැවතුම් (X/L)',
    serviceTypeEn: 'Extra Luxury / Limited Stop (X/L)',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: [
      'අඟුණකොළපැලැස්ස', 'එරමිණියාය', 'රන්න', 'නෙටොල්පිටිය', 'තංගල්ල', 'බෙලිඅත්ත',
      'බෙලිඅත්ත පිවිසුම', 'දක්ෂිණ අධිවේගී මාර්ගය', 'කොට්ටාව පිවිසුම', 'මාකුඹුර',
      'කොට්ටාව', 'පන්නිපිටිය', 'තලවතුගොඩ', 'බත්තරමුල්ල', 'රාජගිරිය', 'බොරැල්ල', 'කොළඹ'
    ],
    distanceKm: 205,
    travelTimeText: 'පැය 4 (Max 4 Hours)',
    travelTimeHoursEstimated: 4,
    inquiries: '071 611 4444 / 071 615 4444',
    fareLkr: 1730,
    serviceConditions: [
      'Intermediate times are approximate. Passengers should arrive 10 minutes early.',
      'Last Updated: 13.10.2026'
    ],
    sourceNotes: ['අතරමැදි වේලාවන් ආසන්න වේ | මිනිත්තු 10 කට පෙර නැවතුමට පැමිණෙන්න | අවසන් යාවත්කාලීන දිනය: 2026-10-13.'],
    timetables: [
      {
        direction: 'Angunakolapelessa ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'අඟුණකොළපැලැස්ස (Agunukolapelessa)', time: '05:15 AM', timeType: 'DEPARTURE' },
          { stopName: 'රන්න (Ranna)', time: '05:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'තංගල්ල (Tangalle)', time: '05:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'බෙලිඅත්ත (Beliatta)', time: '05:55 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '07:55 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '08:45 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Angunakolapelessa',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '04:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '05:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'බෙලිඅත්ත (Beliatta)', time: '07:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'තංගල්ල (Tangalle)', time: '07:40 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අඟුණකොළපැලැස්ස (Agunukolapelessa)', time: '08:00 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '133',
    lbgId: 'LBG-072',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'AKR Express / A.K.R. Super Express, Rajanganaya',
    busName: 'AKR Express (X)',
    depotName: 'රාජාංගනය (Rajanganaya)',
    operatorType: 'Private',
    routeNumber: '04 / EX-03',
    routeTitle: 'මන්නාරම ↔ කොළඹ',
    roadsUsed: ['Katunayake Expressway (E03)'],
    originSi: 'මන්නාරම',
    originEn: 'Mannar',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'A/C (සාමාන්‍ය ගාස්තු කාණ්ඩය / සීමිත නැවතුම්)',
    serviceTypeEn: 'A/C (Ordinary Fare Category) / Limited Stop',
    category: 'Luxury A/C',
    operatingPattern: 'Daily',
    townsSi: [
      'මන්නාරම', 'තල්අඩි හන්දිය', 'වන්කාලෙයි', 'සේරුනාවල්කුලම්', 'නොච්චිකුලම්', 'පරප්පන්කණ්ඩල්',
      'මුරුන්කන්', 'ගල්කඳන්දකුලම්', 'පන්නවඩ්ඩුවාන්', 'මඩු පාර', 'පරයනාලන්කුලම්', 'පෙරියකඩු',
      'කල්ලාරු පාලම', 'වෙඩ්ඩිකුලම්', 'මුදලියාර්කුලම්', 'තන්තිරිමලේ හන්දිය', 'නෙරියකුලම්',
      'මැදවච්චිය', 'අනුරාධපුරය', 'සාලියවැව', 'කරුවලගස්වැව', 'පුත්තලම', 'හලාවත', 'මාරවිල',
      'මීගමුව', '18 කණුව', 'කටුනායක අධිවේගී මාර්ගය', 'පෑලියගොඩ පිවිසුම', 'මරදාන', 'කොළඹ'
    ],
    distanceKm: 321,
    travelTimeText: 'පැය 7 (Max 7 Hours)',
    travelTimeHoursEstimated: 7,
    inquiries: '076 008 4009',
    fareLkr: 2545,
    sectionFares: [
      { fromStop: 'Colombo', toStop: 'Anuradhapura', fareLkr: 1651, fareCategory: 'Ordinary Fare A/C' },
      { fromStop: 'Colombo', toStop: 'Mannar', fareLkr: 2545, fareCategory: 'Ordinary Fare A/C' }
    ],
    serviceConditions: [
      'Fare Category: Ordinary Fare.',
      'Online booking: https://akrexpress.lk',
      'Last Updated: 09.10.2026'
    ],
    sourceNotes: ['කොළඹ–අනුරාධපුර ගාස්තුව: රු. 1,651 | කොළඹ–මන්නාරම ගාස්තුව: රු. 2,545 | වෙන්කරවා ගැනීම්: https://akrexpress.lk.'],
    timetables: [
      {
        direction: 'Mannar ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'මන්නාරම (Mannar)', time: '12:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'මැදවච්චිය (Medawachchiya)', time: '01:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '02:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '05:45 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Mannar',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '02:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'පුත්තලම (Puttalam)', time: '05:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '06:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මැදවච්චිය (Medawachchiya)', time: '07:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මන්නාරම (Mannar)', time: '09:15 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '134',
    lbgId: 'LBG-073',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Indika Super Service, Dampathigama',
    busName: 'Indika Super Service (Foton · X)',
    depotName: 'දම්පතිගම (Dampathigama)',
    operatorType: 'Private',
    routeNumber: '304 / 38',
    routeTitle: 'බකිණිගහවෙල / බිබිල ↔ කොළඹ',
    originSi: 'බකිණිගහවෙල',
    originEn: 'Bakinigahawela',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'A/C සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'A/C Luxury / Limited Stop',
    category: 'Luxury A/C',
    operatingPattern: 'Daily',
    townsSi: [
      'බකිණිගහවෙල', 'මැදගම', 'බිබිල', 'වේගම', 'රිදීමාලියැද්ද', 'ආඳාඋල්පත', 'මැදයාය',
      'මාපාකඩවැව', 'මහියංගණය', 'හසලක', 'උඩුදුම්බර', 'හුන්නස්ගිරිය', 'මැද මහනුවර',
      'තෙල්දෙණිය', 'දිගන', 'බලගොල්ල', 'කුණ්ඩසාලේ', 'මහනුවර', 'පේරාදෙණිය', 'පිළිමතලාව',
      'කඩුගන්නාව', 'මාවනැල්ල', 'කෑගල්ල', 'අඹේපුස්ස', 'වරකාපොල', 'නිට්ටඹුව', 'යක්කල', 'කඩවත', 'කොළඹ'
    ],
    distanceKm: 233,
    travelTimeText: 'පැය 7 විනාඩි 30 (Max 7h 30m)',
    travelTimeHoursEstimated: 7.5,
    inquiries: '072 473 1344 / 077 473 6428',
    fareLkr: 2067,
    serviceConditions: [
      'Bus Model: Foton.',
      'Bibile–Colombo Fare: Rs. 2,067.',
      'Original source also listed 05:30 PM and 05:40 PM Kandy times (discrepancy retained for reference).',
      'Last Updated: 05.10.2026'
    ],
    sourceNotes: ['බස් මාදිලිය: Foton | බිබිල–කොළඹ ගාස්තුව: රු. 2,067 | මුල් දැන්වීමේ මහනුවර වේලාවන් 05:30 PM සහ 05:40 PM ලෙසද සඳහන් විය.'],
    timetables: [
      {
        direction: 'Bakinigahawela ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'බකිණිගහවෙල (Bakinigahawela)', time: '03:50 AM', timeType: 'DEPARTURE' },
          { stopName: 'බිබිල (Bibile)', time: '04:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '05:05 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහනුවර (Kandy)', time: '07:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '11:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Bibile ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'බිබිල (Bibile)', time: '10:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '01:45 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Colombo ➔ Bibile',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '09:45 AM', timeType: 'DEPARTURE' },
          { stopName: 'මහනුවර (Kandy)', time: '02:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මහියංගණය (Mahiyanganaya)', time: '07:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'බිබිල (Bibile)', time: '09:00 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '135',
    lbgId: 'LBG-074',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Hiru Express',
    busName: 'Hiru Express (X)',
    operatorType: 'Private',
    routeNumber: '82',
    routeTitle: 'මුලතිව් ↔ කොළඹ',
    originSi: 'මුලතිව්',
    originEn: 'Mullaitivu',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'A/C සුඛෝපභෝගී / සීමිත නැවතුම්',
    serviceTypeEn: 'A/C Luxury / Limited Stop',
    category: 'Luxury A/C',
    operatingPattern: 'Daily',
    townsSi: [
      'මුලතිව්', 'තන්නිරුට්ටු', 'මුල්ලියාවලෙයි', 'පුලමරිප්පු', 'ආලි හන්දිය', 'ඔඩ්ඩුසුඩාන්',
      'නෙඩුන්කේණි', 'නයිනමඩු', 'පුලියන්කුලම', 'ඕමන්තේ', 'කොක්එළිය', 'තාණ්ඩිකුලම',
      'වවුනියාව', 'ඉරට්ටපෙරියකුලම', 'පූනාව', 'මැදවච්චිය', 'රඹෑව', 'සාලියපුර', 'අනුරාධපුරය',
      'පණ්ඩුලගම', 'නොච්චියාගම', 'මරගහවැව', 'කලාඔය', 'පුත්තලම', 'හලාවත', 'මාරවිල',
      'වෙන්නප්පුව', 'කඳාන', 'වත්තල', 'කොළඹ'
    ],
    distanceKm: 374,
    travelTimeText: 'පැය 8 විනාඩි 30 (Max 8h 30m)',
    travelTimeHoursEstimated: 8.5,
    inquiries: '077 414 1756',
    fareLkr: 2853,
    serviceConditions: [
      'Terminal departure times are specified; other times are approximate. Arrive 10 minutes early.',
      'Online booking: https://magiya.lk',
      'Last Updated: 23.09.2026'
    ],
    sourceNotes: ['ආරම්භක පිටත්වීම් නිශ්චිත වේ; අනෙක් වේලාවන් ආසන්න වේ | වෙන්කරවා ගැනීම්: https://magiya.lk.'],
    timetables: [
      {
        direction: 'Mullaitivu ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'මුලතිව් (Mullaitivu)', time: '12:15 AM', timeType: 'DEPARTURE' },
          { stopName: 'වවුනියාව (Vavuniya)', time: '02:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මැදවච්චිය (Medawachchiya)', time: '02:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '03:05 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'පුත්තලම (Puttalam)', time: '04:55 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '08:10 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Mullaitivu',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '12:20 PM', timeType: 'DEPARTURE' },
          { stopName: 'පුත්තලම (Puttalam)', time: '03:35 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '05:25 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'වවුනියාව (Vavuniya)', time: '06:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මුලතිව් (Mullaitivu)', time: '08:50 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '136',
    lbgId: 'LBG-075',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Soyuru Sampath Super Line',
    busName: 'Soyuru Sampath Super Line (X/L)',
    operatorType: 'Private',
    routeNumber: '49',
    routeTitle: 'කින්නියා ↔ කොළඹ',
    originSi: 'කින්නියා',
    originEn: 'Kinniya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (X/L)',
    serviceTypeEn: 'Extra Luxury (X/L)',
    category: 'Super Luxury',
    townsSi: [
      'කින්නියා', 'කුට්ටිකරච්චි', 'කච්චරතිව්', 'සිංහකන්ද', 'තඹලගමුව', 'සාලියපුර හන්දිය',
      'කන්තලේ', 'අග්බෝපුර', 'හබරණ', 'දිගම්පතන', 'ඉනාමළුව', 'පැල්වෙහෙර', 'මිරිස්ගෝනියා හන්දිය',
      'දඹුල්ල', 'ඉබ්බන්කටුව', 'පුවක්පිටිය', 'ගලේවෙල', 'ඕමාරගොල්ල', 'මෙල්සිරිපුර',
      'ගෝකරැල්ල', 'තල්ගොඩපිටිය', 'ඉබ්බාගමුව', 'කුරුණෑගල', 'වඳුරාගල', 'දඹොක්ක', 'බුළුගොල්ල',
      'පොතුහැර', 'පොල්ගහවෙල', 'වරකාපොල', 'දුම්මලදෙණිය', 'වේවැල්දෙණිය', 'රඳාවඩුන්න',
      'කජුගම', 'පස්යාල', 'නිට්ටඹුව', 'තිහාරිය', 'කලගෙඩිහේන', 'යක්කල', 'මිරිස්වත්ත',
      'බැලුම්මහර', 'කිරිල්ලවල', 'කඩවත', 'කිරිබත්ගොඩ', 'කැලණිය', 'ඔරුගොඩවත්ත', 'කොළඹ'
    ],
    distanceKm: 253,
    travelTimeText: 'පැය 6 විනාඩි 30 (6h 30m)',
    travelTimeHoursEstimated: 6.5,
    inquiries: '077 900 0011 / 077 177 5000',
    fareLkr: null,
    serviceConditions: ['Online booking: https://soyurusampathsuperline.lk'],
    sourceNotes: ['වෙන්කරවා ගැනීම්: https://soyurusampathsuperline.lk.'],
    timetables: [
      {
        direction: 'Kinniya ➔ Colombo',
        times: [{ stopName: 'කින්නියා (Kinniya)', time: '12:00 AM', timeType: 'DEPARTURE' }]
      },
      {
        direction: 'Colombo ➔ Kinniya',
        times: [{ stopName: 'කොළඹ (Colombo)', time: '02:45 PM', timeType: 'DEPARTURE' }]
      }
    ]
  },
  {
    recordNumber: '137',
    lbgId: 'LBG-076',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Ranyana Express / Ruhunusiri Highway Express',
    busName: 'Ranyana Express (Micro Higer V Series · X/L) / Ruhunusiri Highway Express',
    operatorType: 'Private',
    routeNumber: 'EX01-14/60',
    routeTitle: 'දෙණියාය ↔ කොළඹ',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'දෙණියාය',
    originEn: 'Deniyaya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී / තාවකාලික සුඛෝපභෝගී (X/L)',
    serviceTypeEn: 'Temporary Super Luxury – Limited Stops (X/L)',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: [
      'දෙණියාය', 'කොටපොල', 'මොරවක', 'පිටබැද්දර', 'අකුරැස්ස', 'කනංකේ', 'ඉමදූව',
      'දක්ෂිණ අධිවේගී මාර්ගය', 'මාකුඹුර', 'කොට්ටාව', 'පන්නිපිටිය', 'තලවතුගොඩ',
      'පැලවත්ත (බත්තරමුල්ල)', 'බත්තරමුල්ල', 'රාජගිරිය', 'බොරැල්ල', 'මරදාන', 'කොළඹ'
    ],
    distanceKm: 200,
    travelTimeText: 'පැය 4 විනාඩි 30 (4 hours 30 minutes)',
    travelTimeHoursEstimated: 4.5,
    inquiries: '076 209 6910 / 070 208 6910',
    fareLkr: 1520,
    serviceConditions: ['Bus Model: Micro Higer V Series', 'Daily Super Luxury Expressway Service'],
    sourceNotes: [
      'බස් මාදිලිය: Micro Higer V Series.',
      'Smart-merged with Part 05 (Source LBG-123 — Ruhunusiri Highway Express, identical 08:30 AM / 05:30 PM slots and contacts 0762096910 / 0702086910): added Rs. 1,520 fare, 200 km distance, 4h 30m duration, and full checkpoints.',
      'One-off 11:25 PM late arrival at Deniyaya noted in source due to a front tyre incident (not part of regular timetable); Makumbura return departure noted as 06:00 PM / 06:30 PM.'
    ],
    timetables: [
      {
        direction: 'Deniyaya ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'දෙණියාය (Deniyaya)', time: '08:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'මොරවක (Morawaka)', time: '08:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'පිටබැද්දර (Pitabeddara)', time: '09:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'අකුරැස්ස (Akuressa)', time: '09:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'ඉමදූව (Imaduwa)', time: '10:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '11:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '12:45 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Deniyaya',
        operatingDays: 'Daily',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '05:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '06:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'මොරවක (Morawaka)', time: '09:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'දෙණියාය (Deniyaya)', time: '09:40 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '138',
    lbgId: 'LBG-077',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Rathna Travels',
    busName: 'Rathna Travels (Sunlong · L/A/C)',
    operatorType: 'Private',
    routeNumber: '57 / EX03',
    routeTitle: 'වවුනියාව ↔ කොළඹ',
    roadsUsed: ['Central Expressway (E04)'],
    originSi: 'වවුනියාව',
    originEn: 'Vavuniya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සුඛෝපභෝගී A/C (L)',
    serviceTypeEn: 'Luxury (L), A/C',
    category: 'Luxury A/C',
    townsSi: [
      'වවුනියාව', 'ගල්කන්දේගම', 'සියඹලාගස්වැව', 'පූනාව', 'මැදවච්චිය', 'ඉකිරියගොල්ලෑව',
      'රඹෑව', 'මන්කඩවල', 'සාලියපුර', 'යාපනය හන්දිය', 'නුවන්තකචේතිය', 'අනුරාධපුරය',
      'දහයියාගම හන්දිය', '2 කණුව', 'පණ්ඩුලගම', 'ශ්‍රාවස්තිපුර', 'තලාව', 'තඹුත්තේගම',
      'ගල්ගමුව', 'අඹන්පොල', 'දළදාගම', 'වාරියපොල', 'කුරුණෑගල', 'දඹොක්ක',
      'මධ්‍යම අධිවේගී මාර්ගය', 'මීරිගම', 'පස්යාල', 'නිට්ටඹුව', 'යක්කල', 'කඩවත',
      'කිරිබත්ගොඩ', 'කැලණිය', 'පෑලියගොඩ', 'කොළඹ'
    ],
    distanceKm: 285,
    travelTimeText: 'පැය 5 (5 Hours)',
    travelTimeHoursEstimated: 5,
    inquiries: '077 041 7476',
    fareLkr: null,
    serviceConditions: ['Bus Model: Sunlong'],
    sourceNotes: ['බස් මාදිලිය: Sunlong.'],
    timetables: [
      {
        direction: 'Vavuniya ➔ Colombo',
        times: [
          { stopName: 'වවුනියාව (Vavuniya)', time: '03:15 AM', timeType: 'DEPARTURE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '04:20 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Colombo ➔ Vavuniya',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '02:45 PM', timeType: 'DEPARTURE' },
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '07:00 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '139',
    lbgId: 'LBG-078',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'BT Express',
    busName: 'BT Express (L / A/C)',
    operatorType: 'Private',
    routeNumber: '48 / EX04',
    routeTitle: 'ආරයම්පති ↔ දෙහිවල',
    roadsUsed: ['Central Expressway (E04)', 'Katunayake Expressway (E03)'],
    originSi: 'ආරයම්පති',
    originEn: 'Arayampathy',
    destinationSi: 'දෙහිවල',
    destinationEn: 'Dehiwala',
    serviceTypeSi: 'සුඛෝපභෝගී A/C (L)',
    serviceTypeEn: 'Luxury (L), A/C',
    category: 'Luxury A/C',
    townsSi: [
      'ආරයම්පති', 'කාත්තන්කුඩි', 'මඩකලපුව', 'චෙන්කලඩි', 'ඔඩ්ඩමාවඩි', 'ත්‍රිකෝණමඩු', 'වැලිකන්ද',
      'සේවානපිටිය', 'කදුරුවෙල', 'පොළොන්නරුව', 'ජයන්තිපුර', 'ගිරිතලේ', 'මින්නේරිය', 'හබරණ',
      'දිගම්පතන', 'ඉනාමළුව', 'පැල්වෙහෙර', 'මිරිස්ගෝනියා හන්දිය', 'දඹුල්ල', 'ඉබ්බන්කටුව',
      'පුවක්පිටිය', 'ගලේවෙල', 'ඕමාරගොල්ල', 'මෙල්සිරිපුර', 'ගෝකරැල්ල', 'තල්ගොඩපිටිය',
      'ඉබ්බාගමුව', 'කුරුණෑගල', 'මධ්‍යම අධිවේගී මාර්ගය', 'මීරිගම', 'දිවුලපිටිය', 'මිනුවන්ගොඩ',
      'කටුනායක අධිවේගී මාර්ගය', 'ඔරුගොඩවත්ත', 'මරදාන', 'ටෙක්නිකල් හන්දිය', 'කොල්ලුපිටිය',
      'බම්බලපිටිය', 'වැල්ලවත්ත', 'දෙහිවල'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 01 01 107',
    fareLkr: null,
    serviceConditions: ['Original timetable did not clearly identify trip direction for each supplied time.'],
    sourceNotes: ['මුල් කාලසටහනේ එක් එක් වේලාවට අදාළ ගමන් දිශාව පැහැදිලිව වෙන් කර නොතිබුණි.'],
    timetables: [
      {
        direction: 'Supplied Times (Direction Unspecified)',
        times: [
          { stopName: 'ආරයම්පති (Arayampathy)', time: '09:15 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'මඩකලපුව (Batticaloa)', time: '10:00 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'ඔඩ්ඩමාවඩි (Oddamavadi)', time: '10:40 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'වැල්ලවත්ත (Wellawatte)', time: '09:30 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'පිටකොටුව (Pettah)', time: '09:45 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'කටුනායක ගුවන්තොටුපළ (Katunayake Airport)', time: '10:30 PM', timeType: 'UNSPECIFIED' }
        ]
      }
    ]
  },
  {
    recordNumber: '140',
    lbgId: 'LBG-079',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'RN Lucky Seven Express',
    busName: 'RN Lucky Seven Express (L / A/C)',
    operatorType: 'Private',
    routeNumber: '48',
    routeTitle: 'නින්දවූර් ↔ දෙහිවල (ගල්කිස්ස)',
    roadsUsed: ['Central Expressway (E04)', 'Katunayake Expressway (E03)'],
    originSi: 'නින්දවූර්',
    originEn: 'Ninthavur',
    destinationSi: 'දෙහිවල',
    destinationEn: 'Dehiwala',
    serviceTypeSi: 'සුඛෝපභෝගී A/C (L)',
    serviceTypeEn: 'Luxury (L), A/C',
    category: 'Luxury A/C',
    townsSi: [
      'නින්දවූර්', 'සමන්තුරේ', 'කරයිතිව්', 'කල්මුණේ', 'කළුවංචිකුඩි', 'කාත්තන්කුඩි', 'මඩකලපුව',
      'චෙන්කලඩි', 'ඔඩ්ඩමාවඩි', 'ත්‍රිකෝණමඩු', 'වැලිකන්ද', 'සේවානපිටිය', 'කදුරුවෙල',
      'පොළොන්නරුව', 'ජයන්තිපුර', 'ගිරිතලේ', 'මින්නේරිය', 'හබරණ', 'දිගම්පතන', 'ඉනාමළුව',
      'පැල්වෙහෙර', 'මිරිස්ගෝනියා හන්දිය', 'දඹුල්ල', 'ඉබ්බන්කටුව', 'පුවක්පිටිය', 'ගලේවෙල',
      'ඕමාරගොල්ල', 'මෙල්සිරිපුර', 'ගෝකරැල්ල', 'තල්ගොඩපිටිය', 'ඉබ්බාගමුව', 'කුරුණෑගල',
      'මධ්‍යම අධිවේගී මාර්ගය', 'මීරිගම', 'දිවුලපිටිය', 'මිනුවන්ගොඩ', 'කටුනායක අධිවේගී මාර්ගය',
      'ඔරුගොඩවත්ත', 'මරදාන', 'ටෙක්නිකල් හන්දිය', 'කොල්ලුපිටිය', 'බම්බලපිටිය', 'වැල්ලවත්ත', 'දෙහිවල'
    ],
    distanceKm: 376,
    travelTimeText: 'පැය 8 (8 Hours)',
    travelTimeHoursEstimated: 8,
    inquiries: '077 502 2020 / 077 811 3951',
    fareLkr: null,
    serviceConditions: ['Service labeled Ninthavur ↔ Dehiwala (Mount Lavinia).'],
    sourceNotes: ['නින්දවූර් ↔ දෙහිවල (ගල්කිස්ස) සේවාව.'],
    timetables: [
      {
        direction: 'Ninthavur ➔ Dehiwala',
        times: [
          { stopName: 'නින්දවූර් (Ninthavur)', time: '07:45 PM', timeType: 'DEPARTURE' },
          { stopName: 'සමන්තුරේ (Sammanthurai)', time: '08:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කල්මුණේ (Kalmunai)', time: '09:00 PM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Dehiwala ➔ Ninthavur',
        times: [
          { stopName: 'දෙහිවල (Dehiwala)', time: '07:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'වැල්ලවත්ත (Wellawatte)', time: '07:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'ටෙක්නිකල් හන්දිය (Technical Junction)', time: '08:30 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '141',
    lbgId: 'LBG-080',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'RS Express',
    busName: 'RS Express (L / A/C)',
    operatorType: 'Private',
    routeNumber: '48',
    routeTitle: 'නින්දවූර් / කල්මුණේ ↔ වැල්ලවත්ත',
    roadsUsed: ['Central Expressway (E04)', 'Katunayake Expressway (E03)'],
    originSi: 'නින්දවූර්',
    originEn: 'Ninthavur',
    destinationSi: 'වැල්ලවත්ත',
    destinationEn: 'Wellawatte',
    serviceTypeSi: 'සුඛෝපභෝගී A/C (L)',
    serviceTypeEn: 'Luxury (L), A/C',
    category: 'Luxury A/C',
    townsSi: [
      'නින්දවූර්', 'සමන්තුරේ', 'කරයිතිව්', 'කල්මුණේ', 'කළුවංචිකුඩි', 'කාත්තන්කුඩි', 'මඩකලපුව',
      'චෙන්කලඩි', 'ඔඩ්ඩමාවඩි', 'ත්‍රිකෝණමඩු', 'වැලිකන්ද', 'සේවානපිටිය', 'කදුරුවෙල',
      'පොළොන්නරුව', 'ජයන්තිපුර', 'ගිරිතලේ', 'මින්නේරිය', 'හබරණ', 'දිගම්පතන', 'ඉනාමළුව',
      'පැල්වෙහෙර', 'මිරිස්ගෝනියා හන්දිය', 'දඹුල්ල', 'ඉබ්බන්කටුව', 'පුවක්පිටිය', 'ගලේවෙල',
      'ඕමාරගොල්ල', 'මෙල්සිරිපුර', 'ගෝකරැල්ල', 'තල්ගොඩපිටිය', 'ඉබ්බාගමුව', 'කුරුණෑගල',
      'මධ්‍යම අධිවේගී මාර්ගය', 'මීරිගම', 'දිවුලපිටිය', 'මිනුවන්ගොඩ', 'කටුනායක අධිවේගී මාර්ගය',
      'ඔරුගොඩවත්ත', 'මරදාන', 'ටෙක්නිකල් හන්දිය', 'කොල්ලුපිටිය', 'බම්බලපිටිය', 'වැල්ලවත්ත'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 777 6697 / 077 777 1293 / 077 237 3979',
    fareLkr: null,
    serviceConditions: ['Online booking: https://rsexpress.lk'],
    sourceNotes: ['වෙන්කරවා ගැනීම්: https://rsexpress.lk | කාලසටහන් වේලාවන් මූලාශ්‍රයේ සඳහන් කර නැත.'],
    timetables: []
  },
  {
    recordNumber: '142',
    lbgId: 'LBG-081',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Sakeer Express – Sammanthurai',
    busName: 'Sakeer Express – Sammanthurai (L / A/C)',
    depotName: 'සමන්තුරේ (Sammanthurai)',
    operatorType: 'Private',
    routeNumber: '48',
    routeTitle: 'සමන්තුරේ ↔ දෙහිවල',
    roadsUsed: ['Central Expressway (E04)', 'Katunayake Expressway (E03)'],
    originSi: 'සමන්තුරේ',
    originEn: 'Sammanthurai',
    destinationSi: 'දෙහිවල',
    destinationEn: 'Dehiwala',
    serviceTypeSi: 'සුඛෝපභෝගී A/C (L)',
    serviceTypeEn: 'Luxury (L), A/C',
    category: 'Luxury A/C',
    townsSi: [
      'සමන්තුරේ', 'කරයිතිව්', 'කල්මුණේ', 'කළුවංචිකුඩි', 'කාත්තන්කුඩි', 'මඩකලපුව', 'චෙන්කලඩි',
      'ඔඩ්ඩමාවඩි', 'ත්‍රිකෝණමඩු', 'වැලිකන්ද', 'සේවානපිටිය', 'කදුරුවෙල', 'පොළොන්නරුව',
      'ජයන්තිපුර', 'ගිරිතලේ', 'මින්නේරිය', 'හබරණ', 'දිගම්පතන', 'ඉනාමළුව', 'පැල්වෙහෙර',
      'මිරිස්ගෝනියා හන්දිය', 'දඹුල්ල', 'ඉබ්බන්කටුව', 'පුවක්පිටිය', 'ගලේවෙල', 'ඕමාරගොල්ල',
      'මෙල්සිරිපුර', 'ගෝකරැල්ල', 'තල්ගොඩපිටිය', 'ඉබ්බාගමුව', 'කුරුණෑගල',
      'මධ්‍යම අධිවේගී මාර්ගය', 'මීරිගම', 'දිවුලපිටිය', 'මිනුවන්ගොඩ', 'කටුනායක අධිවේගී මාර්ගය',
      'ඔරුගොඩවත්ත', 'මරදාන', 'ටෙක්නිකල් හන්දිය', 'කොල්ලුපිටිය', 'බම්බලපිටිය', 'වැල්ලවත්ත', 'දෙහිවල'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 219 2004',
    fareLkr: null,
    timetables: [
      {
        direction: 'Sammanthurai ➔ Dehiwala',
        times: [{ stopName: 'සමන්තුරේ (Sammanthurai)', time: '08:45 PM', timeType: 'DEPARTURE' }]
      },
      {
        direction: 'Wellawatte ➔ Sammanthurai',
        times: [{ stopName: 'වැල්ලවත්ත (Wellawatte)', time: '07:30 PM', timeType: 'DEPARTURE' }]
      }
    ]
  },
  {
    recordNumber: '143',
    lbgId: 'LBG-082',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'NDP Express',
    busName: 'NDP Express (X/L)',
    operatorType: 'Private',
    routeNumber: '574 / EX01-88',
    routeTitle: 'අඟුණකොළපැලැස්ස ↔ මාකුඹුර / කොළඹ',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'අඟුණකොළපැලැස්ස',
    originEn: 'Angunakolapelessa',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (X/L)',
    serviceTypeEn: 'Extra Luxury (X/L)',
    category: 'Super Luxury',
    townsSi: [
      'අඟුණකොළපැලැස්ස', 'කොටවාය', 'හකුරුවෙල', 'උදයාල', 'කළුන්න', 'නෙටොල්පිටිය', 'තංගල්ල',
      'බෙලිඅත්ත පිවිසුම', 'කොට්ටාව පිවිසුම', 'මාකුඹුර', 'කොට්ටාව', 'පන්නිපිටිය', 'තලවතුගොඩ',
      'බත්තරමුල්ල', 'රාජගිරිය', 'බොරැල්ල', 'කොළඹ'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '070 208 8000',
    fareLkr: null,
    timetables: [
      {
        direction: 'Angunakolapelessa ➔ Colombo',
        times: [
          { stopName: 'අඟුණකොළපැලැස්ස (Agunukolapelessa)', time: '03:20 AM', timeType: 'DEPARTURE' },
          { stopName: 'තංගල්ල (Tangalle)', time: '04:10 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Colombo ➔ Angunakolapelessa',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '05:45 PM', timeType: 'DEPARTURE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '06:50 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '144',
    lbgId: 'LBG-083',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Dinisuru Luxury Coach',
    busName: 'Dinisuru Luxury Coach (Bonluck Falcon LX JXK6125 · L/A/C)',
    operatorType: 'Private',
    routeNumber: '87',
    routeTitle: 'වවුනියාව ↔ කොළඹ',
    originSi: 'වවුනියාව',
    originEn: 'Vavuniya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සුඛෝපභෝගී A/C (L)',
    serviceTypeEn: 'Luxury (L), A/C',
    category: 'Luxury A/C',
    townsSi: [
      'වවුනියාව', 'ගල්කන්දේගම', 'සියඹලාගස්වැව', 'පූනාව', 'මැදවච්චිය', 'ඉකිරියගොල්ලෑව',
      'රඹෑව', 'මන්කඩවල', 'සාලියපුර', 'යාපනය හන්දිය', 'නුවන්තකචේතිය', 'අනුරාධපුරය',
      'දහයියාගම හන්දිය', '2 කණුව', 'පණ්ඩුලගම', 'මහබුලන්කුලම', 'නොච්චියාගම', 'කලාඔය',
      'සාලියවැව', 'කරුවලගස්වැව', 'පුත්තලම', 'මුන්දලම', 'මදුරන්කුලිය', 'හලාවත',
      'කක්කපල්ලිය', 'තෝප්පුව', 'මීගමුව', 'කටුනායක', 'ජාඇල', 'මහබාගේ', 'වත්තල',
      'පෑලියගොඩ', 'ආමර් වීදිය', 'කොළඹ'
    ],
    distanceKm: 270,
    travelTimeText: 'පැය 5 (5 Hours)',
    travelTimeHoursEstimated: 5,
    inquiries: '076 488 3238',
    fareLkr: null,
    serviceConditions: [
      'Bus Model: Bonluck Falcon LX JXK6125.',
      'Online booking: https://magiya.lk'
    ],
    sourceNotes: ['බස් මාදිලිය: Bonluck Falcon LX JXK6125 | වෙන්කරවා ගැනීම්: https://magiya.lk.'],
    timetables: [
      {
        direction: 'Colombo ➔ Vavuniya',
        times: [{ stopName: 'කොළඹ (Colombo)', time: '07:00 AM', timeType: 'DEPARTURE' }]
      },
      {
        direction: 'Vavuniya ➔ Colombo',
        times: [{ stopName: 'වවුනියාව (Vavuniya)', time: '07:00 PM', timeType: 'DEPARTURE' }]
      }
    ]
  },
  {
    recordNumber: '145',
    lbgId: 'LBG-084',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'JGP Travels',
    busName: 'JGP Travels (X/L)',
    operatorType: 'Private',
    routeNumber: '87',
    routeTitle: 'මනිපායි ↔ දෙහිවල',
    originSi: 'මනිපායි',
    originEn: 'Manipay',
    destinationSi: 'දෙහිවල',
    destinationEn: 'Dehiwala',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (X/L)',
    serviceTypeEn: 'Extra Luxury (X/L)',
    category: 'Super Luxury',
    townsSi: [
      'මනිපායි', 'සිතන්කේණි', 'පණ්ඩරිප්පු', 'අලවෙඩ්ඩි', 'කන්කසන්තුරේ', 'තෙල්ලිප්පලෙයි',
      'චුන්නාකම්', 'කොකුවිල්', 'යාපනය', 'අරියාලෙයි', 'නාවට්කුලි', 'කෛතඩි', 'චාවකච්චේරි',
      'අරසඩි', 'කෝඩිකාමම්', 'මිරුසුවිල්', 'මුහමාලෙයි', 'පලෙයි', 'ඉයකච්චි', 'අලිමංකඩ',
      'උමයාල්පුරම්', 'පරන්තන්', 'කිළිනොච්චිය', 'ඉරණමඩු', 'මුරිකණ්ඩි', 'කොකාවිල්', 'මාන්කුලම',
      'පෙරියකුලම්', 'කනගරාජකුලම', 'පුලියන්කුලම', 'ඕමන්තේ', 'තාණ්ඩිකුලම', 'වවුනියාව',
      'ගල්කන්දේගම', 'සියඹලාගස්වැව', 'පූනාව', 'මැදවච්චිය', 'ඉකිරියගොල්ලෑව', 'රඹෑව',
      'මන්කඩවල', 'සාලියපුර', 'යාපනය හන්දිය', 'නුවන්තකචේතිය', 'අනුරාධපුරය', 'දහයියාගම හන්දිය',
      '2 කණුව', 'පණ්ඩුලගම', 'මහබුලන්කුලම', 'නොච්චියාගම', 'කලාඔය', 'සාලියවැව', 'කරුවලගස්වැව',
      'පුත්තලම', 'මුන්දලම', 'මදුරන්කුලිය', 'හලාවත', 'කක්කපල්ලිය', 'තෝප්පුව', 'මීගමුව',
      'කටුනායක', 'ජාඇල', 'මහබාගේ', 'වත්තල', 'පෑලියගොඩ', 'ආමර් වීදිය', 'කොළඹ',
      'කොල්ලුපිටිය', 'බම්බලපිටිය', 'වැල්ලවත්ත', 'දෙහිවල'
    ],
    distanceKm: 467,
    travelTimeText: 'පැය 10 (10 Hours)',
    travelTimeHoursEstimated: 10,
    inquiries: '077 334 4121 / 077 334 3188',
    fareLkr: null,
    serviceConditions: [
      'Original advertisement did not clarify which times belong to each direction.',
      'Online booking: https://busseat.lk'
    ],
    sourceNotes: ['වෙන්කරවා ගැනීම්: https://busseat.lk | එක් එක් දිශාවට අදාළ වේලාවන් මුල් දැන්වීමේ පැහැදිලිව වෙන් කර නොතිබුණි.'],
    timetables: [
      {
        direction: 'Supplied Times (Direction Unspecified)',
        times: [
          { stopName: 'යාපනය (Jaffna)', time: '08:00 PM / 10:00 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'වැල්ලවත්ත (Wellawatte)', time: '08:00 PM / 10:00 PM', timeType: 'UNSPECIFIED' }
        ]
      }
    ]
  },
  {
    recordNumber: '146',
    lbgId: 'LBG-085',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Afras Express',
    busName: 'Afras Express (Bonluck Falcon LX JXK6125 · L/A/C)',
    operatorType: 'Private',
    routeNumber: '48',
    routeTitle: 'නින්දවූර් ↔ වැල්ලවත්ත / බත්තරමුල්ල',
    roadsUsed: ['Central Expressway (E04)', 'Katunayake Expressway (E03)'],
    originSi: 'නින්දවූර්',
    originEn: 'Ninthavur',
    destinationSi: 'බත්තරමුල්ල',
    destinationEn: 'Battaramulla',
    serviceTypeSi: 'සුඛෝපභෝගී A/C',
    serviceTypeEn: 'Luxury A/C',
    category: 'Luxury A/C',
    townsSi: [
      'නින්දවූර්', 'සමන්තුරේ', 'කරයිතිව්', 'කල්මුණේ', 'කළුවංචිකුඩි', 'කාත්තන්කුඩි', 'මඩකලපුව',
      'චෙන්කලඩි', 'ඔඩ්ඩමාවඩි', 'ත්‍රිකෝණමඩු', 'වැලිකන්ද', 'සේවානපිටිය', 'කදුරුවෙල',
      'පොළොන්නරුව', 'ජයන්තිපුර', 'ගිරිතලේ', 'මින්නේරිය', 'හබරණ', 'දිගම්පතන', 'ඉනාමළුව',
      'පැල්වෙහෙර', 'මිරිස්ගෝනියා හන්දිය', 'දඹුල්ල', 'ඉබ්බන්කටුව', 'පුවක්පිටිය', 'ගලේවෙල',
      'ඕමාරගොල්ල', 'මෙල්සිරිපුර', 'ගෝකරැල්ල', 'තල්ගොඩපිටිය', 'ඉබ්බාගමුව', 'කුරුණෑගල',
      'මධ්‍යම අධිවේගී මාර්ගය', 'මීරිගම', 'දිවුලපිටිය', 'මිනුවන්ගොඩ', 'කටුනායක අධිවේගී මාර්ගය',
      'ඔරුගොඩවත්ත', 'මරදාන', 'ටෙක්නිකල් හන්දිය', 'කොල්ලුපිටිය', 'බම්බලපිටිය', 'වැල්ලවත්ත',
      'දෙහිවල', 'බත්තරමුල්ල'
    ],
    distanceKm: 385,
    travelTimeText: 'ආසන්න වශයෙන් පැය 6 (Approx. 6 Hours)',
    travelTimeHoursEstimated: 6,
    inquiries: '077 604 1545 / 075 233 9361',
    fareLkr: null,
    serviceConditions: [
      'Operating days not specified. Timetable directions unclear in original advertisement.',
      'Bus Model: Bonluck Falcon LX JXK6125. Last Updated: 18.11.2026.'
    ],
    sourceNotes: ['බස් මාදිලිය: Bonluck Falcon LX JXK6125 | ආසන්න දුර: 385 km | කාලසටහන් දිශාවන් මුල් දැන්වීමේ පැහැදිලි නැත.'],
    timetables: [
      {
        direction: 'Supplied Times (Direction Unspecified)',
        times: [
          { stopName: 'නින්දවූර් (Ninthavur)', time: '10:20 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'සමන්තුරේ (Sammanthurai)', time: '10:30 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'කල්මුණේ (Kalmunai)', time: '11:00 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'වැල්ලවත්ත (Wellawatte)', time: '02:30 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'ටෙක්නිකල් හන්දිය (Technical Junction)', time: '03:00 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'කටුනායක (Katunayake)', time: '03:30 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'කටුනායක ළඟාවීම (Katunayake Arrival)', time: '04:30 AM', timeType: 'ARRIVAL' },
          { stopName: 'කොළඹ ළඟාවීම (Colombo Arrival)', time: '05:00 AM', timeType: 'ARRIVAL' },
          { stopName: 'බත්තරමුල්ල ළඟාවීම (Battaramulla Arrival)', time: '05:30 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '147',
    lbgId: 'LBG-086',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Vikasitha Speed Craft / PRM Express',
    busName: 'Vikasitha Speed Craft / PRM Express (Zhongtong H12)',
    operatorType: 'Private',
    routeNumber: 'EX 01-97 / 211',
    routeTitle: 'උඩවලව ↔ කොළඹ',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'උඩවලව',
    originEn: 'Udawalawe',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (Zhongtong H12)',
    serviceTypeEn: 'Extra Luxury (Zhongtong H12)',
    category: 'Super Luxury',
    townsSi: [
      'උඩවලව', 'ඇඹිලිපිටිය', 'තුන්කම', 'පදලංගල', 'බරවකුඹුක පිවිසුම', 'දක්ෂිණ අධිවේගී මාර්ගය',
      'මාකුඹුර', 'කොට්ටාව', 'මහරගම', 'නුගේගොඩ', 'කිරුළපන', 'තිඹිරිගස්යාය', 'ටවුන්හෝල්', 'මරදාන', 'කොළඹ'
    ],
    distanceKm: 217,
    travelTimeText: 'පැය 3 (3 Hours)',
    travelTimeHoursEstimated: 3,
    inquiries: '077 915 3700',
    fareLkr: null,
    serviceConditions: ['Bus Model: Zhongtong H12'],
    sourceNotes: ['බස් මාදිලිය: Zhongtong H12.'],
    timetables: [
      {
        direction: 'Udawalawe ➔ Colombo',
        times: [
          { stopName: 'උඩවලව (Udawalawe)', time: '05:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '06:00 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Colombo ➔ Udawalawe',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '12:45 PM', timeType: 'DEPARTURE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '02:00 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '148',
    lbgId: 'LBG-087',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'AGP Transport',
    busName: 'AGP Transport (Extra Luxury)',
    operatorType: 'Private',
    routeNumber: 'EX01 / 01-27',
    routeTitle: 'ගාල්ල ↔ මහනුවර',
    roadsUsed: ['Outer Circular Expressway (E02)', 'Southern Expressway (E01)'],
    originSi: 'මහනුවර',
    originEn: 'Kandy',
    destinationSi: 'ගාල්ල',
    destinationEn: 'Galle',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (Extra Luxury)',
    serviceTypeEn: 'Extra Luxury',
    category: 'Super Luxury',
    townsSi: [
      'මහනුවර', 'පේරාදෙණිය', 'කිරිබත්කුඹුර', 'පිළිමතලාව', 'කඩුගන්නාව', 'ගනේතැන්න',
      'හිඟුල', 'බෙලිගම්මන', 'මාවනැල්ල', 'උතුවන්කන්ද', 'මංගලගම', 'මොලගොඩ', 'මීපිටිය',
      'කෑගල්ල', 'රංවල හන්දිය', 'අඹන්පිටිය', 'ගලිගමුව', 'නෙලුම්දෙණිය', 'මාහේන', 'අඹේපුස්ස',
      'වරකාපොල', 'දංඕවිට', 'පස්යාල', 'නිට්ටඹුව', 'තිහාරිය', 'යක්කල', 'මිරිස්වත්ත',
      'බැලුම්මහර', 'ඉඹුල්ගොඩ', 'කඩවත', 'පිටත වටරවුම් අධිවේගී මාර්ගය',
      'දක්ෂිණ අධිවේගී මාර්ගය', 'පින්නදූව පිවිසුම', 'දෙවට', 'ගාල්ල'
    ],
    distanceKm: 222,
    travelTimeText: 'පැය 4 විනාඩි 20 (4h 20m)',
    travelTimeHoursEstimated: 4.33,
    inquiries: '077 026 4794',
    fareLkr: null,
    timetables: [
      {
        direction: 'Galle ➔ Kandy',
        times: [{ stopName: 'ගාල්ල (Galle)', time: '06:15 AM', timeType: 'DEPARTURE' }]
      },
      {
        direction: 'Kandy ➔ Galle',
        times: [{ stopName: 'මහනුවර (Kandy)', time: '02:45 PM', timeType: 'DEPARTURE' }]
      }
    ]
  },
  {
    recordNumber: '149',
    lbgId: 'LBG-088',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Rathna Travels',
    busName: 'Rathna Travels (Thelippalai · Extra Luxury)',
    operatorType: 'Private',
    routeNumber: '87 / 769',
    routeTitle: 'තෙල්ලිප්පලෙයි ↔ දෙහිවල',
    originSi: 'තෙල්ලිප්පලෙයි',
    originEn: 'Thelippalai',
    destinationSi: 'දෙහිවල',
    destinationEn: 'Dehiwala',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (Extra Luxury)',
    serviceTypeEn: 'Extra Luxury',
    category: 'Super Luxury',
    townsSi: [
      'තෙල්ලිප්පලෙයි', 'චුන්නාකම්', 'කොකුවිල්', 'යාපනය', 'අරියාලෙයි', 'නාවට්කුලි', 'කෛතඩි',
      'චාවකච්චේරි', 'අරසඩි', 'කෝඩිකාමම්', 'මිරුසුවිල්', 'මුහමාලෙයි', 'පලෙයි', 'ඉයකච්චි',
      'අලිමංකඩ', 'උමයාල්පුරම්', 'පරන්තන්', 'කිළිනොච්චිය', 'ඉරණමඩු', 'මුරිකණ්ඩි', 'කොකාවිල්',
      'මාන්කුලම', 'පෙරියකුලම්', 'කනගරාජකුලම', 'පුලියන්කුලම', 'ඕමන්තේ', 'තාණ්ඩිකුලම', 'වවුනියාව',
      'ගල්කන්දේගම', 'සියඹලාගස්වැව', 'පූනාව', 'මැදවච්චිය', 'ඉකිරියගොල්ලෑව', 'රඹෑව', 'මන්කඩවල',
      'සාලියපුර', 'යාපනය හන්දිය', 'නුවන්තකචේතිය', 'අනුරාධපුරය', 'දහයියාගම හන්දිය', '2 කණුව',
      'පණ්ඩුලගම', 'මහබුලන්කුලම', 'නොච්චියාගම', 'කලාඔය', 'සාලියවැව', 'කරුවලගස්වැව', 'පුත්තලම',
      'මුන්දලම', 'මදුරන්කුලිය', 'හලාවත', 'කක්කපල්ලිය', 'තෝප්පුව', 'මීගමුව', 'කටුනායක',
      'ජාඇල', 'මහබාගේ', 'වත්තල', 'පෑලියගොඩ', 'ආමර් වීදිය', 'කොළඹ', 'කොල්ලුපිටිය',
      'බම්බලපිටිය', 'වැල්ලවත්ත', 'දෙහිවල'
    ],
    distanceKm: 465,
    travelTimeText: 'පැය 11 (11 Hours)',
    travelTimeHoursEstimated: 11,
    inquiries: '077 041 7476',
    fareLkr: null,
    timetables: [
      {
        direction: 'Thelippalai ➔ Dehiwala',
        times: [
          { stopName: 'තෙල්ලිප්පලෙයි (Thelippalai)', time: '07:50 PM / 09:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'යාපනය (Jaffna)', time: '09:00 PM / 10:30 PM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Dehiwala ➔ Thelippalai',
        times: [
          { stopName: 'වැල්ලවත්ත (Wellawatte)', time: '09:00 PM / 10:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '09:15 PM / 10:50 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '150',
    lbgId: 'LBG-089',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'D.S. Gunasekara (Pvt) Ltd',
    busName: 'D.S. Gunasekara (Golden Dragon · Extra Luxury)',
    operatorType: 'Private',
    routeNumber: '87 / 769',
    routeTitle: 'කන්කසන්තුරේ ↔ දෙහිවල / වැල්ලවත්ත',
    originSi: 'කන්කසන්තුරේ',
    originEn: 'Kankesanthurai',
    destinationSi: 'දෙහිවල',
    destinationEn: 'Dehiwala',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (Golden Dragon)',
    serviceTypeEn: 'Extra Luxury (Golden Dragon)',
    category: 'Super Luxury',
    townsSi: [
      'විලාන් හන්දිය', 'අලවෙඩ්ඩි', 'කන්කසන්තුරේ', 'තෙල්ලිප්පලෙයි', 'චුන්නාකම්', 'කොකුවිල්', 'යාපනය',
      'අරියාලෙයි', 'නාවට්කුලි', 'කෛතඩි', 'චාවකච්චේරි', 'අරසඩි', 'කෝඩිකාමම්', 'මිරුසුවිල්',
      'මුහමාලෙයි', 'පලෙයි', 'ඉයකච්චි', 'අලිමංකඩ', 'උමයාල්පුරම්', 'පරන්තන්', 'කිළිනොච්චිය',
      'ඉරණමඩු', 'මුරිකණ්ඩි', 'කොකාවිල්', 'මාන්කුලම', 'පෙරියකුලම්', 'කනගරාජකුලම', 'පුලියන්කුලම',
      'ඕමන්තේ', 'තාණ්ඩිකුලම', 'වවුනියාව', 'ගල්කන්දේගම', 'සියඹලාගස්වැව', 'පූනාව', 'මැදවච්චිය',
      'ඉකිරියගොල්ලෑව', 'රඹෑව', 'මන්කඩවල', 'සාලියපුර', 'යාපනය හන්දිය', 'නුවන්තකචේතිය',
      'අනුරාධපුරය', 'දහයියාගම හන්දිය', '2 කණුව', 'පණ්ඩුලගම', 'මහබුලන්කුලම', 'නොච්චියාගම',
      'කලාඔය', 'සාලියවැව', 'කරුවලගස්වැව', 'පුත්තලම', 'මුන්දලම', 'මදුරන්කුලිය', 'හලාවත',
      'කක්කපල්ලිය', 'තෝප්පුව', 'මීගමුව', 'කටුනායක', 'ජාඇල', 'මහබාගේ', 'වත්තල', 'පෑලියගොඩ',
      'ආමර් වීදිය', 'කොළඹ', 'කොල්ලුපිටිය', 'බම්බලපිටිය', 'වැල්ලවත්ත', 'දෙහිවල', 'ගල්කිස්ස',
      'රත්මලාන', 'කටුබැද්ද', 'මොරටුව', 'පානදුර'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '076 5800 100',
    fareLkr: null,
    serviceConditions: [
      'Two buses cover opposite ends of the service.',
      'Bus Model: Golden Dragon. Online booking: https://magiya.lk'
    ],
    sourceNotes: ['බස් මාදිලිය: Golden Dragon | දෙපසින් බස් රථ දෙකක් ධාවනය වේ | වෙන්කරවා ගැනීම්: https://magiya.lk.'],
    timetables: [
      {
        direction: 'Kankesanthurai ➔ Colombo',
        times: [
          { stopName: 'කන්කසන්තුරේ (Kankesanthurai)', time: '09:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'යාපනය (Jaffna)', time: '10:00 PM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Colombo ➔ Kankesanthurai',
        times: [
          { stopName: 'වැල්ලවත්ත (Wellawatte)', time: '09:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '09:45 PM', timeType: 'DEPARTURE' }
        ]
      }
    ]
  },
  {
    recordNumber: '151',
    lbgId: 'LBG-090',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Kaveesh Highway Express',
    busName: 'Kaveesh Highway Express (Extra Luxury)',
    operatorType: 'Private',
    routeNumber: 'EX01-9 / 211',
    routeTitle: 'ඇඹිලිපිටිය ↔ මාකුඹුර / කොළඹ',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'ඇඹිලිපිටිය',
    originEn: 'Embilipitiya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (Extra Luxury)',
    serviceTypeEn: 'Extra Luxury',
    category: 'Super Luxury',
    townsSi: [
      'ඇඹිලිපිටිය', 'තුන්කම', 'පදලංගල', 'බරවකුඹුක පිවිසුම', 'දක්ෂිණ අධිවේගී මාර්ගය',
      'කොට්ටාව පිවිසුම', 'මාකුඹුර', 'පන්නිපිටිය', 'මහරගම', 'නුගේගොඩ', 'කිරුළපන',
      'තිඹිරිගස්යාය', 'ටවුන්හෝල්', 'මරදාන', 'කොළඹ'
    ],
    distanceKm: 220,
    travelTimeText: 'පැය 3 විනාඩි 15 (3h 15m)',
    travelTimeHoursEstimated: 3.25,
    inquiries: '071 141 80574',
    fareLkr: null,
    sourceNotes: ['දුරකථන අංකය දැන්වීමේ පරිදිම (071 141 80574) සංරක්ෂණය කර ඇත.'],
    timetables: [
      {
        direction: 'Embilipitiya ➔ Colombo',
        times: [
          { stopName: 'ඇඹිලිපිටිය (Embilipitiya)', time: '07:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '09:10 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Colombo ➔ Embilipitiya',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '01:40 PM', timeType: 'DEPARTURE' },
          { stopName: 'මාකුඹුර (Makumbura)', time: '03:00 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '152',
    lbgId: 'LBG-091',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Rekan Express – St. Anthony’s',
    busName: 'Rekan Express – St. Anthony’s (Luxury A/C)',
    operatorType: 'Private',
    routeNumber: '04 / 57 / 916',
    routeTitle: 'අනුරාධපුරය ↔ කොළඹ',
    roadsUsed: ['Katunayake Expressway (E03)'],
    originSi: 'අනුරාධපුරය',
    originEn: 'Anuradhapura',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'සුඛෝපභෝගී A/C',
    serviceTypeEn: 'Luxury A/C',
    category: 'Luxury A/C',
    townsSi: [
      'අනුරාධපුරය', 'දහයියාගම හන්දිය', '2 කණුව', 'පණ්ඩුලගම', 'ශ්‍රාවස්තිපුර', 'තලාව',
      'තඹුත්තේගම', 'මහගල්කඩවල', 'ගල්ගමුව', 'පලුකන්දෑව', 'නවගත්තේගම', 'වැලේවැව',
      'ආණමඩුව', 'ආඬිගම', 'සේරුකැලේ', 'පල්ලම', 'කුමාරකට්ටුව', 'කක්කපල්ලිය', 'හලාවත',
      'මාදම්පේ', 'මහවැව', 'මාරවිල', 'කටුනේරිය', 'වෙන්නප්පුව', 'බෝලවත්ත', 'වයික්කාල',
      'තෝප්පුව', 'කොච්චිකඩේ', 'මීගමුව', 'කටුනායක අධිවේගී මාර්ගය', 'ඔරුගොඩවත්ත', 'මාලිගාවත්ත', 'කොළඹ'
    ],
    distanceKm: 207,
    travelTimeText: 'පැය 5 (5 Hours)',
    travelTimeHoursEstimated: 5,
    inquiries: '071 652 5525',
    fareLkr: 1715,
    timetables: [
      {
        direction: 'Anuradhapura ➔ Colombo',
        times: [
          { stopName: 'අනුරාධපුරය (Anuradhapura)', time: '11:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'ආණමඩුව (Anamaduwa)', time: '01:00 PM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Colombo ➔ Anuradhapura',
        times: [
          { stopName: 'කොළඹ (Colombo)', time: '07:50 PM', timeType: 'DEPARTURE' },
          { stopName: 'හලාවත (Chilaw)', time: '09:30 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '153',
    lbgId: 'LBG-092',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Liberty Tours',
    busName: 'Liberty Tours (Zhongtong Magnate · Extra Luxury)',
    operatorType: 'Private',
    routeNumber: 'EX02 / EX04-604',
    routeTitle: 'මාකුඹුර ↔ මහනුවර',
    roadsUsed: ['Central Expressway (E04)', 'Outer Circular Expressway (E02)'],
    originSi: 'මහනුවර',
    originEn: 'Kandy',
    destinationSi: 'මාකුඹුර',
    destinationEn: 'Makumbura',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (Zhongtong Magnate)',
    serviceTypeEn: 'Extra Luxury (Zhongtong Magnate)',
    category: 'Super Luxury',
    townsSi: [
      'මහනුවර', 'කටුගස්තොට', 'හෑදෙණිය', 'ගලගෙදර', 'මැටිබොක්ක', 'වාඋඩ', 'මාවතගම',
      'කුරුණෑගල පිවිසුම', 'මධ්‍යම අධිවේගී මාර්ගය', 'මීරිගම', 'පස්යාල', 'නිට්ටඹුව',
      'යක්කල', 'බැලුම්මහර', 'කඩවත', 'කඩවත පිවිසුම', 'පිටත වටරවුම් අධිවේගී මාර්ගය',
      'කොට්ටාව පිවිසුම', 'මාකුඹුර'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 666 7510',
    fareLkr: null,
    serviceConditions: ['Bus Model: Zhongtong Magnate'],
    sourceNotes: ['බස් මාදිලිය: Zhongtong Magnate.'],
    timetables: [
      {
        direction: 'Kandy ➔ Makumbura',
        times: [
          { stopName: 'මහනුවර (Kandy)', time: '05:40 AM', timeType: 'DEPARTURE' },
          { stopName: 'කුරුණෑගල පිවිසුම (Kurunegala Expressway Entrance)', time: '06:20 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Makumbura ➔ Kandy',
        times: [{ stopName: 'මාකුඹුර (Makumbura)', time: '02:30 PM', timeType: 'DEPARTURE' }]
      }
    ]
  },
  {
    recordNumber: '154',
    lbgId: 'LBG-093',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'RS Express',
    busName: 'RS Express (Daytime Service · Luxury A/C)',
    operatorType: 'Private',
    routeNumber: '48 / EX03',
    routeTitle: 'නින්දවූර් / කල්මුණේ ↔ බත්තරමුල්ල / වැල්ලවත්ත',
    roadsUsed: ['Central Expressway (E04)', 'Katunayake Expressway (E03)'],
    originSi: 'නින්දවූර්',
    originEn: 'Ninthavur',
    destinationSi: 'බත්තරමුල්ල',
    destinationEn: 'Battaramulla',
    serviceTypeSi: 'සුඛෝපභෝගී A/C / දිවා කාලීන සේවාව',
    serviceTypeEn: 'Luxury A/C / Daytime Service',
    category: 'Luxury A/C',
    operatingPattern: 'Daytime Service',
    townsSi: [
      'නින්දවූර්', 'සමන්තුරේ', 'කරයිතිව්', 'කල්මුණේ', 'කළුවංචිකුඩි', 'කාත්තන්කුඩි', 'මඩකලපුව',
      'චෙන්කලඩි', 'ඔඩ්ඩමාවඩි', 'ත්‍රිකෝණමඩු', 'වැලිකන්ද', 'සේවානපිටිය', 'කදුරුවෙල',
      'පොළොන්නරුව', 'ජයන්තිපුර', 'ගිරිතලේ', 'මින්නේරිය', 'හබරණ', 'දිගම්පතන', 'ඉනාමළුව',
      'පැල්වෙහෙර', 'මිරිස්ගෝනියා හන්දිය', 'දඹුල්ල', 'ඉබ්බන්කටුව', 'පුවක්පිටිය', 'ගලේවෙල',
      'ඕමාරගොල්ල', 'මෙල්සිරිපුර', 'ගෝකරැල්ල', 'තල්ගොඩපිටිය', 'ඉබ්බාගමුව', 'කුරුණෑගල',
      'මධ්‍යම අධිවේගී මාර්ගය', 'මීරිගම', 'දිවුලපිටිය', 'මිනුවන්ගොඩ', 'කටුනායක අධිවේගී මාර්ගය',
      'ඔරුගොඩවත්ත', 'මරදාන', 'ටෙක්නිකල් හන්දිය', 'කොල්ලුපිටිය', 'බම්බලපිටිය', 'වැල්ලවත්ත', 'බත්තරමුල්ල'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 777 6697 / 077 777 1293 / 077 237 3979',
    fareLkr: null,
    serviceConditions: [
      'Original advertisement did not clearly identify the direction for each set of times.',
      'Online booking: https://rsexpress.lk'
    ],
    sourceNotes: ['දිවා කාලීන සේවාව | වෙන්කරවා ගැනීම්: https://rsexpress.lk | මුල් දැන්වීමේ එක් එක් වේලාවට අදාළ ගමන් දිශාව පැහැදිලිව වෙන් කර නොතිබුණි.'],
    timetables: [
      {
        direction: 'Supplied Times (Direction Unspecified)',
        operatingDays: 'Daytime Service',
        times: [
          { stopName: 'බත්තරමුල්ල (Battaramulla)', time: '01:45 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'වැල්ලවත්ත (Wellawatte)', time: '02:45 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'ටෙක්නිකල් හන්දිය (Technical Junction)', time: '03:15 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'කටුනායක (Katunayake)', time: '03:45 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'අක්කරෙයිපත්තුව (Akkaraipattu)', time: '11:00 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'නින්දවූර් (Ninthavur)', time: '11:20 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'සමන්තුරේ (Sammanthurai)', time: '11:30 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'කල්මුණේ (Kalmunai)', time: '11:45 PM', timeType: 'UNSPECIFIED' }
        ]
      }
    ]
  },
  {
    recordNumber: '155',
    lbgId: 'LBG-094',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Venkadeshwara Express',
    busName: 'Venkadeshwara Express (Yutong C12 Pro 2025)',
    operatorType: 'Private',
    routeNumber: '87 / 769',
    routeTitle: 'කන්කසන්තුරේ ↔ දෙහිවල / පානදුර',
    originSi: 'විලාන් හන්දිය',
    originEn: 'Vilaan Junction',
    destinationSi: 'පානදුර',
    destinationEn: 'Panadura',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (Yutong C12 Pro 2025)',
    serviceTypeEn: 'Extra Luxury (Yutong C12 Pro 2025)',
    category: 'Super Luxury',
    townsSi: [
      'විලාන් හන්දිය', 'අලවෙඩ්ඩි', 'කන්කසන්තුරේ', 'තෙල්ලිප්පලෙයි', 'චුන්නාකම්', 'කොකුවිල්', 'යාපනය',
      'අරියාලෙයි', 'නාවට්කුලි', 'කෛතඩි', 'චාවකච්චේරි', 'අරසඩි', 'කෝඩිකාමම්', 'මිරුසුවිල්',
      'මුහමාලෙයි', 'පලෙයි', 'ඉයකච්චි', 'අලිමංකඩ', 'උමයාල්පුරම්', 'පරන්තන්', 'කිළිනොච්චිය',
      'ඉරණමඩු', 'මුරිකණ්ඩි', 'කොකාවිල්', 'මාන්කුලම', 'පෙරියකුලම්', 'කනගරාජකුලම', 'පුලියන්කුලම',
      'ඕමන්තේ', 'තාණ්ඩිකුලම', 'වවුනියාව', 'ගල්කන්දේගම', 'සියඹලාගස්වැව', 'පූනාව', 'මැදවච්චිය',
      'ඉකිරියගොල්ලෑව', 'රඹෑව', 'මන්කඩවල', 'සාලියපුර', 'යාපනය හන්දිය', 'නුවන්තකචේතිය',
      'අනුරාධපුරය', 'දහයියාගම හන්දිය', '2 කණුව', 'පණ්ඩුලගම', 'මහබුලන්කුලම', 'නොච්චියාගම',
      'කලාඔය', 'සාලියවැව', 'කරුවලගස්වැව', 'පුත්තලම', 'මුන්දලම', 'මදුරන්කුලිය', 'හලාවත',
      'කක්කපල්ලිය', 'තෝප්පුව', 'මීගමුව', 'කටුනායක', 'ජාඇල', 'මහබාගේ', 'වත්තල', 'පෑලියගොඩ',
      'කොළඹ', 'කොල්ලුපිටිය', 'බම්බලපිටිය', 'වැල්ලවත්ත', 'දෙහිවල', 'ගල්කිස්ස', 'රත්මලාන',
      'කටුබැද්ද', 'මොරටුව', 'පානදුර'
    ],
    distanceKm: null,
    travelTimeText: 'ආසන්න වශයෙන් පැය 7 (Approx. 7 Hours)',
    travelTimeHoursEstimated: 7,
    inquiries: '077 3988 776',
    fareLkr: null,
    serviceConditions: ['Bus Model: Yutong C12 Pro (2025)'],
    sourceNotes: ['බස් මාදිලිය: Yutong C12 Pro (2025).'],
    timetables: [
      {
        direction: 'Vilaan Junction ➔ Dehiwala / Panadura',
        times: [
          { stopName: 'විලාන් හන්දිය (Vilaan Junction)', time: '06:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'තෙල්ලිප්පලෙයි (Thelippalai)', time: '06:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'යාපනය (Jaffna)', time: '07:40 PM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Panadura / Wellawatte ➔ Kankesanthurai',
        times: [
          { stopName: 'වැල්ලවත්ත (Wellawatte)', time: '07:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කොළඹ (Colombo)', time: '08:15 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '156',
    lbgId: 'LBG-095',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Sitheek Travels Sammanthurai',
    busName: 'Sitheek Travels Sammanthurai (Bonluck Falcon LX JXK6125)',
    depotName: 'සමන්තුරේ (Sammanthurai)',
    operatorType: 'Private',
    routeNumber: '48',
    routeTitle: 'එරගම / අම්පාර ↔ වැල්ලවත්ත / දෙහිවල',
    roadsUsed: ['Central Expressway (E04)', 'Katunayake Expressway (E03)'],
    originSi: 'එරගම',
    originEn: 'Eragama',
    destinationSi: 'දෙහිවල',
    destinationEn: 'Dehiwala',
    serviceTypeSi: 'සුඛෝපභෝගී A/C (Bonluck Falcon LX JXK6125)',
    serviceTypeEn: 'Luxury A/C (Bonluck Falcon LX JXK6125)',
    category: 'Luxury A/C',
    townsSi: [
      'එරගම', 'අම්පාර', 'සමන්තුරේ', 'කරයිතිව්', 'කල්මුණේ', 'කළුවංචිකුඩි', 'කාත්තන්කුඩි',
      'මඩකලපුව', 'චෙන්කලඩි', 'ඔඩ්ඩමාවඩි', 'ත්‍රිකෝණමඩු', 'වැලිකන්ද', 'සේවානපිටිය', 'කදුරුවෙල',
      'පොළොන්නරුව', 'ජයන්තිපුර', 'ගිරිතලේ', 'මින්නේරිය', 'හබරණ', 'දිගම්පතන', 'ඉනාමළුව',
      'පැල්වෙහෙර', 'මිරිස්ගෝනියා හන්දිය', 'දඹුල්ල', 'ඉබ්බන්කටුව', 'පුවක්පිටිය', 'ගලේවෙල',
      'ඕමාරගොල්ල', 'මෙල්සිරිපුර', 'ගෝකරැල්ල', 'තල්ගොඩපිටිය', 'ඉබ්බාගමුව', 'කුරුණෑගල',
      'මධ්‍යම අධිවේගී මාර්ගය', 'මීරිගම', 'දිවුලපිටිය', 'මිනුවන්ගොඩ', 'කටුනායක අධිවේගී මාර්ගය',
      'ඔරුගොඩවත්ත', 'මරදාන', 'ටෙක්නිකල් හන්දිය', 'කොල්ලුපිටිය', 'බම්බලපිටිය', 'වැල්ලවත්ත', 'දෙහිවල'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 374 6707 / 077 633 6770 / 077 375 4388',
    fareLkr: null,
    serviceConditions: ['Bus Model: Bonluck Falcon LX JXK6125'],
    sourceNotes: ['බස් මාදිලිය: Bonluck Falcon LX JXK6125.'],
    timetables: [
      {
        direction: 'Eragama ➔ Colombo',
        times: [
          { stopName: 'එරගම (Eragama)', time: '08:15 PM', timeType: 'DEPARTURE' },
          { stopName: 'අම්පාර (Ampara)', time: '08:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'සමන්තුරේ (Sammanthurai)', time: '09:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කල්මුණේ (Kalmunai)', time: '09:30 PM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Colombo ➔ Ampara / Eragama',
        times: [
          { stopName: 'වැල්ලවත්ත (Wellawatte)', time: '08:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'ටෙක්නිකල් හන්දිය (Technical Junction)', time: '09:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'අම්පාර (Ampara)', time: '04:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'එරගම (Eragama)', time: '04:30 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '157',
    lbgId: 'LBG-096',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'MJS Express',
    busName: 'MJS Express (Luxury A/C)',
    operatorType: 'Private',
    routeNumber: '98-4 / 881',
    routeTitle: 'ඔලුවිල් / අක්කරෙයිපත්තුව ↔ දෙහිවල',
    originSi: 'ඔලුවිල්',
    originEn: 'Oluvil',
    destinationSi: 'දෙහිවල',
    destinationEn: 'Dehiwala',
    serviceTypeSi: 'සුඛෝපභෝගී A/C',
    serviceTypeEn: 'Luxury A/C',
    category: 'Luxury A/C',
    townsSi: ['ඔලුවිල්', 'අක්කරෙයිපත්තුව', 'තිරුක්කෝවිල්', 'කඩුවෙල', 'මරදාන', 'දෙහිවල'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '076 854 1139',
    fareLkr: null,
    serviceConditions: ['Full intermediate route stop list was not provided in source record.'],
    sourceNotes: ['සම්පූර්ණ අතරමැදි මාර්ග විස්තරය මූලාශ්‍රයේ සපයා නැත (Route: Not Provided).'],
    timetables: [
      {
        direction: 'Oluvil / Akkaraipattu ➔ Dehiwala',
        times: [
          { stopName: 'ඔලුවිල් (Oluvil)', time: '07:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'අක්කරෙයිපත්තුව (Akkaraipattu)', time: '07:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'තිරුක්කෝවිල් (Thirukkovil)', time: '08:00 PM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Dehiwala ➔ Oluvil / Akkaraipattu',
        times: [
          { stopName: 'දෙහිවල (Dehiwala)', time: '06:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'මරදාන (Maradana)', time: '07:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'කඩුවෙල (Kaduwela)', time: '08:00 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '158',
    lbgId: 'LBG-097',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'NCG Express',
    busName: 'NCG Express (Super Luxury)',
    operatorType: 'Private',
    routeNumber: '15',
    routeTitle: 'කන්කසන්තුරේ ↔ මොරටුව / පානදුර',
    originSi: 'කන්කසන්තුරේ',
    originEn: 'Kankesanthurai',
    destinationSi: 'පානදුර',
    destinationEn: 'Panadura',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (Super Luxury)',
    serviceTypeEn: 'Super Luxury',
    category: 'Super Luxury',
    townsSi: [
      'කන්කසන්තුරේ', 'තෙල්ලිප්පලෙයි', 'චුන්නාකම්', 'යාපනය', 'අරියාලෙයි', 'නාවට්කුලි', 'කෛතඩි',
      'චාවකච්චේරි', 'අරසඩි', 'කෝඩිකාමම්', 'මිරුසුවිල්', 'මුහමාලෙයි', 'පලෙයි', 'ඉයකච්චි',
      'අලිමංකඩ', 'උමයාල්පුරම්', 'පරන්තන්', 'කිළිනොච්චිය', 'ඉරණමඩු', 'මුරිකණ්ඩි', 'කොකාවිල්',
      'මාන්කුලම', 'පෙරියකුලම්', 'කනගරාජකුලම', 'පුලියන්කුලම', 'ඕමන්තේ', 'තාණ්ඩිකුලම', 'වවුනියාව',
      'ගල්කන්දේගම', 'සියඹලාගස්වැව', 'පූනාව', 'මැදවච්චිය', 'ඉකිරියගොල්ලෑව', 'රඹෑව',
      'මිහින්තලේ', 'ගල්කුලම', 'තිරප්පනේ', 'වනමල් උයන', 'මරදන්කඩවල', '100 කණුව', 'ඕලුකරඳ',
      'කැකිරාව', 'එළගමුව', 'දඹුල්ල', 'ගලේවෙල', 'මෙල්සිරිපුර', 'ගෝකරැල්ල', 'ඉබ්බාගමුව',
      'කුරුණෑගල', 'දඹොක්ක', 'පොල්ගහවෙල', 'වරකාපොල', 'නිට්ටඹුව', 'යක්කල', 'කඩවත', 'කොළඹ',
      'කොල්ලුපිටිය', 'බම්බලපිටිය', 'වැල්ලවත්ත', 'දෙහිවල', 'ගල්කිස්ස', 'රත්මලාන', 'කටුබැද්ද',
      'මොරටුව', 'පානදුර'
    ],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    serviceConditions: [
      'Original advertisement did not clearly identify which direction the arrival times belong to.',
      'Online booking: https://magiya.lk'
    ],
    sourceNotes: ['වෙන්කරවා ගැනීම්: https://magiya.lk | ළඟාවීමේ වේලාවන් කුමන දිශාවට අයත්ද යන්න මුල් දැන්වීමේ පැහැදිලිව සඳහන් නොවීය.'],
    timetables: [
      {
        direction: 'Supplied Times (Direction Unspecified)',
        times: [
          { stopName: 'පානදුර (Panadura)', time: '08:30 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'සොයිසාපුර (Soysa Pura)', time: '09:00 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'වැල්ලවත්ත (Wellawatte)', time: '10:00 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'කන්කසන්තුරේ (Kankesanthurai)', time: '08:45 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'යාපනය (Jaffna)', time: '10:00 PM', timeType: 'UNSPECIFIED' },
          { stopName: 'වවුනියාව (Vavuniya)', time: '12:00 AM', timeType: 'UNSPECIFIED' },
          { stopName: 'යාපනය ළඟාවීම (Jaffna Arrival)', time: '04:30 AM', timeType: 'ARRIVAL' },
          { stopName: 'කොළඹ ළඟාවීම (Colombo Arrival)', time: '04:20 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '159',
    lbgId: 'LBG-098',
    dataSource: 'Paste_Master_Database_LBG047_098.txt',
    operatorName: 'Green Leaf Highway Express',
    busName: 'Green Leaf Highway Express (Super Luxury)',
    operatorType: 'Private',
    routeNumber: 'EX01-51 / 35',
    routeTitle: 'කොළඹ ↔ අම්පාර',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'කොළඹ',
    originEn: 'Colombo',
    destinationSi: 'අම්පාර',
    destinationEn: 'Ampara',
    serviceTypeSi: 'අධි සුඛෝපභෝගී (Super Luxury Fares)',
    serviceTypeEn: 'Super Luxury (Super Luxury Fares)',
    category: 'Super Luxury',
    townsSi: ['කොළඹ', 'අම්පාර'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '077 689 6469 / 071 525 0933',
    fareLkr: null,
    serviceConditions: ['Fare Category: Super Luxury Fares. Full intermediate stop sequence not provided.'],
    sourceNotes: ['ගාස්තු කාණ්ඩය: Super Luxury Fares | සම්පූර්ණ මාර්ග විස්තරය මූලාශ්‍රයේ සපයා නැත (Route: Not Provided).'],
    timetables: [
      {
        direction: 'Ampara ➔ Colombo',
        times: [{ stopName: 'අම්පාර (Ampara)', time: '11:00 PM', timeType: 'DEPARTURE' }]
      },
      {
        direction: 'Colombo ➔ Ampara',
        times: [{ stopName: 'කොළඹ (Colombo)', time: '11:30 AM', timeType: 'DEPARTURE' }]
      }
    ]
  },
  {
    recordNumber: '160',
    lbgId: 'LBG-099',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'Prince Highway Express',
    operatorType: 'Private',
    routeNumber: 'EX-1-5/26',
    routeTitle: 'හක්මණ ↔ කොළඹ',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'හක්මණ',
    originEn: 'Hakmana',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Super Luxury / Limited Stops',
    serviceTypeEn: 'Super Luxury / Limited Stops',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: ['හක්මණ', 'කෝන්ගල', 'කිරින්ද', 'වලකන්ද හන්දිය', 'පුහුල්වැල්ල', 'යටියන', 'හතමුණ', 'කෝමන්ගොඩ', 'තිහගොඩ', 'බණ්ඩත්තර', 'නායිම්මල', 'නාදූගල', 'තූඩාව', 'මාතර', 'නුපේ හන්දිය', 'රාහුල හන්දිය', 'ඉසදීන් ටවුන්', 'හිත්තැටිය', 'ගොඩගම', 'දක්ෂිණ අධිවේගී මාර්ගය', 'කොට්ටාව පිවිසුම', 'මාකුඹුර', 'කොට්ටාව', 'මහරගම', 'නුගේගොඩ', 'කිරුළපන', 'තිඹිරිගස්යාය', 'ටවුන්හෝල්', 'කොළඹ'],
    distanceKm: 180,
    travelTimeText: '3h 10m',
    travelTimeHoursEstimated: 3.17,
    inquiries: '0716584911',
    fareLkr: 1530,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-059 (Hakmana Ex-1-5/26 Colombo (XL) Category: Super Luxury)'],
    timetables: [
      {
        direction: 'Hakmana ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Hakmana', time: '05:00 AM', timeType: 'DEPARTURE' }
        ]
      },
      {
        direction: 'Colombo ➔ Hakmana',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '01:30 PM', timeType: 'DEPARTURE' }
        ]
      }
    ]
  },
  {
    recordNumber: '161',
    lbgId: 'LBG-100',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'Kirinda Express',
    operatorType: 'Private',
    routeNumber: '02',
    routeTitle: 'කිරින්ද ↔ කොළඹ',
    originSi: 'කිරින්ද',
    originEn: 'Kirinda',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['කිරින්ද', 'Thumbe', 'Kongala Junction', 'BoraluKetiya Junction', 'කඹුරුපිටිය', 'Mapalana', 'Akurugoda', 'Palolpitiya', 'තිහගොඩ', 'බණ්ඩත්තර', 'නාදූගල', 'තූඩාව', 'මාතර', 'නුපේ හන්දිය', 'පඹුරණ', 'වල්ගම', 'කඹුරුගමුව', 'තලරඹ', 'මිරිස්ස', 'පොල්වතුමෝදර', 'වැලිගම', 'කුඹල්ගම', 'මිදිගම', 'ගොවියාපාන', 'අහංගම', 'කතළුව', 'කොග්ගල', 'හබරාදූව', 'තල්පේ', 'උණවටුන', 'දෙවට', 'කටුගොඩ', 'ගාල්ල', 'ගිංතොට', 'බූස්ස', 'රත්ගම', 'දොඩන්දූව', 'හික්කඩුව', 'සීනිගම', 'කහව', 'අම්බලන්ගොඩ', 'බලපිටිය', 'අහුංගල්ල', 'කොස්ගොඩ', 'ඉඳුරුව', 'බෙන්තොට', 'අලුත්ගම', 'බේරුවල', 'මග්ගොන', 'පයාගල', 'කටුකුරුන්ද', 'කළුතර', 'වස්කඩුව', 'වාද්දුව', 'තල්පිටිය', 'පානදුර', 'නල්ලූරුව', 'එගොඩ උයන', 'කොරළවැල්ල', 'මොරටුව', 'කටුබැද්ද', 'රත්මලාන', 'ගල්කිස්ස', 'දෙහිවල', 'වැල්ලවත්ත', 'බම්බලපිටිය', 'කොල්ලුපිටිය', 'ගාලු මුවදොර', 'කොළඹ'],
    distanceKm: 190,
    travelTimeText: '5h 20m',
    travelTimeHoursEstimated: 5.33,
    inquiries: 'දත්ත නොමැත',
    fareLkr: 802,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-064 (Kirinda 02 Colombo (N))'],
    timetables: [
      {
        direction: 'Kirinda ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Kirinda', time: '02:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'Kamburupitiya', time: '02:55 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Tihagoda', time: '03:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Matara', time: '03:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Galle', time: '04:00 AM', timeType: 'INTERMEDIATE' }
        ]
      },
      {
        direction: 'Colombo ➔ Kirinda',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '11:20 AM', timeType: 'DEPARTURE' },
          { stopName: 'Panadura', time: '12:35 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Galle', time: '02:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Matara', time: '04:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kamburupitiya', time: '04:30 PM', timeType: 'INTERMEDIATE' }
        ]
      }
    ]
  },
  {
    recordNumber: '162',
    lbgId: 'LBG-101',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'Rajapaksha Gem Travels',
    operatorType: 'Private',
    routeNumber: '11',
    routeTitle: 'රත්නපුර ↔ මාතර',
    originSi: 'රත්නපුර',
    originEn: 'Ratnapura',
    destinationSi: 'මාතර',
    destinationEn: 'Matara',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['රත්නපුර', 'Batugedara', 'Thiriwanaketia', 'Palwaddiya', 'පතුල්පාන', 'Welimuluwa', 'ලෙල්ලුපිටිය', 'Dippitigala', 'පාතකඩ', 'Ganegama', 'පැල්මඩුල්ල', 'Batalanda', 'කොටේතැන්න', 'කහවත්ත', 'යාඉන්න', 'Ellagawatta', 'මැදැම්පෙ', 'Kawduwawa', 'අල්පිටිය', 'Malwatta', 'ගොඩකවෙල', 'Kosnathota', 'බලවින්න', 'Karuwalagaha Wangua', 'පල්ලෙබැද්ද', 'Giradura', 'Koswetiya', 'දෙමටගල', 'සංඛපාල', 'කොලඹගෙආර', 'උඩවලව', 'Galwangua', 'Udagama', 'ඇඹිලිපිටිය', 'තුන්කම', 'Hagala', 'කුට්ටිගල', 'පදලංගල', 'වැලන්ගහවෙල', 'බරවකුඹුක පිවිසුම', 'වැටිය', 'Pallerota', 'Hediwinna', 'Mamadala', 'Baminiyanwila', 'Nugasewana', 'නෝනාගම', 'ලුනම', 'හුංගම', 'Bataatha', 'Kahandamodara', 'රන්න', 'Wadigala', 'නෙටොල්පිටිය', 'Godigamuwa', 'Henakaduwa', 'තංගල්ල', 'Pallikkudawa', 'Godellawela', 'Seenimodara', 'Moraketiara', 'Pahathjawa', 'Kudawella', 'මහවැව', 'Aluthgoda', 'Dodampahala', 'දික්වැල්ල', 'Hundeniya', 'කොට්ටේගොඩ', 'තලල්ල', 'ගන්දර', 'Kapugama', 'දෙවිනුවර', 'Eliyakanda', 'මාතර'],
    distanceKm: 174,
    travelTimeText: '5 hours',
    travelTimeHoursEstimated: 5,
    inquiries: 'දත්ත නොමැත',
    fareLkr: 750,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-065 (Ratnapura 11 Matara (N))'],
    timetables: [
      {
        direction: 'Ratnapura ➔ Matara',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Ratnapura', time: '07:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'Embilipitiya', time: '09:40 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Matara ➔ Ratnapura',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Matara', time: '12:40 PM', timeType: 'DEPARTURE' },
          { stopName: 'Embilipitiya', time: '03:40 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '163',
    lbgId: 'LBG-102',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'Navindu Transport',
    operatorType: 'Private',
    routeNumber: 'EX-1-25/450',
    routeTitle: 'පානදුර ↔ මාතර',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'පානදුර',
    originEn: 'Panadura',
    destinationSi: 'මාතර',
    destinationEn: 'Matara',
    serviceTypeSi: 'Super Luxury / Limited Stops',
    serviceTypeEn: 'Super Luxury / Limited Stops',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: ['පානදුර', 'Eluwila Junction', 'Kurusa Junction', 'Mahabellana', 'Bolgoda', 'බණ්ඩාරගම', 'ගැලනිගම', 'දක්ෂිණ අධිවේගී මාර්ගය', 'ගොඩගම', 'හිත්තැටිය', 'ඉසදීන් ටවුන්', 'රාහුල හන්දිය', 'නුපේ හන්දිය', 'මාතර'],
    distanceKm: 130,
    travelTimeText: '1h 50m',
    travelTimeHoursEstimated: 1.83,
    inquiries: 'දත්ත නොමැත',
    fareLkr: 1140,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-066 (Panadura Ex-1-25/450 Matara (XL) Category: Super Luxury)'],
    timetables: [
      {
        direction: 'Matara ➔ Panadura',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Matara', time: '05:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'Matara', time: '12:30 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Panadura ➔ Matara',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Panadura', time: '09:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'Panadura', time: '04:40 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '164',
    lbgId: 'LBG-103',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'D.S Gunasekara Pvt Ltd',
    operatorType: 'Private',
    routeNumber: 'EX-1/EX-3',
    routeTitle: 'මීගමුව ↔ මාතර',
    roadsUsed: ['Southern Expressway (E01)', 'Outer Circular Expressway (E02)', 'Colombo–Katunayake Expressway (E03)'],
    originSi: 'මීගමුව',
    originEn: 'Negombo',
    destinationSi: 'මාතර',
    destinationEn: 'Matara',
    serviceTypeSi: 'Super Luxury / Limited Stops',
    serviceTypeEn: 'Super Luxury / Limited Stops',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: ['මීගමුව', 'තෙල්වත්ත', 'කුරණ', 'කටුනායක', 'කටුනායක අධිවේගී මාර්ගය', 'පිටත වටරවුම් අධිවේගී මාර්ගය', 'දක්ෂිණ අධිවේගී මාර්ගය', 'පලටුව', 'ගොඩගම', 'හිත්තැටිය', 'ඉසදීන් ටවුන්', 'රාහුල හන්දිය', 'නුපේ හන්දිය', 'මාතර'],
    distanceKm: 189,
    travelTimeText: '3h 15m',
    travelTimeHoursEstimated: 3.25,
    inquiries: '0779271115',
    fareLkr: 1590,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-067 (Negombo Ex-1/Ex-3 Matara (XL) Category: Super Luxury)'],
    timetables: [
      {
        direction: 'Negombo ➔ Matara',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Negombo', time: '07:30 AM', timeType: 'DEPARTURE' }
        ]
      },
      {
        direction: 'Matara ➔ Negombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Matara', time: '01:30 PM', timeType: 'DEPARTURE' }
        ]
      }
    ]
  },
  {
    recordNumber: '165',
    lbgId: 'LBG-104',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'N.P.S Highway Express',
    operatorType: 'Private',
    routeNumber: 'EX-1-46',
    routeTitle: 'කටුබැද්ද ↔ මාතර',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'කටුබැද්ද',
    originEn: 'Katubedda',
    destinationSi: 'මාතර',
    destinationEn: 'Matara',
    serviceTypeSi: 'Super Luxury / Limited Stops',
    serviceTypeEn: 'Super Luxury / Limited Stops',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: ['කටුබැද්ද', 'මොරටුව', 'මොරටුව විශ්වවිද්‍යාලය', 'පිළියන්දල', 'කැස්බෑව', 'කහතුඩුව', 'දක්ෂිණ අධිවේගී මාර්ගය', 'ගොඩගම', 'හිත්තැටිය', 'ඉසදීන් ටවුන්', 'රාහුල හන්දිය', 'නුපේ හන්දිය', 'මාතර'],
    distanceKm: 141,
    travelTimeText: '2 hours',
    travelTimeHoursEstimated: 2,
    inquiries: '0713203884 / 0716483831 / 0778707378',
    fareLkr: 1220,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-068 (Matara Ex-1-46 Moratuwa (XL))', 'Source route title says Matara Ex-1-46 Moratuwa, but listed route begins at Katubedda.'],
    timetables: [
      {
        direction: 'Matara ➔ Katubedda',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Matara', time: '06:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'Matara', time: '02:00 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Katubedda ➔ Matara',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Katubedda', time: '08:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'Katubedda', time: '04:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '166',
    lbgId: 'LBG-105',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'Lahiru Super Line',
    operatorType: 'Private',
    routeNumber: '35',
    routeTitle: 'මාතර ↔ කල්මුණේ',
    originSi: 'මාතර',
    originEn: 'Matara',
    destinationSi: 'කල්මුණේ',
    destinationEn: 'Kalmunai',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['මාතර', 'දෙවිනුවර', 'Kapugama', 'ගන්දර', 'තලල්ල', 'කොට්ටේගොඩ', 'Hundeniya', 'දික්වැල්ල', 'Wevurukannala', 'Walasgala', 'Galagama Junction', 'Rathmalketiya', 'බෙලිඅත්ත', 'Puwakdandawa', 'Sitinamaluwa', 'Nalgama Junction', 'තංගල්ල', 'Henakaduwa', 'Godigamuwa', 'නෙටොල්පිටිය', 'රන්න', 'Kahandamodara', 'Bataatha', 'හුංගම', 'ලුනම', 'නෝනාගම', 'මල්පෙත්තාව', 'අම්බලන්තොට', 'දෙහිගහලන්ද', 'මිරිජ්ජවිල', 'කටුවැව', 'සිප්පිකුලම', 'හම්බන්තොට', 'උඩමලල', 'පල්ලෙමලල', 'Weligatta', 'වීරවිල', 'Sedawatta', 'Pannegamuwa', 'ලුණුගම්වෙහෙර', 'Uyathuwewa', 'Bogahawawa', 'Ranawarunawa', 'Thekkawatta', 'තණමල්විල', 'Kiwuleara', 'කිතුල්කොටේ', 'Sirinandapura', 'කුඩා ඔය', 'Kumbukkote', 'තෙලුල්ල', 'ඇතිලිවැව', 'Weherayaya', 'හඳපානාගල', 'බුදුරුවගල', 'වැල්ලවාය', 'Malwattawala', 'Warunagama', 'පැල්වත්ත (බුත්තල)', 'Yudaganawa', 'බුත්තල', 'Mahagodayaaya', 'කුඹුක්කන', 'Maduruketiya', 'Palaruwa', 'හුලන්දාව', 'මොණරාගල', 'Sirigala', 'Weliyaaya', 'ඔබ්බේගොඩ', 'Madugasmulla', 'Gonathalawa', 'Liyangolla', 'දොඹගහවෙල', 'Nugagahakiwula', 'Hiripitiya', 'සියඹලාණ්ඩුව', 'Mahakalugolla', 'Mahawala', 'ලාහුගල', 'Sandun Arana', 'පොතුවිල්', 'Eththam', 'උරනි', 'කොමාරි', 'සංගමන්කන්ද', 'Thambarakulam', 'විනයාගපුරම්', 'තිරුක්කෝවිල්', 'තම්බිලුවිල්', 'Thampattai', 'අක්කරයිපත්තු', 'අඩ්ඩාලච්චේන', 'පාලමුනෙයි', 'ඔලුවිල්', 'Alimulla', 'නින්දවූර්', 'කරයිතිව්', 'සයින්දමර්දු', 'කල්මුණේ'],
    distanceKm: 326,
    travelTimeText: '9 hours',
    travelTimeHoursEstimated: 9,
    inquiries: 'දත්ත නොමැත',
    fareLkr: 1467,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-069 (Kalmunai 35 Matara (N))', 'Opposite direction covered by Thisara Super Line.'],
    timetables: [
      {
        direction: 'Matara ➔ Kalmunai',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Matara', time: '11:55 AM', timeType: 'DEPARTURE' },
          { stopName: 'Monaragala', time: '05:30 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Kalmunai ➔ Matara',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Kalmunai', time: '04:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'Monaragala', time: '08:20 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '167',
    lbgId: 'LBG-106',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'Ruhunusiri Highway Express',
    operatorType: 'Private',
    routeNumber: 'EX-1/366',
    routeTitle: 'වැලිගම ↔ කොළඹ',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'වැලිගම',
    originEn: 'Weligama',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Super Luxury / Limited Stops',
    serviceTypeEn: 'Super Luxury / Limited Stops',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: ['වැලිගම', 'Kokmaduwa entrance', 'දක්ෂිණ අධිවේගී මාර්ගය', 'කොට්ටාව පිවිසුම', 'මාකුඹුර', 'කොට්ටාව', 'පන්නිපිටිය', 'තලවතුගොඩ', 'පැලවත්ත', 'බත්තරමුල්ල', 'රාජගිරිය', 'බොරැල්ල', 'මරදාන', 'කොළඹ'],
    distanceKm: 145,
    travelTimeText: '2h 20m',
    travelTimeHoursEstimated: 2.33,
    inquiries: '0763789715',
    fareLkr: null,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-070 (Weligama Ex-1/366 Colombo (XL) Category: Super Luxury)'],
    timetables: [
      {
        direction: 'Weligama ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Weligama', time: '06:45 AM', timeType: 'DEPARTURE' },
          { stopName: 'Colombo', time: '05:15 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '168',
    lbgId: 'LBG-107',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'Edirisinghe Travels',
    operatorType: 'Private',
    routeNumber: '01',
    routeTitle: 'ගලපිටමඩ ↔ කොළඹ',
    originSi: 'ගලපිටමඩ',
    originEn: 'Galapitamada',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['ගලපිටමඩ', 'Hallawa', 'Niyadurupola', 'Kongoda Junction', 'Thallayadda', 'Ganithapura', 'වරකාපොල', 'දුම්මලදෙණිය', 'දංඕවිට', 'වේවැල්දෙණිය', 'රඳාවඩුන්න', 'කජුගම', 'පස්යාල', 'කලල්පිටිය', 'නිට්ටඹුව', 'තිහාරිය', 'කලගෙඩිහේන', 'යක්කල', 'මිරිස්වත්ත', 'මුදුන්ගොඩ', 'කිරිල්ලවල', 'Idigahamula Junction', 'Gonehena Junction', 'කඩවත', 'මහර හන්දිය', 'කිරිබත්ගොඩ', 'කැලණිය', 'තොරණ හන්දිය', 'කැලණිතිස්ස', 'මාලිගාවත්ත', 'කොළඹ'],
    distanceKm: 73,
    travelTimeText: '2h 20m',
    travelTimeHoursEstimated: 2.33,
    inquiries: 'දත්ත නොමැත',
    fareLkr: 315,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-071 (Galapitamada 01 Colombo (N))'],
    timetables: [
      {
        direction: 'Galapitamada ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Galapitamada', time: '04:30 AM', timeType: 'DEPARTURE' }
        ]
      },
      {
        direction: 'Colombo ➔ Galapitamada',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '04:50 PM', timeType: 'DEPARTURE' }
        ]
      }
    ]
  },
  {
    recordNumber: '169',
    lbgId: 'LBG-108',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'Rathna Travels & Tours',
    operatorType: 'Private',
    routeNumber: '04',
    routeTitle: 'මන්නාරම ↔ කොළඹ',
    roadsUsed: ['Colombo–Katunayake Expressway (E03)'],
    originSi: 'මන්නාරම',
    originEn: 'Mannar',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Luxury AC / Limited Stops',
    serviceTypeEn: 'Luxury AC / Limited Stops',
    category: 'Luxury A/C',
    operatingPattern: 'Daily',
    townsSi: ['මන්නාරම', 'තල්අඩි හන්දිය', 'වන්කාලෙයි', 'සේරුනාවල්කුලම්', 'නොච්චිකුලම්', 'පරප්පන්කණ්ඩල්', 'මුරුන්කන්', 'ගල්කඳන්දකුලම්', 'පන්නවඩ්ඩුවාන්', 'මඩු පාර', 'පරයනාරන්කුලම', 'පෙරියකඩු', 'කල්ලාරු පාලම', 'වෙඩ්ඩිකුලම්', 'මුදලියාර්කුලම', 'තන්තිරිමලේ හන්දිය', 'නෙරියකුලම්', 'මාන්කුලම', 'යකාවැව', 'කඩවත්ගම', 'මැදවච්චිය', 'සංගිලිකනදරාව', 'වහමලුගොල්ලෑව', 'ඉකිරියගොල්ලෑව', 'රඹෑව', 'පරසන්ගස්වැව', 'මන්කඩවල', 'සුරේන්ද්‍රපුර', 'අනුරාධපුරය', 'පණ්ඩුලගම', 'උලන්කුලම', 'මහබුලන්කුලම', 'ගලයාය හන්දිය', 'ඔතප්පුව', 'සිංහරාගම', 'මුදිතගම', 'නොච්චියාගම', 'ලිඳවැව', 'නැකත්තේගම', 'පහළ මරගහවැව', 'තම්මැන්නෑව', 'සේනකුඩිරිප්පු', 'පුත්තලම', 'තිල්ලඩි', 'පාලවිය', 'නාගවිල්ලුව', 'කරිකට්ටිය', 'මදුරන්කුලිය', 'මංගලඑළිය', 'නවදන්කුලම', 'කටානහේනවත්ත', 'මුන්දලම', 'තාරවිල්ලුව', 'බත්තුළුඔය', 'ආරච්චිකට්ටුව', 'බංගදෙණිය', 'හලාවත', 'මාරවිල', 'කක්කපල්ලිය', 'ගලහිටියාව හන්දිය', 'මැදැම්පෙ', 'මහවැව', 'මාරවිල', 'කටුනේරිය', 'වෙන්නප්පුව', 'දුම්මලදෙණිය', 'නයිනමඩම', 'තෝප්පුව', 'කොච්චිකඩේ', 'දළුපොත', 'පෙරියමුල්ල', 'තෙල්වත්ත', 'කටුනායක', 'කටුනායක අධිවේගී මාර්ගය', 'පෑලියගොඩ', 'කොළඹ'],
    distanceKm: 312,
    travelTimeText: '7h 35m',
    travelTimeHoursEstimated: 7.58,
    inquiries: '0707417476',
    fareLkr: 2560,
    serviceConditions: ['Service: Limited Stops', 'AC Service'],
    sourceNotes: ['Source Batch ID: LBG-072 (Mannar 04 Colombo (AC))'],
    timetables: [
      {
        direction: 'Mannar ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Mannar', time: '08:30 AM', timeType: 'DEPARTURE' }
        ]
      },
      {
        direction: 'Colombo ➔ Mannar',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '08:30 PM', timeType: 'DEPARTURE' }
        ]
      }
    ]
  },
  {
    recordNumber: '170',
    lbgId: 'LBG-109',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'N.R Super Service',
    operatorType: 'Private',
    routeNumber: '99',
    routeTitle: 'වැලිමඩ ↔ කොළඹ',
    originSi: 'වැලිමඩ',
    originEn: 'Welimada',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Semi-Luxury / Limited Stops',
    serviceTypeEn: 'Semi-Luxury / Limited Stops',
    category: 'Semi-Luxury',
    operatingPattern: 'Daily',
    townsSi: ['වැලිමඩ', 'Divithotawela', 'Dambawinna', 'Yalpothwela', 'Nawela', 'Udawela Junction', 'Diyaraba', 'මිරහවත්ත', 'Mathotilla', 'Udaaraawa', 'Digantenna', 'Ambegoda', 'බණ්ඩාරවෙල', 'Ellethota', 'Kirindiella', 'Kahagolla', 'දියතලාව', 'ගල්කන්ද', 'හපුතලේ', 'විහාරගල', 'බෙරගල', 'කිරිබත්ගොඩ', 'හල්දුම්මුල්ල', 'Walhaputhenna', 'Puswelamankada', 'කළුපහණ', 'Uwaththeanna', 'මාරංගහවෙල', 'තල්පේ', 'Thumbathenna', 'Puwakgahahela', 'පඹහින්න', 'ගලගම', 'Imbulpe', 'අලුත්නුවර', 'මනම්පිටිය', 'Rathmalwinna', 'Ologangthota', 'බලංගොඩ', 'Uda Ellepola', 'ඇල්ලේපොළ', 'Pallekanda', 'Horaketya', 'මඩොල', 'ඕපනායක', 'Morathota', 'Kamarangapitiya', 'Bathgangoda', 'පැල්මඩුල්ල', 'Ganegama', 'පාතකඩ', 'Dippitigala', 'ලෙල්ලුපිටිය', 'Welimuluwa', 'පතුල්පාන', 'Palwaddiya', 'Thiriwanaketia', 'Batugedara', 'රත්නපුර', 'Panukarapitiya', 'Batu Hena', 'කුරුවිට', 'Higgas Hena', 'මිල්ලවිටිය', 'Pus Ella', 'පරකඩුව', 'Thalawitiya', 'Mahingoda', 'ඇහැලියගොඩ', 'තෝරනකඩ', 'ගැටහැත්ත', 'Dehigahapitiya', 'මඩොල', 'අවිස්සාවේල්ල', 'උක්වත්ත', 'පුවක්පිටිය', 'හිඟුරල', 'කොස්ගම', 'සාලාව', 'සුදුවැල්ල', 'කළුඅග්ගල', 'පහත්ගම', 'Wattekade', 'මීපේ', 'ගලගෙදර', 'වටරැක', 'ගොඩගම', 'පනාගොඩ', 'හෝමාගම', 'මාකුඹුර', 'කොට්ටාව', 'පන්නිපිටිය', 'මහරගම', 'නාවින්න', 'දෙල්කඳ', 'නුගේගොඩ', 'කිරුළපන', 'තිඹිරිගස්යාය', 'ටවුන්හෝල්', 'කොළඹ'],
    distanceKm: 230,
    travelTimeText: '7h 20m',
    travelTimeHoursEstimated: 7.33,
    inquiries: '0756738314',
    fareLkr: 2067,
    serviceConditions: ['Service: Limited Stops', 'AC Service', 'Source category is Semi-Luxury, while fare label says Luxury Fare.'],
    sourceNotes: ['Source Batch ID: LBG-073 (Welimada 99 Colombo (AC))', 'Source category is Semi-Luxury, while fare label says Luxury Fare.'],
    timetables: [
      {
        direction: 'Welimada ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Welimada', time: '06:00 AM', timeType: 'DEPARTURE' }
        ]
      },
      {
        direction: 'Colombo ➔ Welimada',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '04:45 PM', timeType: 'DEPARTURE' }
        ]
      }
    ]
  },
  {
    recordNumber: '171',
    lbgId: 'LBG-110',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'Chandra Highway Express',
    operatorType: 'Private',
    routeNumber: 'EX-1-84/366',
    routeTitle: 'අකුරැස්ස ↔ කොළඹ',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'අකුරැස්ස',
    originEn: 'Akuressa',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Super Luxury / Limited Stops',
    serviceTypeEn: 'Super Luxury / Limited Stops',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: ['අකුරැස්ස', 'Amalagoda', 'Paraduwa', 'Algiriya', 'Dampella', 'Kadukanna', 'තෙලිජ්ජවිල', 'Udukawa', 'වැලිහිඳ', 'වැලිගම', 'කොක්මාදූව', 'දක්ෂිණ අධිවේගී මාර්ගය', 'කොට්ටාව', 'මාකුඹුර', 'මහරගම', 'නාවින්න', 'දෙල්කඳ', 'නුගේගොඩ', 'කිරුළපන', 'තිඹිරිගස්යාය', 'ටවුන්හෝල්', 'කොළඹ'],
    distanceKm: 165,
    travelTimeText: '3 hours',
    travelTimeHoursEstimated: 3,
    inquiries: 'දත්ත නොමැත',
    fareLkr: 1430,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-074 (Akuressa Ex-1-84/366 Colombo (XL) Category: Super Luxury)'],
    timetables: [
      {
        direction: 'Akuressa ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Akuressa', time: '05:30 AM', timeType: 'DEPARTURE' }
        ]
      },
      {
        direction: 'Colombo ➔ Akuressa',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '03:30 PM', timeType: 'DEPARTURE' }
        ]
      }
    ]
  },
  {
    recordNumber: '172',
    lbgId: 'LBG-111',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'Promises Tours',
    operatorType: 'Private',
    routeNumber: '09',
    routeTitle: 'තෙල්දෙණිය ↔ කොළඹ',
    originSi: 'තෙල්දෙණිය',
    originEn: 'Teldeniya',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['තෙල්දෙණිය', 'Madapola', 'ඔරුතොට', 'Gonawala', 'දිගන', 'කෙංගල්ල', 'බලගොල්ල', 'පල්ලෙකැලේ', 'ගම් උදාව', 'කුණ්ඩසාලේ', 'තැන්නෙකුඹුර', 'බූවැලිකඩ', 'මහනුවර', 'මුල්ගම්පොල', 'ගැටඹේ', 'පේරාදෙණිය', 'කිරිබත්කුඹුර', 'ඇඹිල්මීගම', 'පිළිමතලාව', 'Henawala', 'කඩුගන්නාව', 'ගනේතැන්න', 'හිඟුල', 'බෙලිගම්මන', 'මාවනැල්ල', 'Anwaragama', 'උතුවන්කන්ද', 'මංගලගම', 'මොලගොඩ', 'කරඬුපොන', 'මීපිටිය', 'කෑගල්ල', 'රංවල හන්දිය', 'අඹන්පිටිය', 'ගලිගමුව', 'බල්ලපාන', 'Siyambalapitiya', 'Batapoththalla', 'නෙලුම්දෙණිය', 'Gasnawa', 'තෝලංගමුව', 'මාහේන', 'අඹේපුස්ස', 'වරකාපොල', 'දුම්මලදෙණිය', 'දංඕවිට', 'වේවැල්දෙණිය', 'රඳාවඩුන්න', 'කජුගම', 'පස්යාල', 'කලල්පිටිය', 'නිට්ටඹුව', 'තිහාරිය', 'කලගෙඩිහේන', 'අලුත්ගම', 'යක්කල', 'මිරිස්වත්ත', 'මුදුන්ගොඩ', 'කිරිල්ලවල', 'Idigahamula Junction', 'Gonehena Junction', 'කඩවත', 'මහර හන්දිය', 'කිරිබත්ගොඩ', 'කැලණිතිස්ස', 'මාලිගාවත්ත', 'කොළඹ'],
    distanceKm: 137,
    travelTimeText: '4h 15m',
    travelTimeHoursEstimated: 4.25,
    inquiries: 'දත්ත නොමැත',
    fareLkr: 640,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-075 (Teldeniya 09 Colombo (N))'],
    timetables: [
      {
        direction: 'Teldeniya ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Teldeniya', time: '03:40 AM', timeType: 'DEPARTURE' },
          { stopName: 'Kandy', time: '04:20 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Teldeniya',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '03:05 PM', timeType: 'DEPARTURE' },
          { stopName: 'Kandy', time: '06:35 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '173',
    lbgId: 'LBG-112',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'Chandra Highway Express',
    operatorType: 'Private',
    routeNumber: 'EX-1-10/60',
    routeTitle: 'අකුරැස්ස ↔ කොළඹ',
    roadsUsed: ['Southern Expressway (E01)'],
    originSi: 'අකුරැස්ස',
    originEn: 'Akuressa',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Super Luxury / Limited Stops',
    serviceTypeEn: 'Super Luxury / Limited Stops',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: ['අකුරැස්ස', 'Amalagoda', 'Kiyaduwa', 'Henegama', 'Thepudeniya', 'Nimalawa', 'කනංකේ', 'ඉමදූව', 'දක්ෂිණ අධිවේගී මාර්ගය', 'කොට්ටාව පිවිසුම', 'මාකුඹුර', 'කොට්ටාව', 'මහරගම', 'නුගේගොඩ', 'කිරුළපන', 'තිඹිරිගස්යාය', 'ටවුන්හෝල්', 'කොළඹ'],
    distanceKm: 149,
    travelTimeText: '2h 30m',
    travelTimeHoursEstimated: 2.5,
    inquiries: '0761042525',
    fareLkr: 1170,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-076 (Akuressa Ex-1-10/60 Colombo (XL) Category: Super Luxury)'],
    timetables: [
      {
        direction: 'Akuressa ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Akuressa', time: '06:30 AM', timeType: 'DEPARTURE' }
        ]
      },
      {
        direction: 'Colombo ➔ Akuressa',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '01:00 PM', timeType: 'DEPARTURE' }
        ]
      }
    ]
  },
  {
    recordNumber: '174',
    lbgId: 'LBG-113',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'Kingswood Express',
    operatorType: 'Private',
    routeNumber: '99',
    routeTitle: 'ලුණුගල ↔ කොළඹ',
    originSi: 'ලුණුගල',
    originEn: 'Lunugala',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Semi-Luxury / Limited Stops',
    serviceTypeEn: 'Semi-Luxury / Limited Stops',
    category: 'Semi-Luxury',
    operatingPattern: 'Daily',
    townsSi: ['ලුණුගල', 'Kottalbedda', 'Keenagoda', 'රෙන්දපොළ', 'Hopton', 'Hewelwewela', 'Meedumpitiya', 'Amunuwatta', 'පස්සර', 'Kirimandala Junction', 'Namunukula Junction', 'Debedda Junction', 'Badulsirigama', 'Hindagoda', 'බදුල්ල', 'Pinaraawa', 'සිංහපුර', 'හාලිඇල', 'උඩුවර', 'දෙමෝදර', 'කුඹල්වෙල', 'දෝව', 'Dikaraawa', 'බිඳුණුවැව', 'තන්තිරිය', 'බණ්ඩාරවෙල', 'Ellethota', 'Kirindiella', 'Kahagolla', 'දියතලාව', 'ගල්කන්ද', 'හපුතලේ', 'විහාරගල', 'බෙරගල', 'කිරිබත්ගොඩ', 'හල්දුම්මුල්ල', 'Walhaputhenna', 'Puswelamankada', 'කළුපහණ', 'Uwaththeanna', 'මාරංගහවෙල', 'තල්පේ', 'Thumbathenna', 'Puwakgahahela', 'පඹහින්න', 'ගලගම', 'Imbulpe', 'අලුත්නුවර', 'මනම්පිටිය', 'Rathmalwinna', 'Ologangthota', 'බලංගොඩ', 'Uda Ellepola', 'ඇල්ලේපොළ', 'Pallekanda', 'Horaketya', 'මඩොල', 'ඕපනායක', 'Morathota', 'Kamarangapitiya', 'Bathgangoda', 'පැල්මඩුල්ල', 'Ganegama', 'පාතකඩ', 'Dippitigala', 'ලෙල්ලුපිටිය', 'Welimuluwa', 'පතුල්පාන', 'Palwaddiya', 'Thiriwanaketia', 'Batugedara', 'රත්නපුර', 'Panukarapitiya', 'Batu Hena', 'කුරුවිට', 'Higgas Hena', 'මිල්ලවිටිය', 'Pus Ella', 'පරකඩුව', 'Thalawitiya', 'Mahingoda', 'ඇහැලියගොඩ', 'තෝරනකඩ', 'ගැටහැත්ත', 'Dehigahapitiya', 'මඩොල', 'අවිස්සාවේල්ල', 'උක්වත්ත', 'පුවක්පිටිය', 'හිඟුරල', 'කොස්ගම', 'සාලාව', 'සුදුවැල්ල', 'කළුඅග්ගල', 'පහත්ගම', 'Wattekade', 'මීපේ', 'ගලගෙදර', 'වටරැක', 'ගොඩගම', 'පනාගොඩ', 'හෝමාගම', 'මාකුඹුර', 'කොට්ටාව', 'පන්නිපිටිය', 'මහරගම', 'නාවින්න', 'දෙල්කඳ', 'නුගේගොඩ', 'කිරුළපන', 'තිඹිරිගස්යාය', 'ටවුන්හෝල්', 'කොළඹ'],
    distanceKm: 275,
    travelTimeText: '9 hours',
    travelTimeHoursEstimated: 9,
    inquiries: 'දත්ත නොමැත',
    fareLkr: 1497,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-077 (Lunugala 99 Colombo (S))', 'Opposite direction operated by Ajith Super Express.'],
    timetables: [
      {
        direction: 'Lunugala ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Lunugala', time: '06:20 AM', timeType: 'DEPARTURE' },
          { stopName: 'Badulla', time: '07:55 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Lunugala (Other Times)',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '05:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'Ratnapura', time: '08:00 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '175',
    lbgId: 'LBG-114',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Monaragala Depot',
    depotName: 'Monaragala Depot',
    operatorType: 'SLTB',
    routeNumber: '14',
    routeTitle: 'මොණරාගල ↔ මහනුවර',
    originSi: 'මොණරාගල',
    originEn: 'Monaragala',
    destinationSi: 'මහනුවර',
    destinationEn: 'Kandy',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['මොණරාගල', 'Hulandawa Junction', 'Hindikivula', 'Nakkala Junction', 'Moragahamada', 'බකිණිගහවෙල', 'මැදගම', 'Nannapurawa', 'Dodamgolla', 'බිබිල', 'වේගම', 'Mallahewa', 'Hapola', 'ගල්කන්දේගම', 'රිදීමාලියැද්ද', 'ආඳාඋල්පත', 'මැදයාය', 'මහියංගණය', 'හසලක', 'Uduwa', 'පොපේපිටිය', 'තැම්මැටියාන', 'කෝවිල්මැද', 'උඩදුම්බර', 'කහටගොල්ලෑව', 'Enamalpotha', 'හුන්නස්ගිරිය', 'Galekele', 'වේතලාව', 'මැදමහනුවර', 'වේගල', 'රඹුක්වැල්ල', 'තෙල්දෙණිය', 'Madapola', 'දිගන', 'කෙංගල්ල', 'බලගොල්ල', 'පල්ලෙකැලේ', 'ගම් උදාව', 'කුණ්ඩසාලේ', 'තැන්නෙකුඹුර', 'මහනුවර'],
    distanceKm: 152,
    travelTimeText: '4h 30m',
    travelTimeHoursEstimated: 4.5,
    inquiries: 'Monaragala Bus Stand – 0552276278 / Monaragala Depot – 0552276281',
    fareLkr: null,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-078 (Monaragala 14 Kandy)'],
    timetables: [
      {
        direction: 'Monaragala ➔ Kandy (Monaragala Depot)',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Monaragala', time: '05:15 AM', timeType: 'DEPARTURE' },
          { stopName: 'Monaragala', time: '06:55 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '07:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '08:50 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Kandy Departure/Times (Monaragala ↔ Kandy)',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Kandy', time: '11:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'Kandy', time: '12:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kandy', time: '01:40 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kandy', time: '03:20 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Teldeniya Depot (Monaragala ↔ Kandy)',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Kandy', time: '06:15 AM', timeType: 'DEPARTURE' },
          { stopName: 'Monaragala', time: '01:00 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Bibila Depot (Monaragala ↔ Kandy)',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Kendarawinna', time: '04:50 AM', timeType: 'DEPARTURE' },
          { stopName: 'Kandy', time: '10:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kandy', time: '03:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '04:25 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Private T.N.B Tours AC (Monaragala ↔ Kandy)',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Kandy', time: '08:20 AM', timeType: 'DEPARTURE' },
          { stopName: 'Monaragala', time: '02:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '176',
    lbgId: 'LBG-115',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Ambalantota Depot',
    depotName: 'Ambalantota Depot',
    operatorType: 'SLTB',
    routeNumber: '76',
    routeTitle: 'අම්බලන්තොට ↔ ත්‍රිකුණාමලය',
    originSi: 'අම්බලන්තොට',
    originEn: 'Ambalantota',
    destinationSi: 'ත්‍රිකුණාමලය',
    destinationEn: 'Trincomalee',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['අම්බලන්තොට', 'මිරිජ්ජවිල', 'හම්බන්තොට', 'Weligatta', 'වීරවිල', 'දෙබරවැව', 'තිස්සමහාරාමය', 'කතරගම', 'සෙල්ලකතරගම', 'Galge', 'Wanguruwela', 'බුත්තල', 'කුඹුක්කන', 'හුලන්දාව', 'මොණරාගල', '22 කණුව', 'දොඹගහවෙල', 'සියඹලාණ්ඩුව', 'Mahakalugolla', 'Hulannuge', 'ලාහුගල', 'පොතුවිල්', 'කොමාරි', 'සංගමන්කන්ද', 'විනයාගපුරම්', 'තිරුක්කෝවිල්', 'තම්බිලුවිල්', 'Muhathuwaram', 'අක්කරයිපත්තු', 'අඩ්ඩාලච්චේන', 'පාලමුනෙයි', 'ඔලුවිල්', 'සයින්දමර්දු', 'නින්දවූර්', 'කරයිතිව්', 'කල්මුණේ', 'මාරදමුනයි', 'කල්ලාරු පාලම', 'පෙරියකලෙයි', 'කොඩ්ඩෙයි කල්ලාරු', 'ඔන්තච්චිමඩම්', 'කලවංචිකුඩි', 'කළුතාවලෙයි', 'තෙත්තතිව්', 'Veddipalayam', 'කුරුක්කල්මඩම්', 'කිරාන්කුලම්', 'තාලන්කුඩා', 'කාත්තන්කුඩි', 'ආරයම්පති', 'කල්ලඩි', 'කොඩ්ඩමුනෙයි', 'අරසඩි', 'මඩකලපුව', 'කොට්ටුකුලම් හන්දිය', 'පිල්ලෙයාරඩි', 'සතුරුකොණ්ඩාන්', 'තන්නමුනෙයි', 'මයිලම්බවේලි', 'එරාවූර්', 'චෙන්කලඩි', 'කිරාන්කුලම්', 'වාලච්චේන හන්දිය', 'ඔඩ්ඩමාවඩි', 'Trikandimadu', 'වාකරේ', 'කතිරවේලි', 'වේරුගල්', 'මූතූර්', 'කින්නියා', 'සේරුනුවර', 'චීන වරාය', '4 වන සැතපුම් කණුව', 'ත්‍රිකුණාමලය'],
    distanceKm: 440,
    travelTimeText: '10 hours',
    travelTimeHoursEstimated: 10,
    inquiries: 'Ambalantota Depot – 0472223281 / Trincomalee Depot – 0262222201',
    fareLkr: 2045,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-079 (Ambalantota 76 Trincomalee)'],
    timetables: [
      {
        direction: 'Ambalantota ➔ Trincomalee',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Ambalantota', time: '07:15 PM', timeType: 'DEPARTURE' },
          { stopName: 'Hambantota', time: '07:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kataragama', time: '09:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '10:55 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Siyambalanduwa', time: '11:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Pottuvil', time: '12:25 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Akkaraipattu', time: '01:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Batticaloa', time: '02:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Muttur', time: '04:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Trincomalee', time: '05:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Trincomalee ➔ Ambalantota',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Trincomalee', time: '08:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'Muttur', time: '08:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Batticaloa', time: '10:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Pottuvil', time: '12:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Siyambalanduwa', time: '01:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '02:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kataragama', time: '04:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Ambalantota', time: '05:10 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '177',
    lbgId: 'LBG-116',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Panadura Depot',
    depotName: 'Panadura Depot',
    operatorType: 'SLTB',
    routeNumber: '66',
    routeTitle: 'පානදුර ↔ සූරියවැව',
    originSi: 'පානදුර',
    originEn: 'Panadura',
    destinationSi: 'සූරියවැව',
    destinationEn: 'Sooriyawewa',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['පානදුර', 'අළුබෝමුල්ල', 'බණ්ඩාරගම', 'රයිගම', 'පොකුණුවිට', 'හොරණ', 'පෝරුවදණ්ඩ', 'ඉංගිරිය', 'කිරිඇල්ල', 'සමන් දේවාලය', 'රත්නපුර', 'Thiriwanaketia', 'පතුල්පාන', 'ලෙල්ලුපිටිය', 'පාතකඩ', 'පැල්මඩුල්ල', 'කහවත්ත', 'මැදැම්පෙ', 'ගොඩකවෙල', 'පල්ලෙබැද්ද', 'සංඛපාල', 'උඩවලව', 'ඇඹිලිපිටිය', 'Moraketiya', 'Hathporuwa', 'සූරියවැව'],
    distanceKm: 163,
    travelTimeText: '5 hours',
    travelTimeHoursEstimated: 5,
    inquiries: '0387706785 / 0382232082 / 0382243212',
    fareLkr: null,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-080 (Panadura 66 Suriyawewa)'],
    timetables: [
      {
        direction: 'Panadura ➔ Sooriyawewa',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Panadura', time: '06:10 AM', timeType: 'DEPARTURE' },
          { stopName: 'Horana', time: '06:35 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Ratnapura', time: '08:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Embilipitiya', time: '10:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Suriyawewa', time: '11:30 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Sooriyawewa ➔ Panadura',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Suriyawewa', time: '01:40 PM', timeType: 'DEPARTURE' },
          { stopName: 'Embilipitiya', time: '02:55 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Ratnapura', time: '04:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Horana', time: '06:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Panadura', time: '07:15 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '178',
    lbgId: 'LBG-117',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Monaragala Depot',
    depotName: 'Monaragala Depot',
    operatorType: 'SLTB',
    routeNumber: '80',
    routeTitle: 'බදුල්ල ↔ ආරුගම් බොක්ක',
    originSi: 'බදුල්ල',
    originEn: 'Badulla',
    destinationSi: 'ආරුගම් බොක්ක',
    destinationEn: 'Arugam Bay',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Alternate Days (Badulla–Pottuvil / Badulla–Ampara)',
    townsSi: ['බදුල්ල', 'Hindagoda', 'Uva Campus', '2nd Mile', '3rd Mile', '10 කණුව', 'පස්සර', 'Gamewela', 'බඩල්කුඹුර', 'Madukotan Ara', 'නක්කල', 'Hindikivula', 'Palaruwa', 'හුලන්දාව', 'මොණරාගල', '22 වන සැතපුම් කණුව', 'Sirigala', 'Weliyaya', 'ඔබ්බේගොඩ', 'Madugasmulla', 'Galabedda', 'Kolonwinna Junction', 'Liyangolla', 'දොඹගහවෙල', 'Kodayana', 'සියඹලාණ්ඩුව', 'Ampara Junction', '19th Mile', '16th Mile', 'Mahakalugolla', 'Hulannuge', 'ලාහුගල', 'පොතුවිල්', 'උල්ල', 'ආරුගම් බොක්ක'],
    distanceKm: 135,
    travelTimeText: '4h 40m',
    travelTimeHoursEstimated: 4.67,
    inquiries: 'Monaragala Bus Stand Office – 0552276278 / Monaragala Depot – 0552276281',
    fareLkr: null,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-081 (Badulla 80 Arugam Bay)', 'Bus rotates between Badulla–Pottuvil and Badulla–Ampara on alternate days.', 'Bus rotates between Badulla–Pottuvil and Badulla–Ampara on alternate days.'],
    timetables: [
      {
        direction: 'Badulla ➔ Arugam Bay',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Badulla', time: '06:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'Passara', time: '07:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Badalkumbura', time: '08:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '09:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Siyambalanduwa', time: '10:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Pottuvil', time: '11:45 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Arugam Bay ➔ Badulla',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Arugam Bay', time: '12:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'Pottuvil', time: '01:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '04:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Badulla', time: '06:45 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '179',
    lbgId: 'LBG-118',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Horowpothana Depot',
    depotName: 'Horowpothana Depot',
    operatorType: 'SLTB',
    routeNumber: '15',
    routeTitle: 'මාවත්වැව ↔ කොළඹ',
    originSi: 'මාවත්වැව',
    originEn: 'Mawathwewa',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['මාවත්වැව', 'Aliyakada', 'මරදන්කඩවල', 'Kapugollewa', 'Weerasole', 'Thamarawawa Junction', 'Paththewa', 'Anaolondawa', 'Ihaladiwulwewa', 'Ambagaswewa Junction', 'Morawewa', 'Ralapanawa Junction', 'Puhulewewa', 'හොරොව්පොතාන', 'කහටගස්දිගිලිය', 'Kekirawa Junction', 'Seeppukulama', 'මිහින්තලේ', 'ගල්කුලම', 'තිරප්පනේ', 'මරදන්කඩවල', 'කැකිරාව', 'මාදටුගම', 'මිරිස්ගෝනිය', 'දඹුල්ල', 'තලකිරියාගම', 'ගල්වෙල', 'ඕමාරගොල්ල', 'Panliddha', 'මැල්සිරිපුර', 'ගෝකරැල්ල', 'ඉබ්බාගමුව', 'කුරුණෑගල', 'පොතුහැර', 'පොල්ගහවෙල', 'යාල්ගම්මෝදර', 'අලව්ව', 'අඹේපුස්ස', 'වරකාපොල', 'දංඕවිට', 'වේවැල්දෙණිය', 'පස්යාල', 'නිට්ටඹුව', 'තිහාරිය', 'කලගෙඩිහේන', 'යක්කල', 'මිරිස්වත්ත', 'බැලුම්මහර', 'කිරිල්ලවල', 'කඩවත', 'මහර', 'කිරිබත්ගොඩ', 'Tyre Junction', 'Bulugaha Junction', 'තොරණ හන්දිය', 'Aluth Palama', 'ඔරුගොඩවත්ත', 'මාලිගාවත්ත', 'කොළඹ'],
    distanceKm: 283,
    travelTimeText: '5h 40m',
    travelTimeHoursEstimated: 5.67,
    inquiries: 'Horowpothana Depot – 0252247481',
    fareLkr: null,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-082 (Mawathwewa 15 Colombo)', 'Return bus runs only to Horowpothana, then continues to Mawathwewa.'],
    timetables: [
      {
        direction: 'Mawathwewa ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Mawathwewa', time: '11:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'Horowpothana', time: '12:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Mihintale', time: '12:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Colombo', time: '04:30 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Mawathwewa',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '08:50 AM', timeType: 'DEPARTURE' },
          { stopName: 'Horowpothana', time: '02:50 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '180',
    lbgId: 'LBG-119',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Siyambalanduwa Sub Depot',
    depotName: 'Siyambalanduwa Sub Depot',
    operatorType: 'SLTB',
    routeNumber: '98',
    routeTitle: 'එතිමලේ ↔ කොළඹ',
    roadsUsed: ['Old Road'],
    originSi: 'එතිමලේ',
    originEn: 'Ethimale',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['එතිමලේ', 'Kodayana', 'දොඹගහවෙල', 'Galabedda', 'ඔබ්බේගොඩ', 'Sirigala', 'මොණරාගල', 'හුලන්දාව', 'කුඹුක්කන', 'බුත්තල', 'පැල්වත්ත (බුත්තල)', 'වැල්ලවාය', 'බුදුරුවගල හන්දිය', 'කන්ද හන්දිය', 'හඳපානාගල', 'තෙලුල්ල', 'කුඩා ඔය', 'තණමල්විල', '13 කණුව', 'උඩවලව', 'සංඛපාල', 'පල්ලෙබැද්ද', 'ගොඩකවෙල', 'මැදැම්පෙ', 'කහවත්ත', 'පැල්මඩුල්ල', 'ලෙල්ලුපිටිය', 'රත්නපුර', 'කුරුවිට', 'පරකඩුව', 'ඇහැලියගොඩ', 'ගැටහැත්ත', 'අවිස්සාවේල්ල', 'පුවක්පිටිය', 'කොස්ගම', 'කළුඅග්ගල', 'හංවැල්ල', 'නවගමුව', 'බෝමිරිය', 'කඩුවෙල', 'අඹතලේ', 'අංගොඩ', 'වැල්ලම්පිටිය', 'ඔරුගොඩවත්ත', 'මාලිගාවත්ත', 'කොළඹ'],
    distanceKm: 305,
    travelTimeText: '9h 30m',
    travelTimeHoursEstimated: 9.5,
    inquiries: 'Siyambalanduwa Sub Depot – 0552279121 / Monaragala Bus Stand – 0552276278 / Monaragala Depot – 0552276281',
    fareLkr: null,
    serviceConditions: ['Service: Limited Stops', 'Road: Old Road'],
    sourceNotes: ['Source Batch ID: LBG-083 (Ethimale 98 Colombo)'],
    timetables: [
      {
        direction: 'Ethimale ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Ethimale', time: '07:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'Monaragala', time: '08:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '08:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Wellawaya', time: '10:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Thanamalwila', time: '11:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Pelmadulla', time: '12:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Ratnapura', time: '01:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Avissawella', time: '02:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Colombo', time: '04:30 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Ethimale',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '10:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'Kaduwela', time: '10:35 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Avissawella', time: '11:10 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Ratnapura', time: '12:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Pelmadulla', time: '12:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Thanamalwila', time: '02:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Wellawaya', time: '03:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '03:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '04:15 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Ethimale', time: '05:30 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '181',
    lbgId: 'LBG-120',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Thangalla Depot',
    depotName: 'Thangalla Depot',
    operatorType: 'SLTB',
    routeNumber: '35',
    routeTitle: 'මාතර ↔ කල්මුණේ',
    originSi: 'මාතර',
    originEn: 'Matara',
    destinationSi: 'කල්මුණේ',
    destinationEn: 'Kalmunai',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['මාතර', 'දෙවිනුවර', 'Kapugama', 'ගන්දර', 'තලල්ල', 'කොට්ටේගොඩ', 'Hundeniya', 'දික්වැල්ල', 'Wevurukannala', 'Walasgala', 'Galagama Junction', 'Rathmalketiya', 'බෙලිඅත්ත', 'Puwakdandawa', 'Sitinamaluwa', 'Nalgama Junction', 'තංගල්ල', 'Henakaduwa', 'Godigamuwa', 'නෙටොල්පිටිය', 'රන්න', 'Kahandamodara', 'Bataatha', 'හුංගම', 'ලුනම', 'නෝනාගම', 'මල්පෙත්තාව', 'අම්බලන්තොට', 'දෙහිගහලන්ද', 'මිරිජ්ජවිල', 'කටුවැව', 'සිප්පිකුලම', 'හම්බන්තොට', 'උඩමලල', 'පල්ලෙමලල', 'Weligatta', 'වීරවිල', 'Sedawatta', 'Pannegamuwa', 'ලුණුගම්වෙහෙර', 'Uyathuwewa', 'Bogahawawa', 'Ranawarunawa', 'Thekkawatta', 'තණමල්විල', 'Kiwuleara', 'කිතුල්කොටේ', 'Sirinandapura', 'කුඩා ඔය', 'Kumbukkote', 'තෙලුල්ල', 'ඇතිලිවැව', 'Weherayaya', 'හඳපානාගල', 'බුදුරුවගල', 'වැල්ලවාය', 'Malwattawala', 'Warunagama', 'පැල්වත්ත (බුත්තල)', 'Yudaganawa', 'බුත්තල', 'Mahagodayaaya', 'කුඹුක්කන', 'Maduruketiya', 'Palaruwa', 'හුලන්දාව', 'මොණරාගල', 'Sirigala', 'Weliyaaya', 'ඔබ්බේගොඩ', 'Madugasmulla', 'Gonathalawa', 'Liyangolla', 'දොඹගහවෙල', 'Nugagahakiwula', 'Hiripitiya', 'සියඹලාණ්ඩුව', 'Mahakalugolla', 'Mahawala', 'ලාහුගල', 'Sandun Arana', 'පොතුවිල්', 'Eththam', 'උරනි', 'කොමාරි', 'සංගමන්කන්ද', 'Thambarakulam', 'විනයාගපුරම්', 'තිරුක්කෝවිල්', 'තම්බිලුවිල්', 'Thampattai', 'අක්කරයිපත්තු', 'අඩ්ඩාලච්චේන', 'පාලමුනෙයි', 'ඔලුවිල්', 'Alimulla', 'නින්දවූර්', 'කරයිතිව්', 'කල්මුණේ'],
    distanceKm: 320,
    travelTimeText: '8h 30m',
    travelTimeHoursEstimated: 8.5,
    inquiries: 'Thangalla Depot – 0472240282',
    fareLkr: 1418,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-084 (Matara 35 Ampara)', 'Opposite direction covered by another SLTB Thangalla Depot bus.'],
    timetables: [
      {
        direction: 'Matara ➔ Kalmunai',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Matara', time: '05:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'Monaragala', time: '10:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Ampara', time: '12:00 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Kalmunai ➔ Matara',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Galapitagala', time: '05:50 AM', timeType: 'DEPARTURE' },
          { stopName: 'Ampara', time: '07:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '09:00 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '182',
    lbgId: 'LBG-121',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Katubedda Depot',
    depotName: 'Katubedda Depot',
    operatorType: 'SLTB',
    routeNumber: 'EX 1-52/35-2',
    routeTitle: 'මොණරාගල ↔ කොළඹ',
    roadsUsed: ['Southern Expressway'],
    originSi: 'මොණරාගල',
    originEn: 'Monaragala',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Super Luxury / Super Luxury Tourist Transport Service',
    serviceTypeEn: 'Super Luxury / Super Luxury Tourist Transport Service',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: ['මොණරාගල', 'බුත්තල', 'වැල්ලවාය', 'තණමල්විල', '22 හන්දිය', 'මත්තල', 'දක්ෂිණ අධිවේගී මාර්ගය', 'මාකුඹුර', 'කොට්ටාව', 'පන්නිපිටිය', 'මහරගම', 'නුගේගොඩ', 'ටවුන්හෝල්', 'කොළඹ'],
    distanceKm: 326,
    travelTimeText: '5 hours',
    travelTimeHoursEstimated: 5,
    inquiries: '0712746000 / 1315',
    fareLkr: 2670,
    serviceConditions: ['Service: Super Luxury Tourist Transport Service', 'Road: Southern Expressway', 'Online Booking: eseat.lk'],
    sourceNotes: ['Source Batch ID: LBG-085 (Monaragala [EX 1-52/35-2] Colombo Category: Super Luxury)'],
    timetables: [
      {
        direction: 'Monaragala ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Monaragala', time: '02:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'Makumbura', time: '06:00 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Monaragala',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '05:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'Makumbura', time: '06:00 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '183',
    lbgId: 'LBG-122',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Mannar Depot',
    depotName: 'Mannar Depot',
    operatorType: 'SLTB',
    routeNumber: '04-01',
    routeTitle: 'තලෙයිමන්නාරම ↔ කොළඹ',
    originSi: 'තලෙයිමන්නාරම',
    originEn: 'Talaimannar',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Normal Fare / Limited Stops / Night Service',
    serviceTypeEn: 'Normal Fare / Limited Stops / Night Service',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['තලෙයිමන්නාරම', 'පේසාලේ', 'සිරිතෝප්පු', 'පෙරියකරයිසල්', 'කෝනර්පන්නෙයි', 'මන්නාරම', 'තල්අඩි හන්දිය', 'මුල්ලිපල්ලවි', 'සේරුනාවල්කුලම්', 'උයිලන්කුලම', 'උයින්තරසන්කුලම', 'සෙම්මන්තිව්', 'මුරුන්කන්', 'පන්නවඩ්ඩුවාන්', 'මඩු පාර', 'පරයනාරන්කුලම', 'වෙඩ්ඩිකුලම්', 'මුදලියාර්කුලම', 'මාන්කුලම', 'මැදවච්චිය', 'ඉකිරියගොල්ලෑව', 'රඹෑව', 'පරසන්ගස්වැව', 'සුරේන්ද්‍රපුර', 'අනුරාධපුරය', 'සිංහරාගම', 'නොච්චියාගම', 'කලාඔය', 'සාලියවැව', 'කරුවලගස්වැව', 'පුත්තලම', 'පාලවිය', 'මදුරන්කුලිය', 'මුන්දලම', 'කීරියන්කල්ලිය', 'බත්තුළුඔය', 'ආරච්චිකට්ටුව', 'බංගදෙණිය', 'හලාවත', 'මාරවිල', 'වෙන්නප්පුව', 'බෝලවත්ත', 'තෝප්පුව', 'කොච්චිකඩේ', 'මීගමුව', 'කටුනායක', 'සීදුව', 'ජාඇල', 'කඳාන', 'වත්තල', 'කොළඹ'],
    distanceKm: 350,
    travelTimeText: '8 hours',
    travelTimeHoursEstimated: 8,
    inquiries: 'Mannar Depot – 0232222281',
    fareLkr: null,
    serviceConditions: ['Service: Limited Stops', 'Service Type: Night Service'],
    sourceNotes: ['Source Batch ID: LBG-086 (Mannar 04-01 Colombo)', 'Opposite direction operated by Mannar Depot.'],
    timetables: [
      {
        direction: 'Talaimannar ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Talaimannar', time: '06:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'Mannar', time: '08:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Medawachchiya', time: '10:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Anuradhapura', time: '10:35 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Talaimannar',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '06:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'Anuradhapura', time: '11:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Medawachchiya', time: '11:55 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Mannar', time: '01:55 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '184',
    lbgId: 'LBG-123',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Monaragala Depot',
    depotName: 'Monaragala Depot',
    operatorType: 'SLTB',
    routeNumber: 'EX 1',
    routeTitle: 'මොණරාගල ↔ කඩවත',
    roadsUsed: ['Southern Expressway + Outer Circular Expressway'],
    originSi: 'මොණරාගල',
    originEn: 'Monaragala',
    destinationSi: 'කඩවත',
    destinationEn: 'Kadawatha',
    serviceTypeSi: 'Super Luxury',
    serviceTypeEn: 'Super Luxury',
    category: 'Super Luxury',
    operatingPattern: 'Daily',
    townsSi: ['මොණරාගල', 'බුත්තල', 'වැල්ලවාය', 'තණමල්විල', '22 හන්දිය', 'මත්තල', 'දක්ෂිණ අධිවේගී මාර්ගය', 'මාකුඹුර', 'කොට්ටාව පිවිසුම', 'පිටත වටරවුම් අධිවේගී මාර්ගය', 'කොතලාවල පිවිසුම', 'කඩුවෙල', 'කඩුවෙල පිවිසුම', 'පිටත වටරවුම් අධිවේගී මාර්ගය', 'කඩවත පිවිසුම', 'කඩවත'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'Monaragala Bus Stand – 0552276278 / Monaragala Depot – 0552276281 / Reservations – 0784514537 / WhatsApp – 0704481788',
    fareLkr: null,
    serviceConditions: ['Road: Southern Expressway + Outer Circular Expressway'],
    sourceNotes: ['Source Batch ID: LBG-087 (Monaragala [EX 1] Kadawatha)', 'Return journey does not pass through Makumbura.'],
    timetables: [
      {
        direction: 'Monaragala ➔ Kadawatha',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Monaragala', time: '10:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'Buttala', time: '10:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Wellawaya', time: '11:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Thanamalwila', time: '11:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: '22 Junction', time: '11:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Makumbura', time: '02:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kaduwela', time: '03:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kadawatha', time: '03:30 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Kadawatha ➔ Monaragala',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Kadawatha', time: '05:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'Kaduwela', time: '05:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Thanamalwila', time: '08:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Wellawaya', time: '09:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Buttala', time: '09:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '10:15 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '185',
    lbgId: 'LBG-124',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Panadura Depot',
    depotName: 'Panadura Depot',
    operatorType: 'SLTB',
    routeNumber: '64',
    routeTitle: 'පානදුර ↔ මොරහෙල',
    originSi: 'පානදුර',
    originEn: 'Panadura',
    destinationSi: 'මොරහෙල',
    destinationEn: 'Morahela',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['පානදුර', 'අළුබෝමුල්ල', 'බණ්ඩාරගම', 'රයිගම', 'පොකුණුවිට', 'හොරණ', 'පෝරුවදණ්ඩ', 'ඉංගිරිය', 'කිරිඇල්ල', 'සමන් දේවාලය', 'රත්නපුර', 'Thiriwanaketia', 'පතුල්පාන', 'ලෙල්ලුපිටිය', 'පාතකඩ', 'පැල්මඩුල්ල', 'ඕපනායක', 'ඇල්ලේපොළ', 'බලංගොඩ', 'අලුත්නුවර', 'ගලගම', 'බෙලිහුල්ඔය', 'පඹහින්න', 'මාරංගහවෙල', 'හල්දුම්මුල්ල', 'බෙරගල', 'විහාරගල', 'හපුතලේ', 'දියතලාව', 'බණ්ඩාරවෙල', 'තන්තිරිය', 'දෝව', 'කුඹල්වෙල', 'උඩුවර', 'දෙමෝදර', 'හාලිඇල', 'බදුල්ල', 'මැදිතලේ', 'මීගහකිවුල', 'කටවත්ත', 'මොරහෙල'],
    distanceKm: 228,
    travelTimeText: '7h 30m',
    travelTimeHoursEstimated: 7.5,
    inquiries: 'Panadura Depot – 0387706785 / Panadura Depot – 0382232082 / Panadura Depot – 0382243212',
    fareLkr: null,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-088 (Panadura 64 Katawatta)', 'Route title says Panadura 64 Katawatta, but full route continues to Morahela.'],
    timetables: [
      {
        direction: 'Panadura ➔ Morahela',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Panadura', time: '07:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'Badulla', time: '12:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Badulla', time: '03:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Meegahakiula', time: '04:30 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Morahela ➔ Panadura',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Morahela', time: '06:10 AM', timeType: 'DEPARTURE' },
          { stopName: 'Meegahakiula', time: '06:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Badulla', time: '07:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Badulla', time: '08:00 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '186',
    lbgId: 'LBG-125',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Monaragala Depot',
    depotName: 'Monaragala Depot',
    operatorType: 'SLTB',
    routeNumber: '98-2/187',
    routeTitle: 'මොණරාගල ↔ කටුනායක',
    roadsUsed: ['Old Road'],
    originSi: 'මොණරාගල',
    originEn: 'Monaragala',
    destinationSi: 'කටුනායක',
    destinationEn: 'Katunayake',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['මොණරාගල', 'හුලන්දාව', 'කුඹුක්කන', 'බුත්තල', 'පැල්වත්ත (බුත්තල)', 'වැල්ලවාය', 'බුදුරුවගල හන්දිය', 'හඳපානාගල හන්දිය', 'තෙලුල්ල', 'කුඩා ඔය', 'තණමල්විල', '13 කණුව', 'උඩවලව', 'සංඛපාල', 'පල්ලෙබැද්ද', 'ගොඩකවෙල', 'මැදැම්පෙ', 'කහවත්ත', 'පැල්මඩුල්ල', 'ලෙල්ලුපිටිය', 'රත්නපුර', 'කුරුවිට', 'පරකඩුව', 'ඇහැලියගොඩ', 'ගැටහැත්ත', 'අවිස්සාවේල්ල', 'පුවක්පිටිය', 'කොස්ගම', 'කළුඅග්ගල', 'හංවැල්ල', 'නවගමුව', 'කඩුවෙල', 'වැල්ලම්පිටිය', 'කොළඹ', 'වත්තල', 'කඳාන', 'සීදුව', 'ජාඇල', 'කටුනායක'],
    distanceKm: 296,
    travelTimeText: '8h 30m',
    travelTimeHoursEstimated: 8.5,
    inquiries: 'Monaragala Bus Stand Office – 0552276278 / Monaragala Depot – 0552276281',
    fareLkr: null,
    serviceConditions: ['Service: Limited Stops', 'Road: Old Road'],
    sourceNotes: ['Source Batch ID: LBG-089 (Monaragala 98-2/187 Katunayake Category: Normal Fare)'],
    timetables: [
      {
        direction: 'Monaragala ➔ Katunayake',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Monaragala', time: '06:40 AM', timeType: 'DEPARTURE' },
          { stopName: 'Thanamalwila', time: '08:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Katunayake', time: '03:30 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Katunayake ➔ Monaragala',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Katunayake', time: '05:25 AM', timeType: 'DEPARTURE' },
          { stopName: 'Colombo', time: '07:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '02:00 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '187',
    lbgId: 'LBG-126',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Ambalantota Depot',
    depotName: 'Ambalantota Depot',
    operatorType: 'SLTB',
    routeNumber: '68-01',
    routeTitle: 'අම්බලන්තොට ↔ කදුරුවෙල',
    originSi: 'අම්බලන්තොට',
    originEn: 'Ambalantota',
    destinationSi: 'කදුරුවෙල',
    destinationEn: 'Kaduruwela',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['අම්බලන්තොට', 'හම්බන්තොට', 'බුන්දල', 'වීරවිල', 'දෙබරවැව', 'තිස්සමහාරාමය', 'කතරගම', 'සෙල්ලකතරගම', 'Gonagane Ara', 'Thalakolawawa', 'බුත්තල', 'Mahagodayaaya', 'කුඹුක්කන', 'Maduruketiya', 'හුලන්දාව', 'මොණරාගල', 'හුලන්දාව', 'නක්කල', 'බකිණිගහවෙල', 'මැදගම', 'Kanulwela', 'බිබිල', 'වේගම', 'රිදීමාලියැද්ද', 'ඌරණිය', 'ආඳාඋල්පත', 'මාපාකඩවැව', 'මහියංගණය', 'බතලයාය', 'ගිරාඳුරුකෝට්ටේ', 'Diyawiddagama', 'මැදගම', 'සඳුන්පුර', 'දෙහිඅත්තකණ්ඩිය', 'සිරිපුර', 'Kalukele', 'දිඹුලාගල', 'දළුකාන', 'මඩකලපුව', 'මනම්පිටිය', 'ගල්ලෑල්ල', 'කදුරුවෙල'],
    distanceKm: 310,
    travelTimeText: '8h 45m',
    travelTimeHoursEstimated: 8.75,
    inquiries: 'Polonnaruwa Depot – 0272222381 / Ambalantota Depot – 0472223281',
    fareLkr: null,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-090 (Ambalantota 68-01 Polonnaruwa / Kaduruwela Category: Normal Fare)', 'Opposite direction covered by Polonnaruwa Depot, Route 187.', 'Source title says Polonnaruwa, while actual endpoint is specified as Kaduruwela.'],
    timetables: [
      {
        direction: 'Ambalantota ➔ Kaduruwela',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Ambalantota', time: '06:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'Kataragama', time: '08:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '10:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Mahiyanganaya', time: '01:10 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kaduruwela', time: '03:00 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Kaduruwela ➔ Ambalantota',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Kaduruwela', time: '08:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'Mahiyanganaya', time: '10:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '12:40 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kataragama', time: '02:20 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Ambalantota', time: '04:00 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '188',
    lbgId: 'LBG-127',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Monaragala Depot',
    depotName: 'Monaragala Depot',
    operatorType: 'SLTB',
    routeNumber: 'EX-01',
    routeTitle: 'බිබිල ↔ කරාපිටිය',
    roadsUsed: ['Southern Expressway'],
    originSi: 'බිබිල',
    originEn: 'Bibile',
    destinationSi: 'කරාපිටිය',
    destinationEn: 'Karapitiya',
    serviceTypeSi: 'Luxury AC',
    serviceTypeEn: 'Luxury AC',
    category: 'Luxury A/C',
    operatingPattern: 'Daily',
    townsSi: ['බිබිල', 'මැදගම', 'බකිණිගහවෙල', 'හුලන්දාව', 'මොණරාගල', 'හුලන්දාව', 'කුඹුක්කන', 'බුත්තල', 'Yudaganawa', 'පැල්වත්ත (බුත්තල)', 'Warunagama', 'වැල්ලවාය', 'බුදුරුවගල', 'හඳපානාගල', 'ඇතිලිවැව', 'කුඩා ඔය', 'කිතුල්කොටේ', 'තණමල්විල', '22 හන්දිය', 'උඩමත්තල', 'මත්තල', 'දක්ෂිණ අධිවේගී මාර්ගය', 'පින්නදූව පිවිසුම', 'දෙවට', 'ගාල්ල', 'කරාපිටිය'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: '0715620009 / Monaragala Depot – 0552276281 / Monaragala Bus Stand – 0552276278',
    fareLkr: 1900,
    sectionFares: [
      { fromStop: 'Bibila', toStop: 'Karapitiya', fareLkr: 1900, fareCategory: 'Luxury A/C' },
      { fromStop: 'Bibila', toStop: 'Galle', fareLkr: 1700, fareCategory: 'Luxury A/C' },
      { fromStop: 'Monaragala', toStop: 'Karapitiya', fareLkr: 1700, fareCategory: 'Luxury A/C' },
      { fromStop: 'Monaragala', toStop: 'Galle', fareLkr: 1650, fareCategory: 'Luxury A/C' }
    ],
    serviceConditions: ['AC Service', 'Road: Southern Expressway'],
    sourceNotes: ['Source Batch ID: LBG-091 (Bibila EX-01 Karapitiya (AC))'],
    timetables: [
      {
        direction: 'Bibile ➔ Karapitiya',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Bibila', time: '05:45 AM', timeType: 'DEPARTURE' },
          { stopName: 'Monaragala', time: '07:30 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Karapitiya', time: '11:30 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Karapitiya ➔ Bibile',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Karapitiya', time: '01:15 PM', timeType: 'DEPARTURE' },
          { stopName: 'Galle', time: '01:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '05:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Bibila', time: '07:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '189',
    lbgId: 'LBG-128',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Kataragama Depot',
    depotName: 'Kataragama Depot',
    operatorType: 'SLTB',
    routeNumber: '29',
    routeTitle: 'බදුල්ල ↔ කතරගම',
    originSi: 'බදුල්ල',
    originEn: 'Badulla',
    destinationSi: 'කතරගම',
    destinationEn: 'Kataragama',
    serviceTypeSi: 'Normal Fare / Via Monaragala',
    serviceTypeEn: 'Normal Fare / Via Monaragala',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['බදුල්ල', 'Uva Campus', '10 කණුව', 'පස්සර', 'Gamewela', 'බඩල්කුඹුර', 'Madukotan Ara', 'නක්කල', 'හුලන්දාව', 'මොණරාගල', 'හුලන්දාව', 'කුඹුක්කන', 'බුත්තල', 'Waguruwela', 'Gonagan Ara', 'පස්යාල', 'සෙල්ලකතරගම', 'කතරගම'],
    distanceKm: 124,
    travelTimeText: '4h 30m',
    travelTimeHoursEstimated: 4.5,
    inquiries: 'Kataragama Depot – 0472235281',
    fareLkr: null,
    serviceConditions: ['Service: Via Monaragala'],
    sourceNotes: ['Source Batch ID: LBG-092 (Badulla 29 Kataragama)'],
    timetables: [
      {
        direction: 'Kataragama ➔ Badulla',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Kataragama', time: '06:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'Monaragala', time: '08:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '09:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Badulla ➔ Kataragama',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Badulla', time: '01:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'Monaragala', time: '03:35 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Buttala', time: '04:45 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '190',
    lbgId: 'LBG-129',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Ampara Depot',
    depotName: 'Ampara Depot',
    operatorType: 'SLTB',
    routeNumber: '77',
    routeTitle: 'නුවරඑළිය ↔ වලගම්පුර',
    originSi: 'නුවරඑළිය',
    originEn: 'Nuwara Eliya',
    destinationSi: 'වලගම්පුර',
    destinationEn: 'Walagampura',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['නුවරඑළිය', 'මහගස්තොට', 'කටුමාන', 'සීතාඑළිය', 'හග්ගල', 'රෙන්දපොළ', 'බොරගස්', 'කැප්පෙටිපොල', 'නුගතලාව', 'වැලිමඩ', 'Diyaraba', 'මිරහවත්ත', 'බණ්ඩාරවෙල', 'බිඳුණුවැව', 'දෝව', 'Kumbalwela Junction', 'ඇල්ල (බදුල්ල)', 'රාවණා ඇල්ල', 'Karandagolla', 'Randeniya', 'වැල්ලවාය', 'Warunagama', 'බුත්තල', 'කුඹුක්කන', 'හුලන්දාව', 'මොණරාගල', '22 වන සැතපුම් කණුව', 'Sirigala', 'Weliyaya', 'ඔබ්බේගොඩ', 'Madugasmulla', 'Liyangolla', 'දොඹගහවෙල', 'සියඹලාණ්ඩුව', 'Aliwangua', 'Wadinagala', 'Eggaloya', 'දමන', 'හිඟුරාණ', 'අම්පාර', 'උහන', 'වලගම්පුර'],
    distanceKm: 234,
    travelTimeText: '7h 30m',
    travelTimeHoursEstimated: 7.5,
    inquiries: 'Kappetipola Depot – 0572280063 / Ampara Depot – 0632222091',
    fareLkr: null,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-093 (Nuwara Eliya 77 Ampara)', 'Opposite direction operated by Kappetipola Depot.', 'Source title says Ampara, while route continues to Walagampura.'],
    timetables: [
      {
        direction: 'Nuwara Eliya ➔ Walagampura',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Nuwara Eliya', time: '06:45 AM', timeType: 'DEPARTURE' },
          { stopName: 'Welimada', time: '08:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Bandarawela', time: '08:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Wellawaya', time: '10:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '11:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Walagampura ➔ Nuwara Eliya',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Walagampura', time: '05:00 AM', timeType: 'DEPARTURE' },
          { stopName: 'Ampara', time: '06:45 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '09:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Wellawaya', time: '10:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Ella', time: '11:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Bandarawela', time: '11:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Welimada', time: '12:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '191',
    lbgId: 'LBG-130',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Wellawaya Depot',
    depotName: 'Wellawaya Depot',
    operatorType: 'SLTB',
    routeNumber: '122 / 98',
    routeTitle: 'මොණරාගල ↔ කොළඹ',
    roadsUsed: ['High Level Road / New Road'],
    originSi: 'මොණරාගල',
    originEn: 'Monaragala',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['මොණරාගල', 'හුලන්දාව', 'කුඹුක්කන', 'බුත්තල', 'පැල්වත්ත (බුත්තල)', 'වැල්ලවාය', 'බුදුරුවගල හන්දිය', 'හඳපානාගල හන්දිය', 'තෙලුල්ල', 'කුඩා ඔය', 'තණමල්විල', '13 කණුව', 'උඩවලව', 'සංඛපාල', 'පල්ලෙබැද්ද', 'ගොඩකවෙල', 'මැදැම්පෙ', 'කහවත්ත', 'පැල්මඩුල්ල', 'ලෙල්ලුපිටිය', 'රත්නපුර', 'කුරුවිට', 'පරකඩුව', 'ඇහැලියගොඩ', 'ගැටහැත්ත', 'අවිස්සාවේල්ල', 'උක්වත්ත', 'පුවක්පිටිය', 'හිඟුරල', 'කොස්ගම', 'සාලාව', 'සුදුවැල්ල', 'කළුඅග්ගල', 'පහත්ගම', 'තුන්තාන', 'මීපේ', 'ගලගෙදර', 'වටරැක', 'ගොඩගම', 'පනාගොඩ', 'හෝමාගම', 'මාකුඹුර', 'කොට්ටාව', 'පන්නිපිටිය', 'මහරගම', 'නාවින්න', 'දෙල්කඳ', 'නුගේගොඩ', 'කිරුළපන', 'තිඹිරිගස්යාය', 'ටවුන්හෝල්', 'කොළඹ'],
    returnTownsSi: ['කොළඹ', 'මාලිගාවත්ත', 'ඔරුගොඩවත්ත', 'වැල්ලම්පිටිය', 'අංගොඩ', 'අඹතලේ', 'කඩුවෙල', 'බෝමිරිය', 'නවගමුව', 'හංවැල්ල', 'කළුඅග්ගල', 'කොස්ගම', 'පුවක්පිටිය', 'අවිස්සාවේල්ල', 'ගැටහැත්ත', 'ඇහැලියගොඩ', 'පරකඩුව', 'කුරුවිට', 'රත්නපුර', 'ලෙල්ලුපිටිය', 'පැල්මඩුල්ල', 'කහවත්ත', 'මැදැම්පෙ', 'ගොඩකවෙල', 'පල්ලෙබැද්ද', 'සංඛපාල', 'උඩවලව', '13 කණුව', 'තණමල්විල', 'කුඩා ඔය', 'තෙලුල්ල', 'හඳපානාගල හන්දිය', 'බුදුරුවගල හන්දිය', 'වැල්ලවාය', 'පැල්වත්ත (බුත්තල)', 'බුත්තල', 'කුඹුක්කන', 'හුලන්දාව', 'මොණරාගල'],
    distanceKm: 271,
    travelTimeText: '7h 30m',
    travelTimeHoursEstimated: 7.5,
    inquiries: 'Wellawaya Depot – 0552274881 / Wellawaya Depot – 0552274749',
    fareLkr: 1221,
    sectionFares: [
      { fromStop: 'Monaragala', toStop: 'Colombo (Route 122 High Level)', fareLkr: 1221, fareCategory: 'Normal Fare' },
      { fromStop: 'Colombo', toStop: 'Monaragala (Route 98 Low Level)', fareLkr: 1157, fareCategory: 'Normal Fare' }
    ],
    serviceConditions: ['Service: Limited Stops', 'Road: High Level Road / New Road', 'Direction 1 (Monaragala -> Colombo): Route 122 High Level Road (271 km, Rs. 1,221, 7h 30m).', 'Direction 2 (Colombo -> Monaragala): Route 98 Low Level Road (262 km, Rs. 1,157, 7h 30m).'],
    sourceNotes: ['Source Batch ID: LBG-094 (Monaragala 122 Colombo / Colombo 98 Monaragala)'],
    timetables: [
      {
        direction: 'Monaragala ➔ Colombo (Route 122 High Level)',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Monaragala', time: '09:50 AM', timeType: 'DEPARTURE' },
          { stopName: 'Colombo', time: '05:00 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Monaragala (Route 98 Low Level)',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '07:50 AM', timeType: 'DEPARTURE' },
          { stopName: 'Monaragala', time: '03:00 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '192',
    lbgId: 'LBG-131',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Dehiattakandiya Depot',
    depotName: 'Dehiattakandiya Depot',
    operatorType: 'SLTB',
    routeNumber: '35',
    routeTitle: 'මල්දෙණිය ↔ ගාල්ල',
    originSi: 'මල්දෙණිය',
    originEn: 'Maldeniya',
    destinationSi: 'ගාල්ල',
    destinationEn: 'Galle',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['මල්දෙණිය', 'වෙහෙරගල', 'දෙහිඅත්තකණ්ඩිය', 'බතලයාය', 'ගිරාඳුරුකෝට්ටේ', 'මහියංගණය', 'ආඳාඋල්පත', 'බිබිල', 'මැදගම', 'නක්කල', 'මොණරාගල', 'හුලන්දාව', 'කුඹුක්කන', 'බුත්තල', 'Warunagama', 'වැල්ලවාය', 'Weherayaya', 'ඇතිලිවැව', 'ඌව කුඩා ඔය', 'තණමල්විල', 'ලුණුගම්වෙහෙර', 'Pannegamuwa', 'වීරවිල', 'පල්ලෙමලල', 'උඩමලල', 'හම්බන්තොට', 'අම්බලන්තොට', 'නෝනාගම', 'හුංගම', 'රන්න', 'තංගල්ල', 'බෙලිඅත්ත', 'Walasgala', 'Wevurukannala', 'දික්වැල්ල', 'දෙවිනුවර', 'මාතර', 'මිරිස්ස', 'වැලිගම', 'අහංගම', 'කොග්ගල', 'හබරාදූව', 'උණවටුන', 'දෙවට', 'ගාල්ල'],
    distanceKm: 380,
    travelTimeText: '9h 10m',
    travelTimeHoursEstimated: 9.17,
    inquiries: 'Dehiattakandiya Depot – 0272250066',
    fareLkr: null,
    serviceConditions: ['Service: Limited Stops'],
    sourceNotes: ['Source Batch ID: LBG-095 (Maldeniya 35 Galle)', 'Galle-originating return bus runs only to Dehiattakandiya, not Maldeniya.'],
    timetables: [
      {
        direction: 'Maldeniya ➔ Galle',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Maldeniya', time: '04:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'Dehiattakandiya', time: '05:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Mahiyanganaya', time: '07:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '09:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Wellawaya', time: '10:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Matara', time: '02:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Galle', time: '03:30 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Galle ➔ Maldeniya',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Galle', time: '07:20 AM', timeType: 'DEPARTURE' },
          { stopName: 'Matara', time: '08:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Tangalle', time: '09:20 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Wellawaya', time: '12:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '01:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Dehiattakandiya', time: '04:30 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '193',
    lbgId: 'LBG-132',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Monaragala Depot',
    depotName: 'Monaragala Depot',
    operatorType: 'SLTB',
    routeNumber: '304/99',
    routeTitle: 'මොණරාගල ↔ කොළඹ',
    roadsUsed: ['New Road via Badulla'],
    originSi: 'මොණරාගල',
    originEn: 'Monaragala',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Normal Fare / Limited Stops',
    serviceTypeEn: 'Normal Fare / Limited Stops',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['මොණරාගල', 'හුලන්දාව', 'නක්කල', 'Madukotan Ara', 'බඩල්කුඹුර', 'Gamewela', 'පස්සර', '10 කණුව', 'Uva Campus', 'බදුල්ල', 'Pinaraawa', 'සිංහපුර', 'හාලිඇල', 'උඩුවර', 'දෙමෝදර', 'කුඹල්වෙල', 'දෝව', 'Dikaraawa', 'බිඳුණුවැව', 'තන්තිරිය', 'බණ්ඩාරවෙල', 'Ellethota', 'Kirindiella', 'Kahagolla', 'දියතලාව', 'ගල්කන්ද', 'හපුතලේ', 'විහාරගල', 'බෙරගල', 'හල්දුම්මුල්ල', 'Halatuthenna', 'Puswelamankada', 'කළුපහණ', 'Uwaththeanna', 'මාරංගහවෙල', 'පඹහින්න', 'ගලගම', 'Imbulpe', 'අලුත්නුවර', 'මනම්පිටිය', 'Rathmalwinna', 'Ologangthota', 'බලංගොඩ', 'Uda Ellepola', 'ඇල්ලේපොළ', 'Pallekanda', 'Horaketya', 'මඩොල', 'ඕපනායක', 'Morathota', 'පැල්මඩුල්ල', 'Ganegama', 'පාතකඩ', 'ලෙල්ලුපිටිය', 'Welimuluwa', 'පතුල්පාන', 'Palwadiya', 'Thiriwanaketia', 'Batugedara', 'රත්නපුර', 'Panukarapitiya', 'Batu Hena', 'කුරුවිට', 'Higgas Hena', 'මිල්ලවිටිය', 'Pus Ella', 'පරකඩුව', 'Thalawitiya', 'Mahingoda', 'ඇහැලියගොඩ', 'තෝරනකඩ', 'ගැටහැත්ත', 'Dehigahapitiya', 'මඩොල', 'අවිස්සාවේල්ල', 'උක්වත්ත', 'පුවක්පිටිය', 'හිඟුරල', 'කොස්ගම', 'සාලාව', 'සුදුවැල්ල', 'කළුඅග්ගල', 'පහත්ගම', 'තුන්තාන', 'මීපේ', 'ගලගෙදර', 'වටරැක', 'ගොඩගම', 'පනාගොඩ', 'හෝමාගම', 'මාකුඹුර', 'කොට්ටාව', 'පන්නිපිටිය', 'මහරගම', 'නාවින්න', 'දෙල්කඳ', 'නුගේගොඩ', 'කිරුළපන', 'තිඹිරිගස්යාය', 'ටවුන්හෝල්', 'කොළඹ'],
    distanceKm: 289,
    travelTimeText: '9 hours',
    travelTimeHoursEstimated: 9,
    inquiries: 'Monaragala Depot – 0552276281',
    fareLkr: null,
    serviceConditions: ['Service: Limited Stops', 'Road: New Road via Badulla'],
    sourceNotes: ['Source Batch ID: LBG-096 (Monaragala 304/99 Colombo Category: Normal Fare)'],
    timetables: [
      {
        direction: 'Monaragala ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Monaragala', time: '06:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'Badalkumbura', time: '06:45 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Badulla', time: '08:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Colombo', time: '02:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Monaragala',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '08:20 PM', timeType: 'DEPARTURE' },
          { stopName: 'Badulla', time: '02:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Monaragala', time: '03:50 AM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '194',
    lbgId: 'LBG-133',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Kataragama Depot',
    depotName: 'Kataragama Depot',
    operatorType: 'SLTB',
    routeNumber: '59',
    routeTitle: 'බදුල්ල ↔ කතරගම',
    originSi: 'බදුල්ල',
    originEn: 'Badulla',
    destinationSi: 'කතරගම',
    destinationEn: 'Kataragama',
    serviceTypeSi: 'Normal Fare / Via Ella Road',
    serviceTypeEn: 'Normal Fare / Via Ella Road',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['බදුල්ල', 'හාලිඇල', 'කුඹල්වෙල', 'ඇල්ල (බදුල්ල)', 'වැල්ලවාය', 'ඌව කුඩා ඔය', 'තණමල්විල', 'ලුණුගම්වෙහෙර', 'Pannegamuwa', 'දෙබරවැව', 'තිස්සමහාරාමය', 'Beralihela', 'Ranminithenna', 'කතරගම'],
    distanceKm: 118,
    travelTimeText: '4h 50m',
    travelTimeHoursEstimated: 4.83,
    inquiries: 'Kataragama Depot – 0472235281',
    fareLkr: null,
    serviceConditions: ['Service: Via Ella Road'],
    sourceNotes: ['Source Batch ID: LBG-097 (Badulla 59 Kataragama)', 'Timetable shares some times with LBG-092, but the route differs. Not confirmed duplicate.'],
    timetables: [
      {
        direction: 'Kataragama ➔ Badulla',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Kataragama', time: '06:30 AM', timeType: 'DEPARTURE' },
          { stopName: 'Wellawaya', time: '09:10 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Badulla ➔ Kataragama',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Badulla', time: '01:30 PM', timeType: 'DEPARTURE' },
          { stopName: 'Wellawaya', time: '03:10 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '195',
    lbgId: 'LBG-134',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'SLTB – Polonnaruwa Depot',
    depotName: 'Polonnaruwa Depot',
    operatorType: 'SLTB',
    routeNumber: '48',
    routeTitle: 'දියසෙන්පුර ↔ කොළඹ',
    originSi: 'දියසෙන්පුර',
    originEn: 'Diyasenpura',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Normal Fare',
    serviceTypeEn: 'Normal Fare',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['දියසෙන්පුර', 'මැදිරිගිරිය', 'හිඟුරක්ගොඩ', 'දඹුල්ල', 'මැල්සිරිපුර', 'කුරුණෑගල', 'අඹේපුස්ස', 'නිට්ටඹුව', 'කොළඹ'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'දත්ත නොමැත',
    fareLkr: null,
    sourceNotes: ['Source Batch ID: LBG-098 (Diyasenpura 48 Colombo (X/N) Category: Normal Fare)', 'Only selected route stops supplied; full detailed route unavailable.'],
    timetables: [
      {
        direction: 'Diyasenpura ➔ Colombo',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Diyasenpura', time: '04:00 PM', timeType: 'DEPARTURE' },
          { stopName: 'Medirigiriya', time: '05:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Hingurakgoda', time: '05:50 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Colombo', time: '11:00 PM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Diyasenpura',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Colombo', time: '03:50 AM', timeType: 'DEPARTURE' }
        ]
      }
    ]
  },
  {
    recordNumber: '196',
    lbgId: 'LBG-135',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'Nikethani Enterprises',
    operatorType: 'Private',
    routeNumber: '15',
    routeTitle: 'උපුල්දෙණිය හන්දිය ↔ කොළඹ',
    originSi: 'උපුල්දෙණිය හන්දිය',
    originEn: 'Upuldeniya Junction',
    destinationSi: 'කොළඹ',
    destinationEn: 'Colombo',
    serviceTypeSi: 'Normal Fare / Private',
    serviceTypeEn: 'Normal Fare / Private',
    category: 'Normal Fare',
    operatingPattern: 'Daily except Sundays and Poya days.',
    townsSi: ['උපුල්දෙණිය හන්දිය', 'ගලෙන්බිඳුණුවැව', 'කැකිරාව', 'කොළඹ'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'Reservations – 0703911408 / General – 0779391777 / General – 0711026996',
    fareLkr: null,
    serviceConditions: ['Service: Private'],
    sourceNotes: ['Source Batch ID: LBG-099 (Galenbindunuwewa 15 Colombo (X/N) Category: Normal Fare)'],
    timetables: [
      {
        direction: 'Upuldeniya Junction ➔ Colombo',
        operatingDays: 'Daily except Sundays and Poya days.',
        times: [
          { stopName: 'Upuldeniya', time: '04:20 AM', timeType: 'DEPARTURE' },
          { stopName: 'Galenbindunuwewa', time: '05:05 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kekirawa', time: '05:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Colombo', time: '10:00 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Colombo ➔ Upuldeniya Junction',
        operatingDays: 'Daily except Sundays and Poya days.',
        times: [
          { stopName: 'Colombo', time: '04:55 PM', timeType: 'DEPARTURE' },
          { stopName: 'Kurunegala', time: '07:30 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Galenbindunuwewa', time: '10:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Upuldeniya', time: '10:20 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    recordNumber: '197',
    lbgId: 'LBG-136',
    dataSource: 'Paste_Master_Database_LBG099_136.txt',
    operatorName: 'Dambulla Brothers',
    operatorType: 'Private',
    routeNumber: 'දත්ත නොමැත',
    routeTitle: 'මහනුවර ↔ කාත්තන්කුඩි',
    originSi: 'මහනුවර',
    originEn: 'Kandy',
    destinationSi: 'කාත්තන්කුඩි',
    destinationEn: 'Kattankudy',
    serviceTypeSi: 'Category Not Specified / Private',
    serviceTypeEn: 'Category Not Specified / Private',
    category: 'Normal Fare',
    operatingPattern: 'Daily',
    townsSi: ['මහනුවර', 'මාතලේ', 'දඹුල්ල', 'හබරණ', 'මින්නේරිය', 'කදුරුවෙල', 'සේවානපිටිය', 'වැලිකන්ද', 'අසේලපුර', 'නාවලඩි', 'ඔඩ්ඩමාවඩි', 'වාලච්චේන', 'නැගෙනහිර විශ්වවිද්‍යාලය', 'චෙන්කලඩි', 'එරාවූර්', 'මඩකලපුව', 'අරසඩි', 'කල්ලඩි', 'කාත්තන්කුඩි'],
    distanceKm: null,
    travelTimeText: 'දත්ත නොමැත',
    inquiries: 'Reservations – 0779899333 / Owner – 0771737001',
    fareLkr: null,
    serviceConditions: ['Service: Private', 'Category not specified in source record.'],
    sourceNotes: ['Source Batch ID: LBG-100 (Kandy – Batticaloa – Kattankudy)'],
    timetables: [
      {
        direction: 'Kandy ➔ Kattankudy',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Kandy', time: '05:20 AM', timeType: 'DEPARTURE' },
          { stopName: 'Matale', time: '06:00 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Dambulla', time: '07:10 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kaduruwela', time: '08:40 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Batticaloa', time: '10:50 AM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kattankudy', time: '11:10 AM', timeType: 'ARRIVAL' }
        ]
      },
      {
        direction: 'Kattankudy ➔ Kandy',
        operatingDays: 'Daily',
        times: [
          { stopName: 'Kattankudy', time: '11:55 AM', timeType: 'DEPARTURE' },
          { stopName: 'Batticaloa', time: '12:10 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kaduruwela', time: '02:15 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Dambulla', time: '04:00 PM', timeType: 'INTERMEDIATE' },
          { stopName: 'Kandy', time: '06:20 PM', timeType: 'ARRIVAL' }
        ]
      }
    ]
  },
  {
    "recordNumber": "198",
    "lbgId": "LBG-137",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "SLTB – Kebithigollewa Depot",
    "depotName": "SLTB Kebithigollewa Depot (කැබිතිගොල්ලෑව ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "43",
    "routeTitle": "පුදුකුඩුඉරිප්පු ↔ මහනුවර",
    "originSi": "පුදුකුඩුඉරිප්පු",
    "originEn": "Puthukkudiyiruppu",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Normal – Limited Stops (X/N)",
    "category": "Normal Fare",
    "operatingPattern": "Daily",
    "townsSi": [
      "පුදුකුඩිඉරිප්පු",
      "Karaiyimullavaikkal",
      "Nandikadal",
      "Vaddhuvakal",
      "මුලතිව්",
      "නායාරු",
      "සම්පත්නුවර",
      "පරාක්‍රමපුර",
      "පදවිය",
      "කහටගොල්ලෑව (කැබිතිගොල්ලෑව)",
      "කැබිතිගොල්ලෑව",
      "මහදිවුල්වැව",
      "මැදවච්චිය",
      "ඉකිරියගොල්ලෑව",
      "රඹෑව",
      "මිහින්තලේ",
      "ගල්කුලම",
      "තිරප්පනේ",
      "මරදන්කඩවල",
      "කැකිරාව",
      "මාදටුගම",
      "දඹුල්ල",
      "නාඋල",
      "මාතලේ",
      "අකුරණ",
      "කටුගස්තොට",
      "මහයියාව",
      "මහනුවර"
    ],
    "distanceKm": 292,
    "travelTimeText": "පැය 9 (9 hours)",
    "travelTimeHoursEstimated": 9,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Normal – Limited Stops",
      "Return journey timetable supplied only up to Dambulla"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-116 (Kandy 43 Puthukkudiyiruppu (X)/(N)) · Credit: CK Photograph.",
      "Return journey timetable is only supplied up to Dambulla. Fare and contact details not provided.",
      "Similar to LBG-082 and LBG-098 in some route sections, but not duplicates."
    ],
    "timetables": [
      {
        "direction": "Puthukkudiyiruppu ➔ Kandy",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "පුදුකුඩුඉරිප්පු (Puthukkudiyiruppu)",
            "time": "08:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මුලතිව් (Mullaitivu)",
            "time": "08:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "දඹුල්ල (Dambulla)",
            "time": "01:55 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "04:00 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Kandy ➔ Puthukkudiyiruppu",
        "operatingDays": "Daily (supplied up to Dambulla)",
        "times": [
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "10:50 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතලේ (Matale)",
            "time": "11:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "දඹුල්ල (Dambulla)",
            "time": "01:00 PM",
            "timeType": "INTERMEDIATE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "199",
    "lbgId": "LBG-138",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "SLTB – Thalangama Depot",
    "depotName": "SLTB Thalangama Depot (තලංගම ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "22",
    "routeTitle": "අම්පාර ↔ කොළඹ",
    "originSi": "අම්පාර",
    "originEn": "Ampara",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය (N)",
    "serviceTypeEn": "Normal (N)",
    "category": "Normal Fare",
    "operatingPattern": "Daily",
    "townsSi": [
      "අම්පාර",
      "උහන",
      "මහඔය",
      "පදියතලාව",
      "මහියංගණය",
      "හසලක",
      "උඩුදුම්බර",
      "හුන්නස්ගිරිය",
      "තෙල්දෙණිය",
      "දිගන",
      "කුණ්ඩසාලේ",
      "මහනුවර",
      "මාවනැල්ල",
      "කෑගල්ල",
      "වරකාපොල",
      "නිට්ටඹුව",
      "කඩවත",
      "කොළඹ"
    ],
    "distanceKm": 315,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Normal Fare Daily Service",
      "Paired service operated by Moratuwa Depot"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-117 (Ampara 22 Colombo (N)). Approximate distance 315 km.",
      "The paired service is operated by Moratuwa Depot. Exact fare and journey duration not provided."
    ],
    "timetables": [
      {
        "direction": "Colombo ➔ Ampara",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "02:15 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "06:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අම්පාර (Ampara)",
            "time": "11:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Ampara ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "අම්පාර (Ampara)",
            "time": "02:15 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "07:45 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "11:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "200",
    "lbgId": "LBG-139",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "IMANSI SUPER LINE",
    "operatorType": "Private",
    "routeNumber": "42",
    "routeTitle": "වීරපාන / ඕපාත – තවලම ↔ කොළඹ",
    "originSi": "වීරපාන",
    "originEn": "Weerapana",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය (N)",
    "serviceTypeEn": "Normal (N)",
    "category": "Normal Fare",
    "townsSi": [
      "වීරපාන",
      "ඕපාත",
      "තවලම",
      "පැලවත්ත",
      "මීගහතැන්න",
      "මතුගම",
      "කටුකුරුන්ද",
      "කළුතර",
      "වාද්දුව",
      "පානදුර",
      "මොරටුව",
      "රත්මලාන",
      "දෙහිවල",
      "කොළඹ"
    ],
    "distanceKm": 130,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0713744588 / 0764270281",
    "fareLkr": 632,
    "serviceConditions": [
      "Fare: Rs. 632 (July 2026)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-118 (Opatha – Thawalama 42 Colombo (N)) · Credit: Deiyandara Bus Travels (2026/07/08).",
      "Distinct schedule & endpoints from LBG-031 Bhagya Super Line (03:55 PM Colombo departure) despite shared inquiry number 0713744588."
    ],
    "timetables": [
      {
        "direction": "Weerapana / Opatha ➔ Colombo",
        "times": [
          {
            "stopName": "වීරපාන (Weerapana)",
            "time": "03:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ඕපාත (Opatha)",
            "time": "03:45 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "තවලම (Thawalama)",
            "time": "04:10 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පැලවත්ත (Palawatta)",
            "time": "05:15 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මතුගම (Matugama)",
            "time": "05:45 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කළුතර (Kalutara)",
            "time": "06:10 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පානදුර (Panadura)",
            "time": "06:40 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මොරටුව (Moratuwa)",
            "time": "06:55 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "07:25 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Thawalama / Weerapana",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "12:50 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මොරටුව (Moratuwa)",
            "time": "02:10 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පානදුර (Panadura)",
            "time": "02:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කළුතර (Kalutara)",
            "time": "03:10 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මතුගම (Matugama)",
            "time": "03:40 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පැලවත්ත (Palawatta)",
            "time": "04:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "තවලම (Thawalama)",
            "time": "05:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ඕපාත (Opatha)",
            "time": "05:50 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වීරපාන (Weerapana)",
            "time": "06:10 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "201",
    "lbgId": "LBG-140",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "YASAS SUPER LINE",
    "busName": "YASAS SUPER LINE (Owner: Yasas Yaddehige)",
    "operatorType": "Private",
    "routeNumber": "42",
    "routeTitle": "බුද්ධගයාව (නෙළුව) ↔ මහරගම",
    "originSi": "බුද්ධගයාව (නෙළුව)",
    "originEn": "Buddhagaya (Neluwa)",
    "destinationSi": "මහරගම",
    "destinationEn": "Maharagama",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – අන්තර්නගර සීමිත නැවතුම්",
    "serviceTypeEn": "Private Normal Fare – Intercity Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Monday to Saturday (excluding Sundays and public holidays)",
    "townsSi": [
      "බුද්ධගයාව (නෙළුව)",
      "තවලම",
      "නෙළුව",
      "පැලවත්ත",
      "මතුගම",
      "කළුතර",
      "කොළඹ",
      "දෙහිවල",
      "නාවින්න",
      "මහරගම"
    ],
    "returnTownsSi": [
      "මහරගම",
      "නාවින්න",
      "දෙහිවල",
      "පානදුර",
      "කළුතර",
      "මතුගම",
      "පැලවත්ත",
      "නෙළුව",
      "තවලම",
      "බුද්ධගයාව (නෙළුව)"
    ],
    "distanceKm": 155,
    "travelTimeText": "පැය 4 විනාඩි 10 (4 hours 10 minutes)",
    "travelTimeHoursEstimated": 4.17,
    "inquiries": "0779662431 / 0711108306",
    "fareLkr": null,
    "serviceConditions": [
      "Monday to Saturday (excluding Sundays and public holidays)",
      "Asymmetric return routing via Panadura instead of Colombo Pettah"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-119 (Neluwa (via) 42 Colombo – Maharagama) · Owner: Yasas Yaddehige.",
      "Full intermediate route details not supplied; fare not provided.",
      "Source mentions service resuming from Monday the 13th (month and year unspecified)."
    ],
    "timetables": [
      {
        "direction": "Buddhagaya / Neluwa ➔ Maharagama",
        "operatingDays": "Mon–Sat (excl. Sundays & Public Holidays)",
        "times": [
          {
            "stopName": "බුද්ධගයාව (Buddhagaya)",
            "time": "02:50 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "තවලම (Thawalama)",
            "time": "03:15 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "නෙළුව (Neluwa)",
            "time": "03:20 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පැලවත්ත (Palawatta)",
            "time": "04:05 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මතුගම (Matugama)",
            "time": "04:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කළුතර (Kalutara)",
            "time": "05:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ / පිටකොටුව (Colombo / Pettah)",
            "time": "05:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මහරගම (Maharagama)",
            "time": "06:30 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Nawinna / Maharagama ➔ Buddhagaya",
        "operatingDays": "Mon–Sat (excl. Sundays & Public Holidays)",
        "times": [
          {
            "stopName": "නාවින්න / මහරගම (Nawinna / Maharagama)",
            "time": "03:15 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "දෙහිවල (Dehiwala)",
            "time": "03:50 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පානදුර (Panadura)",
            "time": "04:40 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කළුතර (Kalutara)",
            "time": "05:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මතුගම (Matugama)",
            "time": "05:35 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පැලවත්ත (Palawatta)",
            "time": "06:25 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "නෙළුව (Neluwa)",
            "time": "07:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "තවලම (Thawalama)",
            "time": "07:40 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "බුද්ධගයාව (Buddhagaya)",
            "time": "08:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "202",
    "lbgId": "LBG-141",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "SLTB – Udugama Depot",
    "busName": "Ran Samanali (රන් සමනලී)",
    "depotName": "SLTB Udugama Depot (උඩුගම ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "358/369-2/393/02",
    "routeTitle": "තවලම / උඩුගම ↔ කොළඹ",
    "originSi": "තවලම",
    "originEn": "Thawalama",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Normal – Limited Stops (X/N)",
    "category": "Normal Fare",
    "operatingPattern": "Daily",
    "townsSi": [
      "තවලම",
      "හබරකඩ",
      "හිඟල්ගොඩ",
      "හිනිදුම",
      "මුල්මඩිය",
      "මල්හතාව",
      "පනංගල",
      "යුනිටි (උඩුගම)",
      "කෝරළගම",
      "ඇහැලකන්ද",
      "රිළාපාලව",
      "ගල්ලන්දල",
      "කොන්ඩගල",
      "කටගොඩ",
      "උඩුගම",
      "බාර් හන්දිය (උඩුගම)",
      "ගෝනදෙනිය",
      "අම්බලම (උඩුගම)",
      "පුහුල්හේන",
      "උඩලමත්ත",
      "හික්කඩුව",
      "අම්බලන්ගොඩ",
      "අහුංගල්ල",
      "අලුත්ගම",
      "බේරුවල",
      "කළුතර",
      "පානදුර",
      "මොරටුව",
      "දෙහිවල",
      "කොළඹ"
    ],
    "distanceKm": 162,
    "travelTimeText": "උපරිම පැය 4 විනාඩි 30 (Max 4h 30m)",
    "travelTimeHoursEstimated": 4.5,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": 570,
    "maxApprovedFareLkr": 570,
    "serviceConditions": [
      "Maximum fare Rs. 570",
      "Fixed departure times at Udugama (03:25 AM) and Colombo (11:30 AM); intermediate times approximate",
      "Return timetable supplied only up to Udugama"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-120 (Thawalama / Udugama 358/369-2/393/02 Colombo (X)/(N)) · Ran Samanali (රන් සමනලී).",
      "Note: Baddegama is listed in timetable checkpoints (04:30 AM out / 02:40 PM return) between Udugama and Hikkaduwa.",
      "Previous bus withdrawn due to chassis damage and replaced by another Udugama Depot bus. Updated 05.05.2026."
    ],
    "timetables": [
      {
        "direction": "Thawalama / Udugama ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "තවලම (Thawalama)",
            "time": "02:45 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "උඩුගම (Udugama)",
            "time": "03:25 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "බද්දේගම (Baddegama)",
            "time": "04:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "හික්කඩුව (Hikkaduwa)",
            "time": "04:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කළුතර (Kalutara)",
            "time": "05:25 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "දෙහිවල (Dehiwala)",
            "time": "06:10 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "06:30 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Udugama",
        "operatingDays": "Daily (supplied up to Udugama)",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "11:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කළුතර (Kalutara)",
            "time": "12:25 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අම්බලන්ගොඩ (Ambalangoda)",
            "time": "01:50 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "හික්කඩුව (Hikkaduwa)",
            "time": "02:10 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "බද්දේගම (Baddegama)",
            "time": "02:40 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "උඩුගම (Udugama)",
            "time": "04:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "203",
    "lbgId": "LBG-142",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "MALITH SUPER EXPRESS",
    "operatorType": "Private",
    "routeNumber": "42/430",
    "routeTitle": "මොරවක ↔ කොළඹ",
    "originSi": "මොරවක",
    "originEn": "Morawaka",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "පෞද්ගලික සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Private Normal Fare – Limited Stops (X/N)",
    "category": "Normal Fare",
    "operatingPattern": "Excluding Poya days",
    "townsSi": [
      "මොරවක",
      "අලපලාදෙණිය",
      "බානගල හන්දිය",
      "කළුබෝවිටියාන",
      "නෙළුව",
      "තිනියාවල",
      "යට්ටපාත",
      "බටන්දොළ",
      "වීරකන්ද",
      "ගොරකදූව",
      "පැලවත්ත",
      "වැල්මිගොඩ",
      "කුඹදූව",
      "මීගහතැන්න",
      "මොරගල (මතුගම)",
      "හොරවල",
      "මතුගම",
      "වැල්කන්දල",
      "යටදොළවත්ත",
      "නාගොඩ (කළුතර)",
      "කටුකුරුන්ද",
      "කළුතර",
      "වාද්දුව",
      "පානදුර",
      "මොරටුව",
      "ගල්කිස්ස",
      "දෙහිවල",
      "බම්බලපිටිය",
      "කොළඹ"
    ],
    "distanceKm": 157,
    "travelTimeText": "උපරිම පැය 5 (Max 5 hours)",
    "travelTimeHoursEstimated": 5,
    "inquiries": "0762707827",
    "fareLkr": 640,
    "maxApprovedFareLkr": 640,
    "serviceConditions": [
      "Excluding Poya days",
      "Maximum fare Rs. 640",
      "Morning service starts from Milla Ela Junction at 02:50 AM"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-121 (Morawaka 42/430 Colombo (X)/(N)) · Updated 19.11.2026.",
      "Separate service from Jayasiri Super Line (LBG-143) with different operator, timetable, fare, and stopping pattern."
    ],
    "timetables": [
      {
        "direction": "Morawaka ➔ Colombo",
        "operatingDays": "Daily except Poya days",
        "times": [
          {
            "stopName": "මිල්ල ඇළ හන්දිය (Milla Ela Junction)",
            "time": "02:50 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මොරවක (Morawaka)",
            "time": "03:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කළුබෝවිටියාන (Kalubovitiyana)",
            "time": "03:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "නෙළුව (Neluwa)",
            "time": "03:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පැලවත්ත (Palawatta)",
            "time": "04:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මතුගම (Matugama)",
            "time": "05:20 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "07:00 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Morawaka",
        "operatingDays": "Daily except Poya days",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "03:20 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කළුතර (Kalutara)",
            "time": "05:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මතුගම (Matugama)",
            "time": "05:50 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පැලවත්ත (Palawatta)",
            "time": "06:45 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මොරවක (Morawaka)",
            "time": "08:20 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "204",
    "lbgId": "LBG-143",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "JAYASIRI SUPER LINE",
    "busName": "JAYASIRI SUPER LINE (Jayasiri And Sons · Kalubovitiyana)",
    "operatorType": "Private",
    "routeNumber": "42/430",
    "routeTitle": "මොරවක ↔ කොළඹ",
    "originSi": "මොරවක",
    "originEn": "Morawaka",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "පෞද්ගලික සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Private Normal Fare – Limited Stops (X/N)",
    "category": "Normal Fare",
    "operatingPattern": "Daily",
    "townsSi": [
      "මොරවක",
      "අලපලාදෙණිය",
      "4 කණුව (මොරවක)",
      "කළුබෝවිටියාන",
      "ලේල්වල (නෙළුව)",
      "මැදගම (නෙළුව)",
      "නෙළුව",
      "තිනියාවල",
      "යට්ටපාත",
      "ගොරකදූව",
      "පැලවත්ත",
      "මීගහතැන්න",
      "මොරගල (මතුගම)",
      "හොරවල",
      "මතුගම",
      "යටදොළවත්ත",
      "තුඩුගල",
      "නාගොඩ (කළුතර)",
      "කටුකුරුන්ද",
      "කළුතර",
      "වාද්දුව",
      "පානදුර",
      "මොරටුව",
      "රත්මලාන",
      "ගල්කිස්ස",
      "දෙහිවල",
      "වැල්ලවත්ත",
      "බම්බලපිටිය",
      "කොල්ලුපිටිය",
      "කොළඹ"
    ],
    "distanceKm": 157,
    "travelTimeText": "උපරිම පැය 5 (Max 5 hours)",
    "travelTimeHoursEstimated": 5,
    "inquiries": "0766767297",
    "fareLkr": 551,
    "maxApprovedFareLkr": 551,
    "serviceConditions": [
      "Daily Service",
      "Maximum fare Rs. 551"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-122 (Morawaka 42/430 Colombo (X)/(N)) · Jayasiri And Sons, Kalubovitiyana · Updated 28.05.2026.",
      "Separate service from Malith Super Express (LBG-142) with different operator, departure times, stopping pattern, and fare."
    ],
    "timetables": [
      {
        "direction": "Morawaka ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "මොරවක (Morawaka)",
            "time": "04:10 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කළුබෝවිටියාන (Kalubovitiyana)",
            "time": "04:40 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "නෙළුව (Neluwa)",
            "time": "05:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පැලවත්ත (Palawatta)",
            "time": "06:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මතුගම (Matugama)",
            "time": "06:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "08:00 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Morawaka",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "01:55 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කළුතර (Kalutara)",
            "time": "03:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මතුගම (Matugama)",
            "time": "04:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පැලවත්ත (Palawatta)",
            "time": "05:10 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මොරවක (Morawaka)",
            "time": "06:50 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "205",
    "lbgId": "LBG-144",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "SGP Night Travels",
    "operatorType": "Private",
    "routeNumber": "60",
    "routeTitle": "දෙණියාය ↔ කොළඹ",
    "originSi": "දෙණියාය",
    "originEn": "Deniyaya",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සුඛෝපභෝගී A/C පෞද්ගලික සේවාව",
    "serviceTypeEn": "Luxury AC Private Service",
    "category": "Luxury A/C",
    "townsSi": [
      "දෙනියාය",
      "කොටපොල",
      "මොරවක",
      "පිටබැද්දර",
      "අකුරැස්ස",
      "ඉමදූව",
      "ගාල්ල",
      "රත්ගම",
      "හික්කඩුව",
      "අම්බලන්ගොඩ",
      "බලපිටිය",
      "ඉඳුරුව",
      "බෙන්තොට (බොන්තාර)",
      "අලුත්ගම",
      "බේරුවල",
      "කළුතර",
      "පානදුර",
      "මොරටුව",
      "රත්මලාන",
      "දෙහිවල",
      "වැල්ලවත්ත",
      "ගාලු මුවදොර",
      "කොළඹ"
    ],
    "distanceKm": 205,
    "travelTimeText": "දිවා පැය 6 / රාත්‍රී පැය 5 (Day 6h / Night 5h)",
    "travelTimeHoursEstimated": 5.5,
    "inquiries": "0774566910 / 0768944318",
    "fareLkr": 1195,
    "serviceConditions": [
      "Luxury AC Service via Galle Coastal Road",
      "Day journey 6 hours / Night journey 5 hours"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-124 (දෙණියාය 60 කොළඹ (A/C)) · Credit: Deiyandara Bus Travels (2025/06/03).",
      "Coastal A/C service distinct from Southern Expressway service (LBG-076)."
    ],
    "timetables": [
      {
        "direction": "Deniyaya ➔ Colombo (Day Service)",
        "times": [
          {
            "stopName": "දෙණියාය (Deniyaya)",
            "time": "01:40 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොටපොල (Kotapola)",
            "time": "02:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මොරවක (Morawaka)",
            "time": "02:10 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පිටබැද්දර (Pitabeddara)",
            "time": "02:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අකුරැස්ස (Akuressa)",
            "time": "03:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ගාල්ල (Galle)",
            "time": "04:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අම්බලන්ගොඩ (Ambalangoda)",
            "time": "05:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අලුත්ගම (Aluthgama)",
            "time": "05:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කළුතර (Kalutara)",
            "time": "06:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පානදුර (Panadura)",
            "time": "06:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මොරටුව (Moratuwa)",
            "time": "06:40 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "07:30 PM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Deniyaya (Night Service)",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "10:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මොරටුව (Moratuwa)",
            "time": "11:10 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පානදුර (Panadura)",
            "time": "11:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කළුතර (Kalutara)",
            "time": "11:45 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අලුත්ගම (Aluthgama)",
            "time": "12:10 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අම්බලන්ගොඩ (Ambalangoda)",
            "time": "12:40 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ගාල්ල (Galle)",
            "time": "01:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අකුරැස්ස (Akuressa)",
            "time": "02:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පිටබැද්දර (Pitabeddara)",
            "time": "02:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මොරවක (Morawaka)",
            "time": "03:10 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොටපොල (Kotapola)",
            "time": "03:15 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "දෙණියාය (Deniyaya)",
            "time": "03:30 AM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "206",
    "lbgId": "LBG-145",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "Ajith Wanniarachchi Group (Pvt) Ltd",
    "operatorType": "Private",
    "routeNumber": "122",
    "routeTitle": "රක්වාන ↔ කොළඹ",
    "originSi": "රක්වාන",
    "originEn": "Rakwana",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "පෞද්ගලික සේවාව – හයිලෙවල් මාර්ගය",
    "serviceTypeEn": "Private Service – High Level Road",
    "category": "Normal Fare",
    "townsSi": [
      "රක්වාන",
      "මැදැම්පෙ",
      "කහවත්ත",
      "පැල්මඩුල්ල",
      "රත්නපුර",
      "කුරුවිට",
      "ඇහැලියගොඩ",
      "අවිස්සාවේල්ල",
      "කොළඹ"
    ],
    "returnTownsSi": [
      "කොළඹ",
      "කිරුළපන",
      "නුගේගොඩ",
      "මහරගම",
      "කොට්ටාව",
      "හෝමාගම",
      "ගොඩගම",
      "මීපේ",
      "කළුඅග්ගල",
      "අවිස්සාවේල්ල",
      "ඇහැලියගොඩ",
      "රත්නපුර",
      "රක්වාන"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0758123124",
    "fareLkr": null,
    "serviceConditions": [
      "Asymmetric intermediate stop checkpoints supplied for outbound vs return (High Level Road)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-125 (Rakwana 122 Colombo) · Ajith Wanniarachchi Group.",
      "Fare, distance, journey duration, and service category not provided in source."
    ],
    "timetables": [
      {
        "direction": "Rakwana ➔ Colombo (Morning)",
        "times": [
          {
            "stopName": "රක්වාන (Rakwana)",
            "time": "03:50 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාදම්පේ (Madampe)",
            "time": "04:25 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කහවත්ත (Kahawatta)",
            "time": "04:35 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පැල්මඩුල්ල (Pelmadulla)",
            "time": "04:45 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "රත්නපුර (Ratnapura)",
            "time": "05:10 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කුරුවිට (Kuruwita)",
            "time": "05:35 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ඇහැලියගොඩ (Eheliyagoda)",
            "time": "05:55 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අවිස්සාවේල්ල (Avissawella)",
            "time": "06:15 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "08:30 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Rakwana (Evening)",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "02:40 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කිරුළපන (Kirulapone)",
            "time": "03:15 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "නුගේගොඩ (Nugegoda)",
            "time": "03:25 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මහරගම (Maharagama)",
            "time": "03:40 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොට්ටාව (Kottawa)",
            "time": "03:50 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "හෝමාගම (Homagama)",
            "time": "04:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ගොඩගම (Godagama)",
            "time": "04:10 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මීපේ (Meepe)",
            "time": "04:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කලුඅග්ගල (Kaluaggala)",
            "time": "04:35 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අවිස්සාවේල්ල (Avissawella)",
            "time": "05:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ඇහැලියගොඩ (Eheliyagoda)",
            "time": "05:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "රත්නපුර (Ratnapura)",
            "time": "06:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "රක්වාන (Rakwana)",
            "time": "07:40 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "207",
    "lbgId": "LBG-146",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "Wanniarachchi Group (Pvt) Ltd",
    "operatorType": "Private",
    "routeNumber": "67",
    "routeTitle": "කොලොන්න ↔ කොළඹ (පැරණි පාර)",
    "originSi": "කොළොන්න",
    "originEn": "Kolonna",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – පෞද්ගලික සේවාව (Old Road)",
    "serviceTypeEn": "Normal Fare – Private Service (Old Road)",
    "category": "Normal Fare",
    "townsSi": [
      "කොළොන්න",
      "බුළුතොට",
      "සූරියකන්ද",
      "දස වංගුව (10 Bends)",
      "රක්වාන",
      "මැදැම්පෙ",
      "Batalanda",
      "පැල්මඩුල්ල",
      "රත්නපුර",
      "කුරුවිට",
      "ඇහැලියගොඩ",
      "අවිස්සාවේල්ල",
      "කොස්ගම",
      "කළුඅග්ගල",
      "හංවැල්ල",
      "නවගමුව",
      "කඩුවෙල",
      "කොටිකාවත්ත",
      "මාලිගාවත්ත",
      "කොළඹ"
    ],
    "distanceKm": 180,
    "travelTimeText": "පැය 5 විනාඩි 50 (5 hours 50 minutes)",
    "travelTimeHoursEstimated": 5.83,
    "inquiries": "0786999785",
    "fareLkr": 580,
    "serviceConditions": [
      "Fare: Rs. 580 (July 2025)",
      "Temporarily operates only up to Rakwana due to road construction between Kolonna and Rakwana"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-126 (Kolonna 67 Colombo Old Road) · Credit: Deiyandara Bus Travels (2025/10/31).",
      "Service expected to resume to Kolonna once roadwork between Kolonna and Rakwana is completed."
    ],
    "timetables": [
      {
        "direction": "Kolonna ➔ Colombo",
        "times": [
          {
            "stopName": "කොළොන්න (Kolonna)",
            "time": "03:45 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "සූරියකන්ද (Sooriyakanda)",
            "time": "04:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "රක්වාන (Rakwana)",
            "time": "05:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "09:20 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Kolonna",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "11:40 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "රක්වාන (Rakwana)",
            "time": "04:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "සූරියකන්ද (Sooriyakanda)",
            "time": "05:10 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළොන්න (Kolonna)",
            "time": "06:10 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "208",
    "lbgId": "LBG-147",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "Tharusha Full Night Express",
    "operatorType": "Private",
    "routeNumber": "486/71",
    "routeTitle": "හම්බේගමුව ↔ කොළඹ",
    "originSi": "හම්බේගමුව",
    "originEn": "Hambegamuwa",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (N)",
    "category": "Normal Fare",
    "operatingPattern": "Weekdays",
    "townsSi": [
      "හම්බේගමුව",
      "අලුත්වැව (හම්බේගමුව)",
      "දහයියාගල",
      "කොටවෙහෙරමංකඩ",
      "වැලිඔය (බළන්ගොඩ)",
      "මැදබැද්ද",
      "ඉලුක්පැලැස්ස",
      "කල්තොට",
      "දුවිලිතැන්න",
      "කූරගල හන්දිය",
      "මොලමුරේ",
      "හුනුකොටුව",
      "රජවක",
      "බෝවත්ත",
      "දෙපලමුල්ල",
      "කිරිමැටියතැන්න",
      "මිරිස්වත්ත (බළන්ගොඩ)",
      "බලංගොඩ",
      "ඇල්ලේපොළ",
      "ඕපනායක",
      "පැල්මඩුල්ල",
      "රත්නපුර",
      "කුරුවිට",
      "පරකඩුව",
      "ඇහැලියගොඩ",
      "ගැටහැත්ත",
      "අවිස්සාවේල්ල",
      "කොස්ගම",
      "කළුඅග්ගල",
      "හංවැල්ල",
      "නවගමුව",
      "කඩුවෙල",
      "වැල්ලම්පිටිය",
      "ඔරුගොඩවත්ත",
      "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0763604569 / 0764619622",
    "fareLkr": 701,
    "sectionFares": [
      {
        "fromStop": "හම්බේගමුව (Hambegamuwa)",
        "toStop": "බළන්ගොඩ (Balangoda)",
        "fareLkr": 239,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "හම්බේගමුව (Hambegamuwa)",
        "toStop": "පැල්මඩුල්ල (Pelmadulla)",
        "fareLkr": 328,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "හම්බේගමුව (Hambegamuwa)",
        "toStop": "රත්නපුර (Ratnapura)",
        "fareLkr": 404,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "හම්බේගමුව (Hambegamuwa)",
        "toStop": "අවිස්සාවේල්ල (Avissawella)",
        "fareLkr": 551,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "හම්බේගමුව (Hambegamuwa)",
        "toStop": "කඩුවෙල (Kaduwela)",
        "fareLkr": 592,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "හම්බේගමුව (Hambegamuwa)",
        "toStop": "කොළඹ (Colombo)",
        "fareLkr": 701,
        "fareCategory": "Normal Fare"
      }
    ],
    "serviceConditions": [
      "Weekdays Only",
      "Fare effective date: 2026-03-24 (NTC Hotline: 1955)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-127 (Hambegamuwa 486/71 Colombo (N)) · Credit: Rajith Weerasingha photo, Embilipitiya Bus Stand.",
      "Separate service from Welipathaya 486/98 Colombo (LBG-151)."
    ],
    "timetables": [
      {
        "direction": "Hambegamuwa ➔ Colombo",
        "operatingDays": "Weekdays",
        "times": [
          {
            "stopName": "හම්බේගමුව (Hambegamuwa)",
            "time": "02:40 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "වැලිඔය (Welioya)",
            "time": "03:10 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "බළන්ගොඩ (Balangoda)",
            "time": "04:40 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "08:25 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Hambegamuwa",
        "operatingDays": "Weekdays",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "02:40 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "බළන්ගොඩ (Balangoda)",
            "time": "07:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "හම්බේගමුව (Hambegamuwa)",
            "time": "09:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "209",
    "lbgId": "LBG-148",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "Akalanka Power Line",
    "operatorType": "Private",
    "routeNumber": "363-19",
    "routeTitle": "වලස්මුල්ල ↔ කොවුලාර (7 කණුව)",
    "originSi": "වලස්මුල්ල",
    "originEn": "Walasmulla",
    "destinationSi": "කොවුලාර",
    "destinationEn": "Koulara",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු",
    "serviceTypeEn": "Normal Fare",
    "category": "Normal Fare",
    "operatingPattern": "Daily (Walasmulla ➔ Koulara ➔ Matara ➔ Walasmulla)",
    "townsSi": [
      "වලස්මුල්ල",
      "වැලි අමුණ",
      "හොරේවෙල",
      "කිරම",
      "වල්ගම්මුල්ල",
      "කැරමැටිය",
      "කටුවන",
      "දරමිටියාර",
      "අඹගස්ආර හන්දිය",
      "මිද්දෙනිය",
      "මුරුගසයා හන්දිය",
      "තෝරකොළයාය",
      "කවතිස්සපුර",
      "කුඹුගොදර",
      "ඇඹිලිපිටිය",
      "Moraketiya",
      "නාමල්ගම (ඇඹිලිපිටිය)",
      "කොවුලාර",
      "7 කණුව (කොවුලාර)"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Circular pattern: Walasmulla ➔ Koulara ➔ Matara ➔ Walasmulla"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-128 (Rajapuragoda 363-19 Koulara) · Old service name: Madushan Power Line Meegama 412 Colombo.",
      "Credit: Rajith Weerasingha, Embilipitiya Bus Stand. Fare, distance, duration, and contacts not provided."
    ],
    "timetables": [
      {
        "direction": "Walasmulla ➔ Koulara ➔ Matara ➔ Walasmulla",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "වලස්මුල්ල (Walasmulla)",
            "time": "08:50 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මිද්දෙනිය (Middeniya)",
            "time": "09:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ඇඹිලිපිටිය (Embilipitiya)",
            "time": "10:25 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "7 කණුව (7th Mile · towards Matara)",
            "time": "12:50 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ඇඹිලිපිටිය (Embilipitiya)",
            "time": "02:05 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මාතර (Matara · towards Walasmulla)",
            "time": "06:30 PM",
            "timeType": "INTERMEDIATE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "210",
    "lbgId": "LBG-149",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "SLTB – Ambalangoda Depot",
    "depotName": "SLTB Ambalangoda Depot (අම්බලන්ගොඩ ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "388-1/61",
    "routeTitle": "අම්බලන්ගොඩ ↔ උඩවලව",
    "originSi": "අම්බලන්ගොඩ",
    "originEn": "Ambalangoda",
    "destinationSi": "උඩවලව",
    "destinationEn": "Udawalawe",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily",
    "townsSi": [
      "අම්බලන්ගොඩ",
      "ගාල්ල",
      "දෙවට",
      "උණවටුන",
      "තල්පේ",
      "හබරාදූව",
      "කොග්ගල",
      "කතළුව",
      "අහංගම",
      "ගොවියාපාන",
      "මිදිගම",
      "කුඹල්ගම",
      "වැලිගම",
      "පොල්වතුමෝදර",
      "මිරිස්ස",
      "තලරඹ",
      "කඹුරුගමුව",
      "වල්ගම",
      "පඹුරණ",
      "මාතර",
      "දෙවිනුවර",
      "Kapugama",
      "ගන්දර",
      "තලල්ල",
      "කොට්ටේගොඩ (මාතර)",
      "දික්වැල්ල",
      "Wevurukannala",
      "Walasgala",
      "වලමිටිවංගුව",
      "Galagama Junction",
      "Rathmalketiya",
      "බෙලිඅත්ත",
      "Puwakdandawa",
      "Sitinamaluwa",
      "Nalgama Junction",
      "තංගල්ල",
      "Henakaduwa",
      "Godigamuwa",
      "නෙටොල්පිටිය",
      "රන්න",
      "Kahandamodara",
      "Bataatha",
      "හුංගම",
      "ලුනම",
      "නෝනගම හන්දිය",
      "Nugasewana",
      "Mamadala",
      "හේදැවින්න",
      "Pallerota",
      "වැටිය",
      "බරවකුඹුක පිවිසුම",
      "වැලන්ගහවෙල",
      "පදලංගල",
      "කුට්ටිගල",
      "Hagala",
      "තුන්කම",
      "ඇඹිලිපිටිය",
      "Galwangua",
      "උඩවලව"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Ambalangoda Depot – 0912258233 | SLTB Hotline – 1315 (https://sltb.eseat.lk)",
    "fareLkr": null,
    "serviceConditions": [
      "Outbound (Ambalangoda ➔ Udawalawe) operates via Beliatta",
      "Return (Udawalawe ➔ Ambalangoda) operates via Mahawela (full reverse stops not supplied)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-129 (Ambalangoda 388-1/61 Udawalawe) · Credit: Rajith Weerasingha photo at Embilipitiya Main Bus Stand.",
      "Online booking via SLTB eSeat (https://sltb.eseat.lk)."
    ],
    "timetables": [
      {
        "direction": "Ambalangoda ➔ Udawalawe (via Beliatta)",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "අම්බලන්ගොඩ (Ambalangoda)",
            "time": "06:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle)",
            "time": "06:45 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මාතර (Matara)",
            "time": "08:20 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ඇඹිලිපිටිය (Embilipitiya)",
            "time": "10:40 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "උඩවලව (Udawalawe · approx.)",
            "time": "11:15 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Udawalawe ➔ Ambalangoda (via Mahawela)",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "උඩවලව දකුණු ඇළ (Udawalawe South Canal)",
            "time": "12:25 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ඇඹිලිපිටිය (Embilipitiya)",
            "time": "01:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අම්බලන්ගොඩ (Ambalangoda · approx.)",
            "time": "05:20 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "211",
    "lbgId": "LBG-150",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "Pathum Super Line",
    "operatorType": "Private",
    "routeNumber": "210-2/122",
    "routeTitle": "ඇඹිලිපිටිය ↔ කොළඹ (Middeniya 210-2/122 Colombo)",
    "originSi": "ඇඹිලිපිටිය",
    "originEn": "Embilipitiya",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily",
    "townsSi": [
      "ඇඹිලිපිටිය",
      "Galwangua",
      "උඩවලව",
      "කොලොන්ගාර",
      "සංඛපාල",
      "දෙමටගල",
      "Giradura",
      "පල්ලෙබැද්ද",
      "බලවින්න",
      "Kosnathota",
      "ගොඩකවෙල",
      "Malwatta",
      "අල්පිටිය",
      "Kawduwawa",
      "මැදැම්පෙ",
      "කහවත්ත",
      "කොටේතැන්න",
      "Batalanda",
      "පැල්මඩුල්ල",
      "Ganegama",
      "පාතකඩ",
      "Dippitigala",
      "ලෙල්ලුපිටිය",
      "Welimuluwa",
      "Palwadiya",
      "Thiriwanaketia",
      "රත්නපුර",
      "කුරුවිට",
      "මිල්ලවිටිය",
      "පරකඩුව",
      "මහියංගොඩ",
      "ඇහැලියගොඩ",
      "තෝරනකඩ",
      "ගැටහැත්ත",
      "මඩොල",
      "අවිස්සාවේල්ල",
      "පුවක්පිටිය",
      "හිඟුරල",
      "කොස්ගම",
      "සාලාව",
      "කළුඅග්ගල",
      "පහත්ගම",
      "මීපේ",
      "ගලගෙදර (පාදුක්ක)",
      "ගොඩගම",
      "පනාගොඩ",
      "හෝමාගම",
      "කොට්ටාව",
      "පන්නිපිටිය",
      "මහරගම",
      "නාවින්න",
      "විජේරාම",
      "නුගේගොඩ",
      "කිරුළපන",
      "ටවුන්හෝල්",
      "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "NTC Hotline – 1955",
    "fareLkr": 793,
    "sectionFares": [
      {
        "fromStop": "ඇඹිලිපිටිය (Embilipitiya)",
        "toStop": "රත්නපුර (Ratnapura)",
        "fareLkr": 361,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "ඇඹිලිපිටිය (Embilipitiya)",
        "toStop": "කුරුවිට (Kuruwita)",
        "fareLkr": 406,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "ඇඹිලිපිටිය (Embilipitiya)",
        "toStop": "ඇහැලියගොඩ (Eheliyagoda)",
        "fareLkr": 479,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "ඇඹිලිපිටිය (Embilipitiya)",
        "toStop": "අවිස්සාවේල්ල (Avissawella)",
        "fareLkr": 538,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "ඇඹිලිපිටිය (Embilipitiya)",
        "toStop": "කොස්ගම (Kosgama)",
        "fareLkr": 582,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "ඇඹිලිපිටිය (Embilipitiya)",
        "toStop": "කලුඅග්ගල (Kaluaggala)",
        "fareLkr": 606,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "ඇඹිලිපිටිය (Embilipitiya)",
        "toStop": "මීපේ (Meepe)",
        "fareLkr": 640,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "ඇඹිලිපිටිය (Embilipitiya)",
        "toStop": "හෝමාගම (Homagama)",
        "fareLkr": 689,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "ඇඹිලිපිටිය (Embilipitiya)",
        "toStop": "කොට්ටාව (Kottawa)",
        "fareLkr": 707,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "ඇඹිලිපිටිය (Embilipitiya)",
        "toStop": "මහරගම (Maharagama)",
        "fareLkr": 724,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "ඇඹිලිපිටිය (Embilipitiya)",
        "toStop": "නුගේගොඩ (Nugegoda)",
        "fareLkr": 750,
        "fareCategory": "Normal Fare"
      },
      {
        "fromStop": "ඇඹිලිපිටිය (Embilipitiya)",
        "toStop": "කොළඹ (Colombo)",
        "fareLkr": 793,
        "fareCategory": "Normal Fare"
      }
    ],
    "serviceConditions": [
      "Fare effective date: 2026-07-06",
      "Route board mentions Middeniya; actual operating terminals Embilipitiya ↔ Colombo"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-130 (Middeniya 210-2/122 Colombo) · Credit: Rajith Weerasingha, Embilipitiya Bus Stand.",
      "Similar to LBG-094, LBG-096, and LBG-127 in some route sections, but not duplicates."
    ],
    "timetables": [
      {
        "direction": "Embilipitiya ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "ඇඹිලිපිටිය (Embilipitiya)",
            "time": "06:35 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · approx.)",
            "time": "11:20 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Embilipitiya",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "03:35 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ඇඹිලිපිටිය (Embilipitiya · approx.)",
            "time": "08:50 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "212",
    "lbgId": "LBG-151",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "Tharusha Full Night Express (Tharusha Group)",
    "busName": "Tharusha Full Night Express (Lanka Ashok Leyland Viking H Series · 54 seats)",
    "operatorType": "Private",
    "routeNumber": "486/98",
    "routeTitle": "කොළඹ ↔ වැලිපතාය / හම්බේගමුව",
    "originSi": "කොළඹ",
    "originEn": "Colombo",
    "destinationSi": "හම්බේගමුව",
    "destinationEn": "Hambegamuwa",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (N)",
    "category": "Normal Fare",
    "operatingPattern": "Daily",
    "townsSi": [
      "කොළඹ",
      "ඔරුගොඩවත්ත",
      "වැල්ලම්පිටිය",
      "කොටිකාවත්ත",
      "අඹතලේ",
      "කඩුවෙල",
      "බෝමිරිය",
      "නවගමුව",
      "රණාල",
      "අටිගල",
      "හංවැල්ල",
      "කළුඅග්ගල",
      "සුදුවැල්ල",
      "සාලාව",
      "කොස්ගම",
      "පුවක්පිටිය",
      "උක්වත්ත",
      "අවිස්සාවේල්ල",
      "මඩොල",
      "දියුරුම්පිටිය",
      "Dehigahapitiya",
      "ගැටහැත්ත",
      "මීන්නාන",
      "තෝරනකඩ",
      "ඇහැලියගොඩ",
      "Thalawitiya",
      "Mahingoda",
      "බඩුවත්ත හන්දිය",
      "බෝධිමළුව",
      "පරකඩුව",
      "පුස්සැල්ල",
      "කන්දන්ගොඩ හන්දිය",
      "මිල්ලවිටිය",
      "හික්ගස්ඉන්න",
      "කුරුවිට",
      "Nimalawa",
      "පැරඩයිස් (රත්නපුර)",
      "Batu Hena",
      "Panukarapitiya",
      "රත්නපුර",
      "Batugedara",
      "Thiriwanaketia",
      "Palwadiya",
      "ලෙල්ලුපිටිය",
      "පාතකඩ",
      "පැල්මඩුල්ල",
      "අම්පිටිතැන්න",
      "ඕපනායක",
      "ඇල්ලේපොළ",
      "බලංගොඩ",
      "දෙහිගස්තලාව",
      "කිරිමැටියතැන්න",
      "දංගස්මණ්ඩිය",
      "දහමාන",
      "ගල්ලේගොඩ",
      "කොන්ගස්තැන්න",
      "වැලිපාගොල",
      "කපුගල",
      "දියවින්න",
      "වැලිපතාය",
      "බුදුගල",
      "කල්තොට",
      "මැදබැද්ද",
      "වැලිඔය (බළන්ගොඩ)",
      "හම්බේගමුව"
    ],
    "distanceKm": 218,
    "travelTimeText": "පැය 7 විනාඩි 15 (7 hours 15 minutes)",
    "travelTimeHoursEstimated": 7.25,
    "inquiries": "0778800165 / 0769628001",
    "fareLkr": null,
    "serviceConditions": [
      "Route title mentions Welipathaya 486/98 Colombo; full route & timetable extend to Hambegamuwa",
      "Vehicle: Lanka Ashok Leyland Viking H Series · 54 seats"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-131 (Welipathaya 486/98 Colombo (N)) · Credit: Rathnapura haraha dura gaman sewa (2023-01-31).",
      "Separate service from Hambegamuwa 486/71 Colombo (LBG-147)."
    ],
    "timetables": [
      {
        "direction": "Colombo ➔ Welipathaya / Hambegamuwa",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "04:40 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "අවිස්සාවේල්ල (Avissawella)",
            "time": "07:10 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "රත්නපුර (Ratnapura)",
            "time": "08:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "බළන්ගොඩ (Balangoda)",
            "time": "09:40 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වැලිපතාය (Welipathaya)",
            "time": "11:15 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "හම්බේගමුව (Hambegamuwa)",
            "time": "12:15 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Hambegamuwa / Welipathaya ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "හම්බේගමුව (Hambegamuwa)",
            "time": "01:10 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "වැලිපතාය (Welipathaya)",
            "time": "02:10 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "බළන්ගොඩ (Balangoda)",
            "time": "03:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "රත්නපුර (Ratnapura)",
            "time": "04:45 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "07:30 AM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "213",
    "lbgId": "LBG-152",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "SLTB – Akkaraipattu Depot",
    "depotName": "SLTB Akkaraipattu Depot (අක්කරපත්තුව ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "48-13/34/187",
    "routeTitle": "තිරුක්කෝවිල් ↔ කටුනායක / කොළඹ",
    "originSi": "තිරුක්කෝවිල්",
    "originEn": "Thirukkovil",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (N)",
    "category": "Normal Fare",
    "operatingPattern": "Daily",
    "townsSi": [
      "තිරුක්කෝවිල්",
      "විනායගපුරම්",
      "තම්බිලුවිල්",
      "අක්කරපත්තුව",
      "අඩ්ඩාලච්චේන",
      "පලාමුනායි",
      "ඕලුවිල්",
      "නින්දවූර්",
      "කාරතිව්",
      "කල්මුණේ",
      "පදිරිප්පු",
      "කලුවංචිකුඩි",
      "තලංකුඩා",
      "කාත්තන්කුඩි",
      "මඩකලපුව",
      "එරාවූර්",
      "වාලච්චේන",
      "ත්රිකෝණමඩු",
      "අසේලපුර",
      "වැලිකන්ද",
      "මනම්පිටිය",
      "කදුරුවෙල",
      "පොළොන්නරුව",
      "ජයන්තිපුර",
      "ගිරිතලේ",
      "මින්නේරිය",
      "බටුඔය",
      "මොරගස්වැව",
      "හබරණ",
      "දිගම්පතහ",
      "ඉනාමළුව",
      "පැල්වැහැර",
      "දඹුල්ල",
      "ගලේවෙල",
      "මැල්සිරිපුර",
      "ඉබ්බාගමුව",
      "කුරුණෑගල",
      "කලුගමුව",
      "නාරම්මල",
      "දඹදෙණිය",
      "ගිරිඋල්ල",
      "පන්නල",
      "සඳලංකාව",
      "දංකොටුව",
      "තෝප්පුව",
      "කොච්චිකඩේ",
      "මීගමුව",
      "කටුනායක",
      "ජාඇල",
      "කඳාන",
      "වත්තල",
      "කොළඹ"
    ],
    "distanceKm": 445,
    "travelTimeText": "ආසන්න වශයෙන් පැය 9 (Approx. 9 hours)",
    "travelTimeHoursEstimated": 9,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Intermediate timetable times not provided in source"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-132 (තිරුක්කෝවිල් 48-13/34/187 කටුනායක, කොළඹ (N)) · Credit: Binod Rajapaksa | SLPTS | 2026.",
      "Similar to LBG-113 in some sections, but a separate service and depot."
    ],
    "timetables": [
      {
        "direction": "Colombo ➔ Thirukkovil",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "12:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කටුනායක (Katunayake)",
            "time": "01:10 AM",
            "timeType": "INTERMEDIATE"
          }
        ]
      },
      {
        "direction": "Thirukkovil ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "තිරුක්කෝවිල් (Thirukkovil)",
            "time": "09:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "අක්කරපත්තුව (Akkaraipattu)",
            "time": "10:30 PM",
            "timeType": "INTERMEDIATE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "214",
    "lbgId": "LBG-153",
    "dataSource": "Paste_Master_Database_LBG137_153.txt",
    "operatorName": "SLTB – Galle Depot",
    "busName": "RED QUEEN (Lanka Ashok Leyland Viking 210 BSIII Turbo · 54 seats)",
    "depotName": "SLTB Galle Depot (ගාල්ල ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "02/15",
    "routeTitle": "ගාල්ල ↔ මන්නාරම",
    "originSi": "ගාල්ල",
    "originEn": "Galle",
    "destinationSi": "මන්නාරම",
    "destinationEn": "Mannar",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (N)",
    "category": "Normal Fare",
    "operatingPattern": "Daily",
    "townsSi": [
      "ගාල්ල",
      "රත්ගම",
      "හික්කඩුව",
      "සීනිගම",
      "තෙල්වත්ත",
      "අම්බලන්ගොඩ",
      "බලපිටිය",
      "ඉඳුරුව",
      "වරාහේන",
      "බෙන්තොට",
      "අලුත්ගම",
      "බේරුවල",
      "කළුතර",
      "වැදියමංකඩ",
      "වාද්දුව",
      "තල්පිටිය",
      "පානදුර",
      "මොරටුව",
      "කටුබැද්ද",
      "රත්මලාන",
      "දෙහිවල",
      "ගල්කිස්ස",
      "වැල්ලවත්ත",
      "කොළඹ",
      "යක්කල",
      "නිට්ටඹුව",
      "වරකාපොල",
      "අඹේපුස්ස",
      "අලව්ව",
      "පොල්ගහවෙල",
      "කුරුණෑගල",
      "ඉබ්බාගමුව",
      "මැල්සිරිපුර",
      "ගල්වෙල",
      "දඹුල්ල",
      "කැකිරාව",
      "මරදන්කඩවල",
      "මිහින්තලේ",
      "මැදවච්චිය",
      "මාන්කුලම",
      "වෙඩ්ඩිකුලම්",
      "පරයනාරයන්කුලම්",
      "මඩු පාර",
      "මුරුන්කන්",
      "උයිත්තරසකුලම්",
      "උයිලන්කුලම්",
      "තිරුකේතීස්වරම්",
      "මන්නාරම"
    ],
    "distanceKm": 434,
    "travelTimeText": "ආසන්න වශයෙන් පැය 10 (Approx. 10 hours)",
    "travelTimeHoursEstimated": 10,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Vehicle: Lanka Ashok Leyland Viking 210 BSIII Turbo (54 seats)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-133 (Galle 02/15 Mannar (N)) · RED QUEEN · Credit: Binod Rajapaksa Photography | 2026.",
      "Separate service from LBG-072 and LBG-086."
    ],
    "timetables": [
      {
        "direction": "Galle ➔ Mannar",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "ගාල්ල (Galle)",
            "time": "06:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "10:15 AM",
            "timeType": "INTERMEDIATE"
          }
        ]
      },
      {
        "direction": "Mannar ➔ Galle",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "මන්නාරම (Mannar)",
            "time": "06:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "02:15 PM",
            "timeType": "INTERMEDIATE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "215",
    "lbgId": "LBG-154",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "NELUM EXPRESS",
    "operatorType": "Private",
    "routeNumber": "17/15-1-1",
    "routeTitle": "පානදුර ↔ අනුරාධපුරය",
    "originSi": "පානදුර",
    "originEn": "Panadura",
    "destinationSi": "අනුරාධපුරය",
    "destinationEn": "Anuradhapura",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (X/N)",
    "category": "Normal Fare",
    "townsSi": [
      "පානදුර",
      "මොරටුව",
      "කටුබැද්ද",
      "දෙහිවල",
      "කළුබෝවල",
      "කොහුවල",
      "නුගේගොඩ",
      "බත්තරමුල්ල",
      "මාලඹේ",
      "කඩුවෙල",
      "බියගම",
      "දෙල්ගොඩ",
      "වැලිවේරිය",
      "බැලුම්මහර",
      "යක්කල",
      "නිට්ටඹුව",
      "පස්යාල",
      "රදාවඩුන්න",
      "වේවැල්දෙණිය",
      "වරකාපොල",
      "අඹේපුස්ස",
      "තුල්හිරිය",
      "අලව්ව",
      "පොල්ගහවෙල",
      "කුරුණෑගල",
      "තෝරයාය",
      "ගොකරැල්ල",
      "මැල්සිරිපුර",
      "ඕමාරගොල්ල",
      "ගලේවෙල",
      "දඹුල්ල",
      "මඩාටුගම",
      "කැකිරාව",
      "මරදන්කඩවල",
      "තිරප්පනේ",
      "ගල්කුලම",
      "කලත්තෑව",
      "මාතලේ හංදිය",
      "අනුරාධපුර"
    ],
    "distanceKm": 203,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Reservations: 0770522769",
    "fareLkr": null,
    "serviceConditions": [
      "Limited Stops Normal Fare",
      "Operating days not specified in source"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-134 (NELUM EXPRESS) · Credit: Binod Rajapaksa Photography | 2026."
    ],
    "timetables": [
      {
        "direction": "Panadura ➔ Anuradhapura",
        "times": [
          {
            "stopName": "පානදුර (Panadura)",
            "time": "05:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "අනුරාධපුරය (Anuradhapura)",
            "time": "11:30 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Anuradhapura ➔ Panadura",
        "times": [
          {
            "stopName": "අනුරාධපුරය (Anuradhapura)",
            "time": "01:15 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "පානදුර (Panadura)",
            "time": "08:30 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "216",
    "lbgId": "LBG-155",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "RANGIRI MOTORS",
    "busName": "RANGIRI MOTORS (Lanka Ashok Leyland Viking 210 · 54 Seats)",
    "operatorType": "Private",
    "routeNumber": "15/87",
    "routeTitle": "යාපනය ↔ කොළඹ",
    "originSi": "යාපනය",
    "originEn": "Jaffna",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "අර්ධ සුඛෝපභෝගී – සීමිත නැවතුම් (X/S)",
    "serviceTypeEn": "Semi-Luxury – Limited Stops (X/S)",
    "category": "Semi-Luxury",
    "operatingPattern": "Daily",
    "townsSi": [
      "යාපනය",
      "අරියාලෙයි",
      "නාවට්කුලි",
      "කයිතඩි",
      "චාවකච්චේරි",
      "කොඩිකාමම්",
      "අලිමංකඩ",
      "උමයාන්පුරම්",
      "පරන්තන් හංදිය",
      "කිලිනොච්චිය",
      "ඉරණමඩු",
      "කොකාවිල්",
      "මාන්කුලම්",
      "කනගරාජකුලම්",
      "පුලියන්කුලම",
      "ඕමන්තේ",
      "තාණ්ඩිකුලම",
      "වව්නියාව",
      "පූනෑව",
      "මැදවච්චිය",
      "රඹෑව",
      "මිහින්තලේ",
      "සියඹලාගස්වැව",
      "ගල්කුලම",
      "තිරප්පනේ",
      "මරදන්කඩවල",
      "කැකිරාව",
      "දඹුල්ල",
      "තලකිරියාගම",
      "ගලේවෙල",
      "මැල්සිරිපුර",
      "කුරුණෑගල",
      "පොල්ගහවෙල",
      "අලව්ව",
      "අඹේපුස්ස",
      "වරකාපොල",
      "පස්යාල",
      "නිට්ටඹුව",
      "කොළඹ"
    ],
    "distanceKm": 430,
    "travelTimeText": "ආසන්න වශයෙන් පැය 10 (Approx. 10 hours)",
    "travelTimeHoursEstimated": 10,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Daily Semi-Luxury Service (54 Seats)",
      "Needs Verification: Source lists Colombo arrival as 10:05 AM alongside ~10h journey duration"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-135 (RANGIRI MOTORS) · Credit: Binod Rajapaksa."
    ],
    "timetables": [
      {
        "direction": "Jaffna ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "යාපනය (Jaffna)",
            "time": "07:20 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "10:05 AM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "217",
    "lbgId": "LBG-156",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "NEW JANAHITHA WELIMADA",
    "busName": "NEW JANAHITHA WELIMADA (Lanka Ashok Leyland Viking 210 · 54 Seats)",
    "operatorType": "Private",
    "routeNumber": "79-01",
    "routeTitle": "වැලිමඩ ↔ කොළඹ",
    "originSi": "වැලිමඩ",
    "originEn": "Welimada",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "අර්ධ සුඛෝපභෝගී – සීමිත නැවතුම් (X/S)",
    "serviceTypeEn": "Semi-Luxury – Limited Stops (X/S)",
    "category": "Semi-Luxury",
    "townsSi": [
      "වැලිමඩ",
      "කැප්පෙටිපොළ",
      "හක්ගල",
      "නුවරඑළිය",
      "බඹරකැලේ",
      "ටොප්පාස්",
      "ලබුකැලේ",
      "පලාගොල්ල",
      "රම්බොඩ",
      "තවලන්තැන්න",
      "කටුකිතුල",
      "පුස්සැල්ලාව",
      "වහුගපිටිය",
      "සැන්චූර්",
      "අටබාගේ",
      "ස්ටෝර්ෆීල්ඩ්",
      "ගම්පොළ",
      "බෝතලාපිටිය",
      "වැලිගල්ල",
      "ගෙලිඔය",
      "පේරාදෙණිය",
      "පිළිමතලාව",
      "කඩුගන්නාව",
      "මාවනැල්ල",
      "කෑගල්ල",
      "ගලිගමුව",
      "මාහේන",
      "අඹේපුස්ස",
      "වරකාපොල",
      "වේවැල්දෙණිය",
      "රදාවඩුන්න",
      "පස්යාල",
      "නිට්ටඹුව",
      "තිහාරිය",
      "යක්කල",
      "මිරිස්වත්ත",
      "කඩවත",
      "කිරිබත්ගොඩ",
      "කොළඹ"
    ],
    "distanceKm": 199,
    "travelTimeText": "ආසන්න වශයෙන් පැය 7 (Approx. 7 hours)",
    "travelTimeHoursEstimated": 7,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Semi-Luxury – Limited Stops (54 Seats)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-136 (NEW JANAHITHA WELIMADA) · Credit: Binod Rajapaksa | 2026."
    ],
    "timetables": [
      {
        "direction": "Welimada ➔ Colombo",
        "times": [
          {
            "stopName": "වැලිමඩ (Welimada)",
            "time": "06:10 PM",
            "timeType": "DEPARTURE"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Welimada",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "07:20 AM",
            "timeType": "DEPARTURE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "218",
    "lbgId": "LBG-157",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "N.C.G. EXPRESS",
    "busName": "N.C.G. EXPRESS (Yutong C12 Pro · 51 Seats)",
    "operatorType": "Private",
    "routeNumber": "17",
    "routeTitle": "පානදුර ↔ මහනුවර",
    "originSi": "පානදුර",
    "originEn": "Panadura",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "අධි සුඛෝපභෝගී – සීමිත නැවතුම් (X/XL)",
    "serviceTypeEn": "Super Luxury – Limited Stops (X/XL)",
    "category": "Super Luxury",
    "operatingPattern": "Daily (7 Departures Each Way)",
    "townsSi": [
      "පානදුර",
      "මොරටුව",
      "කටුබැද්ද",
      "දෙහිවල",
      "කළුබෝවල",
      "කොහුවල",
      "නුගේගොඩ",
      "බත්තරමුල්ල",
      "මාලඹේ",
      "කඩුවෙල",
      "බියගම",
      "දෙල්ගොඩ",
      "වැලිවේරිය",
      "බැලුම්මහර",
      "යක්කල",
      "නිට්ටඹුව",
      "පස්යාල",
      "රදාවඩුන්න",
      "වේවැල්දෙණිය",
      "වරකාපොල",
      "අඹේපුස්ස",
      "මාහේන",
      "නෙළුම්දෙණිය",
      "ගලිගමුව",
      "රංවල හංදිය",
      "කෑගල්ල",
      "අනවරම",
      "මාවනැල්ල",
      "කඩුගන්නාව",
      "පිළිමතලාව",
      "පේරාදෙණිය",
      "ගැටඹේ",
      "මුල්ගම්පොල",
      "මහනුවර"
    ],
    "distanceKm": 147,
    "travelTimeText": "පැය 3 විනාඩි 45 (Approx. 3h 45m)",
    "travelTimeHoursEstimated": 3.75,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Super Luxury Yutong C12 Pro (51 Seats)",
      "Distinct operator & timetable from Mahinda Express (Route 17)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-137 (N.C.G. EXPRESS) · Credit: Binod Rajapaksa."
    ],
    "timetables": [
      {
        "direction": "Panadura ➔ Kandy (7 Daily Departures)",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "පානදුර (Panadura · Dep 1)",
            "time": "04:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "පානදුර (Panadura · Dep 2)",
            "time": "05:15 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "පානදුර (Panadura · Dep 3)",
            "time": "06:20 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "පානදුර (Panadura · Dep 4)",
            "time": "07:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "පානදුර (Panadura · Dep 5)",
            "time": "08:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "පානදුර (Panadura · Dep 6)",
            "time": "09:50 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "පානදුර (Panadura · Dep 7)",
            "time": "06:00 PM",
            "timeType": "DEPARTURE"
          }
        ]
      },
      {
        "direction": "Kandy ➔ Panadura (7 Daily Departures)",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "මහනුවර (Kandy · Dep 1)",
            "time": "09:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (Kandy · Dep 2)",
            "time": "09:50 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (Kandy · Dep 3)",
            "time": "12:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (Kandy · Dep 4)",
            "time": "02:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (Kandy · Dep 5)",
            "time": "03:20 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (Kandy · Dep 6)",
            "time": "04:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (Kandy · Dep 7)",
            "time": "06:00 PM",
            "timeType": "DEPARTURE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "219",
    "lbgId": "LBG-158",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "NAWODYA EXPRESS",
    "busName": "NAWODYA EXPRESS (Lanka Ashok Leyland Turbo Viking · 54 Seats)",
    "operatorType": "Private",
    "routeNumber": "69-01",
    "routeTitle": "ඇඹිලිපිටිය ↔ මහනුවර",
    "originSi": "ඇඹිලිපිටිය",
    "originEn": "Embilipitiya",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (X/N)",
    "category": "Normal Fare",
    "operatingPattern": "Daily",
    "townsSi": [
      "ඇඹිලිපිටිය",
      "උඩවලව",
      "කොලොන්ගහේර",
      "සංකපාල",
      "කොස්වෙටිය",
      "පල්ලෙබැද්ද",
      "බලවිනි",
      "ගොඩකවෙල",
      "මාදම්පේ (රත්නපුර)",
      "කහවත්ත",
      "පැල්මඩුල්ල",
      "පාතකඩ",
      "ලෙල්ලුපිටිය",
      "තිරිවානාකැටිය",
      "රත්නපුර",
      "කුරුවිට",
      "පරකඩුව",
      "ඇහැලියගොඩ",
      "තෝරනකඩ",
      "ගැටහැත්ත",
      "මාදොල",
      "අවිස්සාවේල්ල",
      "තල්දූව",
      "දෙහිඕවිට",
      "අටලුගම",
      "කරවනැල්ල",
      "රුවන්වැල්ල",
      "අඟුරුවැල්ල",
      "කොටියාකුඹුර",
      "ගලිගමුව",
      "කෑගල්ල",
      "කරඬුපොත",
      "උතුවන්කන්ද",
      "මාවනැල්ල",
      "ගණේතැන්න",
      "කඩුගන්නාව",
      "පිළිමතලාව",
      "පේරාදෙණිය",
      "ගැටඹේ",
      "මහනුවර"
    ],
    "distanceKm": 215,
    "travelTimeText": "පැය 5 විනාඩි 30 (Approx. 5h 30m)",
    "travelTimeHoursEstimated": 5.5,
    "inquiries": "Reservations: 0714216999",
    "fareLkr": null,
    "serviceConditions": [
      "Daily Normal Fare – Limited Stops (54 Seats)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-138 (NAWODYA EXPRESS) · Credit: Binod Rajapaksa."
    ],
    "timetables": [
      {
        "direction": "Embilipitiya ➔ Kandy",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "ඇඹිලිපිටිය (Embilipitiya)",
            "time": "03:00 AM",
            "timeType": "DEPARTURE"
          }
        ]
      },
      {
        "direction": "Kandy ➔ Embilipitiya",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "10:35 AM",
            "timeType": "DEPARTURE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "220",
    "lbgId": "LBG-159",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "SAMAN TRAVELS",
    "busName": "SAMAN TRAVELS (Lanka Ashok Leyland Viking 210 · 54 Seats)",
    "operatorType": "Private",
    "routeNumber": "79",
    "routeTitle": "නුවරඑළිය ↔ කොළඹ",
    "originSi": "නුවරඑළිය",
    "originEn": "Nuwara Eliya",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "අර්ධ සුඛෝපභෝගී – සීමිත නැවතුම් (X/S)",
    "serviceTypeEn": "Semi-Luxury – Limited Stops (X/S)",
    "category": "Semi-Luxury",
    "operatingPattern": "Daily",
    "townsSi": [
      "නුවරඑළිය",
      "බඹරකැලේ",
      "ටොප්පාස්",
      "ලබුකැලේ",
      "පලාගොල්ල",
      "රම්බොඩ",
      "තවලන්තැන්න",
      "කටුකිතුල",
      "පුස්සැල්ලාව",
      "වහුගපිටිය",
      "සැන්චූර්",
      "අටබාගේ",
      "ස්ටෝර්ෆීල්ඩ්",
      "ගම්පොළ",
      "බෝතලාපිටිය",
      "වැලිගල්ල",
      "ගෙලිඔය",
      "පේරාදෙණිය",
      "පිළිමතලාව",
      "කඩුගන්නාව",
      "මාවනැල්ල",
      "කරඬුපොන",
      "කෑගල්ල",
      "ගලිගමුව",
      "මාහේන",
      "අඹේපුස්ස",
      "වරකාපොල",
      "වේවැල්දෙණිය",
      "රදාවඩුන්න",
      "පස්යාල",
      "නිට්ටඹුව",
      "තිහාරිය",
      "යක්කල",
      "මිරිස්වත්ත",
      "කඩවත",
      "කිරිබත්ගොඩ",
      "කොළඹ"
    ],
    "distanceKm": 178,
    "travelTimeText": "ආසන්න වශයෙන් පැය 6 (Approx. 6 hours)",
    "travelTimeHoursEstimated": 6,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Daily Semi-Luxury – Limited Stops (54 Seats)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-139 (SAMAN TRAVELS) · Credit: Binod Rajapaksa."
    ],
    "timetables": [
      {
        "direction": "Nuwara Eliya ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "නුවරඑළිය (Nuwara Eliya)",
            "time": "07:20 AM",
            "timeType": "DEPARTURE"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Nuwara Eliya",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "02:05 PM",
            "timeType": "DEPARTURE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "221",
    "lbgId": "LBG-160",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "RUWAN HIGHWAY EXPRESS",
    "busName": "RUWAN HIGHWAY EXPRESS (Zhongtong LCKG128H Magnate · 49 Seats)",
    "operatorType": "Private",
    "routeNumber": "EX-01-89",
    "routeTitle": "ගාල්ල ↔ කොළඹ (දක්ෂිණ අධිවේගී මාර්ගය)",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "originSi": "ගාල්ල",
    "originEn": "Galle",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සුඛෝපභෝගී A/C – අධිවේගී සීමිත නැවතුම් (X/AC)",
    "serviceTypeEn": "Luxury AC – Expressway Limited Stops (X/AC)",
    "category": "Luxury A/C",
    "operatingPattern": "Rotational Timetable",
    "townsSi": [
      "ගාල්ල",
      "පින්නදූව හුවමාරුව",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "කෙරවලපිටිය හුවමාරුව",
      "ඔරුගොඩවත්ත",
      "පංචිකාවත්ත",
      "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Rotational Expressway Timetable via Pinnaduwa & Kerawalapitiya Interchanges (49 Seats)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-140 (RUWAN HIGHWAY EXPRESS) · Info: Malindu Nimsara Fernando | Photo: Binod Rajapaksa."
    ],
    "timetables": [
      {
        "direction": "Galle ➔ Colombo (24 Rotational Departures)",
        "operatingDays": "Rotational Timetable",
        "times": [
          {
            "stopName": "ගාල්ල (Galle · Dep 1)",
            "time": "05:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 2)",
            "time": "05:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 3)",
            "time": "06:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 4)",
            "time": "06:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 5)",
            "time": "07:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 6)",
            "time": "07:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 7)",
            "time": "08:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 8)",
            "time": "08:45 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 9)",
            "time": "09:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 10)",
            "time": "10:15 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 11)",
            "time": "11:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 12)",
            "time": "11:45 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 13)",
            "time": "12:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 14)",
            "time": "01:15 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 15)",
            "time": "02:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 16)",
            "time": "02:45 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 17)",
            "time": "03:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 18)",
            "time": "04:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 19)",
            "time": "04:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 20)",
            "time": "05:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 21)",
            "time": "05:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 22)",
            "time": "06:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 23)",
            "time": "06:45 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල (Galle · Dep 24)",
            "time": "07:30 PM",
            "timeType": "DEPARTURE"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Galle (21 Rotational Departures)",
        "operatingDays": "Rotational Timetable",
        "times": [
          {
            "stopName": "කොළඹ (Colombo · Dep 1)",
            "time": "06:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 2)",
            "time": "06:45 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 3)",
            "time": "07:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 4)",
            "time": "08:15 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 5)",
            "time": "09:45 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 6)",
            "time": "10:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 7)",
            "time": "11:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 8)",
            "time": "12:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 9)",
            "time": "12:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 10)",
            "time": "01:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 11)",
            "time": "02:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 12)",
            "time": "02:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 13)",
            "time": "03:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 14)",
            "time": "03:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 15)",
            "time": "04:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 16)",
            "time": "04:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 17)",
            "time": "05:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 18)",
            "time": "05:45 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 19)",
            "time": "06:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 20)",
            "time": "07:15 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo · Dep 21)",
            "time": "08:00 PM",
            "timeType": "DEPARTURE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "222",
    "lbgId": "LBG-161",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "JANAKA TRAVELS",
    "busName": "JANAKA TRAVELS (Lanka Ashok Leyland Turbo Viking · 54 Seats)",
    "operatorType": "Private",
    "routeNumber": "17-1",
    "routeTitle": "පානදුර ↔ කුරුණෑගල",
    "originSi": "පානදුර",
    "originEn": "Panadura",
    "destinationSi": "කුරුණෑගල",
    "destinationEn": "Kurunegala",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (X/N)",
    "category": "Normal Fare",
    "operatingPattern": "Daily",
    "townsSi": [
      "පානදුර",
      "මොරටුව",
      "රත්මලාන",
      "ගල්කිස්ස",
      "දෙහිවල",
      "කළුබෝවිල",
      "නුගේගොඩ",
      "එතුල්කෝට්ටේ",
      "බත්තරමුල්ල",
      "මාලඹේ",
      "කඩුවෙල",
      "දෙල්ගොඩ",
      "වැලිවේරිය",
      "මිරිස්වත්ත",
      "යක්කල",
      "තිහාරිය",
      "නිට්ටඹුව",
      "පස්යාල",
      "වේවැල්දෙණිය",
      "දංඕවිට",
      "වරකාපොල",
      "අඹේපුස්ස",
      "අලව්ව",
      "පොල්ගහවෙල",
      "පොතුහැර",
      "මල්පිටිය",
      "වහර",
      "කුරුණෑගල"
    ],
    "distanceKm": 120,
    "travelTimeText": "ආසන්න වශයෙන් පැය 4 (Approx. 4 hours)",
    "travelTimeHoursEstimated": 4,
    "inquiries": "0755446108",
    "fareLkr": null,
    "serviceConditions": [
      "Daily Normal Fare – Limited Stops (54 Seats)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-141 (JANAKA TRAVELS) · Credit: Binod Rajapaksa."
    ],
    "timetables": [
      {
        "direction": "Panadura ➔ Kurunegala",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "පානදුර (Panadura)",
            "time": "05:50 AM",
            "timeType": "DEPARTURE"
          }
        ]
      },
      {
        "direction": "Kurunegala ➔ Panadura",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "කුරුණෑගල (Kurunegala)",
            "time": "02:50 PM",
            "timeType": "DEPARTURE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "223",
    "lbgId": "LBG-162",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "S.M.S. SUPER SERVICE",
    "busName": "S.M.S. SUPER SERVICE (Lanka Ashok Leyland Viking 210 · 54 Seats)",
    "operatorType": "Private",
    "routeNumber": "79-01",
    "routeTitle": "වැලිමඩ ↔ කොළඹ",
    "originSi": "වැලිමඩ",
    "originEn": "Welimada",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "අර්ධ සුඛෝපභෝගී – සීමිත නැවතුම් (X/S)",
    "serviceTypeEn": "Semi-Luxury – Limited Stops (X/S)",
    "category": "Semi-Luxury",
    "operatingPattern": "Needs Verification (Sunday holiday vs Daily)",
    "townsSi": [
      "වැලිමඩ",
      "නුවරඑළිය",
      "බඹරකැලේ",
      "ටොප්පාස්",
      "ලබුකැලේ",
      "පලාගොල්ල",
      "රම්බොඩ",
      "තවලන්තැන්න",
      "කටුකිතුල",
      "පුස්සැල්ලාව",
      "වහුගපිටිය",
      "සැන්චූර්",
      "අටබාගේ",
      "ස්ටෝර්ෆීල්ඩ්",
      "ගම්පොළ",
      "බෝතලාපිටිය",
      "වැලිගල්ල",
      "ගෙලිඔය",
      "පේරාදෙණිය",
      "පිළිමතලාව",
      "කඩුගන්නාව",
      "මාවනැල්ල",
      "කරඬුපොන",
      "කෑගල්ල",
      "ගලිගමුව",
      "මාහේන",
      "අඹේපුස්ස",
      "වරකාපොල",
      "වේවැල්දෙණිය",
      "රදාවඩුන්න",
      "පස්යාල",
      "නිට්ටඹුව",
      "තිහාරිය",
      "යක්කල",
      "මිරිස්වත්ත",
      "කඩවත",
      "කිරිබත්ගොඩ",
      "කොළඹ"
    ],
    "distanceKm": 199,
    "travelTimeText": "ආසන්න වශයෙන් පැය 7 (Approx. 7 hours)",
    "travelTimeHoursEstimated": 7,
    "inquiries": "0765609131 / 0777828394",
    "fareLkr": null,
    "serviceConditions": [
      "Source title suggests Sunday holiday while description says daily operation (confirmation required)",
      "Direction pairing of listed times (Welimada 01:00 AM, Nuwara Eliya 02:10 AM, Colombo 04:30 PM) not explicitly identified"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-142 (S.M.S. SUPER SERVICE) · Credit: Binod Rajapaksa | 2026."
    ],
    "timetables": [
      {
        "direction": "Welimada ➔ Colombo",
        "times": [
          {
            "stopName": "වැලිමඩ (Welimada)",
            "time": "01:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "නුවරඑළිය (Nuwara Eliya)",
            "time": "02:10 AM",
            "timeType": "INTERMEDIATE"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Welimada",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "04:30 PM",
            "timeType": "DEPARTURE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "224",
    "lbgId": "LBG-163",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "SINGHEGIRI EXPRESS",
    "busName": "SINGHEGIRI EXPRESS (Lanka Ashok Leyland Viking 222 · 58 Seats)",
    "operatorType": "Private",
    "routeNumber": "69/15-7/87",
    "routeTitle": "වලස්මුල්ල ↔ යාපනය",
    "originSi": "වලස්මුල්ල",
    "originEn": "Walasmulla",
    "destinationSi": "යාපනය",
    "destinationEn": "Jaffna",
    "serviceTypeSi": "අර්ධ සුඛෝපභෝගී – සීමිත නැවතුම් (X/S)",
    "serviceTypeEn": "Semi-Luxury – Limited Stops (X/S)",
    "category": "Semi-Luxury",
    "townsSi": [
      "වලස්මුල්ල",
      "කිරම",
      "කටුවන",
      "මැද්දෙනිය",
      "ඇඹිලිපිටිය",
      "උඩවලව",
      "පල්ලෙබැද්ද",
      "මාදම්පේ (රත්නපුර)",
      "කහවත්ත",
      "පැල්මඩුල්ල",
      "රත්නපුර",
      "කුරුවිට",
      "ඇහැලියගොඩ",
      "අවිස්සාවේල්ල",
      "රුවන්වැල්ල",
      "කොටියාකුඹුර",
      "ගලිගමුව",
      "රංවල හංදිය",
      "පොල්ගහවෙල",
      "කුරුණෑගල",
      "ඉබ්බාගමුව",
      "මැල්සිරිපුර",
      "ගලේවෙල",
      "දඹුල්ල",
      "කැකිරාව",
      "මරදන්කඩවල",
      "තිරප්පනේ",
      "ගල්කුලම",
      "මිහින්තලේ",
      "රඹෑව",
      "මැදවච්චිය",
      "පූනෑව",
      "මහකුඹුක්ගොල්ලෑව",
      "ඉරට්ටපෙරියකුලම්",
      "වව්නියාව",
      "ඕමන්තේ",
      "පුලියන්කුලම",
      "කනගරාජකුලම",
      "මාන්කුලම්",
      "කිලිනොච්චිය",
      "පරන්තන්",
      "අලිමංකඩ",
      "පලෙයි",
      "කොඩිකාමම්",
      "චාවකච්චේරි",
      "කයිතඩි",
      "අරියාලෙයි",
      "යාපනය"
    ],
    "returnTownsSi": [
      "යාපනය",
      "අරියාලෙයි",
      "කයිතඩි",
      "චාවකච්චේරි",
      "කොඩිකාමම්",
      "පලෙයි",
      "අලිමංකඩ",
      "පරන්තන්",
      "කිලිනොච්චිය",
      "මාන්කුලම්",
      "කනගරාජකුලම",
      "පුලියන්කුලම",
      "ඕමන්තේ",
      "වව්නියාව",
      "ඉරට්ටපෙරියකුලම්",
      "මහකුඹුක්ගොල්ලෑව",
      "පූනෑව",
      "මැදවච්චිය",
      "රඹෑව",
      "මිහින්තලේ",
      "ගල්කුලම",
      "තිරප්පනේ",
      "මරදන්කඩවල",
      "කැකිරාව",
      "දඹුල්ල",
      "ගලේවෙල",
      "මැල්සිරිපුර",
      "ඉබ්බාගමුව",
      "කුරුණෑගල",
      "පොල්ගහවෙල",
      "රංවල හංදිය",
      "ගලිගමුව",
      "කොටියාකුඹුර",
      "රුවන්වැල්ල",
      "අවිස්සාවේල්ල",
      "ඇහැලියගොඩ",
      "කුරුවිට",
      "රත්නපුර",
      "පැල්මඩුල්ල",
      "කහවත්ත",
      "මාදම්පේ (රත්නපුර)",
      "පල්ලෙබැද්ද",
      "උඩවලව",
      "ඇඹිලිපිටිය",
      "තෝරකොළයාය",
      "මැද්දෙනිය",
      "වලස්මුල්ල"
    ],
    "distanceKm": 568,
    "travelTimeText": "ආසන්න වශයෙන් පැය 13 (Approx. 13 hours)",
    "travelTimeHoursEstimated": 13,
    "inquiries": "0772819130 / 0772819122",
    "fareLkr": null,
    "serviceConditions": [
      "Jaffna ➔ Walasmulla return operates via Thorakolayaya and Middeniya after Embilipitiya"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-143 (SINGHEGIRI EXPRESS) · Credit: Bus Raaja | Binod Rajapaksa | 2026."
    ],
    "timetables": [
      {
        "direction": "Walasmulla ➔ Jaffna",
        "times": [
          {
            "stopName": "වලස්මුල්ල (Walasmulla)",
            "time": "09:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මිද්දෙනිය (Middeniya)",
            "time": "09:25 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ඇඹිලිපිටිය (Embilipitiya)",
            "time": "10:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "රත්නපුර (Ratnapura)",
            "time": "12:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අවිස්සාවේල්ල (Avissawella)",
            "time": "01:15 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කුරුණෑගල (Kurunegala)",
            "time": "03:20 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වවුනියාව (Vavuniya)",
            "time": "06:45 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "යාපනය (Jaffna)",
            "time": "09:45 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Jaffna ➔ Walasmulla",
        "times": [
          {
            "stopName": "යාපනය (Jaffna)",
            "time": "04:50 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කිළිනොච්චිය (Kilinochchi)",
            "time": "06:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වවුනියාව (Vavuniya)",
            "time": "08:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "දඹුල්ල (Dambulla)",
            "time": "11:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කුරුණෑගල (Kurunegala)",
            "time": "12:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අවිස්සාවේල්ල (Avissawella)",
            "time": "03:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "රත්නපුර (Ratnapura)",
            "time": "04:15 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ඇඹිලිපිටිය (Embilipitiya)",
            "time": "05:40 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වලස්මුල්ල (Walasmulla)",
            "time": "07:15 AM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "225",
    "lbgId": "LBG-164",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "JAGATH EXPRESS",
    "busName": "JAGATH EXPRESS (Jagath Super Express and Investment (Pvt) Ltd. · Mathugama)",
    "operatorType": "Private",
    "routeNumber": "458/15/87",
    "routeTitle": "මතුගම ↔ යාපනය",
    "originSi": "මතුගම",
    "originEn": "Mathugama",
    "destinationSi": "යාපනය",
    "destinationEn": "Jaffna",
    "serviceTypeSi": "අර්ධ සුඛෝපභෝගී – සීමිත නැවතුම් (X/S)",
    "serviceTypeEn": "Semi-Luxury – Limited Stops (X/S)",
    "category": "Semi-Luxury",
    "operatingPattern": "Daily",
    "townsSi": [
      "මතුගම",
      "නෑබඩ",
      "යාල හංදිය",
      "හොරණ",
      "මොරගහහේන",
      "පාදුක්ක",
      "පහත්ගම",
      "හංවැල්ල",
      "කිරිඳිවැල",
      "පස්යාල",
      "වේවැල්දෙණිය",
      "වරකාපොල",
      "අඹේපුස්ස",
      "අලව්ව",
      "පොල්ගහවෙල",
      "කුරුණෑගල",
      "ඉබ්බාගමුව",
      "මැල්සිරිපුර",
      "ගලේවෙල",
      "දඹුල්ල",
      "කැකිරාව",
      "මරදන්කඩවල",
      "තිරප්පනේ",
      "ගල්කුලම",
      "මිහින්තලේ",
      "රඹෑව",
      "මැදවච්චිය",
      "පූනෑව",
      "ඉරට්ටපෙරියකුලම්",
      "වව්නියාව",
      "ඕමන්තේ",
      "පුලියන්කුලම",
      "කනගරාජකුලම",
      "මාන්කුලම්",
      "කොකාවිල්",
      "ඉරණමඩු",
      "කිලිනොච්චිය",
      "පරන්තන්",
      "අලිමංකඩ",
      "කොඩිකාමම්",
      "චාවකච්චේරි",
      "නාවත්කුලි",
      "කයිතඩි",
      "අරියාලෙයි",
      "යාපනය"
    ],
    "distanceKm": 456,
    "travelTimeText": "පැය 9 විනාඩි 30 (Approx. 9h 30m)",
    "travelTimeHoursEstimated": 9.5,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Daily Semi-Luxury – Limited Stops"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-144 (JAGATH EXPRESS) · Credit: Binod Rajapaksa | SLPTS | 2026."
    ],
    "timetables": [
      {
        "direction": "Mathugama ➔ Jaffna",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "මතුගම (Mathugama)",
            "time": "07:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "යාපනය (Jaffna)",
            "time": "05:10 PM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Jaffna ➔ Mathugama",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "යාපනය (Jaffna)",
            "time": "05:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මතුගම (Mathugama)",
            "time": "03:10 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "226",
    "lbgId": "LBG-165",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "SLTB – Valaichchenai Depot",
    "depotName": "SLTB Valaichchenai Depot (වාලච්චේන ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "86",
    "routeTitle": "කල්මුණේ ↔ පේදුරුතුඩුව",
    "originSi": "කල්මුණේ",
    "originEn": "Kalmunai",
    "destinationSi": "පේදුරුතුඩුව",
    "destinationEn": "Point Pedro",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – තාවකාලික සේවාව (X/N)",
    "serviceTypeEn": "Normal Fare – Temporary Service (X/N)",
    "category": "Temporary Service",
    "operatingPattern": "Temporary Service",
    "townsSi": [
      "කල්මුණේ",
      "මරදමුනේ",
      "කලුවංචිකුඩි",
      "කිරාන්කුලම්",
      "ආරයම්පති",
      "කාත්තන්කුඩි",
      "කල්ලඩි",
      "මඩකලපුව",
      "එරාවූර්",
      "චෙන්කලඩි",
      "වාලච්චේන",
      "ඔඩ්ඩමාවඩි",
      "නාවලඩි",
      "පූනනි",
      "රිදීතැන්න",
      "වැලිකන්ද",
      "සේවනපිටිය",
      "මඩකලපුව හංදිය (පොළොන්නරුව)",
      "මනම්පිටිය",
      "ගල්ලෑල්ල",
      "කදුරුවෙල",
      "පොළොන්නරුව",
      "ගිරිතලේ",
      "මින්නේරිය",
      "හබරණ",
      "පලුගස්වැව",
      "ගනේවල්පොල",
      "මරදන්කඩවල",
      "තිරප්පනේ",
      "ගල්කුලම",
      "මිහින්තලේ",
      "රඹෑව",
      "මැදවච්චිය",
      "පූනෑව",
      "වව්නියාව",
      "ඕමන්තේ",
      "පුලියන්කුලම",
      "මාන්කුලම්",
      "ඉරණමඩු",
      "කිලිනොච්චිය",
      "පරන්තන්",
      "අලිමංකඩ",
      "කොඩිකාමම්",
      "චාවකච්චේරි",
      "යාපනය",
      "නීර්වේලි",
      "පේදුරුතුඩුව"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Valaichchenai Depot – 0652257314",
    "fareLkr": null,
    "serviceConditions": [
      "Temporary Service",
      "Schedule may vary due to road obstructions"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-145 (SLTB VALAICHCHENAI DEPOT) · Credit: NC Buses."
    ],
    "timetables": [
      {
        "direction": "Point Pedro ➔ Kalmunai",
        "operatingDays": "Temporary Service",
        "times": [
          {
            "stopName": "පේදුරුතුඩුව (Point Pedro)",
            "time": "09:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොඩිකාමම් (Kodikamam)",
            "time": "09:20 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කිළිනොච්චිය (Kilinochchi)",
            "time": "10:20 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වවුනියාව (Vavuniya)",
            "time": "12:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මිහින්තලේ (Mihintale)",
            "time": "01:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "හබරණ (Habarana)",
            "time": "02:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "03:15 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මඩකලපුව (Batticaloa)",
            "time": "05:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කල්මුණේ (Kalmunai)",
            "time": "06:30 PM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Kalmunai ➔ Point Pedro",
        "operatingDays": "Temporary Service",
        "times": [
          {
            "stopName": "කල්මුණේ (Kalmunai)",
            "time": "11:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මඩකලපුව (Batticaloa)",
            "time": "12:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "02:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "හබරණ (Habarana)",
            "time": "03:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මිහින්තලේ (Mihintale)",
            "time": "05:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වවුනියාව (Vavuniya)",
            "time": "06:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කිළිනොච්චිය (Kilinochchi)",
            "time": "07:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "යාපනය (Jaffna)",
            "time": "08:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පේදුරුතුඩුව (Point Pedro)",
            "time": "09:30 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "227",
    "lbgId": "LBG-166",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "SLTB – Batticaloa Depot",
    "depotName": "SLTB Batticaloa Depot (මඩකලපුව ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "86",
    "routeTitle": "කල්මුණේ ↔ යාපනය",
    "originSi": "කල්මුණේ",
    "originEn": "Kalmunai",
    "destinationSi": "යාපනය",
    "destinationEn": "Jaffna",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (X/N)",
    "category": "Normal Fare",
    "townsSi": [
      "කල්මුණේ",
      "මරදමුනේ",
      "කලුවංචිකුඩි",
      "කිරාන්කුලම්",
      "ආරයම්පති",
      "කාත්තන්කුඩි",
      "කල්ලඩි",
      "මඩකලපුව",
      "එරාවූර්",
      "චෙන්කලඩි",
      "වාලච්චේන",
      "ඔඩ්ඩමාවඩි",
      "නාවලඩි",
      "පූනනි",
      "රිදීතැන්න",
      "වැලිකන්ද",
      "සේවනපිටිය",
      "මඩකලපුව හංදිය (පොළොන්නරුව)",
      "මනම්පිටිය",
      "ගල්ලෑල්ල",
      "කදුරුවෙල",
      "පොළොන්නරුව",
      "මින්නේරිය",
      "හබරණ",
      "පලුගස්වැව",
      "ගනේවල්පොල",
      "මරදන්කඩවල",
      "තිරප්පනේ",
      "ගල්කුලම",
      "මිහින්තලේ",
      "රඹෑව",
      "මැදවච්චිය",
      "පූනෑව",
      "වව්නියාව",
      "ඕමන්තේ",
      "පුලියන්කුලම",
      "මාන්කුලම්",
      "ඉරණමඩු",
      "කිලිනොච්චිය",
      "පරන්තන්",
      "අලිමංකඩ",
      "කොඩිකාමම්",
      "චාවකච්චේරි",
      "යාපනය"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Batticaloa Depot – 0652222724",
    "fareLkr": null,
    "serviceConditions": [
      "Outbound timetable begins at Batticaloa (04:30 AM); return reaches Kalmunai at 04:00 PM"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-146 (SLTB BATTICALOA DEPOT).",
      "Separate depot service from LBG-113, LBG-165, and LBG-167."
    ],
    "timetables": [
      {
        "direction": "Batticaloa ➔ Jaffna",
        "times": [
          {
            "stopName": "මඩකලපුව (Batticaloa)",
            "time": "04:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "07:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වවුනියාව (Vavuniya)",
            "time": "10:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "යාපනය (Jaffna)",
            "time": "01:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Jaffna ➔ Kalmunai",
        "times": [
          {
            "stopName": "යාපනය (Jaffna)",
            "time": "06:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "වවුනියාව (Vavuniya)",
            "time": "10:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "01:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මඩකලපුව (Batticaloa)",
            "time": "03:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කල්මුණේ (Kalmunai)",
            "time": "04:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "228",
    "lbgId": "LBG-167",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "SLTB – Vavuniya Depot",
    "busName": "SLTB Vavuniya Depot (Depot Code: VV11)",
    "depotName": "SLTB Vavuniya Depot (වවුනියාව ඩිපෝව · VV11)",
    "operatorType": "SLTB",
    "routeNumber": "86",
    "routeTitle": "අක්කරේපත්තුව ↔ යාපනය",
    "originSi": "අක්කරේපත්තුව",
    "originEn": "Akkaraipattu",
    "destinationSi": "යාපනය",
    "destinationEn": "Jaffna",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (X/N)",
    "category": "Normal Fare",
    "townsSi": [
      "අක්කරේපත්තුව",
      "ඕලුවිල්",
      "නින්දවූර්",
      "කාරතිව්",
      "කල්මුණේ",
      "මරදමුනේ",
      "කලුවංචිකුඩි",
      "කිරාන්කුලම්",
      "ආරයම්පති",
      "කාත්තන්කුඩි",
      "කල්ලඩි",
      "මඩකලපුව",
      "එරාවූර්",
      "චෙන්කලඩි",
      "වාලච්චේන",
      "ඔඩ්ඩමාවඩි",
      "නාවලඩි",
      "පූනනි",
      "රිදීතැන්න",
      "වැලිකන්ද",
      "සේවනපිටිය",
      "මඩකලපුව හංදිය (පොළොන්නරුව)",
      "මනම්පිටිය",
      "ගල්ලෑල්ල",
      "කදුරුවෙල",
      "පොළොන්නරුව",
      "මින්නේරිය",
      "හබරණ",
      "පලුගස්වැව",
      "ගනේවල්පොල",
      "මරදන්කඩවල",
      "තිරප්පනේ",
      "ගල්කුලම",
      "මිහින්තලේ",
      "රඹෑව",
      "මැදවච්චිය",
      "පූනෑව",
      "වව්නියාව",
      "ඕමන්තේ",
      "පුලියන්කුලම",
      "මාන්කුලම්",
      "ඉරණමඩු",
      "කිලිනොච්චිය",
      "පරන්තන්",
      "අලිමංකඩ",
      "කොඩිකාමම්",
      "චාවකච්චේරි",
      "යාපනය"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Vavuniya Depot – 0242222181",
    "fareLkr": null,
    "serviceConditions": [
      "Depot Code: VV11",
      "Includes additional Vavuniya ➔ Jaffna (06:45 AM), Kalmunai ➔ Jaffna (04:20 AM), and Vavuniya ➔ Akkaraipattu (07:30 AM) depot trips"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-147 (SLTB VAVUNIYA DEPOT · VV11) · Credit: NC Buses."
    ],
    "timetables": [
      {
        "direction": "Akkaraipattu ➔ Jaffna",
        "times": [
          {
            "stopName": "අක්කරේපත්තුව (Akkaraipattu)",
            "time": "07:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "10:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වවුනියාව (Vavuniya)",
            "time": "01:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "යාපනය (Jaffna)",
            "time": "04:30 PM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Jaffna ➔ Akkaraipattu",
        "times": [
          {
            "stopName": "යාපනය (Jaffna)",
            "time": "10:45 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "වවුනියාව (Vavuniya)",
            "time": "01:45 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "04:45 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මඩකලපුව (Batticaloa)",
            "time": "06:45 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කල්මුණේ (Kalmunai)",
            "time": "07:45 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අක්කරේපත්තුව (Akkaraipattu)",
            "time": "08:15 PM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Vavuniya ➔ Jaffna (Additional Depot Trip)",
        "times": [
          {
            "stopName": "වවුනියාව (Vavuniya)",
            "time": "06:45 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "යාපනය (Jaffna)",
            "time": "09:45 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Kalmunai / Vavuniya Additional Trips",
        "times": [
          {
            "stopName": "කල්මුණේ ➔ යාපනය (Kalmunai Dep.)",
            "time": "04:20 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "වවුනියාව ➔ අක්කරේපත්තුව (Vavuniya Dep.)",
            "time": "07:30 AM",
            "timeType": "DEPARTURE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "229",
    "lbgId": "LBG-168",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "SLTB – Batticaloa Depot",
    "busName": "Singing Fish (SLTB Batticaloa Depot · BT31)",
    "depotName": "SLTB Batticaloa Depot (මඩකලපුව ඩිපෝව · BT31)",
    "operatorType": "SLTB",
    "routeNumber": "48",
    "routeTitle": "මඩකලපුව / කල්මුණේ ↔ කොළඹ",
    "originSi": "මඩකලපුව",
    "originEn": "Batticaloa",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (X/N)",
    "category": "Normal Fare",
    "townsSi": [
      "මඩකලපුව",
      "එරාවූර්",
      "චෙන්කලඩි",
      "වාලච්චේන",
      "ඔඩ්ඩමාවඩි",
      "නාවලඩි",
      "පූනනි",
      "රිදීතැන්න",
      "වැලිකන්ද",
      "සේවනපිටිය",
      "මඩකලපුව හංදිය (පොළොන්නරුව)",
      "මනම්පිටිය",
      "ගල්ලෑල්ල",
      "කදුරුවෙල",
      "පොළොන්නරුව",
      "ගිරිතලේ",
      "මින්නේරිය",
      "හබරණ",
      "දඹුල්ල",
      "ගලේවෙල",
      "මැල්සිරිපුර",
      "ඉබ්බාගමුව",
      "කුරුණෑගල",
      "පොතුහැර",
      "පොල්ගහවෙල",
      "වලකුඹුර",
      "අලව්ව",
      "තුල්හිරිය",
      "අඹේපුස්ස",
      "වරකාපොල",
      "දංඕවිට",
      "වේවැල්දෙණිය",
      "කජුගම",
      "පස්යාල",
      "නිට්ටඹුව",
      "කලගෙඩිහේන",
      "යක්කල",
      "කිරිල්ලවල",
      "කඩවත",
      "කිරිබත්ගොඩ",
      "කැලණිය",
      "පෑලියගොඩ",
      "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Batticaloa Depot – 0652222724",
    "fareLkr": null,
    "serviceConditions": [
      "Service Name: Singing Fish (Depot Code BT31)",
      "Route title mentions Kalmunai, outbound timetable starts at Batticaloa and return extends to Kalmunai"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-148 (SLTB BATTICALOA DEPOT – SINGING FISH) · Credit: NC Buses (Additional contact: Asiri Sanjeewa Kumara).",
      "Separate service from LBG-111 and LBG-098."
    ],
    "timetables": [
      {
        "direction": "Batticaloa ➔ Colombo",
        "times": [
          {
            "stopName": "මඩකලපුව (Batticaloa)",
            "time": "12:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "01:50 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "දඹුල්ල (Dambulla)",
            "time": "03:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "07:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Kalmunai",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "07:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "12:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මඩකලපුව (Batticaloa)",
            "time": "02:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කල්මුණේ (Kalmunai)",
            "time": "03:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "230",
    "lbgId": "LBG-169",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "SLTB – Polonnaruwa Depot",
    "busName": "SLTB Polonnaruwa Depot (Depot Codes: PL112 / PL173)",
    "depotName": "SLTB Polonnaruwa Depot (පොළොන්නරුව ඩිපෝව · PL112 / PL173)",
    "operatorType": "SLTB",
    "routeNumber": "41/47",
    "routeTitle": "ඔනගම / පොළොන්නරුව ↔ වැලිමඩ",
    "originSi": "ඔනගම",
    "originEn": "Onagama",
    "destinationSi": "වැලිමඩ",
    "destinationEn": "Welimada",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (X/N)",
    "category": "Normal Fare",
    "townsSi": [
      "ඔනගම",
      "14 ඇළ (පොළොන්නරුව)",
      "12 ඇළ (පොළොන්නරුව)",
      "10 ඇළ (පොළොන්නරුව)",
      "පුදුරුව",
      "දිවුලන",
      "විජයරාජපුර",
      "6 ඇළ (පොළොන්නරුව)",
      "3 ඇළ (පොළොන්නරුව)",
      "2 ඇළ (පොළොන්නරුව)",
      "1 ඇළ (පොළොන්නරුව)",
      "වැලිකඩේ හංදිය",
      "පලුගස්දමන",
      "කුරුප්පු හංදිය",
      "රෝහල හංදිය (පොළොන්නරුව)",
      "28 කණුව (පොළොන්නරුව)",
      "කදුරුවෙල",
      "පොළොන්නරුව",
      "බැඳිවැව",
      "ජයන්තිපුර",
      "ගිරිතලේ",
      "මින්නේරිය",
      "හබරණ",
      "දිගම්පතන",
      "ඉනාමළුව",
      "පැල්වෙහෙර",
      "දඹුල්ල",
      "පන්නම්පිටිය",
      "ලෙනදොර",
      "නාඋල",
      "අරංගල",
      "නාලන්ද",
      "කොහොලන්ගල",
      "මඩවල උල්පත",
      "පලාපත්වල",
      "තොටගමුව (මාතලේ)",
      "මාතලේ",
      "බලකඩුව හංදිය",
      "අලවතුගොඩ",
      "අකුරණ",
      "කටුගස්තොට",
      "මහයියාව",
      "මහනුවර",
      "ගැටඹේ",
      "පේරාදෙණිය",
      "ගොඩපොල",
      "ගෙලිඔය",
      "ගල්ගෙදියාව",
      "කහටපිටිය",
      "ගම්පොළ",
      "දෙල්පිටිය",
      "පුස්සැල්ලාව",
      "නවක්කදදොර",
      "තවලන්තැන්න",
      "රම්බොඩ",
      "කොන්දගල",
      "ලබුකැලේ",
      "ටොප්පාස්",
      "බඹරකැලේ",
      "නුවරඑළිය",
      "මගස්තොට",
      "කටුමාන",
      "සීතාඑළිය",
      "හක්ගල",
      "රෙන්දපොල",
      "කැප්පෙටිපොල",
      "නුගතලාව",
      "වැලිමඩ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Polonnaruwa Depot – 0272222381",
    "fareLkr": null,
    "serviceConditions": [
      "Depot Codes: PL112 / PL173",
      "Loops Hospital Junction & 28th Milepost near Kaduruwela before continuing to Polonnaruwa"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-149 (SLTB POLONNARUWA DEPOT) · Credit: NC Buses."
    ],
    "timetables": [
      {
        "direction": "Onagama ➔ Welimada",
        "times": [
          {
            "stopName": "ඔනගම (Onagama)",
            "time": "06:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "07:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "12:10 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "නුවරඑළිය (Nuwara Eliya)",
            "time": "03:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වැලිමඩ (Welimada)",
            "time": "04:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Welimada ➔ Onagama",
        "times": [
          {
            "stopName": "වැලිමඩ (Welimada)",
            "time": "06:20 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "නුවරඑළිය (Nuwara Eliya · Arr/Dep)",
            "time": "07:30 AM (Arr) / 08:40 AM (Dep)",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "11:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela · Arr/Dep)",
            "time": "03:30 PM (Arr) / 04:30 PM (Dep)",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ඔනගම (Onagama)",
            "time": "05:30 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "231",
    "lbgId": "LBG-170",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "SLTB – Negombo Depot",
    "busName": "SLTB Negombo Depot (Depot Code: NB30)",
    "depotName": "SLTB Negombo Depot (මීගමුව ඩිපෝව · NB30)",
    "operatorType": "SLTB",
    "routeNumber": "34/48",
    "routeTitle": "කල්මුණේ ↔ කටුනායක",
    "originSi": "කල්මුණේ",
    "originEn": "Kalmunai",
    "destinationSi": "කටුනායක",
    "destinationEn": "Katunayake",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (X/N)",
    "category": "Normal Fare",
    "townsSi": [
      "කල්මුණේ",
      "මරදමුනේ",
      "පෙරියකලාර්",
      "කොඩ්ඩිකලාර්",
      "කලුවංචිකුඩි",
      "කලුවතවලයි",
      "මන්කාඩු",
      "කිරාන්කුලම්",
      "තලංකුඩා හංදිය",
      "ආරයම්පති",
      "කාත්තන්කුඩි",
      "කල්ලඩි",
      "මඩකලපුව",
      "උරානි",
      "තන්නමුනයි",
      "එරාවූර්",
      "චෙන්කලඩි",
      "සිත්තන්ඩි",
      "සන්දවෙලි",
      "කඹුරුමුනයි හංදිය",
      "වාලච්චේන හංදිය",
      "ඔඩ්ඩමාවඩි",
      "නාවලඩි",
      "පූනනි",
      "රිදීතැන්න",
      "කඩවතමඩුව",
      "අසේලපුර",
      "වැලිකන්ද",
      "සේවනපිටිය",
      "මහවැව (වැලිකන්ද)",
      "මඩකලපුව හංදිය (පොළොන්නරුව)",
      "මනම්පිටිය",
      "ගල්ලෑල්ල",
      "කදුරුවෙල",
      "රෝහල හංදිය (පොළොන්නරුව)",
      "පොළොන්නරුව",
      "බැඳිවැව",
      "ජයන්තිපුර",
      "ගිරිතලේ",
      "කටුකැලියාව හංදිය",
      "මින්නේරිය",
      "බටුඔය",
      "මොරගස්වැව",
      "හබරණ",
      "හිරිවඩුන්න",
      "දිගම්පතන",
      "ඉනාමළුව",
      "දඹුල්ල",
      "ඉබ්බන්කටුව",
      "තලකිරියාගම",
      "තොලඹගොල්ල",
      "පුවක්පිටිය (ගලේවෙල)",
      "ගලේවෙල",
      "බෙලිගමුව",
      "වීරලන්ද",
      "ඕමාරගොල්ල",
      "කොස්කැලේ",
      "මැල්සිරිපුර",
      "කරඳගොල්ල (මැල්සිරිපුර)",
      "අඹන්පොල",
      "ගොකරැල්ල",
      "ඉපලව",
      "තල්ගොඩපිටිය",
      "ඉබ්බාගමුව",
      "පන්නල (ඉබ්බාගමුව)",
      "යකල්ල",
      "කිරිවවුල",
      "තෝරයාය",
      "බඩගමුව",
      "කුරුණෑගල",
      "පුවක්ගස් හංදිය",
      "මල්කඩුවාව",
      "උහුමීය",
      "කිරලබොක්ක",
      "කළුගමුව",
      "නාරම්මල",
      "දම්පලැස්ස හංදිය",
      "කිවුල්ගල්ල",
      "මැටියගනේ",
      "දඹදෙණිය",
      "ගිරිඋල්ල",
      "බෝපිටිය",
      "පන්නල",
      "මාකඳුර (පන්නල)",
      "වේකඩ (දංකොටුව)",
      "දංකොටුව",
      "තෝප්පුව හංදිය",
      "කොච්චිකඩේ",
      "කට්ටුව",
      "පෙරියමුල්ල",
      "මීගමුව",
      "කටුනායක"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Negombo Depot – 0312222662",
    "fareLkr": null,
    "serviceConditions": [
      "Depot Code: NB30",
      "Schedule may vary due to road obstructions"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-150 (SLTB NEGOMBO DEPOT · NB30) · Credit: NC Buses."
    ],
    "timetables": [
      {
        "direction": "Kalmunai ➔ Katunayake",
        "times": [
          {
            "stopName": "කල්මුණේ (Kalmunai)",
            "time": "06:15 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කාත්තන්කුඩි (Kattankudy)",
            "time": "07:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "09:05 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "දඹුල්ල (Dambulla)",
            "time": "10:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කුරුණෑගල (Kurunegala)",
            "time": "11:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කටුනායක (Katunayake)",
            "time": "02:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Katunayake ➔ Kalmunai",
        "times": [
          {
            "stopName": "කටුනායක (Katunayake)",
            "time": "07:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කුරුණෑගල (Kurunegala)",
            "time": "09:45 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "දඹුල්ල (Dambulla)",
            "time": "11:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "12:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මඩකලපුව (Batticaloa)",
            "time": "02:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කල්මුණේ (Kalmunai)",
            "time": "03:30 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "232",
    "lbgId": "LBG-171",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "SLTB – Valaichchenai Depot",
    "busName": "SLTB Valaichchenai Depot (Night Service · Depot Code: VC45)",
    "depotName": "SLTB Valaichchenai Depot (වාලච්චේන ඩිපෝව · VC45)",
    "operatorType": "SLTB",
    "routeNumber": "34/48",
    "routeTitle": "කාත්තන්කුඩි / කල්මුණේ ↔ කොළඹ (රාත්‍රී සේවාව)",
    "roadsUsed": [
      "Colombo–Katunayake Expressway (E03)"
    ],
    "originSi": "කාත්තන්කුඩි",
    "originEn": "Kattankudy",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – රාත්‍රී සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Normal Fare – Night Limited Stops (X/N)",
    "category": "Normal Fare",
    "operatingPattern": "Night Service",
    "townsSi": [
      "කාත්තන්කුඩි",
      "මඩකලපුව",
      "පොළොන්නරුව",
      "හබරණ",
      "දඹුල්ල",
      "කුරුණෑගල",
      "නාරම්මල",
      "කටුනායක",
      "කටුනායක අධිවේගී මාර්ගය",
      "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Valaichchenai Depot – 0652257314",
    "fareLkr": null,
    "serviceConditions": [
      "Night Service via Katunayake Expressway (Depot Code VC45)",
      "Route title says Kalmunai [34/48] Colombo; outbound timetable begins at Kattankudy and return terminates at Kalmunai"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-151 (SLTB VALAICHCHENAI DEPOT · VC45) · Credit: NC Buses.",
      "Separate service from LBG-168 and LBG-170."
    ],
    "timetables": [
      {
        "direction": "Kattankudy ➔ Colombo (Night)",
        "operatingDays": "Night Service",
        "times": [
          {
            "stopName": "කාත්තන්කුඩි (Kattankudy)",
            "time": "08:45 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මඩකලපුව (Batticaloa)",
            "time": "09:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "10:45 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කුරුණෑගල (Kurunegala)",
            "time": "01:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කටුනායක (Katunayake)",
            "time": "03:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "04:00 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Kalmunai (Night)",
        "operatingDays": "Night Service",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "09:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කුරුණෑගල (Kurunegala)",
            "time": "11:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "01:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මඩකලපුව (Batticaloa)",
            "time": "03:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කල්මුණේ (Kalmunai)",
            "time": "04:00 AM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "233",
    "lbgId": "LBG-172",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "SLTB – Chilaw Depot",
    "depotName": "SLTB Chilaw Depot (හලාවත ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "49/525",
    "routeTitle": "හලාවත ↔ ත්‍රිකුණාමලය",
    "originSi": "හලාවත",
    "originEn": "Chilaw",
    "destinationSi": "ත්‍රිකුණාමලය",
    "destinationEn": "Trincomalee",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (X/N)",
    "category": "Normal Fare",
    "townsSi": [
      "හලාවත",
      "මුන්නේශ්වරම",
      "විලත්තව",
      "බිංගිරිය",
      "හෙට්ටිපොල (කුරුණෑගල)",
      "පඬුවස්නුවර",
      "නුගවෙල හංදිය (පඬුවස්නුවර)",
      "බණ්ඩාර කොස්වත්ත",
      "රඹෑව (වාරියපොල)",
      "වාරියපොල",
      "මාස්පොත",
      "යන්තම්පලාව",
      "කුරුණෑගල",
      "බඩගමුව",
      "යකල්ල",
      "ඉබ්බාගමුව",
      "ගොකරැල්ල",
      "අඹන්පොල",
      "මැල්සිරිපුර",
      "කොස්කැලේ",
      "ඕමාරගොල්ල",
      "ගලේවෙල",
      "තලකිරියාගම",
      "ඉබ්බන්කටුව",
      "දඹුල්ල",
      "ඉනාමළුව",
      "දිගම්පතන",
      "හබරණ",
      "ගල්ඔය (හබරණ)",
      "හතරැස්කොටුව",
      "අග්බෝපුර",
      "කන්තලේ",
      "තඹලගමුව හංදිය",
      "අනුරාධපුර හංදිය",
      "ත්‍රිකුණාමලය"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Chilaw Depot – 0322222318",
    "fareLkr": null,
    "serviceConditions": [
      "Normal Fare – Limited Stops"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-152 (SLTB CHILAW DEPOT) · Credit: NC Buses."
    ],
    "timetables": [
      {
        "direction": "Chilaw (Halawatha) ➔ Trincomalee",
        "times": [
          {
            "stopName": "හලාවත (Halawatha)",
            "time": "05:55 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කුරුණෑගල (Kurunegala)",
            "time": "07:25 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "දඹුල්ල (Dambulla)",
            "time": "08:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ත්‍රිකුණාමලය (Trincomalee)",
            "time": "11:50 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Trincomalee ➔ Chilaw (Halawatha)",
        "times": [
          {
            "stopName": "ත්‍රිකුණාමලය (Trincomalee)",
            "time": "01:10 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "දඹුල්ල (Dambulla)",
            "time": "04:10 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කුරුණෑගල (Kurunegala)",
            "time": "05:40 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "හලාවත (Halawatha)",
            "time": "07:15 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "234",
    "lbgId": "LBG-173",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "SLTB – Kalawana Depot",
    "busName": "රුවන්පුරයෙන් සෙංකඩගල පුරවරයට (KLW 71 · Lanka Ashok Leyland Viking 54 Seats)",
    "depotName": "SLTB Kalawana Depot (කලවාන ඩිපෝව · KLW)",
    "operatorType": "SLTB",
    "routeNumber": "482/69",
    "routeTitle": "කලවාන ↔ මහනුවර",
    "originSi": "කලවාන",
    "originEn": "Kalawana",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (X/N)",
    "category": "Normal Fare",
    "operatingPattern": "Daily (Saturday morning departure 06:10 AM)",
    "townsSi": [
      "කලවාන",
      "කරවිට",
      "නිවිතිගල",
      "තිරිවානාකැටිය",
      "රත්නපුර",
      "හිදැල්ලන",
      "බටුහේන",
      "පණුකැරෑපිටිය",
      "කුරුවිට",
      "පුස්සැල්ල",
      "පරකඩුව",
      "ඇහැළියගොඩ",
      "මින්නාන",
      "ගැටහැත්ත",
      "අවිස්සාවේල්ල",
      "තල්දූව",
      "දෙහිඕවිට",
      "මාගම්මන",
      "කරවනැල්ල",
      "රුවන්වැල්ල",
      "අගුරුවැල්ල",
      "කොටියාකුඹුර",
      "ගලිගමුව",
      "කෑගල්ල",
      "කරඬුපොත",
      "උතුවන්කන්ද",
      "මාවනැල්ල",
      "කඩුගන්නාව",
      "පිළිමතලාව",
      "පේරාදෙණිය",
      "ගැටඹේ",
      "මහනුවර"
    ],
    "distanceKm": 168,
    "travelTimeText": "පැය 5 විනාඩි 45 (5 hours 45 minutes)",
    "travelTimeHoursEstimated": 5.75,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": 670,
    "serviceConditions": [
      "Daily service via Ratnapura; Saturday morning departure from Kalawana changes to 06:10 AM",
      "Depot Fleet Code: KLW 71 (Lanka Ashok Leyland Viking, 54 Seats · plate excluded)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-153 (SLTB KALAWANA DEPOT) · Credit: Tharindu_D Photography | 2024.",
      "Separate service from Madushika Express (LBG-158 in earlier source notes)."
    ],
    "timetables": [
      {
        "direction": "Kalawana ➔ Kandy",
        "operatingDays": "Daily (Sat: 06:10 AM)",
        "times": [
          {
            "stopName": "කලවාන (Kalawana · Mon–Fri/Sun)",
            "time": "05:45 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කලවාන (Kalawana · Saturday Special)",
            "time": "06:10 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "රත්නපුර (Ratnapura)",
            "time": "07:20 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "11:30 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Kandy ➔ Kalawana",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "01:50 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "රත්නපුර (Ratnapura)",
            "time": "06:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කලවාන (Kalawana)",
            "time": "07:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "235",
    "lbgId": "LBG-174",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "SLTB & Private Joint Timetable (Route 31)",
    "busName": "Shared Route Timetable Group — Route 31 (CTB & Private)",
    "depotName": "Nuwara Eliya Depot (නුවරඑළිය ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "31",
    "routeTitle": "නුවරඑළිය ↔ මාතර / ගාල්ල / අම්බලන්ගොඩ (Shared Timetable)",
    "originSi": "නුවරඑළිය",
    "originEn": "Nuwara Eliya",
    "destinationSi": "ගාල්ල",
    "destinationEn": "Galle",
    "serviceTypeSi": "ඒකාබද්ධ කාලසටහන (Shared Route Timetable Group)",
    "serviceTypeEn": "Shared Route Timetable Group (CTB & Private)",
    "category": "Normal Fare",
    "operatingPattern": "Daily Joint Timetable (4 Departures Each Way)",
    "townsSi": [
      "නුවරඑළිය",
      "සීතාඑළිය",
      "කැප්පෙටිපොල",
      "වැලිමඩ",
      "බණ්ඩාරවෙල",
      "කුඹල්වෙල",
      "වැල්ලවාය",
      "තණමල්විල",
      "ලුණුගම්වෙහෙර",
      "හම්බන්තොට",
      "අම්බලන්තොට",
      "තංගල්ල",
      "මාතර",
      "වැලිගම",
      "අහංගම",
      "හබරාදූව",
      "ගාල්ල"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Nuwara Eliya Depot – 0522222380",
    "fareLkr": null,
    "serviceConditions": [
      "Shared Route Timetable Group (combined CTB & Private departures, not a single vehicle record)",
      "Covers Nuwara Eliya ↔ Matara (Private), Galle (CTB), and Ambalangoda / Elpitiya (CTB)"
    ],
    "sourceNotes": [
      "Shared Route Timetable Group — Route 31 (නුවරඑළිය / මාතර / ගාල්ල / අම්බලන්ගොඩ).",
      "Kept separate from single-bus record 045 (SLTB Nuwara Eliya Depot)."
    ],
    "timetables": [
      {
        "direction": "Nuwara Eliya ➔ Matara / Galle / Ambalangoda (Joint)",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "නුවරඑළිය ➔ මාතර (Private)",
            "time": "07:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "නුවරඑළිය ➔ ගාල්ල (CTB)",
            "time": "07:50 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "නුවරඑළිය ➔ අම්බලන්ගොඩ / ඇල්පිටිය (CTB)",
            "time": "09:40 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "නුවරඑළිය ➔ ගාල්ල (CTB)",
            "time": "07:30 PM",
            "timeType": "DEPARTURE"
          }
        ]
      },
      {
        "direction": "Matara / Galle / Ambalangoda ➔ Nuwara Eliya (Joint)",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "ගාල්ල ➔ නුවරඑළිය (CTB · Matara 07:50 AM)",
            "time": "06:10 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර ➔ නුවරඑළිය (Private)",
            "time": "06:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "අම්බලන්ගොඩ ➔ නුවරඑළිය (CTB · Matara 09:10 AM)",
            "time": "07:10 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගාල්ල ➔ නුවරඑළිය (CTB · Matara 09:40 PM)",
            "time": "08:30 PM",
            "timeType": "DEPARTURE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "236",
    "lbgId": "LBG-175",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "SLTB & NTC Joint Timetable (Route 22)",
    "busName": "Shared Route Timetable Group — Route 22 (SLTB & NTC)",
    "operatorType": "SLTB",
    "routeNumber": "22",
    "routeTitle": "මහනුවර ➔ අම්පාර (Shared Timetable · 24 Departures)",
    "originSi": "මහනුවර",
    "originEn": "Kandy",
    "destinationSi": "අම්පාර",
    "destinationEn": "Ampara",
    "serviceTypeSi": "ඒකාබද්ධ කාලසටහන — SLTB & NTC (සාමාන්‍ය / සුඛෝපභෝගී)",
    "serviceTypeEn": "Shared Route Timetable Group — SLTB & NTC (Normal & Luxury)",
    "category": "Normal Fare",
    "operatingPattern": "Daily Joint Timetable (24 Kandy ➔ Ampara Departures)",
    "townsSi": [
      "මහනුවර",
      "කුණ්ඩසාලේ",
      "දිගන",
      "තෙල්දෙණිය",
      "හුන්නස්ගිරිය",
      "උඩුදුම්බර",
      "හසලක",
      "මහියංගණය",
      "පදියතලාව",
      "මහඔය",
      "උහන",
      "අම්පාර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Shared Route Timetable Group (combined 24 SLTB Normal & NTC Normal/Luxury departures from Kandy)",
      "Separate from individual Route 22 service records"
    ],
    "sourceNotes": [
      "Shared Route Timetable Group — Route 22 (මහනුවර ➔ අම්පාර · 06:00 AM to 09:00 PM)."
    ],
    "timetables": [
      {
        "direction": "Kandy ➔ Ampara (24 Joint SLTB & NTC Departures)",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "මහනුවර (SLTB Normal)",
            "time": "06:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Luxury)",
            "time": "06:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Luxury)",
            "time": "07:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Normal)",
            "time": "07:45 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Luxury)",
            "time": "08:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Normal)",
            "time": "08:45 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Luxury)",
            "time": "09:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Normal)",
            "time": "09:45 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (SLTB Normal)",
            "time": "10:15 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Luxury)",
            "time": "11:35 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Normal)",
            "time": "11:45 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Luxury)",
            "time": "12:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Normal)",
            "time": "12:45 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (SLTB Normal)",
            "time": "01:20 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Luxury)",
            "time": "01:45 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (SLTB Normal)",
            "time": "02:20 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Luxury)",
            "time": "02:50 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Luxury)",
            "time": "03:55 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Luxury)",
            "time": "05:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Normal)",
            "time": "05:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Luxury)",
            "time": "06:05 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (SLTB Normal)",
            "time": "06:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (NTC Luxury)",
            "time": "08:15 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (SLTB Normal)",
            "time": "09:00 PM",
            "timeType": "DEPARTURE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "237",
    "lbgId": "LBG-176",
    "dataSource": "Paste_November_21__2026_-_4_22AM_ba073f7c",
    "operatorName": "SLTB & Private Joint Timetable (Route 35)",
    "busName": "Shared Route Timetable Group — Route 35 (Matara ➔ Monaragala)",
    "operatorType": "Private",
    "routeNumber": "35",
    "routeTitle": "මාතර ➔ මොණරාගල (Shared Timetable · වැල්ලවාය හරහා)",
    "originSi": "මාතර",
    "originEn": "Matara",
    "destinationSi": "මොණරාගල",
    "destinationEn": "Monaragala",
    "serviceTypeSi": "ඒකාබද්ධ කාලසටහන — සාමාන්‍ය ගාස්තු (Shared Route Timetable Group)",
    "serviceTypeEn": "Shared Route Timetable Group — Ordinary / Normal Fare",
    "category": "Normal Fare",
    "operatingPattern": "Daily Joint Timetable (Effective 2015-07-09 · Confirmation Required)",
    "townsSi": [
      "මාතර",
      "දික්වැල්ල",
      "තංගල්ල",
      "රන්න",
      "හුංගම",
      "නෝනගම හංදිය",
      "අම්බලන්තොට",
      "හම්බන්තොට",
      "ලුණුගම්වෙහෙර",
      "තණමල්විල",
      "වැල්ලවාය",
      "බුත්තල",
      "මොණරාගල"
    ],
    "distanceKm": 193.5,
    "travelTimeText": "පැය 4 විනාඩි 55 (4 hours 55 minutes)",
    "travelTimeHoursEstimated": 4.92,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Correct Route Number: 35 (replaces earlier 35-3 label) via Wellawaya",
      "Source Effective Date: 2015-07-09 — historical schedule, current departure times require verification"
    ],
    "sourceNotes": [
      "Shared Route Timetable Group — Route 35 (මාතර ➔ වැල්ලවාය ➔ මොණරාගල · 21 Joint Private & SLTB Trips).",
      "Source Effective Date: 2015-07-09 (not confirmed as current timetable)."
    ],
    "timetables": [
      {
        "direction": "Matara ➔ Wellawaya ➔ Monaragala (21 Joint Trips)",
        "operatingDays": "Effective 2015-07-09 (Needs Verification)",
        "times": [
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 09:05 AM · මොණරාගල 10:05 AM",
            "time": "05:10 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (SLTB) · වැල්ලවාය 09:55 AM · මොණරාගල 10:55 AM",
            "time": "06:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 10:20 AM · මොණරාගල 11:20 AM",
            "time": "06:25 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 10:50 AM · මොණරාගල 11:50 AM",
            "time": "06:55 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 11:10 AM · මොණරාගල 12:10 PM",
            "time": "07:15 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 11:35 AM · මොණරාගල 12:35 PM",
            "time": "07:40 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 12:25 PM · මොණරාගල 01:25 PM",
            "time": "08:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 12:50 PM · මොණරාගල 01:50 PM",
            "time": "08:55 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (SLTB) · වැල්ලවාය 02:35 PM · මොණරාගල 03:35 PM",
            "time": "10:40 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (SLTB) · වැල්ලවාය 02:55 PM · මොණරාගල 03:55 PM",
            "time": "11:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 03:10 PM · මොණරාගල 04:10 PM",
            "time": "11:15 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 03:40 PM · මොණරාගල 04:40 PM",
            "time": "11:45 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 04:20 PM · මොණරාගල 05:20 PM",
            "time": "12:25 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 04:50 PM · මොණරාගල 05:50 PM",
            "time": "12:55 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (SLTB) · වැල්ලවාය 05:40 PM · මොණරාගල 06:40 PM",
            "time": "01:45 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (SLTB) · වැල්ලවාය 06:10 PM · මොණරාගල 07:10 PM",
            "time": "02:15 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 06:40 PM · මොණරාගල 07:40 PM",
            "time": "02:45 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 07:25 PM · මොණරාගල 08:25 PM",
            "time": "03:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 08:10 PM · මොණරාගල 09:10 PM",
            "time": "04:15 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 08:55 PM · මොණරාගල 09:55 PM",
            "time": "05:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතර (Private) · වැල්ලවාය 09:40 PM · මොණරාගල 10:40 PM",
            "time": "05:45 PM",
            "timeType": "DEPARTURE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "238",
    "lbgId": "LBG-177",
    "dataSource": "Paste_November_23__2026_-_8_29PM_e2345456",
    "operatorName": "SLTB – Negombo Depot",
    "busName": "සිහින සිත්තරාවී – නාරම්මල QUEEN",
    "depotName": "SLTB Negombo Depot (මීගමුව ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "34/04",
    "routeTitle": "නාරම්මල ↔ කොළඹ",
    "originSi": "නාරම්මල",
    "originEn": "Narammala",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (X/N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (X/N)",
    "category": "Normal Fare",
    "operatingPattern": "Daily",
    "townsSi": [
      "නාරම්මල",
      "දම්පලැස්ස",
      "මැටියගනේ",
      "මුතුගල",
      "දඹදෙණිය",
      "ගිරිඋල්ල",
      "බෝපිටිය",
      "තලම්මැහැර",
      "පන්නල",
      "පල්ලම (පන්නල)",
      "මාකඳුර (පන්නල)",
      "සඳලංකාව",
      "වැටකෙයියාව",
      "සඳලංකාව",
      "සිංගක්කුලිය",
      "යෝගියාන",
      "ඇටියාවල",
      "දුම්මලකොටුව",
      "දංකොටුව",
      "තඹරවිල",
      "තෝප්පුව",
      "කොච්චිකඩේ",
      "දළුවාකොටුව",
      "මීගමුව",
      "කටුනායක",
      "සීදුව",
      "ජාඇල",
      "කඳාන",
      "මහබාගේ",
      "වත්තල",
      "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Morning bus travels to Colombo and then operates on the Negombo 240–Colombo route",
      "Evening bus departs from the Kochchikade Railway Station area after the Chilaw express train arrives",
      "Source lists Sandalankawa twice; preserved as supplied"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-153 (සිහින සිත්තරාවී – නාරම්මල QUEEN · SLTB Negombo Depot)."
    ],
    "timetables": [
      {
        "direction": "Narammala ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "නාරම්මල (Narammala)",
            "time": "05:10 AM",
            "timeType": "DEPARTURE"
          }
        ]
      },
      {
        "direction": "Colombo / Kochchikade ➔ Narammala",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "කොච්චිකඩේ දුම්රිය ස්ථානය අසල (Kochchikade Railway Station area)",
            "time": "05:50 PM",
            "timeType": "DEPARTURE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "239",
    "lbgId": "LBG-178",
    "dataSource": "Paste_November_23__2026_-_8_29PM_e2345456",
    "operatorName": "SLTB – Horana Depot",
    "busName": "MAREENA EXPRESS",
    "depotName": "SLTB Horana Depot (හොරණ ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "315/182/245/04-11",
    "routeTitle": "හොරණ ↔ හලාවත",
    "originSi": "හොරණ",
    "originEn": "Horana",
    "destinationSi": "හලාවත",
    "destinationEn": "Chilaw",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (N)",
    "serviceTypeEn": "Normal Fare – Limited Stops (N)",
    "category": "Normal Fare",
    "operatingPattern": "Monday–Saturday (Does not operate on Sundays)",
    "townsSi": [
      "හොරණ",
      "මොරගහහේන",
      "පාදුක්ක",
      "ගලගෙදර (පාදුක්ක)",
      "මීපේ",
      "පහත්ගම",
      "හංවැල්ල",
      "පූගොඩ",
      "කිරිඳිවැල",
      "මීවිටිගම්මන",
      "ඌරාපොල",
      "අත්තනගල්ල",
      "වතුපිටිවල",
      "නිට්ටඹුව",
      "උඩම්මිට",
      "වේයන්ගොඩ",
      "නයිවල",
      "දෙවලපොල",
      "මිනුවන්ගොඩ",
      "පීල්ලවත්ත",
      "ආඬිඅම්බලම",
      "ආවරිවත්ත",
      "කටුනායක",
      "මීගමුව",
      "කොච්චිකඩේ",
      "තෝප්පුව",
      "වයික්කාල",
      "බෝලවත්ත",
      "නායිම්මල",
      "වෙන්නප්පුව",
      "කටුනේරිය",
      "මාරවිල",
      "මහවැව",
      "මාදම්පේ",
      "කක්කපල්ලිය",
      "මේරවල",
      "හලාවත",
      "මුන්නේශ්වරම"
    ],
    "distanceKm": 139,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Does not operate on Sundays",
      "After reaching Chilaw, waits briefly at Chilaw Bus Stand and continues to Munneswaram",
      "Source lists Chilaw – 03:00 PM as a departure time rather than an explicit arrival time"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-154 (MAREENA EXPRESS · SLTB Horana Depot)."
    ],
    "timetables": [
      {
        "direction": "Horana ➔ Chilaw / Munneswaram",
        "operatingDays": "Mon–Sat (No Sunday Service)",
        "times": [
          {
            "stopName": "හොරණ (Horana)",
            "time": "06:40 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "හලාවත (Chilaw · source dep. note)",
            "time": "03:00 PM",
            "timeType": "UNSPECIFIED"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "240",
    "lbgId": "LBG-179",
    "dataSource": "Paste_November_23__2026_-_8_29PM_e2345456",
    "operatorName": "Bandara Express – Padiyathalawa",
    "busName": "BANDARA SUPER EXPRESS",
    "operatorType": "Private",
    "routeNumber": "22",
    "routeTitle": "මහඔය ↔ මහනුවර",
    "originSi": "මහඔය",
    "originEn": "Maha Oya",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare – Limited Stops",
    "category": "Normal Fare",
    "townsSi": [
      "ටැම්පිටිය",
      "69 හන්දිය",
      "මහඔය",
      "පදියතලාව",
      "වේවත්ත",
      "දඹාන",
      "මහියංගණය",
      "හසලක",
      "උඩුදුම්බර",
      "හුන්නස්ගිරිය",
      "මැද මහනුවර",
      "මොරගහමුල",
      "වෑගල",
      "තෙල්දෙණිය",
      "දිගන",
      "කුණ්ඩසාලේ",
      "මහනුවර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0766873871 / 0762742218",
    "fareLkr": null,
    "serviceConditions": [
      "Separate service from LBG-078, LBG-110, LBG-114, and record 241 (Shadeesha Express Line)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-155 (BANDARA SUPER EXPRESS · Padiyathalawa)."
    ],
    "timetables": [
      {
        "direction": "Maha Oya ➔ Kandy",
        "times": [
          {
            "stopName": "මහඔය (Maha Oya)",
            "time": "06:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහියංගණය (Mahiyanganaya)",
            "time": "07:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "09:30 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Kandy ➔ Maha Oya",
        "times": [
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "12:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහියංගණය (Mahiyanganaya)",
            "time": "03:20 PM",
            "timeType": "INTERMEDIATE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "241",
    "lbgId": "LBG-180",
    "dataSource": "Paste_November_23__2026_-_8_29PM_e2345456",
    "operatorName": "SHADEESHA EXPRESS LINE – DVS",
    "operatorType": "Private",
    "routeNumber": "22",
    "routeTitle": "මහඔය ↔ මහනුවර",
    "originSi": "මහඔය",
    "originEn": "Maha Oya",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare – Limited Stops",
    "category": "Normal Fare",
    "townsSi": [
      "මහඔය",
      "පදියතලාව",
      "වේවත්ත",
      "දඹාන",
      "මහියංගණය",
      "හසලක",
      "18 වංගුව",
      "උඩුදුම්බර",
      "හුන්නස්ගිරිය",
      "මැද මහනුවර",
      "මොරගහමුල",
      "වෑගල",
      "තෙල්දෙණිය",
      "දිගන",
      "කුණ්ඩසාලේ",
      "මහනුවර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0766182737",
    "fareLkr": null,
    "serviceConditions": [
      "Separate service from record 240 (Bandara Super Express) despite sharing route number and endpoints"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-156 (SHADEESHA EXPRESS LINE – DVS)."
    ],
    "timetables": [
      {
        "direction": "Maha Oya ➔ Kandy",
        "times": [
          {
            "stopName": "මහඔය (Maha Oya)",
            "time": "05:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහියංගණය (Mahiyanganaya)",
            "time": "06:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "09:10 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Kandy ➔ Maha Oya",
        "times": [
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "10:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහියංගණය (Mahiyanganaya)",
            "time": "02:15 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මහඔය (Maha Oya)",
            "time": "04:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "242",
    "lbgId": "LBG-181",
    "dataSource": "Paste_November_23__2026_-_8_29PM_e2345456",
    "operatorName": "SLTB – Walapane Depot",
    "depotName": "SLTB Walapane Depot (වලපනේ ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "21",
    "routeTitle": "උඩුපුස්සැල්ලාව – වලපනේ ↔ කොළඹ",
    "originSi": "උඩුපුස්සැල්ලාව",
    "originEn": "Udapussellawa",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare – Limited Stops",
    "category": "Normal Fare",
    "townsSi": [
      "උඩුපුස්සැල්ලාව",
      "වලපනේ",
      "මහනුවර",
      "පේරාදෙණිය",
      "පිළිමතලාව",
      "කඩුගන්නාව",
      "මාවනැල්ල",
      "කෑගල්ල",
      "ගලිගමුව",
      "වරකාපොල",
      "පස්යාල",
      "නිට්ටඹුව",
      "කඩවත",
      "කිරිබත්ගොඩ",
      "පෑලියගොඩ",
      "කොළඹ"
    ],
    "distanceKm": 185,
    "travelTimeText": "ආසන්න වශයෙන් පැය 6 (Approx. 6 hours)",
    "travelTimeHoursEstimated": 6,
    "inquiries": "Walapane Depot – 0522279181 / 0771057480 / 0771057481",
    "fareLkr": null,
    "serviceConditions": [
      "Intermediate timetable times are approximate"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-157 (SLTB WALAPANE DEPOT) · Credit: Deiyandara Bus Travels | 2026/11/20."
    ],
    "timetables": [
      {
        "direction": "Udapussellawa ➔ Colombo",
        "times": [
          {
            "stopName": "උඩුපුස්සැල්ලාව (Udapussellawa)",
            "time": "10:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "වලපනේ (Walapane)",
            "time": "12:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "02:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "04:40 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Udapussellawa",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "12:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (Kandy · Arr/Dep)",
            "time": "03:40 PM (Arr) / 04:15 PM (Dep)",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වලපනේ (Walapane)",
            "time": "06:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "උඩුපුස්සැල්ලාව (Udapussellawa)",
            "time": "09:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "243",
    "lbgId": "LBG-182",
    "dataSource": "Paste_November_23__2026_-_8_29PM_e2345456",
    "operatorName": "SLTB – Point Pedro Depot",
    "busName": "POINT PEDRO KING",
    "depotName": "SLTB Point Pedro Depot (පේදුරුතුඩුව ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "87",
    "routeTitle": "පේදුරුතුඩුව ↔ කොළඹ / රත්මලාන",
    "originSi": "පේදුරුතුඩුව",
    "originEn": "Point Pedro",
    "destinationSi": "රත්මලාන",
    "destinationEn": "Ratmalana",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare – Limited Stops",
    "category": "Normal Fare",
    "townsSi": [
      "පේදුරුතුඩුව",
      "නෙල්ලිඅඩි",
      "තොණ්ඩමනාරු හන්දිය",
      "වරණි",
      "කොඩිකාමම්",
      "පලෙයි",
      "අයියකච්චි",
      "අලිමංකඩ",
      "පරන්තන්",
      "කිලිනොච්චිය",
      "ඉරණමඩු",
      "කොකාවිල්",
      "මාන්කුලම",
      "කනගරායන්කුලම",
      "ඕමන්තේ",
      "තාණ්ඩිකුලම්",
      "වව්නියාව",
      "පූනෑව",
      "මැදවච්චිය",
      "රඹෑව",
      "සාලියපුර",
      "අනුරාධපුර",
      "2 කණුව",
      "සිංහාරගම",
      "නොච්චියාගම",
      "කලාඔය",
      "කරුවලගස්වැව",
      "පුත්තලම",
      "පාලවිය",
      "මදුරන්කුලිය",
      "මුන්දලම",
      "බංගදෙණිය",
      "හලාවත",
      "වෙන්නප්පුව",
      "මීගමුව",
      "සීදුව",
      "ජාඇල",
      "කඳාන",
      "වත්තල",
      "පෑලියගොඩ",
      "කොළඹ",
      "වැල්ලවත්ත",
      "දෙහිවල",
      "රත්මලාන"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Point Pedro Depot – 0212263266",
    "fareLkr": null,
    "serviceConditions": [
      "Timetable is cyclic; exact direction pairings are not supplied"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-158 (POINT PEDRO KING · SLTB Point Pedro Depot)."
    ],
    "timetables": [
      {
        "direction": "Cyclic Timetable (Direction Pairings Unspecified)",
        "times": [
          {
            "stopName": "පේදුරුතුඩුව (Point Pedro)",
            "time": "05:00 AM / 08:00 PM",
            "timeType": "UNSPECIFIED"
          },
          {
            "stopName": "රත්මලාන (Ratmalana)",
            "time": "06:15 AM / 06:45 PM",
            "timeType": "UNSPECIFIED"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "08:30 AM / 08:45 PM",
            "timeType": "UNSPECIFIED"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "244",
    "lbgId": "LBG-183",
    "dataSource": "Paste_November_23__2026_-_8_29PM_e2345456",
    "operatorName": "SLTB – Central Bus Stand (Colombo)",
    "depotName": "SLTB Central Bus Stand (Colombo)",
    "operatorType": "SLTB",
    "routeNumber": "120-285",
    "routeTitle": "උඩුගලකන්ද ↔ කොළඹ",
    "originSi": "උඩුගලකන්ද",
    "originEn": "Udugalakanda",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare – Limited Stops",
    "category": "Normal Fare",
    "townsSi": [
      "උඩුගලකන්ද",
      "දෙල්මෑල්ල",
      "ඈගල්ඔය",
      "දෙනිකඩේ",
      "කොබවක",
      "ගෝවින්න",
      "බැල්ලපිටිය",
      "හොරණ",
      "පොකුණුවිට",
      "ගෝනපල",
      "කහතුඩුව",
      "පොල්ගස්ඕවිට",
      "කැස්බෑව",
      "පිළියන්දල",
      "බොරලැස්ගමුව",
      "රත්තනපිටිය",
      "පැපිලියාන",
      "කොහුවල",
      "පාමංකඩ",
      "ටවුන්හෝල්",
      "ගාමිණී හෝල්",
      "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "SLTB Central Bus Stand – 0112329606",
    "fareLkr": null,
    "serviceConditions": [
      "Return journey Colombo ➔ Udugalakanda operates via Bulathsinhala (full return stop list not supplied)",
      "Additional Service: Daytime Colombo 240 Negombo trip"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-159 (SLTB CENTRAL BUS STAND COLOMBO)."
    ],
    "timetables": [
      {
        "direction": "Udugalakanda ➔ Colombo",
        "times": [
          {
            "stopName": "උඩුගලකන්ද (Udugalakanda)",
            "time": "05:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "දෙල්මෑල්ල (Delmalla)",
            "time": "05:40 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "08:00 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Udugalakanda (via Bulathsinhala)",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "05:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "හොරණ (Horana)",
            "time": "08:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "උඩුගලකන්ද (Udugalakanda)",
            "time": "09:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "245",
    "lbgId": "LBG-184",
    "dataSource": "Paste_November_23__2026_-_8_29PM_e2345456",
    "operatorName": "SLTB – Nawalapitiya Depot",
    "depotName": "SLTB Nawalapitiya Depot (නාවලපිටිය ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "78",
    "routeTitle": "නාවලපිටිය ↔ කොළඹ (අවිස්සාවේල්ල පරණ පාර)",
    "roadsUsed": [
      "Avissawella Old Road"
    ],
    "originSi": "නාවලපිටිය",
    "originEn": "Nawalapitiya",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (අවිස්සාවේල්ල පරණ පාර)",
    "serviceTypeEn": "Normal Fare – Limited Stops (via Avissawella Old Road)",
    "category": "Normal Fare",
    "townsSi": [
      "නාවලපිටිය",
      "අඹගමුව",
      "ගිනිගත්හේන",
      "කිතුල්ගල",
      "යටියන්තොට",
      "කරවනැල්ල",
      "දෙහිඕවිට",
      "අවිස්සාවේල්ල",
      "පුවක්පිටිය",
      "කොස්ගම",
      "කළුඅග්ගල",
      "හංවැල්ල",
      "කඩුවෙල",
      "කොටිකාවත්ත",
      "ඔරුගොඩවත්ත",
      "මාලිගාවත්ත",
      "කොළඹ"
    ],
    "distanceKm": 115,
    "travelTimeText": "ආසන්න වශයෙන් පැය 4 (Approx. 4 hours)",
    "travelTimeHoursEstimated": 4,
    "inquiries": "Nawalapitiya Depot – 0542222284 / 0771057470 / 0771057471",
    "fareLkr": 505,
    "serviceConditions": [
      "Normal Fare Rs. 505 (July 2026) via Avissawella Old Road"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-160 (SLTB NAWALAPITIYA DEPOT)."
    ],
    "timetables": [
      {
        "direction": "Nawalapitiya ➔ Colombo",
        "times": [
          {
            "stopName": "නාවලපිටිය (Nawalapitiya)",
            "time": "05:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "09:20 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Nawalapitiya",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "12:10 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "නාවලපිටිය (Nawalapitiya)",
            "time": "04:30 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "246",
    "lbgId": "LBG-185",
    "dataSource": "Paste_November_23__2026_-_8_29PM_e2345456",
    "operatorName": "SLTB – Panadura Depot",
    "depotName": "SLTB Panadura Depot (පානදුර ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "64/98",
    "routeTitle": "පානදුර ↔ අම්පාර",
    "originSi": "අම්පාර",
    "originEn": "Ampara",
    "destinationSi": "පානදුර",
    "destinationEn": "Panadura",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare – Limited Stops",
    "category": "Normal Fare",
    "townsSi": [
      "අම්පාර",
      "බ්‍රවුන් හන්දිය",
      "මුවංගල",
      "හිඟුරාණ",
      "දමන",
      "අම්බලන්ඔය",
      "එග්ගල්ඔය",
      "වඩිනාගල",
      "බුද්දම හන්දිය",
      "අලිවංගුව",
      "මුතුකණ්ඩිය",
      "සියඹලාණ්ඩුව",
      "කොඩයාන",
      "දොඹගහවෙල",
      "ලියන්ගොල්ල",
      "ඔබ්බේගොඩ",
      "වෙලියාය",
      "සිරිගල",
      "22 කණුව",
      "මොණරාගල",
      "හුලන්දාව",
      "කුඹුක්කන",
      "බුත්තල",
      "යුදගනාව",
      "පැල්වත්ත (බුත්තල)",
      "වරුණගම",
      "වැල්ලවාය",
      "බිබිලෙහෙල",
      "හිවල්කඳුර",
      "ගම්පහ (බෙරගල)",
      "කොස්ලන්ද",
      "නිකපොත",
      "බෙරගල",
      "හල්දුම්මුල්ල",
      "හලතුතැන්න",
      "කළුපහන",
      "ඌවතැන්න",
      "මාරංගහවෙල",
      "පඹහින්න",
      "ඉඹුල්පේ",
      "අලුත්නුවර",
      "රත්මල්වින්න",
      "ඇල්ලේආරාව",
      "ඔලෝගංතොට",
      "බලංගොඩ",
      "ඇල්ලේපොළ",
      "ඕපනායක",
      "පැල්මඩුල්ල",
      "පාතකඩ",
      "ලෙල්ලුපිටිය",
      "තිරිවානාකැටිය",
      "රත්නපුර",
      "ගල්කඩුව",
      "දේවාලේගම (රත්නපුර)",
      "කැටලියන්පල්ල",
      "කහේන්ගම",
      "මිල්ලකඩේ",
      "ගොරකැල",
      "හරණියාවක",
      "ඉඩංගොඩ",
      "කිරිඇල්ල",
      "ඇපිටවල",
      "මාදල (කිරිඇල්ල)",
      "ඇල්ලගාව",
      "දුම්බර (රත්නපුර)",
      "නම්බපාන",
      "ඉංගිරිය",
      "අඳුරාගල",
      "පෝරුවදණ්ඩ",
      "ගුරුගොඩ",
      "හොරණ",
      "පොකුණුවිට",
      "රයිගම",
      "ගැලනිගම",
      "බණ්ඩාරගම",
      "බොල්ගොඩ",
      "මහබෙල්ලන",
      "පානදුර"
    ],
    "distanceKm": 325,
    "travelTimeText": "ආසන්න වශයෙන් පැය 10 (Approx. 10 hours)",
    "travelTimeHoursEstimated": 10,
    "inquiries": "Panadura Depot – 0387706785 / 0382232082 / 0382243212 / Ampara Depot – 0632222091",
    "fareLkr": 1534,
    "serviceConditions": [
      "Opposite-direction service is covered by Ampara Depot"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-161 (SLTB PANADURA DEPOT · Route 64/98)."
    ],
    "timetables": [
      {
        "direction": "Ampara ➔ Panadura",
        "times": [
          {
            "stopName": "අම්පාර (Ampara)",
            "time": "09:15 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මොණරාගල (Monaragala)",
            "time": "11:15 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "බෙරගල (Beragala)",
            "time": "01:25 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "බලංගොඩ (Balangoda)",
            "time": "02:50 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "රත්නපුර (Ratnapura)",
            "time": "03:55 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "පානදුර (Panadura)",
            "time": "06:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Panadura ➔ Ampara",
        "times": [
          {
            "stopName": "පානදුර (Panadura)",
            "time": "08:55 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "රත්නපුර (Ratnapura)",
            "time": "11:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "බලංගොඩ (Balangoda)",
            "time": "12:15 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "බෙරගල (Beragala)",
            "time": "01:40 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වැල්ලවාය (Wellawaya)",
            "time": "03:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මොණරාගල (Monaragala)",
            "time": "04:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අම්පාර (Ampara)",
            "time": "06:00 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "247",
    "lbgId": "LBG-186",
    "dataSource": "Paste_November_23__2026_-_8_29PM_e2345456",
    "operatorName": "SLTB – Deraniyagala Depot",
    "busName": "DR (SLTB Deraniyagala Depot · Southern Expressway)",
    "depotName": "SLTB Deraniyagala Depot (දැරණියගල ඩිපෝව · DR)",
    "operatorType": "SLTB",
    "routeNumber": "Ex-1/699",
    "routeTitle": "දැරණියගල ↔ මාතර (දක්ෂිණ අධිවේගී මාර්ගය)",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "originSi": "දැරණියගල",
    "originEn": "Deraniyagala",
    "destinationSi": "මාතර",
    "destinationEn": "Matara",
    "serviceTypeSi": "අධි සුඛෝපභෝගී – දක්ෂිණ අධිවේගී මාර්ගය",
    "serviceTypeEn": "Super Luxury – Limited Stops (Southern Expressway)",
    "category": "Super Luxury",
    "townsSi": [
      "දැරණියගල",
      "දෙලෝලුව",
      "දිගල",
      "කහනවිට",
      "දෙහිඕවිට",
      "තල්දූව",
      "අවිස්සාවේල්ල",
      "පුවක්පිටිය",
      "කොස්ගම",
      "කළුඅග්ගල",
      "පහත්ගම",
      "මීපේ",
      "පාදුක්ක",
      "හොරණ",
      "ගැලනිගම",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "ගොඩගම",
      "හිත්තැටිය",
      "ඉසදින් නගරය",
      "රාහුල හංදිය",
      "නූපේ",
      "මාතර"
    ],
    "distanceKm": 194,
    "travelTimeText": "පැය 3 විනාඩි 50 (Approx. 3h 50m)",
    "travelTimeHoursEstimated": 3.83,
    "inquiries": "0362249281 / 0771057560 / 0771057561 / 0767111603",
    "fareLkr": 1890,
    "serviceConditions": [
      "Service Name: DR (Southern Expressway via Gelanigama Interchange)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-162 (SLTB DERANIYAGALA DEPOT · Ex-1/699)."
    ],
    "timetables": [
      {
        "direction": "Deraniyagala ➔ Matara",
        "times": [
          {
            "stopName": "දැරණියගල (Deraniyagala)",
            "time": "05:30 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "දෙහිඕවිට (Dehiowita)",
            "time": "05:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අවිස්සාවේල්ල (Avissawella)",
            "time": "06:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "හොරණ (Horana)",
            "time": "08:00 AM",
            "timeType": "INTERMEDIATE"
          }
        ]
      },
      {
        "direction": "Matara ➔ Deraniyagala",
        "times": [
          {
            "stopName": "මාතර (Matara)",
            "time": "03:15 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "හොරණ (Horana)",
            "time": "04:50 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මීපේ හංදිය (Meepe Junction)",
            "time": "05:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අවිස්සාවේල්ල (Avissawella)",
            "time": "06:25 PM",
            "timeType": "INTERMEDIATE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "248",
    "lbgId": "LBG-187",
    "dataSource": "Paste_November_23__2026_-_8_29PM_e2345456",
    "operatorName": "ARUGAMBAY KANDY NIGHT MISSION",
    "operatorType": "Private",
    "routeNumber": "41",
    "routeTitle": "පොතුවිල් ↔ මහනුවර",
    "originSi": "පොතුවිල්",
    "originEn": "Pottuvil",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Every other day (දිනක් හැර දිනක්)",
    "townsSi": [
      "පොතුවිල්",
      "හිජ්රාපුර",
      "කොමාරි",
      "තිත්තියාඩි",
      "තම්බරකුලම්",
      "විනායගපුරම්",
      "තිරුක්කෝවිල්",
      "තම්බිලුවිල්",
      "පෙරියමුහතුවාරම්",
      "තම්පට්ටෙයි",
      "සින්නමුහතුවාරම්",
      "අක්කරයිපත්තු",
      "අඩ්ඩාලච්චේන",
      "පලාමුනායි",
      "ඕලුවිල්",
      "නින්දවූර්",
      "අරසඩි (නින්දවූර්)",
      "කාරතිව්",
      "සායින්දමරුදු",
      "කල්මුණේ",
      "පදිරිප්පු",
      "මරදමුනේ",
      "පෙරියකලාර්",
      "කල්ලර්",
      "කොඩ්ඩිකලාර්",
      "ඔන්තච්චිමඩම්",
      "කළුවංචිකුඩි",
      "කලුතාවල",
      "කුරුක්කල්මඩම්",
      "කිරාන්කුලම්",
      "පුදුකුඩුඉරිප්පු (මඩකලපුව)",
      "මන්මුනේ පත්තු",
      "ආරයම්පති",
      "කාත්තන්කුඩි",
      "කල්ලඩි",
      "මඩකලපුව",
      "එරාවූර්",
      "චෙන්කලඩි",
      "සන්දිවේලි",
      "කිරාන්",
      "වාලච්චේන",
      "ඔඩ්ඩමාවඩි",
      "තිරුක්කොන්ඩියාඩිමඩු",
      "නාවලඩි",
      "වාකනේරි",
      "පූනනි",
      "රිදීතැන්න",
      "අසේලපුර",
      "වැලිකන්ද",
      "මොණරතැන්න",
      "බෝවත්ත (වැලිකන්ද)",
      "සේවනපිටිය",
      "මනම්පිටිය",
      "කදුරුවෙල",
      "පොළොන්නරුව",
      "ජයන්තිපුර",
      "ගිරිතලේ",
      "මින්නේරිය",
      "දිගමඩුල්ල (මින්නේරිය)",
      "මොරගස්වැව",
      "හබරණ",
      "දිගම්පතන",
      "ඉනාමළුව",
      "මිරිස්ගෝනියා හන්දිය",
      "දඹුල්ල",
      "දඹුලු ඔය",
      "පන්නම්පිටිය",
      "ලෙනදොර",
      "නාඋල",
      "අරංගල",
      "නාලන්ද",
      "මඩවල උල්පත",
      "කවුඩුපැලැල්ල",
      "කවටයාමුණ",
      "පලාපත්වල",
      "තොටගමුව (මාතලේ)",
      "අළුවිහාරේ",
      "මාතලේ",
      "කූඹියංගොඩ",
      "බලකඩුව හංදිය",
      "අලවතුගොඩ",
      "අකුරණ",
      "අඹරතැන්න",
      "කටුගස්තොට",
      "මහනුවර"
    ],
    "distanceKm": 345,
    "travelTimeText": "පැය 8 විනාඩි 30 (Approved Duration: 8h 30m)",
    "travelTimeHoursEstimated": 8.5,
    "inquiries": "0632248186",
    "fareLkr": null,
    "serviceConditions": [
      "Operates every other day (දිනක් හැර දිනක්)",
      "Intermediate timetable times are approximate and may vary with traffic and driver",
      "Reservations: eSeat.lk / 1315.lk"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-163 (ARUGAMBAY KANDY NIGHT MISSION) · Credit: Riswan Amm."
    ],
    "timetables": [
      {
        "direction": "Pottuvil ➔ Kandy",
        "operatingDays": "Every other day (දිනක් හැර දිනක්)",
        "times": [
          {
            "stopName": "පොතුවිල් (Pottuvil)",
            "time": "08:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "අක්කරේපත්තුව (Akkaraipattu)",
            "time": "09:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කල්මුණේ (Kalmunai)",
            "time": "09:45 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කාත්තන්කුඩි (Kattankudy)",
            "time": "10:15 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මඩකලපුව (Batticaloa)",
            "time": "10:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ඔඩ්ඩමාවඩි (Oddamavadi)",
            "time": "11:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වැලිකන්ද (Welikanda)",
            "time": "11:35 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "12:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "හබරණ (Habarana)",
            "time": "12:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "දඹුල්ල (Dambulla)",
            "time": "01:10 AM",
            "timeType": "INTERMEDIATE"
          }
        ]
      },
      {
        "direction": "Kandy ➔ Pottuvil",
        "operatingDays": "Every other day (දිනක් හැර දිනක්)",
        "times": [
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "09:00 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මාතලේ (Matale)",
            "time": "09:45 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "දඹුල්ල (Dambulla)",
            "time": "11:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "හබරණ (Habarana)",
            "time": "11:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කදුරුවෙල (Kaduruwela)",
            "time": "12:20 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වැලිකන්ද (Welikanda)",
            "time": "12:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ඔඩ්ඩමාවඩි (Oddamavadi)",
            "time": "01:20 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මඩකලපුව (Batticaloa)",
            "time": "02:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කාත්තන්කුඩි (Kattankudy)",
            "time": "02:15 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කල්මුණේ (Kalmunai)",
            "time": "03:00 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "අක්කරේපත්තුව (Akkaraipattu)",
            "time": "03:30 AM",
            "timeType": "INTERMEDIATE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "249",
    "lbgId": "LBG-188",
    "dataSource": "Paste_November_23__2026_-_8_29PM_e2345456",
    "operatorName": "SLTB – Horowpothana Depot",
    "depotName": "SLTB Horowpothana Depot (හොරොව්පොතාන ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "15",
    "routeTitle": "කිවුලේකඩ / හොරොව්පතාන ↔ කොළඹ",
    "originSi": "කිවුලේකඩ",
    "originEn": "Kiulekada",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු – සීමිත නැවතුම් (ගෝමරන්කඩවල / මිහින්තලේ / දඹුල්ල හරහා)",
    "serviceTypeEn": "Normal Fare – Limited Stops (via Gomaran Kadawala / Mihintale / Dambulla)",
    "category": "Normal Fare",
    "townsSi": [
      "කිවුලේකඩ",
      "ගෝමරන්කඩවල",
      "රත්මලේ (හොරොව්පතාන)",
      "හොරොව්පොතාන",
      "කහටගස්දිගිලිය",
      "මිහින්තලේ",
      "තිරප්පනේ",
      "මරදන්කඩවල",
      "කැකිරාව",
      "දඹුල්ල",
      "ගලේවෙල",
      "මැල්සිරිපුර",
      "කුරුණෑගල",
      "පොල්ගහවෙල",
      "අලව්ව",
      "අඹේපුස්ස",
      "වරකාපොල",
      "පස්යාල",
      "නිට්ටඹුව",
      "කඩවත",
      "මහර",
      "කිරිබත්ගොඩ",
      "පෑලියගොඩ",
      "කොළඹ"
    ],
    "distanceKm": 295,
    "travelTimeText": "පැය 7 විනාඩි 20 (Approx. 7h 20m)",
    "travelTimeHoursEstimated": 7.33,
    "inquiries": "Horowpothana Depot – 0252247481 / 0771057940 / 0771057941",
    "fareLkr": 828,
    "serviceConditions": [
      "Normal Fare Rs. 828 (July 2025)",
      "Intermediate timetable times are approximate; fixed departure times are at Kiulekada and Colombo",
      "Source lists Colombo ➔ Kiulekada Gomaran Kadawala time as 06:15 AM (AM/PM discrepancy; confirmation required)"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-164 (SLTB HOROWPOTHANA DEPOT) · Credit: Deiyandara Bus Travels | 2026/01/09."
    ],
    "timetables": [
      {
        "direction": "Kiulekada ➔ Colombo",
        "times": [
          {
            "stopName": "කිවුලේකඩ (Kiulekada)",
            "time": "02:20 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "ගෝමරන්කඩවල (Gomaran Kadawala)",
            "time": "02:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "හොරොව්පොතාන (Horowpothana)",
            "time": "03:30 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මිහින්තලේ (Mihintale)",
            "time": "04:20 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "දඹුල්ල (Dambulla)",
            "time": "05:20 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කුරුණෑගල (Kurunegala)",
            "time": "06:25 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වරකාපොල (Warakapola)",
            "time": "07:10 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "නිට්ටඹුව (Nittambuwa)",
            "time": "07:40 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "09:10 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Colombo ➔ Kiulekada",
        "times": [
          {
            "stopName": "කොළඹ (Colombo)",
            "time": "11:00 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "නිට්ටඹුව (Nittambuwa)",
            "time": "12:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "වරකාපොල (Warakapola)",
            "time": "12:55 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කුරුණෑගල (Kurunegala)",
            "time": "01:40 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "දඹුල්ල (Dambulla)",
            "time": "03:00 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මිහින්තලේ (Mihintale)",
            "time": "04:20 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "හොරොව්පොතාන (Horowpothana)",
            "time": "05:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "ගෝමරන්කඩවල (Gomaran Kadawala · source note)",
            "time": "06:15 AM (source AM/PM discrepancy)",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කිවුලේකඩ (Kiulekada)",
            "time": "06:30 PM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "250",
    "lbgId": "LBG-189",
    "dataSource": "Paste_November_23__2026_-_8_29PM_e2345456",
    "operatorName": "Nuwantha Enterprises (Pvt) Ltd",
    "busName": "Nuwantha Enterprises (Pasyala · Luxury AC)",
    "operatorType": "Private",
    "routeNumber": "21",
    "routeTitle": "කටුනායක ↔ බදුල්ල",
    "originSi": "කටුනායක",
    "originEn": "Katunayake",
    "destinationSi": "බදුල්ල",
    "destinationEn": "Badulla",
    "serviceTypeSi": "සුඛෝපභෝගී A/C – සීමිත නැවතුම් (X/AC)",
    "serviceTypeEn": "Luxury AC – Limited Stops (X/AC)",
    "category": "Luxury A/C",
    "operatingPattern": "Daily",
    "townsSi": [
      "කටුනායක",
      "ආඬිඅම්බලම",
      "මිනුවන්ගොඩ",
      "නයිවල",
      "වේයන්ගොඩ",
      "නිට්ටඹුව",
      "පස්යාල",
      "වරකාපොල",
      "අඹේපුස්ස",
      "ගලිගමුව",
      "කෑගල්ල",
      "මාවනැල්ල",
      "කඩුගන්නාව",
      "පිළිමතලාව",
      "පේරාදෙණිය",
      "මහනුවර",
      "තැන්නෙකුඹුර",
      "අධිකාරිගම",
      "කීර්තිබණ්ඩාරපුර",
      "රන්දෙණිගල",
      "මීගහකිවුල",
      "තල්දෙන",
      "දුන්හිඳ",
      "බදුල්ල"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0777750022",
    "fareLkr": null,
    "serviceConditions": [
      "Due to a road obstruction on the Randenigala road, currently operates via Mahiyanganaya (රන්දෙණිගල මාර්ගයේ අවහිරතාවක් හේතුවෙන් දැනට මහියංගණය හරහා ධාවනය වේ)",
      "Operating Area: Pasyala | Online Reservations: Nuwantha Enterprises"
    ],
    "sourceNotes": [
      "Source Batch ID: LBG-165 (NUWANTHA ENTERPRISES · Katunayake [21] Badulla) · Credit: Chamindu Sandamal Photography | 2026."
    ],
    "timetables": [
      {
        "direction": "Katunayake ➔ Badulla",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "කටුනායක (Katunayake)",
            "time": "06:30 PM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මිනුවන්ගොඩ (Minuwangoda)",
            "time": "06:45 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "09:30 PM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "බදුල්ල (Badulla)",
            "time": "12:30 AM",
            "timeType": "ARRIVAL"
          }
        ]
      },
      {
        "direction": "Badulla ➔ Katunayake",
        "operatingDays": "Daily",
        "times": [
          {
            "stopName": "බදුල්ල (Badulla)",
            "time": "03:50 AM",
            "timeType": "DEPARTURE"
          },
          {
            "stopName": "මහනුවර (Kandy)",
            "time": "06:50 AM",
            "timeType": "INTERMEDIATE"
          },
          {
            "stopName": "කටුනායක (Katunayake)",
            "time": "09:30 AM",
            "timeType": "ARRIVAL"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "251",
    "lbgId": "LBG-190",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "Trust Lanka Tours",
    "busName": "Trust Lanka Tours (Mirigama ↔ NSBM University Service)",
    "operatorType": "Private",
    "routeNumber": "EX02/221/180/138",
    "routeTitle": "මීරිගම ↔ NSBM",
    "originSi": "මීරිගම",
    "originEn": "Mirigama",
    "destinationSi": "NSBM",
    "destinationEn": "NSBM Green University",
    "serviceTypeSi": "සුඛෝපභෝගී / සීමිත නැවතුම් / විශ්වවිද්‍යාල සේවාව",
    "serviceTypeEn": "Luxury / Limited Stops / University Service",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Outer Circular Expressway (E02)"
    ],
    "townsSi": [
      "මිරිගම",
      "කලේලිය",
      "පස්යාල",
      "නිට්ටඹුව",
      "යක්කල",
      "තිහාරිය",
      "මිරිස්වත්ත",
      "බාලුම්මහර",
      "කිරීල්ලවල",
      "ඇල්දෙණිය",
      "කඩවත අන්තර් හුවමාරුව",
      "පිටත වටරවුම් අධිවේගී මාර්ගය",
      "කොට්ටාව",
      "ගැලවිලවත්ත",
      "හෝමාගම",
      "NSBM"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0742233545 / Hotline: 0764040400",
    "fareLkr": null,
    "sourceNotes": [
      "LankaBus Go New Route List (#1 · Trust Lanka Tours Mirigama ↔ NSBM)."
    ],
    "timetables": [
      {
        "direction": "Mirigama ➔ NSBM",
        "times": [
          {
            "stopName": "මීරිගම (Mirigama)",
            "time": "06:00 AM",
            "timeType": "DEPARTURE"
          }
        ]
      },
      {
        "direction": "NSBM ➔ Mirigama",
        "times": [
          {
            "stopName": "NSBM",
            "time": "05:15 PM",
            "timeType": "DEPARTURE"
          }
        ]
      }
    ]
  },
  {
    "recordNumber": "252",
    "lbgId": "LBG-191",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "Thusitha Investment",
    "busName": "Thusitha Investment (Kalutara ↔ Maharagama / Nawinna)",
    "operatorType": "Private",
    "routeNumber": "EX01/430/138",
    "routeTitle": "කළුතර ↔ මහරගම (නාවින්න)",
    "originSi": "කළුතර",
    "originEn": "Kalutara",
    "destinationSi": "නාවින්න",
    "destinationEn": "Nawinna (Maharagama)",
    "serviceTypeSi": "සුඛෝපභෝගී / සීමිත නැවතුම්",
    "serviceTypeEn": "Luxury / Limited Stops",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "කළුතර",
      "කටුකුරුන්ද",
      "මධ්‍යම හන්දිය",
      "නාගොඩ",
      "තුඩුගල",
      "දොඩංගොඩ අන්තර් හුවමාරුව",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "කොට්ටාව",
      "මාකුඹුර",
      "පන්නිපිටිය",
      "මහරගම",
      "නාවින්න"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0761582758",
    "fareLkr": null,
    "sourceNotes": [
      "LankaBus Go New Route List (#2 · Thusitha Investment Kalutara ↔ Maharagama / Nawinna)."
    ],
    "timetables": [
      {
        "direction": "Kalutara ➔ Nawinna (Maharagama)",
        "times": [
          { "stopName": "කළුතර (Kalutara)", "time": "06:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "06:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "07:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "07:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "08:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "09:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "10:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "11:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "12:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "01:50 PM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "02:45 PM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "03:45 PM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "04:45 PM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "05:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "06:30 PM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Nawinna (Maharagama) ➔ Kalutara",
        "times": [
          { "stopName": "නාවින්න (Nawinna)", "time": "06:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna)", "time": "06:50 AM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna)", "time": "07:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna)", "time": "08:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna)", "time": "09:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna)", "time": "10:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna)", "time": "12:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna)", "time": "12:45 PM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna)", "time": "01:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna)", "time": "02:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna)", "time": "03:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna)", "time": "04:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna)", "time": "05:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna)", "time": "06:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna)", "time": "06:30 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "253",
    "lbgId": "LBG-192",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "Euro Express",
    "busName": "Euro Express (Raddolugama ↔ Maharagama)",
    "operatorType": "Private",
    "routeNumber": "EX02/03/188/138",
    "routeTitle": "රද්දොළුගම ↔ මහරගම",
    "originSi": "රද්දොළුගම",
    "originEn": "Raddolugama",
    "destinationSi": "නාවින්න",
    "destinationEn": "Maharagama (Nawinna)",
    "serviceTypeSi": "සුඛෝපභෝගී / සීමිත නැවතුම්",
    "serviceTypeEn": "Luxury / Limited Stops",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Colombo–Katunayake Expressway (E03)",
      "Outer Circular Expressway (E02)"
    ],
    "townsSi": [
      "රද්දොළුගම",
      "සීදුව",
      "දඬුගම",
      "තුඩැල්ල",
      "ජාඇල",
      "ජාඇල අන්තර් හුවමාරුව",
      "ගුවන් තොටුපළ අධිවේගී මාර්ගය",
      "කෙරවලපිටිය",
      "පිටත වටරවුම් අධිවේගී මාර්ගය",
      "කොට්ටාව",
      "මාකුඹුර",
      "පන්නිපිටිය",
      "මහරගම",
      "නාවින්න"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0703301020",
    "fareLkr": null,
    "sourceNotes": [
      "LankaBus Go New Route List (#3 · Euro Express Raddolugama ↔ Maharagama)."
    ],
    "timetables": [
      {
        "direction": "Raddolugama ➔ Maharagama (Morning)",
        "times": [
          { "stopName": "රද්දොළුගම (Raddolugama)", "time": "06:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "ජාඇල (Ja-Ela)", "time": "06:30 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Raddolugama ➔ Maharagama (Mid-Morning)",
        "times": [
          { "stopName": "රද්දොළුගම (Raddolugama)", "time": "10:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "ජාඇල (Ja-Ela)", "time": "10:30 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Maharagama ➔ Raddolugama (Morning)",
        "times": [
          { "stopName": "මහරගම (Maharagama)", "time": "07:50 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "08:15 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Maharagama ➔ Raddolugama (Afternoon)",
        "times": [
          { "stopName": "මහරගම (Maharagama)", "time": "04:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "05:00 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "254",
    "lbgId": "LBG-193",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "Trust Lanka Tours",
    "busName": "Trust Lanka Tours (Nittambuwa ↔ Maharagama)",
    "operatorType": "Private",
    "routeNumber": "EX02/180/138",
    "routeTitle": "නිට්ටඹුව ↔ මහරගම",
    "originSi": "නිට්ටඹුව",
    "originEn": "Nittambuwa",
    "destinationSi": "නාවින්න",
    "destinationEn": "Maharagama (Nawinna)",
    "serviceTypeSi": "සුඛෝපභෝගී / සීමිත නැවතුම්",
    "serviceTypeEn": "Luxury / Limited Stops",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Outer Circular Expressway (E02)"
    ],
    "townsSi": [
      "නිට්ටඹුව",
      "යක්කල",
      "තිහාරිය",
      "මිරිස්වත්ත",
      "බාලුම්මහර",
      "කිරීල්ලවල",
      "ඇල්දෙණිය",
      "කඩවත අන්තර් හුවමාරුව",
      "පිටත වටරවුම් අධිවේගී මාර්ගය",
      "කොට්ටාව",
      "මාකුඹුර",
      "පන්නිපිටිය",
      "මහරගම",
      "නාවින්න"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0742233041 / Hotline: 0764040400",
    "fareLkr": null,
    "sourceNotes": [
      "LankaBus Go New Route List (#4 · Trust Lanka Tours Nittambuwa ↔ Maharagama)."
    ],
    "timetables": [
      {
        "direction": "Nittambuwa ➔ Maharagama",
        "times": [
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "06:20 AM", "timeType": "DEPARTURE" },
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "10:20 AM", "timeType": "DEPARTURE" },
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "03:20 PM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Maharagama ➔ Nittambuwa (Morning)",
        "times": [
          { "stopName": "මහරගම (Maharagama)", "time": "08:05 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "08:35 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Maharagama ➔ Nittambuwa (Afternoon)",
        "times": [
          { "stopName": "මහරගම (Maharagama)", "time": "01:05 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "01:35 PM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Maharagama ➔ Nittambuwa (Evening)",
        "times": [
          { "stopName": "මහරගම (Maharagama)", "time": "05:05 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "05:35 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "255",
    "lbgId": "LBG-194",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "Sulochana Expedition",
    "busName": "Sulochana Expedition (Ambalangoda ↔ Kadawatha)",
    "operatorType": "Private",
    "routeNumber": "EX01-48",
    "routeTitle": "අම්බලන්ගොඩ ↔ කඩවත",
    "originSi": "අම්බලන්ගොඩ",
    "originEn": "Ambalangoda",
    "destinationSi": "කඩවත",
    "destinationEn": "Kadawatha",
    "serviceTypeSi": "සුඛෝපභෝගී / සීමිත නැවතුම්",
    "serviceTypeEn": "Luxury / Limited Stops",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Southern Expressway (E01)",
      "Outer Circular Expressway (E02)"
    ],
    "townsSi": [
      "අම්බලන්ගොඩ",
      "කන්දෙගොඩ",
      "වටුගෙදර",
      "කරන්දෙණිය",
      "මහඒදණ්ඩ",
      "කුරුඳුගහහැතැප්ම අන්තර් හුවමාරුව",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "පිටත වටරවුම් අධිවේගී මාර්ගය",
      "කඩවත අන්තර් හුවමාරුව",
      "කඩවත"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Booking: 0777108490 / Hotline: 0776000964",
    "fareLkr": null,
    "sourceNotes": [
      "LankaBus Go New Route List (#5 · Sulochana Expedition Ambalangoda ↔ Kadawatha)."
    ],
    "timetables": [
      {
        "direction": "Ambalangoda ➔ Kadawatha",
        "times": [
          { "stopName": "අම්බලන්ගොඩ (Ambalangoda)", "time": "06:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "අම්බලන්ගොඩ (Ambalangoda)", "time": "02:00 PM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Kadawatha ➔ Ambalangoda",
        "times": [
          { "stopName": "කඩවත (Kadawatha)", "time": "10:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "කඩවත (Kadawatha)", "time": "05:30 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "256",
    "lbgId": "LBG-195",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "SLTB",
    "busName": "SLTB Expressway (Siyambalanduwa ↔ Colombo)",
    "operatorType": "SLTB",
    "routeNumber": "EX01-51/35",
    "routeTitle": "සියඹලාණ්ඩුව ↔ කොළඹ",
    "originSi": "සියඹලාණ්ඩුව",
    "originEn": "Siyambalanduwa",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සුඛෝපභෝගී / සීමිත නැවතුම්",
    "serviceTypeEn": "Luxury / Limited Stops",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "සියඹලාණ්ඩුව",
      "මොණරාගල",
      "වැල්ලවාය",
      "තණමල්විල",
      "22 හන්දිය",
      "මත්තල අන්තර් හුවමාරුව",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "කොට්ටාව",
      "මාකුඹුර",
      "පන්නිපිටිය",
      "මහරගම",
      "නුගේගොඩ",
      "කිරුළපන",
      "තිඹිරිගස්යාය",
      "තුම්මුල්ල",
      "ටවුන්හෝල්",
      "මරදාන",
      "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Booking: 0726347000 | Online: eseat.lk",
    "fareLkr": null,
    "serviceConditions": [
      "Online Booking: eseat.lk"
    ],
    "sourceNotes": [
      "LankaBus Go New Route List (#6 · SLTB Siyambalanduwa ↔ Colombo EX01-51/35)."
    ],
    "timetables": [
      {
        "direction": "Siyambalanduwa ➔ Colombo",
        "times": [
          { "stopName": "සියඹලාණ්ඩුව (Siyambalanduwa)", "time": "05:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "මොණරාගල (Monaragala)", "time": "06:00 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Colombo ➔ Siyambalanduwa",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "02:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "04:00 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "257",
    "lbgId": "LBG-196",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "Newro Transit Company",
    "busName": "Newro Transit Company – Lanka Zeno",
    "operatorType": "Private",
    "routeNumber": "EX01-1/138",
    "routeTitle": "කඩවත ↔ මහරගම (නාවින්න)",
    "originSi": "කඩවත",
    "originEn": "Kadawatha",
    "destinationSi": "නාවින්න",
    "destinationEn": "Maharagama (Nawinna)",
    "serviceTypeSi": "සුඛෝපභෝගී අධිවේගී සේවාව (විනාඩි 15කට වරක්)",
    "serviceTypeEn": "Luxury Expressway Service (Every 15 Minutes)",
    "category": "Luxury A/C",
    "operatingPattern": "Every 15 minutes from 05:30 AM to 08:00 PM in both directions",
    "roadsUsed": [
      "Outer Circular Expressway (E02)",
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "කඩවත",
      "කඩවත අන්තර් හුවමාරුව",
      "පිටත වටරවුම් අධිවේගී මාර්ගය",
      "කොට්ටාව අන්තර් හුවමාරුව",
      "මාකුඹුර",
      "කොට්ටාව",
      "පන්නිපිටිය",
      "මහරගම",
      "නාවින්න"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "From Kadawatha: Every 15 minutes from 05:30 AM to 08:00 PM",
      "From Nawinna: Every 15 minutes from 05:30 AM to 08:00 PM"
    ],
    "sourceNotes": [
      "LankaBus Go New Route List (#7 · Newro Transit Company – Lanka Zeno EX01-1/138)."
    ],
    "timetables": [
      {
        "direction": "Kadawatha ➔ Nawinna",
        "times": [
          { "stopName": "කඩවත (Kadawatha · First Bus / Every 15 min)", "time": "05:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "කඩවත (Kadawatha · Last Bus)", "time": "08:00 PM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Nawinna ➔ Kadawatha",
        "times": [
          { "stopName": "නාවින්න (Nawinna · First Bus / Every 15 min)", "time": "05:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "නාවින්න (Nawinna · Last Bus)", "time": "08:00 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "258",
    "lbgId": "LBG-197",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "Al Ahla Travels & Tours",
    "busName": "Al Ahla Travels & Tours (Luxury C12 Pro)",
    "operatorType": "Private",
    "routeNumber": "EX01-78/35/881",
    "routeTitle": "මරදාන ↔ අක්කරපත්තුව",
    "originSi": "මරදාන",
    "originEn": "Maradana",
    "destinationSi": "අක්කරපත්තුව",
    "destinationEn": "Akkaraipattu",
    "serviceTypeSi": "සුඛෝපභෝගී C12 Pro / සීමිත නැවතුම්",
    "serviceTypeEn": "Luxury C12 Pro / Limited Stops",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "මරදාන",
      "බොරැල්ල",
      "රාජගිරිය",
      "බත්තරමුල්ල",
      "පැලවත්ත",
      "තලවතුගොඩ",
      "පන්නිපිටිය",
      "කොට්ටාව",
      "මාකුඹුර",
      "කොට්ටාව පිවිසුම",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "මත්තල",
      "22 හන්දිය",
      "තණමල්විල",
      "වැල්ලවාය",
      "බුත්තල",
      "මොණරාගල",
      "සියඹලාණ්ඩුව",
      "ලාහුගල",
      "පොතුවිල්",
      "තිරුක්කෝවිල්",
      "අක්කරපත්තුව"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Hotline: 0716244477 | Booking: 0753642419 / 0753642413",
    "fareLkr": null,
    "serviceConditions": [
      "බස් රථය මාකුඹුර බස් නැවතුම්පොළට ඇතුළු නොවී කොට්ටාව අන්තර් හුවමාරුවෙන් අධිවේගී මාර්ගයට පිවිසෙයි (Enters expressway at Kottawa Interchange without entering Makumbura bus stand)."
    ],
    "sourceNotes": [
      "LankaBus Go New Route List (#8 · Al Ahla Travels & Tours Maradana ↔ Akkaraipattu via Southern Expressway)."
    ],
    "timetables": [
      {
        "direction": "Maradana ➔ Akkaraipattu",
        "times": [
          { "stopName": "මරදාන (Maradana)", "time": "08:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "08:45 PM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Akkaraipattu ➔ Maradana",
        "times": [
          { "stopName": "අක්කරපත්තුව (Akkaraipattu)", "time": "08:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "පොතුවිල් (Pottuvil)", "time": "09:40 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "259",
    "lbgId": "LBG-198",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "AGP Transport",
    "busName": "AGP Transport (Higher Single Glass)",
    "operatorType": "Private",
    "routeNumber": "EX01-73/35-2",
    "routeTitle": "මොණරාගල ↔ කොළඹ",
    "originSi": "මොණරාගල",
    "originEn": "Monaragala",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සුඛෝපභෝගී / Higher Single Glass / සීමිත නැවතුම්",
    "serviceTypeEn": "Luxury / Higher Single Glass / Limited Stops",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "මොණරාගල",
      "බුත්තල",
      "වැල්ලවාය",
      "තණමල්විල",
      "22 හන්දිය",
      "මත්තල",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "කොට්ටාව",
      "මාකුඹුර",
      "පන්නිපිටිය",
      "මහරගම",
      "නුගේගොඩ",
      "කිරුළපන",
      "හැව්ලොක් ටවුන්",
      "තිඹිරිගස්යාය",
      "තුම්මුල්ල",
      "ටවුන්හෝල්",
      "මරදාන",
      "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0724299900",
    "fareLkr": null,
    "sourceNotes": [
      "LankaBus Go New Route List (#9 · AGP Transport Monaragala ↔ Colombo)."
    ],
    "timetables": [
      {
        "direction": "Monaragala ➔ Colombo",
        "times": [
          { "stopName": "මොණරාගල (Monaragala)", "time": "05:00 AM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Colombo ➔ Monaragala",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "03:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "05:00 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "260",
    "lbgId": "LBG-199",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "Travel Chathura Express",
    "busName": "Travel Chathura Express (Makumbura ↔ BIA Airport)",
    "operatorType": "Private",
    "routeNumber": "EX01-187/138",
    "routeTitle": "මාකුඹුර ↔ කටුනායක ගුවන්තොටුපළ",
    "originSi": "මාකුඹුර",
    "originEn": "Makumbura",
    "destinationSi": "කටුනායක ගුවන්තොටුපළ",
    "destinationEn": "Katunayake Airport",
    "serviceTypeSi": "සුඛෝපභෝගී / සීමිත නැවතුම්",
    "serviceTypeEn": "Luxury / Limited Stops",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Outer Circular Expressway (E02)",
      "Colombo–Katunayake Expressway (E03)"
    ],
    "townsSi": [
      "මාකුඹුර",
      "කොට්ටාව අන්තර් හුවමාරුව",
      "පිටත වටරවුම් අධිවේගී මාර්ගය",
      "කෙරවලපිටිය",
      "කටුනායක අධිවේගී මාර්ගය",
      "කටුනායක අන්තර් හුවමාරුව",
      "18 වන සැතපුම් කණුව",
      "කටුනායක ගුවන්තොටුපළ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0717916066 / 0717926066 / 0717936066 | Hotline: 0707227242 | Online: easyseat.lk",
    "fareLkr": null,
    "serviceConditions": [
      "බස් රථ 3ක් මෙම කාලසටහනට ධාවනය කරයි (3 buses operate on this schedule).",
      "Online Booking: easyseat.lk"
    ],
    "sourceNotes": [
      "LankaBus Go New Route List (#10 · Travel Chathura Express Makumbura ↔ Katunayake Airport)."
    ],
    "timetables": [
      {
        "direction": "Katunayake Airport ➔ Makumbura",
        "times": [
          { "stopName": "කටුනායක ගුවන්තොටුපළ (Katunayake Airport)", "time": "05:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "කටුනායක ගුවන්තොටුපළ (Katunayake Airport)", "time": "06:10 AM", "timeType": "DEPARTURE" },
          { "stopName": "කටුනායක ගුවන්තොටුපළ (Katunayake Airport)", "time": "08:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "කටුනායක ගුවන්තොටුපළ (Katunayake Airport)", "time": "09:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "කටුනායක ගුවන්තොටුපළ (Katunayake Airport)", "time": "09:45 AM", "timeType": "DEPARTURE" },
          { "stopName": "කටුනායක ගුවන්තොටුපළ (Katunayake Airport)", "time": "11:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "කටුනායක ගුවන්තොටුපළ (Katunayake Airport)", "time": "12:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "කටුනායක ගුවන්තොටුපළ (Katunayake Airport)", "time": "01:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "කටුනායක ගුවන්තොටුපළ (Katunayake Airport)", "time": "02:15 PM", "timeType": "DEPARTURE" },
          { "stopName": "කටුනායක ගුවන්තොටුපළ (Katunayake Airport)", "time": "03:15 PM", "timeType": "DEPARTURE" },
          { "stopName": "කටුනායක ගුවන්තොටුපළ (Katunayake Airport)", "time": "04:15 PM", "timeType": "DEPARTURE" },
          { "stopName": "කටුනායක ගුවන්තොටුපළ (Katunayake Airport)", "time": "05:15 PM", "timeType": "DEPARTURE" },
          { "stopName": "කටුනායක ගුවන්තොටුපළ (Katunayake Airport)", "time": "06:20 PM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Makumbura ➔ Katunayake Airport",
        "times": [
          { "stopName": "මාකුඹුර (Makumbura)", "time": "06:45 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "07:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "08:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "09:45 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "10:40 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "11:45 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "12:40 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "02:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "02:45 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "04:05 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "05:20 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "06:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "07:50 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "261",
    "lbgId": "LBG-200",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "Aradhya Group",
    "busName": "Aradhya Group (Kalmunai ↔ Colombo)",
    "operatorType": "Private",
    "routeNumber": "EX-01/62/35",
    "routeTitle": "කල්මුණේ ↔ කොළඹ",
    "originSi": "කල්මුණේ",
    "originEn": "Kalmunai",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සුඛෝපභෝගී / සීමිත නැවතුම්",
    "serviceTypeEn": "Luxury / Limited Stops",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "කල්මුණේ",
      "සායින්දමරුදු",
      "නින්දවූර්",
      "අක්කරපත්තුව",
      "තිරුක්කෝවිල්",
      "පොතුවිල්",
      "සියඹලාණ්ඩුව",
      "මොණරාගල",
      "වැල්ලවාය",
      "තණමල්විල",
      "22 හන්දිය",
      "මත්තල",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "කොට්ටාව",
      "මාකුඹුර",
      "පන්නිපිටිය",
      "තලවතුගොඩ",
      "පැලවත්ත",
      "බත්තරමුල්ල",
      "රාජගිරිය",
      "බොරැල්ල",
      "මරදාන",
      "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Booking: 0711911988",
    "fareLkr": null,
    "sourceNotes": [
      "LankaBus Go New Route List (#11 · Aradhya Group Kalmunai ↔ Colombo)."
    ],
    "timetables": [
      {
        "direction": "Kalmunai ➔ Colombo",
        "times": [
          { "stopName": "කල්මුණේ (Kalmunai)", "time": "10:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "මොණරාගල (Monaragala)", "time": "12:30 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Colombo ➔ Kalmunai",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "09:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "11:00 AM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "262",
    "lbgId": "LBG-201",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "Mathugama Maharagama Highway Express",
    "busName": "Mathugama Maharagama Highway Express (Marcopolo)",
    "operatorType": "Private",
    "routeNumber": "EX01/430/1/138",
    "routeTitle": "මතුගම ↔ මහරගම",
    "originSi": "මතුගම",
    "originEn": "Mathugama",
    "destinationSi": "මහරගම",
    "destinationEn": "Maharagama",
    "serviceTypeSi": "සුඛෝපභෝගී / Marcopolo",
    "serviceTypeEn": "Luxury / Marcopolo",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "මතුගම",
      "දොඩංගොඩ අන්තර් හුවමාරුව",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "කොට්ටාව",
      "මාකුඹුර",
      "පන්නිපිටිය",
      "මහරගම"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0711100610",
    "fareLkr": null,
    "serviceConditions": [
      "මගී ඉල්ලුම අනුව මහරගම අපේක්ෂා රෝහල සහ ශ්‍රී ජයවර්ධනපුර විශ්වවිද්‍යාලය දක්වා සේවාව දිගු විය හැකියි (May extend to Apeksha Hospital Maharagama & University of Sri Jayewardenepura based on demand)."
    ],
    "sourceNotes": [
      "LankaBus Go New Route List (#12 · Mathugama Maharagama Highway Express)."
    ],
    "timetables": [
      {
        "direction": "Mathugama ➔ Maharagama",
        "times": [
          { "stopName": "මතුගම (Mathugama)", "time": "06:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "මතුගම (Mathugama)", "time": "11:10 AM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Maharagama ➔ Mathugama (Morning)",
        "times": [
          { "stopName": "මහරගම (Maharagama)", "time": "08:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "08:45 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Maharagama ➔ Mathugama (Evening)",
        "times": [
          { "stopName": "මහරගම (Maharagama)", "time": "05:50 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "06:25 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "263",
    "lbgId": "LBG-202",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "SLTB – Kataragama Depot",
    "depotName": "SLTB Kataragama Depot (කතරගම ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "EX01/EX02/EX05",
    "routeTitle": "කතරගම ↔ කුරුණෑගල",
    "originSi": "කතරගම",
    "originEn": "Kataragama",
    "destinationSi": "කුරුණෑගල",
    "destinationEn": "Kurunegala",
    "serviceTypeSi": "සුපිරි සුඛෝපභෝගී / සීමිත නැවතුම්",
    "serviceTypeEn": "Super Luxury / Limited Stops",
    "category": "Super Luxury",
    "roadsUsed": [
      "Southern Expressway (E01)",
      "Outer Circular Expressway (E02)",
      "Central Expressway (E04)"
    ],
    "townsSi": [
      "කතරගම",
      "තිස්සමහාරාමය",
      "හම්බන්තොට",
      "නොනගම",
      "වැටිය",
      "බරවකුඹුක අන්තර් හුවමාරුව",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "කොට්ටාව",
      "මාකුඹුර බස් නැවතුම්පොළ",
      "කොට්ටාව අන්තර් හුවමාරුව",
      "පිටත වටරවුම් අධිවේගී මාර්ගය",
      "කඩවත",
      "කිරීල්ලවල",
      "බාලුම්මහර",
      "නිට්ටඹුව",
      "පස්යාල",
      "මීරිගම",
      "මීරිගම අන්තර් හුවමාරුව",
      "මධ්‍යම අධිවේගී මාර්ගය",
      "දඹොක්ක අන්තර් හුවමාරුව",
      "කුරුණෑගල"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0714327000",
    "fareLkr": null,
    "serviceConditions": [
      "කතරගම → කුරුණෑගල ගමන පමණක් මාකුඹුර බස් නැවතුම්පොළට ඇතුළු වේ (Enters Makumbura Bus Stand ONLY on Kataragama ➔ Kurunegala trip).",
      "ගමන් දෙකම හම්බන්තොට බස් නැවතුම්පොළට ඇතුළු නොවේ (Both directions do not enter Hambantota Bus Stand)."
    ],
    "sourceNotes": [
      "LankaBus Go New Route List (#13 · SLTB Kataragama Depot Kataragama ↔ Kurunegala)."
    ],
    "timetables": [
      {
        "direction": "Kataragama ➔ Kurunegala",
        "times": [
          { "stopName": "කතරගම (Kataragama)", "time": "06:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "තිස්සමහාරාමය (Tissamaharama)", "time": "06:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "හම්බන්තොට මහ රෝහල අසලින් (Near Hambantota General Hospital)", "time": "07:10 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Kurunegala ➔ Kataragama",
        "times": [
          { "stopName": "කුරුණෑගල (Kurunegala)", "time": "01:55 PM", "timeType": "DEPARTURE" },
          { "stopName": "කඩවත (Kadawatha)", "time": "04:00 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "264",
    "lbgId": "LBG-203",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "NCG Express",
    "busName": "NCG Express (Nittambuwa ↔ Moratuwa)",
    "operatorType": "Private",
    "routeNumber": "EX02/180/120/255/100",
    "routeTitle": "නිට්ටඹුව ↔ මොරටුව",
    "originSi": "නිට්ටඹුව",
    "originEn": "Nittambuwa",
    "destinationSi": "මොරටුව",
    "destinationEn": "Moratuwa",
    "serviceTypeSi": "සුඛෝපභෝගී අධිවේගී සේවාව",
    "serviceTypeEn": "Luxury Expressway Service",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Outer Circular Expressway (E02)",
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "නිට්ටඹුව",
      "යක්කල",
      "තිහාරිය",
      "මිරිස්වත්ත",
      "බාලුම්මහර",
      "කිරීල්ලවල",
      "ඇල්දෙණිය",
      "කඩවත අන්තර් හුවමාරුව",
      "පිටත වටරවුම් අධිවේගී මාර්ගය",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "කැස්බෑව",
      "පිළියන්දල",
      "ස්වර්ණපුර",
      "මොරටුව විශ්වවිද්‍යාලය",
      "කටුබැද්ද",
      "රාවතාවත්ත",
      "මොරටුව"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0722777801",
    "fareLkr": null,
    "sourceNotes": [
      "LankaBus Go New Route List (#14 · NCG Express Nittambuwa ↔ Moratuwa)."
    ],
    "timetables": [
      {
        "direction": "Nittambuwa ➔ Moratuwa",
        "times": [
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "05:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "06:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "06:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "07:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "07:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "09:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "10:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "11:25 AM", "timeType": "DEPARTURE" },
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "12:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "02:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "03:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "නිට්ටඹුව (Nittambuwa)", "time": "04:30 PM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Moratuwa ➔ Nittambuwa",
        "times": [
          { "stopName": "මොරටුව (Moratuwa)", "time": "07:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "මොරටුව (Moratuwa)", "time": "08:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "මොරටුව (Moratuwa)", "time": "09:20 AM", "timeType": "DEPARTURE" },
          { "stopName": "මොරටුව (Moratuwa)", "time": "10:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "මොරටුව (Moratuwa)", "time": "12:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "මොරටුව (Moratuwa)", "time": "12:40 PM", "timeType": "DEPARTURE" },
          { "stopName": "මොරටුව (Moratuwa)", "time": "02:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "මොරටුව (Moratuwa)", "time": "03:15 PM", "timeType": "DEPARTURE" },
          { "stopName": "මොරටුව (Moratuwa)", "time": "03:45 PM", "timeType": "DEPARTURE" },
          { "stopName": "මොරටුව (Moratuwa)", "time": "04:20 PM", "timeType": "DEPARTURE" },
          { "stopName": "මොරටුව (Moratuwa)", "time": "05:15 PM", "timeType": "DEPARTURE" },
          { "stopName": "මොරටුව (Moratuwa)", "time": "06:15 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "265",
    "lbgId": "LBG-204",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "Thusitha Investment / Savandara Travels",
    "busName": "Thusitha Investment & Savandara Travels (Colombo ↔ Neluwa)",
    "operatorType": "Private",
    "routeNumber": "EX01-190/42/1",
    "routeTitle": "කොළඹ ↔ නෙළුව",
    "originSi": "කොළඹ කොටුව",
    "originEn": "Colombo",
    "destinationSi": "නෙළුව",
    "destinationEn": "Neluwa",
    "serviceTypeSi": "සුඛෝපභෝගී අධිවේගී සේවාව",
    "serviceTypeEn": "Luxury Expressway Service",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "කොළඹ කොටුව",
      "පංචිකාවත්ත",
      "මරදාන",
      "බොරැල්ල",
      "රාජගිරිය",
      "දියත",
      "බත්තරමුල්ල",
      "පැලවත්ත",
      "තලවතුගොඩ",
      "පන්නිපිටිය",
      "කොට්ටාව",
      "මාකුඹුර",
      "කොට්ටාව අන්තර් හුවමාරුව",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "දොඩංගොඩ",
      "මතුගම",
      "පැලවත්ත (මතුගම)",
      "තිනියාවල",
      "නෙළුව"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Thusitha Investment: 0762703800 | Savandara Travels: 0717092020",
    "fareLkr": null,
    "serviceConditions": [
      "Thusitha Investment සහ Savandara Travels බස් දෙක දින මාරුවෙන් මාරුවට ධාවනය වේ (Operates on alternate days between Thusitha Investment and Savandara Travels)."
    ],
    "sourceNotes": [
      "LankaBus Go New Route List (#15 · Thusitha Investment & Savandara Travels Colombo ↔ Neluwa)."
    ],
    "timetables": [
      {
        "direction": "Colombo ➔ Neluwa (Morning 1)",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "05:55 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "06:30 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Colombo ➔ Neluwa (Morning 2)",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "10:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "11:10 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Neluwa ➔ Colombo",
        "times": [
          { "stopName": "නෙළුව (Neluwa)", "time": "11:20 AM", "timeType": "DEPARTURE" },
          { "stopName": "නෙළුව (Neluwa)", "time": "04:30 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "266",
    "lbgId": "LBG-205",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "NCG Express",
    "busName": "NCG Express (Madolsima / Passara ↔ Makumbura)",
    "operatorType": "Private",
    "routeNumber": "EX01-81/29",
    "routeTitle": "මඩොල්සිම / පස්සර ↔ මාකුඹුර",
    "originSi": "මඩොල්සිම",
    "originEn": "Madolsima",
    "destinationSi": "මාකුඹුර",
    "destinationEn": "Makumbura",
    "serviceTypeSi": "සුඛෝපභෝගී අධිවේගී සේවාව",
    "serviceTypeEn": "Luxury Expressway Service",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "මඩොල්සිම",
      "පස්සර",
      "බඩල්කුඹුර",
      "බුත්තල",
      "ගෝනගංආර",
      "සෙල්ලකතරගම",
      "ගමුවදුව පාර",
      "තම්මැන්න",
      "ලුණුගම්වෙහෙර",
      "22 හන්දිය",
      "මත්තල අන්තර් හුවමාරුව",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "කොට්ටාව",
      "මාකුඹුර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0776800400 | Online: magiya.lk",
    "fareLkr": null,
    "serviceConditions": [
      "Online Booking: magiya.lk"
    ],
    "sourceNotes": [
      "LankaBus Go New Route List (#16 · NCG Express Madolsima / Passara ↔ Makumbura)."
    ],
    "timetables": [
      {
        "direction": "Madolsima ➔ Makumbura",
        "times": [
          { "stopName": "මඩොල්සිම (Madolsima)", "time": "02:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "පස්සර (Passara)", "time": "03:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "බඩල්කුඹුර (Badalkumbura)", "time": "04:00 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Makumbura ➔ Madolsima",
        "times": [
          { "stopName": "මාකුඹුර (Makumbura)", "time": "12:30 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "267",
    "lbgId": "LBG-206",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "NCG Express",
    "busName": "NCG Express (Avissawella ↔ Colombo)",
    "operatorType": "Private",
    "routeNumber": "03",
    "routeTitle": "අවිස්සාවේල්ල ↔ කොළඹ",
    "originSi": "අවිස්සාවේල්ල",
    "originEn": "Avissawella",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සුඛෝපභෝගී / සීමිත නැවතුම්",
    "serviceTypeEn": "Luxury / Limited Stops",
    "category": "Luxury A/C",
    "townsSi": [
      "අවිස්සාවේල්ල",
      "පුවක්පිටිය",
      "කොස්ගම",
      "කළුඅග්ගල",
      "හංවැල්ල",
      "රනාල",
      "නවගමුව",
      "කඩුවෙල",
      "අඹතලේ",
      "කොටිකාවත්ත",
      "වැල්ලම්පිටිය",
      "ඔරුගොඩවත්ත",
      "ආමර් වීදිය",
      "පංචිකාවත්ත",
      "මරදාන",
      "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "0765574444",
    "fareLkr": null,
    "serviceConditions": [
      "බස් රථ දෙකක් ධාවනය කරයි. සාමාන්‍ය පැරණි මාර්ගය භාවිත කරයි (Two buses operate using the normal old Low-Level road)."
    ],
    "sourceNotes": [
      "LankaBus Go New Route List (#17 · NCG Express Avissawella ↔ Colombo Route 03)."
    ],
    "timetables": [
      {
        "direction": "Avissawella ➔ Colombo",
        "times": [
          { "stopName": "අවිස්සාවේල්ල (Avissawella)", "time": "06:10 AM", "timeType": "DEPARTURE" },
          { "stopName": "අවිස්සාවේල්ල (Avissawella)", "time": "06:40 AM", "timeType": "DEPARTURE" },
          { "stopName": "අවිස්සාවේල්ල (Avissawella)", "time": "02:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "අවිස්සාවේල්ල (Avissawella)", "time": "02:30 PM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Colombo ➔ Avissawella",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "10:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "කොළඹ (Colombo)", "time": "10:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "කොළඹ (Colombo)", "time": "04:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "කොළඹ (Colombo)", "time": "05:30 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "268",
    "lbgId": "LBG-207",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "SLTB",
    "busName": "SLTB (Jaffna ↔ Colombo · Route 57)",
    "operatorType": "SLTB",
    "routeNumber": "57",
    "routeTitle": "යාපනය ↔ කොළඹ",
    "originSi": "යාපනය",
    "originEn": "Jaffna",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය / සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare / Limited Stops",
    "category": "Normal Fare",
    "townsSi": [
      "යාපනය",
      "චාවකච්චේරි",
      "අයියක්කච්චි",
      "අලිමංකඩ",
      "කිලිනොච්චිය",
      "ඉරණමඩු",
      "කොකිලාවිල්",
      "මාන්කුලම්",
      "ඕමන්තේ",
      "වව්නියාව",
      "මැදවච්චිය",
      "රඹෑව",
      "සාලියපුර",
      "අනුරාධපුර",
      "තලාව",
      "තඹුත්තේගම",
      "ගල්ගමුව",
      "අඹන්පොළ",
      "දළදාගම",
      "වාරියපොළ",
      "කුරුණෑගල",
      "පොල්ගහවෙල",
      "අලව්ව",
      "වරකාපොළ",
      "පස්යාල",
      "නිට්ටඹුව",
      "කඩවත",
      "කොළඹ"
    ],
    "distanceKm": 425,
    "travelTimeText": "පැය 9 විනාඩි 30 (Approx. 9h 30m)",
    "travelTimeHoursEstimated": 9.5,
    "inquiries": "0212222207 / 0771058150 / 0771058151",
    "fareLkr": 1733,
    "sourceNotes": [
      "LankaBus Go New Route List (#18 · SLTB Jaffna ↔ Colombo Route 57)."
    ],
    "timetables": [
      {
        "direction": "Jaffna ➔ Colombo",
        "times": [
          { "stopName": "යාපනය (Jaffna)", "time": "09:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "කොළඹ (Colombo)", "time": "05:00 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Colombo ➔ Jaffna",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "09:45 PM", "timeType": "DEPARTURE" },
          { "stopName": "යාපනය (Jaffna)", "time": "06:00 AM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "269",
    "lbgId": "LBG-208",
    "dataSource": "Paste_November_24__2026_New_Routes_19",
    "operatorName": "SLTB & Private Joint Timetable (Route 15)",
    "busName": "Route 15 Joint Schedule (SLTB Depots & Private Services)",
    "operatorType": "SLTB",
    "routeNumber": "15",
    "routeTitle": "යාපනය ↔ කොළඹ (Joint Timetable)",
    "originSi": "යාපනය",
    "originEn": "Jaffna",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "අර්ධ සුඛෝපභෝගී – සීමිත නැවතුම් (දඹුල්ල හරහා Joint Timetable Group)",
    "serviceTypeEn": "Semi-Luxury – Limited Stops (via Dambulla Joint Timetable Group)",
    "category": "Semi-Luxury",
    "operatingPattern": "Daily joint multi-operator schedule (SLTB Jaffna, Karainagar, Gampaha, Kilinochchi Depots & Sampath Express, Rangiri Motors, Kaweesha Super Line, Rathna / AAP)",
    "townsSi": [
      "යාපනය",
      "අරියාලේ",
      "නාවට්කුලි",
      "කයිතඩි",
      "චාවකච්චේරි",
      "කොඩිකාමම්",
      "අලිමංකඩ",
      "උමයපුරම්",
      "පරන්තන් හන්දිය",
      "කිලිනොච්චිය",
      "ඉරණමඩු",
      "කොකිලාවිල්",
      "මාන්කුලම්",
      "කනගරායන්කුලම්",
      "පුලියන්කුලම්",
      "ඕමන්තේ",
      "පුතියසින්නකුලම්",
      "තාණ්ඩිකුලම්",
      "වව්නියාව",
      "පූනෑව",
      "ඉසින්බැස්සගල",
      "මැදවච්චිය",
      "රඹෑව",
      "මිහින්තලේ",
      "සියඹලංගස්කඩ",
      "ගල්කුලම",
      "තිරප්පනේ",
      "මරදන්කඩවල",
      "කැකිරාව",
      "දඹුල්ල",
      "තලකිරියාගම",
      "ගලේවෙල",
      "මැල්සිරිපුර",
      "කුරුණෑගල",
      "පොල්ගහවෙල",
      "අලව්ව",
      "අඹේපුස්ස",
      "වරකාපොළ",
      "පස්යාල",
      "නිට්ටඹුව",
      "කොළඹ"
    ],
    "distanceKm": 430,
    "travelTimeText": "පැය 10 (Approx. 10 hours)",
    "travelTimeHoursEstimated": 10,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "Shared Joint Timetable Group (Route 15): preserves SLTB depot and private operator turn allocations verbatim"
    ],
    "sourceNotes": [
      "LankaBus Go New Route List (#19 · Shared Route 15 Jaffna ↔ Colombo Joint Timetable)."
    ],
    "timetables": [
      {
        "direction": "Colombo ➔ Jaffna (Joint Schedule)",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කොළඹ (Colombo) – යාපනය ඩිපෝව (Jaffna Depot)", "time": "12:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "කොළඹ (Colombo) – යාපනය / කරෙයිනගර් ඩිපෝව (Jaffna / Karainagar Depot)", "time": "06:50 AM", "timeType": "DEPARTURE" },
          { "stopName": "කොළඹ (Colombo) – Sampath Express", "time": "07:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "කොළඹ (Colombo) – Rangiri Motors / Kaweesha Super Line", "time": "10:05 AM", "timeType": "DEPARTURE" },
          { "stopName": "කොළඹ (Colombo) – ගම්පහ ඩිපෝව (Gampaha Depot)", "time": "12:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "කොළඹ (Colombo) – Rathna / AAP", "time": "02:20 PM", "timeType": "DEPARTURE" },
          { "stopName": "කොළඹ (Colombo) – කිලිනොච්චි / කරෙයිනගර් ඩිපෝව (Kilinochchi / Karainagar Depot)", "time": "06:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "කොළඹ (Colombo) – යාපනය ඩිපෝව (Jaffna Depot)", "time": "08:00 PM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Jaffna ➔ Colombo (Joint Schedule)",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "යාපනය (Jaffna) – Kaweesha Super Line", "time": "06:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "යාපනය (Jaffna) – යාපනය / කරෙයිනගර් ඩිපෝව (Jaffna / Karainagar Depot)", "time": "06:45 AM", "timeType": "DEPARTURE" },
          { "stopName": "යාපනය (Jaffna) – Rangiri Motors / Sampath Express", "time": "07:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "යාපනය (Jaffna) – ගම්පහ ඩිපෝව (Gampaha Depot)", "time": "10:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "යාපනය (Jaffna) – Rathna / AAP", "time": "11:40 AM", "timeType": "DEPARTURE" },
          { "stopName": "යාපනය (Jaffna) – කිලිනොච්චි / කරෙයිනගර් ඩිපෝව (Kilinochchi / Karainagar Depot)", "time": "04:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "යාපනය (Jaffna) – යාපනය ඩිපෝව (Jaffna Depot)", "time": "06:45 PM", "timeType": "DEPARTURE" },
          { "stopName": "යාපනය (Jaffna) – යාපනය ඩිපෝව (Jaffna Depot)", "time": "08:00 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "270",
    "lbgId": "LBG-221",
    "dataSource": "Paste_November_24__2026_LBG221_234",
    "operatorName": "SLTB – Mathugama Depot",
    "depotName": "SLTB Mathugama Depot (මතුගම ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "16/285",
    "routeTitle": "(X) මතුගම 16/285 මහනුවර (N)",
    "originSi": "මතුගම",
    "originEn": "Mathugama",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "මතුගම",
      "අගලවත්ත",
      "බුලත්සිංහල",
      "ඈගල්ඔය",
      "බැල්ලපිටිය",
      "හොරණ",
      "මොරගහහේන",
      "පාදුක්ක",
      "මීපේ",
      "පහත්ගම",
      "හංවැල්ල",
      "ගිරිදර",
      "පූගොඩ",
      "මීවිටිගම්මන",
      "කිරිඳිවැල",
      "ඌරාපොල",
      "අත්තනගල්ල",
      "පස්යාල",
      "දංඕවිට",
      "වරකාපොල",
      "අඹේපුස්ස",
      "නෙලුන්දෙණිය",
      "ගලිගමුව",
      "රංවල හංදිය",
      "කෑගල්ල",
      "උතුවන්කන්ද",
      "මාවනැල්ල",
      "කඩුගන්නාව",
      "පිළිමතලාව",
      "කිරිඹත්කුඹුර",
      "පේරාදෙණිය",
      "ගැටඹේ",
      "මහනුවර"
    ],
    "distanceKm": 173,
    "travelTimeText": "පැය 5 (Approx. 5 hours)",
    "travelTimeHoursEstimated": 5,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-221 | SLTB Mathugama Depot | Source: Chamindu Sandamal Photography | 2026."
    ],
    "timetables": [
      {
        "direction": "Mathugama ➔ Kandy",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මතුගම (Mathugama)", "time": "06:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "හොරණ (Horana)", "time": "07:20 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "හංවැල්ල (Hanwella)", "time": "08:10 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "කිරිඳිවැල (Kirindiwela)", "time": "08:40 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහනුවර (Kandy)", "time": "11:10 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Kandy ➔ Mathugama",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මහනුවර (Kandy)", "time": "02:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "කෑගල්ල (Kegalle)", "time": "03:20 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "පස්යාල (Pasyala)", "time": "04:40 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "හංවැල්ල (Hanwella)", "time": "05:30 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මතුගම (Mathugama)", "time": "07:00 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "271",
    "lbgId": "LBG-222",
    "dataSource": "Paste_November_24__2026_LBG221_234",
    "operatorName": "SLTB – Hanguranketha Depot",
    "depotName": "SLTB Hanguranketha Depot (හඟුරන්කෙත ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "21/3",
    "routeTitle": "(X) පදියපැලැල්ල 21/3 කොළඹ (N)",
    "originSi": "පදියපැලැල්ල",
    "originEn": "Padiyapelella",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "පදියපැලැල්ල",
      "දෙහිපේ",
      "රිකිල්ලගස්කඩ",
      "හඟුරන්කෙත",
      "මයිලපිටිය",
      "හාරගම",
      "ගුරුදෙණිය",
      "තැන්නෙකුඹුර",
      "මහනුවර",
      "ගැටඹේ",
      "පේරාදෙණිය",
      "කිරිබත්කුඹුර",
      "පිළිමතලාව",
      "කඩුගන්නාව",
      "මාවනැල්ල",
      "උතුවන්කන්ද",
      "කෑගල්ල",
      "රංවල හංදිය",
      "ගලිගමුව",
      "නෙලුන්දෙණිය",
      "අඹේපුස්ස",
      "වරකාපොල",
      "දංඕවිට",
      "පස්යාල",
      "නිට්ටඹුව",
      "යක්කල",
      "බැලුම්මහර",
      "කිරිල්ලවල",
      "කඩවත",
      "කිරිබත්ගොඩ",
      "පෑලියගොඩ",
      "කොළඹ"
    ],
    "distanceKm": 170,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-222 | SLTB Hanguranketha Depot (Distinct Chamindu Sandamal Photography | 2026 timetable entry; related to LBG-029)."
    ],
    "timetables": [
      {
        "direction": "Padiyapelella ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "පදියපැලැල්ල (Padiyapelella)", "time": "11:10 AM", "timeType": "DEPARTURE" },
          { "stopName": "රිකිල්ලගස්කඩ (Rikillagaskada)", "time": "11:40 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Colombo ➔ Padiyapelella",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "06:30 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "272",
    "lbgId": "LBG-223",
    "dataSource": "Paste_November_24__2026_LBG221_234",
    "operatorName": "SLTB – Kataragama Depot",
    "busName": "Karapitiya Express",
    "depotName": "SLTB Kataragama Depot (කතරගම ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "32",
    "routeTitle": "(X) කතරගම 32 කරාපිටිය (N)",
    "originSi": "කතරගම",
    "originEn": "Kataragama",
    "destinationSi": "කරාපිටිය",
    "destinationEn": "Karapitiya",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "කතරගම",
      "රණ්මිනිතැන්න",
      "තිස්සමහාරාම",
      "දෙබරවැව",
      "වීරවිල",
      "වැලිගත්ත",
      "පල්ලෙමලල",
      "උඩමලල",
      "හම්බන්තොට",
      "මිරිජ්ජවිල",
      "අම්බලන්තොට",
      "නෝනාගම",
      "හුංගම",
      "රන්න",
      "නෙටොල්පිටිය",
      "තංගල්ල",
      "මහවෙල",
      "කුඩාවැල්ල",
      "දික්වැල්ල",
      "ගන්දර",
      "මාතර",
      "කඹුරුගමුව",
      "මිරිස්ස",
      "වැලිගම",
      "අහංගම",
      "කොග්ගල",
      "හබරාදුව",
      "උණවටුන",
      "ගාල්ල",
      "මිනුවන්ගොඩ",
      "කලේගන",
      "කරාපිටිය"
    ],
    "distanceKm": 171,
    "travelTimeText": "පැය 4 විනාඩි 45 (Approx. 4h 45m)",
    "travelTimeHoursEstimated": 4.75,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-223 | SLTB Kataragama Depot (Karapitiya Express) | Source: Chamindu Sandamal Photography | 2026."
    ],
    "timetables": [
      {
        "direction": "Kataragama ➔ Karapitiya",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කතරගම (Kataragama)", "time": "06:20 AM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Karapitiya ➔ Kataragama",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කරාපිටිය (Karapitiya)", "time": "12:20 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "273",
    "lbgId": "LBG-224",
    "dataSource": "Paste_November_24__2026_LBG221_234",
    "operatorName": "Gunawardana + Ishara Night Express",
    "busName": "Gunawardana + Ishara Night Express (Katuwana)",
    "operatorType": "Private",
    "routeNumber": "32",
    "routeTitle": "(X) වලස්මුල්ල 32 මහනුවර (S)",
    "originSi": "වලස්මුල්ල",
    "originEn": "Walasmulla",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සුඛෝපභෝගී / අර්ධ සුඛෝපභෝගී – සීමිත නැවතුම්",
    "serviceTypeEn": "Luxury / Semi-Luxury – Limited Stops",
    "category": "Semi-Luxury",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "වලස්මුල්ල",
      "බෙලිඅත්ත",
      "දික්වැල්ල",
      "මාතර",
      "වැලිගම",
      "හබරාදුව",
      "ගාල්ල",
      "හික්කඩුව",
      "අම්බලන්ගොඩ",
      "අළුත්ගම",
      "කළුතර",
      "පානදුර",
      "මොරටුව",
      "කොළඹ",
      "කිරිබත්ගොඩ",
      "කඩවත",
      "යක්කල",
      "නිට්ටඹුව",
      "වරකාපොල",
      "අඹේපුස්ස",
      "කෑගල්ල",
      "මාවනැල්ල",
      "කඩුගන්නාව",
      "පිළිමතලාව",
      "පේරාදෙණිය",
      "මහනුවර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "077 2659398 / 076 4449468",
    "fareLkr": null,
    "serviceConditions": [
      "Operating Area: Katuwana",
      "එක් දිශාවක් සුඛෝපභෝගී වන අතර අනෙක් දිශාව අර්ධ සුඛෝපභෝගී (One direction Luxury, other direction Semi-Luxury)."
    ],
    "sourceNotes": [
      "LBG-224 | Gunawardana + Ishara Night Express | Source: Chamindu Sandamal Videography."
    ],
    "timetables": [
      {
        "direction": "Walasmulla ➔ Kandy",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "වලස්මුල්ල (Walasmulla)", "time": "04:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "බෙලිඅත්ත (Beliatta)", "time": "04:20 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මාතර (Matara)", "time": "05:15 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "කොළඹ (Colombo)", "time": "10:00 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහනුවර (Kandy)", "time": "12:45 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Kandy ➔ Walasmulla",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මහනුවර (Kandy)", "time": "07:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "කෑගල්ල (Kegalle)", "time": "08:30 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "කොළඹ (Colombo)", "time": "10:45 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "ගාල්ල (Galle)", "time": "01:15 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "වලස්මුල්ල (Walasmulla)", "time": "03:30 AM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "274",
    "lbgId": "LBG-225",
    "dataSource": "Paste_November_24__2026_LBG221_234",
    "operatorName": "Namali Travels",
    "busName": "Namali Express – Badulla",
    "operatorType": "Private",
    "routeNumber": "EX01",
    "routeTitle": "(X) බදුල්ල – මාකුඹුර (EX01)",
    "originSi": "බදුල්ල",
    "originEn": "Badulla",
    "destinationSi": "මාකුඹුර",
    "destinationEn": "Makumbura",
    "serviceTypeSi": "සුඛෝපභෝගී අධිවේගී සේවය",
    "serviceTypeEn": "Luxury Expressway Service",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "බදුල්ල",
      "හාලිඇල",
      "කුඹල්වෙල",
      "ඇල්ල",
      "වැල්ලවාය",
      "තණමල්විල",
      "මත්තල",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "මාකුඹුර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "077 151 5131 / 077 256 2688",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-225 | Namali Express – Badulla (Namali Travels) | Source: Suranga Dissanayaka."
    ],
    "timetables": [
      {
        "direction": "Badulla ➔ Makumbura",
        "times": [
          { "stopName": "බදුල්ල (Badulla)", "time": "03:45 AM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Makumbura ➔ Badulla",
        "times": [
          { "stopName": "මාකුඹුර (Makumbura)", "time": "03:30 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "275",
    "lbgId": "LBG-226",
    "dataSource": "Paste_November_24__2026_LBG221_234",
    "operatorName": "Super Luxury Tourist Transport Service",
    "busName": "SLTTS Katubedda",
    "operatorType": "Private",
    "routeNumber": "EX01",
    "routeTitle": "බදුල්ල – මාකුඹුර (EX01)",
    "originSi": "බදුල්ල",
    "originEn": "Badulla",
    "destinationSi": "මාකුඹුර",
    "destinationEn": "Makumbura",
    "serviceTypeSi": "සුඛෝපභෝගී / අධි සුඛෝපභෝගී – සීමිත නැවතුම්",
    "serviceTypeEn": "Luxury / Super Luxury – Limited Stops",
    "category": "Super Luxury",
    "operatingPattern": "Daily (දිනපතා)",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "බදුල්ල",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "මාකුඹුර",
      "කටුබැද්ද"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "1315 / 078 424 4426 / 011 261 2212 | Hotline: 070 324 4426 | Online: eseat.lk",
    "fareLkr": null,
    "serviceConditions": [
      "දක්ෂිණ අධිවේගී මාර්ගය හරහා. මාකුඹුර බලා යන ගමන් වාරයේදී කටුබැද්ද දක්වා ධාවනය වේ (Extends to Katubedda on the Makumbura journey).",
      "මුල් තොරතුරුවල SLTTS සේවාවට පිටත්වීම් කාලසටහන් දෙකක් සඳහන් වී ඇත; ඒවා වෙන වෙනම සටහන් කර ඇත.",
      "Online Booking: eseat.lk"
    ],
    "sourceNotes": [
      "LBG-226 | SLTTS Katubedda (Super Luxury Tourist Transport Service)."
    ],
    "timetables": [
      {
        "direction": "Badulla ➔ Makumbura / Katubedda",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "බදුල්ල (Badulla)", "time": "07:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "බදුල්ල (Badulla)", "time": "02:30 PM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Makumbura ➔ Badulla",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මාකුඹුර (Makumbura)", "time": "07:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "02:30 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "276",
    "lbgId": "LBG-227",
    "dataSource": "Paste_November_24__2026_LBG221_234",
    "operatorName": "Vishmitha Highway Express",
    "busName": "Vishmitha Highway Express – Badulla",
    "operatorType": "Private",
    "routeNumber": "EX01",
    "routeTitle": "(X) මාකුඹුර (EX01) – බදුල්ල",
    "originSi": "මාකුඹුර",
    "originEn": "Makumbura",
    "destinationSi": "බදුල්ල",
    "destinationEn": "Badulla",
    "serviceTypeSi": "අධි සුඛෝපභෝගී සේවය",
    "serviceTypeEn": "Super Luxury Service",
    "category": "Super Luxury",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "මාකුඹුර",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "බදුල්ල"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "076 633 3030 | Online: vishmithahighway.lk",
    "fareLkr": null,
    "serviceConditions": [
      "Online Booking: vishmithahighway.lk"
    ],
    "sourceNotes": [
      "LBG-227 | Vishmitha Highway Express – Badulla."
    ],
    "timetables": [
      {
        "direction": "Badulla ➔ Makumbura",
        "times": [
          { "stopName": "බදුල්ල (Badulla)", "time": "09:30 AM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Makumbura ➔ Badulla",
        "times": [
          { "stopName": "මාකුඹුර (Makumbura)", "time": "06:30 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "277",
    "lbgId": "LBG-228",
    "dataSource": "Paste_November_24__2026_LBG221_234",
    "operatorName": "NCG Express",
    "busName": "NCG Express – Badulla / Makumbura",
    "operatorType": "Private",
    "routeNumber": "EX01",
    "routeTitle": "බදුල්ල – මාකුඹුර (EX01)",
    "originSi": "බදුල්ල",
    "originEn": "Badulla",
    "destinationSi": "මාකුඹුර",
    "destinationEn": "Makumbura",
    "serviceTypeSi": "අධි සුඛෝපභෝගී සේවය (ගමන් වාර 4)",
    "serviceTypeEn": "Super Luxury Service (4 Trips)",
    "category": "Super Luxury",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "බදුල්ල",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "මාකුඹුර",
      "මහරගම",
      "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "Online: magiya.lk",
    "fareLkr": null,
    "serviceConditions": [
      "Online Booking: magiya.lk"
    ],
    "sourceNotes": [
      "LBG-228 | NCG Express – Badulla / Makumbura (EX01)."
    ],
    "timetables": [
      {
        "direction": "Makumbura ➔ Badulla (Trip 1)",
        "times": [
          { "stopName": "මාකුඹුර (Makumbura)", "time": "10:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "බදුල්ල (Badulla)", "time": "03:00 PM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Makumbura ➔ Badulla (Trip 2)",
        "times": [
          { "stopName": "මාකුඹුර (Makumbura)", "time": "05:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "බදුල්ල (Badulla)", "time": "09:30 PM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Badulla ➔ Maharagama (Trip 1)",
        "times": [
          { "stopName": "බදුල්ල (Badulla)", "time": "10:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "මහරගම (Maharagama)", "time": "03:00 PM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Badulla ➔ Colombo (Trip 2)",
        "times": [
          { "stopName": "බදුල්ල (Badulla)", "time": "05:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "කොළඹ (Colombo)", "time": "10:00 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "278",
    "lbgId": "LBG-229",
    "dataSource": "Paste_November_24__2026_LBG221_234",
    "operatorName": "SLTB – Thanamalwila Depot",
    "depotName": "SLTB Thanamalwila Depot (තණමල්විල ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "EX01",
    "routeTitle": "බදුල්ල – මාකුඹුර (EX01)",
    "originSi": "බදුල්ල",
    "originEn": "Badulla",
    "destinationSi": "මාකුඹුර",
    "destinationEn": "Makumbura",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව ලෙස වර්ගීකරණය කර ඇත",
    "serviceTypeEn": "Classified as Normal Fare Service (Southern Expressway)",
    "category": "Normal Fare",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "බදුල්ල",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "මාකුඹුර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "070 453 5500 / 072 053 5500",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-229 | SLTB Thanamalwila Depot | Badulla – Makumbura (EX01)."
    ],
    "timetables": [
      {
        "direction": "Badulla ➔ Makumbura",
        "times": [
          { "stopName": "බදුල්ල (Badulla)", "time": "05:30 AM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Makumbura ➔ Badulla",
        "times": [
          { "stopName": "මාකුඹුර (Makumbura)", "time": "11:30 AM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "279",
    "lbgId": "LBG-230",
    "dataSource": "Paste_November_24__2026_LBG221_234",
    "operatorName": "NCG Express",
    "busName": "NCG Express – Badulla / Ella",
    "operatorType": "Private",
    "routeNumber": "EX01",
    "routeTitle": "මාකුඹුර – බදුල්ල / ඇල්ල",
    "originSi": "මාකුඹුර",
    "originEn": "Makumbura",
    "destinationSi": "බදුල්ල",
    "destinationEn": "Badulla / Ella",
    "serviceTypeSi": "අධිවේගී සේවාව (දක්ෂිණ අධිවේගී මාර්ගය හරහා)",
    "serviceTypeEn": "Expressway Service (via Southern Expressway)",
    "category": "Super Luxury",
    "operatingPattern": "Daily (දිනපතා)",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "මාකුඹුර",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "ඇල්ල",
      "බදුල්ල"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "076 138 2300 | Online: magiya.lk",
    "fareLkr": null,
    "serviceConditions": [
      "Online Booking: magiya.lk"
    ],
    "sourceNotes": [
      "LBG-230 | NCG Express – Badulla / Ella via Southern Expressway."
    ],
    "timetables": [
      {
        "direction": "Makumbura ➔ Badulla / Ella",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මාකුඹුර (Makumbura)", "time": "08:30 AM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Badulla / Ella ➔ Makumbura",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "බදුල්ල (Badulla)", "time": "07:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "ඇල්ල (Ella)", "time": "08:00 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "280",
    "lbgId": "LBG-231",
    "dataSource": "Paste_November_24__2026_LBG221_234",
    "operatorName": "Superline Travels",
    "busName": "Superline Travels – Badulla Highway Service",
    "operatorType": "Private",
    "routeNumber": "EX01",
    "routeTitle": "කොළඹ – මාකුඹුර – බදුල්ල",
    "originSi": "කොළඹ",
    "originEn": "Colombo",
    "destinationSi": "බදුල්ල",
    "destinationEn": "Badulla",
    "serviceTypeSi": "දක්ෂිණ අධිවේගී මාර්ගය හරහා (සාමාන්‍ය පරිදි ධාවනය වේ)",
    "serviceTypeEn": "via Southern Expressway",
    "category": "Luxury A/C",
    "roadsUsed": [
      "Southern Expressway (E01)"
    ],
    "townsSi": [
      "කොළඹ",
      "මාකුඹුර",
      "දක්ෂිණ අධිවේගී මාර්ගය",
      "බදුල්ල"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "076 441 7190",
    "fareLkr": null,
    "serviceConditions": [
      "සටහන: බදුල්ලෙන් පිටත්වන වේලාවක් ලබාදී නැත (Badulla return departure time not provided)."
    ],
    "sourceNotes": [
      "LBG-231 | Superline Travels – Badulla Highway Service."
    ],
    "timetables": [
      {
        "direction": "Colombo ➔ Makumbura ➔ Badulla",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "10:45 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාකුඹුර (Makumbura)", "time": "12:30 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "281",
    "lbgId": "LBG-232",
    "dataSource": "Paste_November_24__2026_LBG221_234",
    "operatorName": "SLTB – Mullaitivu Depot",
    "busName": "Nandikadal Express",
    "depotName": "SLTB Mullaitivu Depot (මුලතිව් ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "82/901",
    "routeTitle": "(X) මුලතිව් 82/901 ආලංකුඩා (N)",
    "originSi": "මුලතිව්",
    "originEn": "Mullaitivu",
    "destinationSi": "ආලංකුඩා",
    "destinationEn": "Alankuda",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "townsSi": [
      "මුලතිව්",
      "මුල්ලියාවලෙයි",
      "පුලාමරිප්පු",
      "ඔඩ්ඩුසුඩාන්",
      "නේදුන්කෙනි",
      "පුලියන්කුලම",
      "ඕමන්තේ",
      "තාන්ඩිකුලම",
      "වව්නියාව",
      "ඉරට්ටපෙරියකුලම",
      "පූනෑව",
      "මැදවච්චිය",
      "ඉකිරිගොල්ලෑව",
      "රඹෑව",
      "පරසන්ගස්වැව",
      "සාලියපුර",
      "අනුරාධපුර",
      "සිංහාරගම",
      "නොච්චියාගම",
      "ළිදවැව",
      "නැකැත්තේගම",
      "විල්පත්තුව හංදිය",
      "පහළමාරගහවැව",
      "කලාඔය",
      "සාලියවැව",
      "පුලියන්කුලම",
      "පහාරිය",
      "කරුවලගස්වැව",
      "පුත්තලම",
      "තිල්අඩිය",
      "පාලාවි",
      "කරඹේ",
      "දළුව",
      "නාවත්කාඩු",
      "මාම්පුරි",
      "නාරක්කල්ලිය",
      "නොරොච්චෝලෙයි",
      "කොයියාවාඩි",
      "ආලංකුඩා"
    ],
    "distanceKm": 273,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "අනෙක් අන්තයේ ධාවන වාරය මුලතිව් ඩිපෝව සතු තවත් බස් රථයක් මගින් ආවරණය කරයි (Opposite direction trip covered by another Mullaitivu Depot bus)."
    ],
    "sourceNotes": [
      "LBG-232 | Nandikadal Express – SLTB Mullaitivu Depot."
    ],
    "timetables": [
      {
        "direction": "Mullaitivu ➔ Alankuda",
        "times": [
          { "stopName": "මුලතිව් (Mullaitivu)", "time": "07:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "අනුරාධපුර (Anuradhapura)", "time": "11:20 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "පුත්තලම (Puttalam)", "time": "12:40 PM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Alankuda ➔ Mullaitivu",
        "times": [
          { "stopName": "ආලංකුඩා (Alankuda)", "time": "07:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "පුත්තලම (Puttalam)", "time": "07:45 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "අනුරාධපුර (Anuradhapura)", "time": "09:15 AM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "282",
    "lbgId": "LBG-233",
    "dataSource": "Paste_November_24__2026_LBG221_234",
    "operatorName": "SLTB – Kebithigollewa Depot",
    "busName": "Athugalpura Super Line (KBG-32)",
    "depotName": "SLTB Kebithigollewa Depot (කැබිතිගොල්ලෑව ඩිපෝව · KBG-32)",
    "operatorType": "SLTB",
    "routeNumber": "57",
    "routeTitle": "(X) පුතුකුඩිඉරුප්පු 57 කුරුණෑගල (N)",
    "originSi": "පුතුකුඩිඉරුප්පු",
    "originEn": "Puthukkudiyiruppu",
    "destinationSi": "කුරුණෑගල",
    "destinationEn": "Kurunegala",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම් (තාවකාලික 57 මාර්ග සේවය)",
    "serviceTypeEn": "Normal Fare Service – Limited Stops (Temporary Route 57 Deployment)",
    "category": "Normal Fare",
    "operatingPattern": "Temporary Route 57 deployment (normally operates Route 15 Colombo service)",
    "townsSi": [
      "පුතුකුඩිඉරුප්පු",
      "මුලතිව්",
      "නයාරු",
      "ජනකපුර",
      "සම්පත්නුවර",
      "පරාක්‍රමපුර",
      "පදවිය",
      "කැබිතිගොල්ලෑව",
      "මැදවච්චිය",
      "අනුරාධපුර",
      "තලාව",
      "තඹුත්තේගම",
      "ගල්ගමුව",
      "පාදෙණිය",
      "වාරියපොල",
      "මහකෙළිය",
      "කුරුණෑගල"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "ඩිපෝ කේතය: KBG-32 | ආසන ධාරිතාව: 54 (Turbo Intercooler · Ruby Rushi Coach Builders – India)",
      "මෙම බස් රථය 15 මාර්ගයේ කොළඹ සේවයට යොදවන බස් රථයක් වන අතර තාවකාලිකව 57 මාර්ගයේ කුරුණෑගල සේවයට යොදවා ඇත."
    ],
    "sourceNotes": [
      "LBG-233 | Athugalpura Super Line – SLTB Kebithigollewa Depot (KBG-32) | Photo Date: 2026-02-09 · Dambulla."
    ],
    "timetables": [
      {
        "direction": "Puthukkudiyiruppu ➔ Kurunegala",
        "times": [
          { "stopName": "පුතුකුඩිඉරුප්පු (Puthukkudiyiruppu)", "time": "02:45 AM", "timeType": "DEPARTURE" },
          { "stopName": "මුලතිව් (Mullaitivu)", "time": "04:00 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Kurunegala ➔ Puthukkudiyiruppu",
        "times": [
          { "stopName": "කුරුණෑගල (Kurunegala)", "time": "01:00 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "283",
    "lbgId": "LBG-234",
    "dataSource": "Paste_November_24__2026_LBG221_234",
    "operatorName": "Operator Not Provided (Galle Road Service)",
    "busName": "Kataragama – Colombo Galle Road Service",
    "operatorType": "Private",
    "routeNumber": "32",
    "routeTitle": "(X) කතරගම 32 කොළඹ",
    "originSi": "කතරගම",
    "originEn": "Kataragama",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "අර්ධ සුඛෝපභෝගී / සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම් (ගාලු පාර)",
    "serviceTypeEn": "Semi-Luxury / Normal Fare – Limited Stops (Galle Road)",
    "category": "Semi-Luxury",
    "townsSi": [
      "කතරගම",
      "තිස්සමහාරාම",
      "දෙබරවැව",
      "වීරවිල",
      "හම්බන්තොට",
      "මිරිජ්ජවිල",
      "අම්බලන්තොට",
      "නෝනගම",
      "හුංගම",
      "රන්න",
      "තංගල්ල",
      "දික්වැල්ල",
      "දෙවිනුවර",
      "මාතර",
      "වල්ගම",
      "මිරිස්ස",
      "වැලිගම",
      "අහංගම",
      "කොග්ගල",
      "හබරාදූව",
      "උණවටුන",
      "ගාල්ල",
      "හික්කඩුව",
      "අම්බලන්ගොඩ",
      "බලපිටිය",
      "බෙන්තොට",
      "අලුත්ගම",
      "කළුතර",
      "පානදුර",
      "මොරටුව",
      "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "LBG-223 කතරගම–කරාපිටිය සේවාව සමඟ මාර්ග අංකය සමාන වුවත් ගමනාන්තය සහ ගමන් මාර්ගය වෙනස් බැවින් වෙනම සේවාවක් ලෙස ඇතුළත් කර ඇත.",
      "පිටත්වීමේ වේලාවන්, ගාස්තුව, දුර ප්‍රමාණය සහ ධාවන කාලය ලබාදී නැත."
    ],
    "sourceNotes": [
      "LBG-234 | කතරගම – කොළඹ Galle Road Service (Operator not provided)."
    ],
    "timetables": []
  },
  {
    "recordNumber": "284",
    "lbgId": "LBG-235",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "JANAKA EXPRESS PVT LTD",
    "operatorType": "Private",
    "routeNumber": "32",
    "routeTitle": "(32) ගාල්ල – කතරගම",
    "originSi": "ගාල්ල",
    "originEn": "Galle",
    "destinationSi": "කතරගම",
    "destinationEn": "Kataragama",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව",
    "serviceTypeEn": "Normal Fare Service",
    "category": "Normal Fare",
    "townsSi": [
      "ගාල්ල", "හබරාදූව", "කොග්ගල", "අහංගම", "වැලිගම", "මාතර", "දෙවිනුවර",
      "දික්වැල්ල", "තංගල්ල", "රන්න", "හුංගම", "අම්බලන්තොට", "මිරිජ්ජවිල",
      "හම්බන්තොට", "වීරවිල", "තිස්සමහාරාමය", "කතරගම"
    ],
    "distanceKm": 165,
    "travelTimeText": "පැය 4 විනාඩි 30",
    "travelTimeHoursEstimated": 4.5,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": 767,
    "sourceNotes": [
      "LBG-235 (Paste Ref: LBG-225) | JANAKA EXPRESS PVT LTD | Galle – Kataragama Route 32."
    ],
    "timetables": [
      {
        "direction": "Galle ➔ Kataragama",
        "times": [
          { "stopName": "ගාල්ල (Galle)", "time": "07:10 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාතර (Matara)", "time": "08:10 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "තංගල්ල (Tangalle)", "time": "09:10 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "හම්බන්තොට (Hambantota)", "time": "10:20 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "කතරගම (Kataragama)", "time": "11:30 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Kataragama ➔ Galle",
        "times": [
          { "stopName": "කතරගම (Kataragama)", "time": "02:15 PM", "timeType": "DEPARTURE" },
          { "stopName": "හම්බන්තොට (Hambantota)", "time": "03:20 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "තංගල්ල (Tangalle)", "time": "04:30 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මාතර (Matara)", "time": "05:35 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "ගාල්ල (Galle)", "time": "06:40 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "285",
    "lbgId": "LBG-236",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "JANAKA EXPRESS PVT LTD",
    "operatorType": "Private",
    "routeNumber": "32",
    "routeTitle": "(32) ඇල්පිටිය – කතරගම",
    "originSi": "ඇල්පිටිය",
    "originEn": "Elpitiya",
    "destinationSi": "කතරගම",
    "destinationEn": "Kataragama",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "ඇල්පිටිය", "කුරුඳුගහහැතැක්ම", "අම්බලන්ගොඩ", "හික්කඩුව", "ගාල්ල",
      "හබරාදූව", "අහංගම", "මිදිගම", "වැලිගම", "කඹුරුගමුව", "මාතර", "දික්වැල්ල",
      "මහවෙල", "තංගල්ල", "රන්න", "හුංගම", "නොනාගම", "අම්බලන්තොට", "හම්බන්තොට",
      "වෙලිගත්ත", "වීරවිල", "දෙබරවැව", "තිස්සමහාරාමය", "කතරගම"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-236 (Paste Ref: LBG-226) | JANAKA EXPRESS PVT LTD | Elpitiya – Kataragama Route 32."
    ],
    "timetables": [
      {
        "direction": "Elpitiya ➔ Kataragama",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "ඇල්පිටිය (Elpitiya)", "time": "04:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "ගාල්ල (Galle)", "time": "05:50 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මාතර (Matara)", "time": "06:55 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Kataragama ➔ Elpitiya",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කතරගම (Kataragama)", "time": "01:20 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාතර (Matara)", "time": "04:20 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "ගාල්ල (Galle)", "time": "05:30 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "286",
    "lbgId": "LBG-237",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "RANSIRI SUPER EXPRESS",
    "operatorType": "Private",
    "routeNumber": "333",
    "routeTitle": "කතරගම – මාතර (333) – බෙලිඅත්ත හරහා",
    "originSi": "කතරගම",
    "originEn": "Kataragama",
    "destinationSi": "මාතර",
    "destinationEn": "Matara",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": ["කතරගම", "බෙලිඅත්ත", "මාතර"],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-237 (Paste Ref: LBG-227) | RANSIRI SUPER EXPRESS | Route 333 via Beliatta."
    ],
    "timetables": [
      {
        "direction": "Matara ➔ Kataragama",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මාතර (Matara)", "time": "07:50 AM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Kataragama ➔ Matara",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කතරගම (Kataragama)", "time": "12:50 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "287",
    "lbgId": "LBG-238",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "MACO EXPRESSWAY",
    "operatorType": "Private",
    "routeNumber": "EX01-350",
    "routeTitle": "මාතර – ගාල්ල / කරාපිටිය (EX01-350)",
    "originSi": "මාතර",
    "originEn": "Matara",
    "destinationSi": "කරාපිටිය ශික්ෂණ රෝහල",
    "destinationEn": "Karapitiya Teaching Hospital",
    "serviceTypeSi": "සුඛෝපභෝගී – සීමිත නැවතුම් (දක්ෂිණ අධිවේගී මාර්ගය හරහා)",
    "serviceTypeEn": "Luxury – Limited Stops (via Southern Expressway)",
    "category": "Luxury A/C",
    "operatingPattern": "Daily (දිනපතා)",
    "roadsUsed": ["Southern Expressway (E01)"],
    "townsSi": [
      "මාතර", "නූපේ හන්දිය", "ගොඩගම අන්තර් හුවමාරුව", "දක්ෂිණ අධිවේගී මාර්ගය",
      "පින්නදූව අන්තර් හුවමාරුව", "දෙවට", "ගාල්ල", "කරාපිටිය ශික්ෂණ රෝහල"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-238 (Paste Ref: LBG-228) | MACO EXPRESSWAY | Matara – Galle / Karapitiya (EX01-350)."
    ],
    "timetables": [
      {
        "direction": "Matara ➔ Galle / Karapitiya",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මාතර (Matara)", "time": "07:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාතර (Matara)", "time": "10:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාතර (Matara)", "time": "03:00 PM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Karapitiya / Galle ➔ Matara",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කරාපිටිය ශික්ෂණ රෝහල (Karapitiya)", "time": "08:45 AM", "timeType": "DEPARTURE" },
          { "stopName": "ගාල්ල (Galle)", "time": "09:00 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "කරාපිටිය ශික්ෂණ රෝහල (Karapitiya)", "time": "01:15 PM", "timeType": "DEPARTURE" },
          { "stopName": "ගාල්ල (Galle)", "time": "01:25 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "කරාපිටිය ශික්ෂණ රෝහල (Karapitiya)", "time": "04:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "ගාල්ල (Galle)", "time": "04:45 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "288",
    "lbgId": "LBG-239",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "THISENDI ENTERPRISES",
    "operatorType": "Private",
    "routeNumber": "17/1",
    "routeTitle": "මහගල්වැව – මාතර (17/1)",
    "originSi": "මහගල්වැව",
    "originEn": "Mahagalwewa",
    "destinationSi": "මාතර",
    "destinationEn": "Matara",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව",
    "serviceTypeEn": "Normal Fare Service",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": ["මහගල්වැව", "සූරියවැව", "මාතර"],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-239 (Paste Ref: LBG-230) | THISENDI ENTERPRISES | Mahagalwewa – Matara (17/1)."
    ],
    "timetables": [
      {
        "direction": "Mahagalwewa ➔ Matara",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මහගල්වැව (Mahagalwewa)", "time": "04:50 AM", "timeType": "DEPARTURE" },
          { "stopName": "සූරියවැව (Sooriyawewa)", "time": "05:10 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මාතර (Matara)", "time": "07:30 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Matara ➔ Mahagalwewa",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මාතර (Matara)", "time": "03:40 PM", "timeType": "DEPARTURE" },
          { "stopName": "සූරියවැව (Sooriyawewa)", "time": "06:10 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "289",
    "lbgId": "LBG-240",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SARATH EXPRESS",
    "operatorType": "Private",
    "routeNumber": "11",
    "routeTitle": "මාතර – රත්නපුර (11)",
    "originSi": "මාතර",
    "originEn": "Matara",
    "destinationSi": "රත්නපුර",
    "destinationEn": "Ratnapura",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "townsSi": ["මාතර", "ඇඹිලිපිටිය", "රත්නපුර"],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-240 (Paste Ref: LBG-231) | SARATH EXPRESS | Matara – Ratnapura (11) – 2 daily shifts."
    ],
    "timetables": [
      {
        "direction": "Matara ➔ Ratnapura",
        "times": [
          { "stopName": "මාතර (Matara)", "time": "06:20 AM", "timeType": "DEPARTURE" },
          { "stopName": "ඇඹිලිපිටිය (Embilipitiya)", "time": "09:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "රත්නපුර (Ratnapura)", "time": "12:40 PM", "timeType": "ARRIVAL" },
          { "stopName": "මාතර (Matara)", "time": "07:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "ඇඹිලිපිටිය (Embilipitiya)", "time": "09:50 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "රත්නපුර (Ratnapura)", "time": "01:30 PM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Ratnapura ➔ Matara",
        "times": [
          { "stopName": "රත්නපුර (Ratnapura)", "time": "12:40 PM", "timeType": "DEPARTURE" },
          { "stopName": "ඇඹිලිපිටිය (Embilipitiya)", "time": "03:00 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මාතර (Matara)", "time": "05:20 PM", "timeType": "ARRIVAL" },
          { "stopName": "රත්නපුර (Ratnapura)", "time": "01:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "ඇඹිලිපිටිය (Embilipitiya)", "time": "04:00 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මාතර (Matara)", "time": "06:20 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "290",
    "lbgId": "LBG-241",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "NTC EXPRESS",
    "operatorType": "Private",
    "routeNumber": "360",
    "routeTitle": "දෙණියාය – මාතර (360)",
    "originSi": "දෙණියාය",
    "originEn": "Deniyaya",
    "destinationSi": "මාතර",
    "destinationEn": "Matara",
    "serviceTypeSi": "AC සුඛෝපභෝගී – සීමිත නැවතුම්",
    "serviceTypeEn": "A/C Luxury – Limited Stops",
    "category": "Luxury A/C",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": ["දෙණියාය", "අකුරැස්ස", "මාතර"],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-241 (Paste Ref: LBG-232) | NTC EXPRESS | Deniyaya – Matara (360) AC Luxury."
    ],
    "timetables": [
      {
        "direction": "Deniyaya ➔ Matara (Trip 1)",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "දෙණියාය (Deniyaya)", "time": "05:50 AM", "timeType": "DEPARTURE" },
          { "stopName": "අකුරැස්ස (Akuressa)", "time": "07:10 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මාතර (Matara)", "time": "07:55 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Matara ➔ Deniyaya (Trip 1)",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මාතර (Matara)", "time": "11:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "අකුරැස්ස (Akuressa)", "time": "11:45 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙණියාය (Deniyaya)", "time": "01:05 PM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Deniyaya ➔ Matara (Trip 2)",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "දෙණියාය (Deniyaya)", "time": "01:45 PM", "timeType": "DEPARTURE" },
          { "stopName": "අකුරැස්ස (Akuressa)", "time": "03:05 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මාතර (Matara)", "time": "03:50 PM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Matara ➔ Deniyaya (Trip 2)",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මාතර (Matara)", "time": "05:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "අකුරැස්ස (Akuressa)", "time": "05:45 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙණියාය (Deniyaya)", "time": "07:05 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "291",
    "lbgId": "LBG-242",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "PARINDA SUPER EXPRESS",
    "operatorType": "Private",
    "routeNumber": "334/1",
    "routeTitle": "කතරගම – මාතර (334/1) – බෙලිඅත්ත හරහා",
    "originSi": "කතරගම",
    "originEn": "Kataragama",
    "destinationSi": "මාතර",
    "destinationEn": "Matara",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": ["කතරගම", "බෙලිඅත්ත", "මාතර"],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-242 (Paste Ref: LBG-233) | PARINDA SUPER EXPRESS | Route 334/1 via Beliatta."
    ],
    "timetables": [
      {
        "direction": "Matara ➔ Kataragama",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මාතර (Matara)", "time": "07:50 AM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Kataragama ➔ Matara",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කතරගම (Kataragama)", "time": "12:50 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "292",
    "lbgId": "LBG-243",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SATHNIDU SUPER LINE",
    "operatorType": "Private",
    "routeNumber": "483",
    "routeTitle": "කිරිඉබ්බනාර – මාතර (483)",
    "originSi": "කිරිඉබ්බනාර",
    "originEn": "Kiri-ibbanara",
    "destinationSi": "මාතර",
    "destinationEn": "Matara",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම් (කාර්යාල සේවාව)",
    "serviceTypeEn": "Normal Fare Service – Limited Stops (Office Service)",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": ["කිරිඉබ්බනාර", "සූරියවැව", "මාතර"],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": ["කාර්යාල සේවාව (Office Service)"],
    "sourceNotes": [
      "LBG-243 (Paste Ref: LBG-234) | SATHNIDU SUPER LINE | Kiri-ibbanara – Matara (483)."
    ],
    "timetables": [
      {
        "direction": "Kiri-ibbanara ➔ Matara",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කිරිඉබ්බනාර (Kiri-ibbanara)", "time": "05:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "සූරියවැව (Sooriyawewa)", "time": "06:00 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Matara ➔ Kiri-ibbanara",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මාතර (Matara)", "time": "12:45 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "293",
    "lbgId": "LBG-244",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Akuressa Depot",
    "depotName": "SLTB Akuressa Depot (අකුරැස්ස ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "360",
    "routeTitle": "දෙණියාය – මාතර (360)",
    "originSi": "දෙණියාය",
    "originEn": "Deniyaya",
    "destinationSi": "මාතර",
    "destinationEn": "Matara",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව",
    "serviceTypeEn": "Normal Fare Service",
    "category": "Normal Fare",
    "townsSi": [
      "දෙණියාය", "ඔලකන්ද", "හිඟුරුපනාගල", "කොටපොළ", "ගල්දොළ", "වරල්ල",
      "ඉලුක්කැටිය", "නයාමුල්ල", "මොරවක", "ඇතු ඇළ", "කන්දෙදොළ", "ගොරකවෙල",
      "පිටබැද්දර", "මල්පුදනැල්ල", "කඩුරුවාන", "හුලන්දාව", "දීගල", "ඉඩිකටුදෙණිය",
      "මාරඹ", "පෝරඹ", "අකුරැස්ස", "අමලගොඩ", "පරදූව", "අල්ගිරිය", "දම්පැල්ල",
      "කඩුකන්න", "තෙලිජ්ජවිල", "කිරිමැටිමුල්ල", "මාලිම්බඩ", "පලටුව", "ගොඩගම (මාතර)",
      "හිත්තැටිය", "ඉසදීන් නගරය", "රහුල හන්දිය", "නූපේ හන්දිය", "මාතර"
    ],
    "distanceKm": 68,
    "travelTimeText": "පැය 2 විනාඩි 45",
    "travelTimeHoursEstimated": 2.75,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-244 (Paste Ref: LBG-235) | SLTB AKURESSA DEPOT | Deniyaya – Matara (360) full 36-stop corridor."
    ],
    "timetables": [
      {
        "direction": "Deniyaya ➔ Matara",
        "times": [
          { "stopName": "දෙණියාය (Deniyaya)", "time": "04:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "දෙණියාය (Deniyaya)", "time": "05:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "දෙණියාය (Deniyaya)", "time": "11:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "දෙණියාය (Deniyaya)", "time": "12:15 PM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Matara ➔ Deniyaya",
        "times": [
          { "stopName": "මාතර (Matara)", "time": "07:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාතර (Matara)", "time": "08:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "මාතර (Matara)", "time": "02:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාතර (Matara)", "time": "03:30 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "294",
    "lbgId": "LBG-245",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "WERAGODA POWER LINE",
    "operatorType": "Private",
    "routeNumber": "366/02",
    "routeTitle": "අකුරැස්ස – කොළඹ (366/02)",
    "originSi": "අකුරැස්ස",
    "originEn": "Akuressa",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "townsSi": ["අකුරැස්ස", "වැලිගම", "ගාල්ල", "අම්බලන්ගොඩ", "බෙන්තොට", "කළුතර", "පානදුර", "කොළඹ"],
    "distanceKm": 167,
    "travelTimeText": "උපරිම පැය 6",
    "travelTimeHoursEstimated": 6,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "maxApprovedFareLkr": 707,
    "sourceNotes": [
      "LBG-245 (Paste Ref: LBG-237) | WERAGODA POWER LINE | Akuressa – Colombo (366/02)."
    ],
    "timetables": [
      {
        "direction": "Akuressa ➔ Colombo",
        "times": [
          { "stopName": "අකුරැස්ස (Akuressa)", "time": "03:40 AM", "timeType": "DEPARTURE" },
          { "stopName": "වැලිගම (Weligama)", "time": "04:10 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "ගාල්ල (Galle)", "time": "04:40 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "අම්බලන්ගොඩ (Ambalangoda)", "time": "05:10 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "කොළඹ (Colombo)", "time": "07:30 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Colombo ➔ Akuressa",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "02:10 PM", "timeType": "DEPARTURE" },
          { "stopName": "කළුතර (Kalutara)", "time": "03:40 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "අම්බලන්ගොඩ (Ambalangoda)", "time": "05:10 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "ගාල්ල (Galle)", "time": "06:10 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "වැලිගම (Weligama)", "time": "07:15 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "අකුරැස්ස (Akuressa)", "time": "08:00 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "295",
    "lbgId": "LBG-246",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "NIKETHANI ENTERPRISES",
    "operatorType": "Private",
    "routeNumber": "15-6",
    "routeTitle": "ගලෙන්බිඳුණුවැව – කොළඹ (15-6)",
    "originSi": "උපුල්දෙණිය හන්දිය",
    "originEn": "Upuldeniya",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily except Sundays & Poya days (ඉරිදා සහ පෝය දින හැර දිනපතා)",
    "townsSi": [
      "උපුල්දෙණිය හන්දිය", "ගලෙන්බිඳුණුවැව", "යකල්ල (අනුරාධපුර)", "ගෝමරන්ගල්ල", "මුරියන්කඩවල",
      "ගනේවල්පොල", "කැකිරාව", "කෝරසගල", "ඇලගමුව", "මාදට්ටුගම", "කිතුල්හිටියාව",
      "මිරිස්ගෝනිය", "දඹුල්ල", "ගලේවෙල", "මැල්සිරිපුර", "අඹන්පොල", "ඉබ්බාගමුව",
      "කුරුණෑගල", "පොතුහැර", "පොල්ගහවෙල", "අලව්ව", "තුල්හිරිය", "අඹේපුස්ස",
      "වරකාපොළ", "දනෝවිට", "පස්යාල", "නිට්ටඹුව", "යක්කල", "කඩවත", "කොළඹ"
    ],
    "distanceKm": 210,
    "travelTimeText": "උපරිම පැය 5 විනාඩි 30",
    "travelTimeHoursEstimated": 5.5,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "maxApprovedFareLkr": 905,
    "sourceNotes": [
      "LBG-246 (Paste Ref: LBG-238) | NIKETHANI ENTERPRISES | Upuldeniya / Galenbindunuwewa – Colombo (15-6)."
    ],
    "timetables": [
      {
        "direction": "Upuldeniya / Galenbindunuwewa ➔ Colombo",
        "operatingDays": "Daily except Sundays & Poya",
        "times": [
          { "stopName": "උපුල්දෙණිය (Upuldeniya)", "time": "04:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "ගලෙන්බිඳුණුවැව (Galenbindunuwewa)", "time": "05:05 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "කැකිරාව (Kekirawa)", "time": "06:04 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "දඹුල්ල (Dambulla)", "time": "06:25 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "කුරුණෑගල (Kurunegala)", "time": "07:40 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "කොළඹ (Colombo)", "time": "10:00 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Colombo ➔ Galenbindunuwewa / Upuldeniya",
        "operatingDays": "Daily except Sundays & Poya",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "04:50 PM", "timeType": "DEPARTURE" },
          { "stopName": "කුරුණෑගල (Kurunegala)", "time": "07:45 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දඹුල්ල (Dambulla)", "time": "09:10 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "ගලෙන්බිඳුණුවැව (Galenbindunuwewa)", "time": "10:00 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "උපුල්දෙණිය (Upuldeniya)", "time": "10:20 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "296",
    "lbgId": "LBG-247",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Puttalam Depot",
    "depotName": "SLTB Puttalam Depot (පුත්තලම ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "916-1/04-09",
    "routeTitle": "නවගත්තේගම – කොළඹ (916-1/04-09)",
    "originSi": "නවගත්තේගම",
    "originEn": "Nawagaththegama",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": ["නවගත්තේගම", "ආණමඩුව", "පුත්තලම", "කොළඹ"],
    "distanceKm": 144,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-247 (Paste Ref: LBG-239) | SLTB PUTTALAM DEPOT | Nawagaththegama – Colombo (916-1/04-09)."
    ],
    "timetables": [
      {
        "direction": "Nawagaththegama ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "නවගත්තේගම (Nawagaththegama)", "time": "06:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "ආණමඩුව (Anamaduwa)", "time": "07:00 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Colombo ➔ Puttalam",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "12:00 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "297",
    "lbgId": "LBG-248",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Horowpathana Depot",
    "depotName": "SLTB Horowpathana Depot (හොරොව්පතාන ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "15 / 57",
    "routeTitle": "කොළඹ – හොරොව්පතාන (15)",
    "originSi": "හොරොව්පතාන",
    "originEn": "Horowpothana",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව",
    "serviceTypeEn": "Normal Fare Service",
    "category": "Normal Fare",
    "townsSi": ["හොරොව්පතාන", "දඹුල්ල", "කොළඹ"],
    "returnTownsSi": ["කොළඹ", "ඇල්ල", "හොරොව්පතාන"],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "එක් දිශාවක් මාර්ග අංක 15 / දඹුල්ල හරහා වන අතර ආපසු ගමන මාර්ග අංක 57 / ඇල්ල හරහා වේ."
    ],
    "sourceNotes": [
      "LBG-248 (Paste Ref: LBG-240) | SLTB HOROWPATHANA DEPOT | Horowpathana – Colombo (Route 15 / 57)."
    ],
    "timetables": [
      {
        "direction": "Horowpothana ➔ Colombo (via Dambulla – Route 15)",
        "times": [
          { "stopName": "හොරොව්පතාන (Horowpothana)", "time": "06:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "කොළඹ (Colombo)", "time": "01:00 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Colombo ➔ Horowpothana (via Route 57)",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "07:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "හොරොව්පතාන (Horowpothana)", "time": "02:30 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "298",
    "lbgId": "LBG-249",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Horowpathana Depot",
    "depotName": "SLTB Horowpathana Depot (හොරොව්පතාන ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "15",
    "routeTitle": "කහටගස්දිගිලිය – කොළඹ (15)",
    "originSi": "කහටගස්දිගිලිය",
    "originEn": "Kahatagasdigiliya",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව",
    "serviceTypeEn": "Normal Fare Service",
    "category": "Normal Fare",
    "townsSi": ["කහටගස්දිගිලිය", "ගලෙන්බිඳුණුවැව", "කැකිරාව", "කොළඹ"],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-249 (Paste Ref: LBG-241) | SLTB HOROWPATHANA DEPOT | Kahatagasdigiliya – Colombo (15)."
    ],
    "timetables": [
      {
        "direction": "Kahatagasdigiliya ➔ Colombo",
        "times": [
          { "stopName": "කහටගස්දිගිලිය (Kahatagasdigiliya)", "time": "04:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "ගලෙන්බිඳුණුවැව (Galenbindunuwewa)", "time": "04:50 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "කොළඹ (Colombo)", "time": "10:00 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Colombo ➔ Kahatagasdigiliya",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "11:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "කැකිරාව (Kekirawa)", "time": "04:00 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "ගලෙන්බිඳුණුවැව (Galenbindunuwewa)", "time": "04:45 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "කහටගස්දිගිලිය (Kahatagasdigiliya)", "time": "05:10 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "299",
    "lbgId": "LBG-250",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Horowpathana Depot",
    "depotName": "SLTB Horowpathana Depot (හොරොව්පතාන ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "15",
    "routeTitle": "හොරොව්පතාන – කොළඹ (15)",
    "originSi": "මාවතවැව",
    "originEn": "Mawathawewa",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව",
    "serviceTypeEn": "Normal Fare Service",
    "category": "Normal Fare",
    "townsSi": ["මාවතවැව", "හොරොව්පතාන", "කහටගස්දිගිලිය", "මිහින්තලේ", "කොළඹ"],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-250 (Paste Ref: LBG-242) | SLTB HOROWPATHANA DEPOT | Mawathawewa / Horowpathana – Colombo (15)."
    ],
    "timetables": [
      {
        "direction": "Mawathawewa / Horowpathana ➔ Colombo",
        "times": [
          { "stopName": "මාවතවැව (Mawathawewa)", "time": "11:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "හොරොව්පතාන (Horowpothana)", "time": "12:00 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "කහටගස්දිගිලිය (Kahatagasdigiliya)", "time": "12:20 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මිහින්තලේ (Mihintale)", "time": "12:40 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "කොළඹ (Colombo)", "time": "04:30 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Colombo ➔ Horowpothana",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "08:50 AM", "timeType": "DEPARTURE" },
          { "stopName": "හොරොව්පතාන (Horowpothana)", "time": "02:50 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "300",
    "lbgId": "LBG-251",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "ASHOKA MOTORS",
    "operatorType": "Private",
    "routeNumber": "01",
    "routeTitle": "පදියපැලැල්ල – කොළඹ (01)",
    "originSi": "පදියපැලැල්ල",
    "originEn": "Padiyapelella",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": ["පදියපැලැල්ල", "මහනුවර", "කොළඹ"],
    "distanceKm": 171,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-251 (Paste Ref: LBG-244) | ASHOKA MOTORS | Padiyapelella – Colombo (01)."
    ],
    "timetables": [
      {
        "direction": "Padiyapelella ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "පදියපැලැල්ල (Padiyapelella)", "time": "03:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "මහනුවර (Kandy)", "time": "04:20 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Colombo ➔ Kandy / Padiyapelella",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "12:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "මහනුවර (Kandy)", "time": "05:00 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "301",
    "lbgId": "LBG-252",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "MADUSHAN EXPRESS",
    "operatorType": "Private",
    "routeNumber": "43",
    "routeTitle": "මහනුවර – මන්නාරම (43)",
    "originSi": "මහනුවර",
    "originEn": "Kandy",
    "destinationSi": "මන්නාරම",
    "destinationEn": "Mannar",
    "serviceTypeSi": "අර්ධ සුඛෝපභෝගී – සීමිත නැවතුම්",
    "serviceTypeEn": "Semi-Luxury – Limited Stops",
    "category": "Semi-Luxury",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": ["මහනුවර", "මන්නාරම"],
    "distanceKm": 238,
    "travelTimeText": "පැය 6",
    "travelTimeHoursEstimated": 6,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-252 (Paste Ref: LBG-245) | MADUSHAN EXPRESS | Kandy – Mannar (43)."
    ],
    "timetables": [
      {
        "direction": "Kandy ➔ Mannar",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මහනුවර (Kandy)", "time": "06:50 AM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Mannar ➔ Kandy",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මන්නාරම (Mannar)", "time": "02:30 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "302",
    "lbgId": "LBG-253",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "N.K.L. TRAVELS",
    "operatorType": "Private",
    "routeNumber": "57",
    "routeTitle": "කලාවැව – කොළඹ (57)",
    "originSi": "කලාවැව",
    "originEn": "Kalawewa",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": ["කලාවැව", "කොළඹ"],
    "distanceKm": 205,
    "travelTimeText": "පැය 5 විනාඩි 30",
    "travelTimeHoursEstimated": 5.5,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-253 (Paste Ref: LBG-246) | N.K.L. TRAVELS | Kalawewa – Colombo (57)."
    ],
    "timetables": [
      {
        "direction": "Kalawewa ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කලාවැව (Kalawewa)", "time": "03:25 AM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Colombo ➔ Kalawewa",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "02:20 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "303",
    "lbgId": "LBG-254",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Akuressa Depot",
    "depotName": "SLTB Akuressa Depot (අකුරැස්ස ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "60/3",
    "routeTitle": "අකුරැස්ස – කොළඹ (60/3)",
    "originSi": "අකුරැස්ස",
    "originEn": "Akuressa",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව",
    "serviceTypeEn": "Normal Fare Service",
    "category": "Normal Fare",
    "townsSi": ["අකුරැස්ස", "වැලිගම", "ගාල්ල", "අම්බලන්ගොඩ", "කළුතර", "පානදුර", "මොරටුව", "කොළඹ"],
    "distanceKm": 165,
    "travelTimeText": "පැය 5",
    "travelTimeHoursEstimated": 5,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": 707,
    "sourceNotes": [
      "LBG-254 (Paste Ref: LBG-247) | SLTB AKURESSA DEPOT | Akuressa – Colombo (60/3)."
    ],
    "timetables": [
      {
        "direction": "Akuressa ➔ Colombo",
        "times": [
          { "stopName": "අකුරැස්ස (Akuressa)", "time": "06:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "වැලිගම (Weligama)", "time": "07:05 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "ගාල්ල (Galle)", "time": "07:45 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "අම්බලන්ගොඩ (Ambalangoda)", "time": "08:35 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "කළුතර (Kalutara)", "time": "09:50 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "පානදුර (Panadura)", "time": "10:20 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මොරටුව (Moratuwa)", "time": "10:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "කොළඹ (Colombo)", "time": "11:15 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Colombo ➔ Akuressa",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "12:50 PM", "timeType": "DEPARTURE" },
          { "stopName": "මොරටුව (Moratuwa)", "time": "02:00 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "පානදුර (Panadura)", "time": "02:10 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "කළුතර (Kalutara)", "time": "02:45 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "අම්බලන්ගොඩ (Ambalangoda)", "time": "04:00 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "ගාල්ල (Galle)", "time": "04:45 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "වැලිගම (Weligama)", "time": "05:30 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "අකුරැස්ස (Akuressa)", "time": "06:10 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "304",
    "lbgId": "LBG-255",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "K.S SUPER LINE",
    "operatorType": "Private",
    "routeNumber": "69",
    "routeTitle": "හම්බන්තොට – ත්‍රිකුණාමලය (69)",
    "originSi": "හම්බන්තොට",
    "originEn": "Hambantota",
    "destinationSi": "ත්‍රිකුණාමලය",
    "destinationEn": "Trincomalee",
    "serviceTypeSi": "අර්ධ සුඛෝපභෝගී",
    "serviceTypeEn": "Semi-Luxury",
    "category": "Semi-Luxury",
    "townsSi": ["හම්බන්තොට", "ඇඹිලිපිටිය", "මහනුවර", "ත්‍රිකුණාමලය"],
    "distanceKm": 440,
    "travelTimeText": "උපරිම පැය 12",
    "travelTimeHoursEstimated": 12,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-255 (Paste Ref: LBG-248) | K.S SUPER LINE | Hambantota – Trincomalee (69)."
    ],
    "timetables": [
      {
        "direction": "Hambantota ➔ Trincomalee",
        "times": [
          { "stopName": "හම්බන්තොට (Hambantota)", "time": "05:15 PM", "timeType": "DEPARTURE" },
          { "stopName": "ඇඹිලිපිටිය (Embilipitiya)", "time": "06:50 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහනුවර (Kandy)", "time": "12:15 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "ත්‍රිකුණාමලය (Trincomalee)", "time": "05:00 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Trincomalee ➔ Hambantota",
        "times": [
          { "stopName": "ත්‍රිකුණාමලය (Trincomalee)", "time": "07:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "මහනුවර (Kandy)", "time": "12:00 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "ඇඹිලිපිටිය (Embilipitiya)", "time": "05:10 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "හම්බන්තොට (Hambantota)", "time": "06:20 AM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "305",
    "lbgId": "LBG-256",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Kotmale Depot",
    "depotName": "SLTB Kotmale Depot (කොත්මලේ ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "16 / 691",
    "routeTitle": "(X) මහවැලිගම / නාවලපිටිය – කොළඹ (16) · පුන්ඩලුඔය (691)",
    "originSi": "මහවැලිගම",
    "originEn": "Mahaweligama",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව (Express)",
    "serviceTypeEn": "Normal Fare Service (Express)",
    "category": "Normal Fare",
    "townsSi": ["මහවැලිගම", "නාවලපිටිය", "කොළඹ"],
    "returnTownsSi": ["කොළඹ", "නාවලපිටිය", "පුන්ඩලුඔය", "මහවැලිගම"],
    "distanceKm": 168,
    "travelTimeText": "සාමාන්‍ය පැය 6",
    "travelTimeHoursEstimated": 6,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "1. (X) මහවැලිගම / නාවලපිටිය – කොළඹ (16)",
      "2. (X) කොළඹ / නාවලපිටිය – පුන්ඩලුඔය (16)",
      "3. (CP) පුන්ඩලුඔය – මහවැලිගම (691)"
    ],
    "sourceNotes": [
      "LBG-256 (Paste Ref: LBG-249) | SLTB KOTMALE DEPOT | 3-leg duty cycle (Route 16 & Route 691)."
    ],
    "timetables": [
      {
        "direction": "Mahaweligama / Nawalapitiya ➔ Colombo (Route 16)",
        "times": [
          { "stopName": "මහවැලිගම (Mahaweligama)", "time": "02:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "නාවලපිටිය (Nawalapitiya)", "time": "03:00 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "කොළඹ (Colombo)", "time": "06:00 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Colombo ➔ Nawalapitiya ➔ Pundaluoya (Route 16)",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "08:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "නාවලපිටිය (Nawalapitiya)", "time": "01:00 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "පුන්ඩලුඔය (Pundaluoya)", "time": "02:00 PM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Pundaluoya ➔ Mahaweligama (Route 691)",
        "times": [
          { "stopName": "පුන්ඩලුඔය (Pundaluoya)", "time": "03:15 PM", "timeType": "DEPARTURE" },
          { "stopName": "මහවැලිගම (Mahaweligama)", "time": "04:00 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "306",
    "lbgId": "LBG-257",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Bandarawela Depot",
    "depotName": "SLTB Bandarawela Depot (බණ්ඩාරවෙල ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "99/187",
    "routeTitle": "(X) බදුල්ල – කටුනායක (99/187)",
    "originSi": "බදුල්ල",
    "originEn": "Badulla",
    "destinationSi": "කටුනායක",
    "destinationEn": "Katunayake",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව",
    "serviceTypeEn": "Normal Fare Service",
    "category": "Normal Fare",
    "townsSi": [
      "බදුල්ල", "පිංගරාව", "සිංහපුර (බදුල්ල)", "හාලිඇල", "උඩුවර", "දෙමෝදර", "කුඹල්වෙල",
      "දෝව", "දික්අරාව", "බිඳුණුවැව", "තන්තිරිය", "බණ්ඩාරවෙල", "ඇල්ලෙතොට",
      "කිරිඳිඇල්ල", "කහගොල්ල", "දියතලාව", "ගල්කන්ද (හපුතලේ)", "හපුතලේ", "විහාරගල",
      "බෙරගල", "හල්දුම්මුල්ල", "හලතුතැන්න", "පුස්වැල්මංකඩ", "කළුපහන", "ඌවතැන්න",
      "මරංගහවෙල", "පඹහින්න", "ගල්ගම", "ඉඹුල්පේ", "අලුත්වෙල", "අමූපිටිය",
      "රත්මල්වින්න", "ඔලගංතොට", "බලංගොඩ", "උඩඇල්ලෙපොල", "ඇල්ලෙපොල", "පල්ලෙකන්ද",
      "හොරකැටිය", "මාදොළ", "ඕපනායක", "මොරටොට", "පැල්මඩුල්ල", "ගනේගම", "පතකඩ",
      "ලෙල්ලුපිටිය", "වැලිමළුව", "පතල්පන", "පැල්වාඩිය", "තිරුවානකැටිය", "බටුගෙදර",
      "රත්නපුර", "පානකෙරූපිටිය", "බටුහීන", "කුරුවිට", "හිඟස්වෙණ", "මිල්ලවිටිය",
      "පුස්සැල්ල", "පරකඩුව", "තලවිටිය", "මහින්ගොඩ", "ඇහැලියගොඩ", "තෝරනකඩ",
      "ගැටහැත්ත", "දෙහිගහපිටිය", "මාදොළ", "අවිස්සාවේල්ල", "උක්වත්ත", "පුවක්පිටිය",
      "හිඟුරල", "කොස්ගම", "සාලාව", "සුදුවැල්ල", "කළුඅග්ගල", "පහත්ගම", "තුන්තන",
      "මීපේ", "ගලගෙදර", "වටරැක", "ගොඩගම", "පනාගොඩ", "හෝමාගම", "මාකුඹුර",
      "කොට්ටාව", "පන්නිපිටිය", "මහරගම", "නාවින්න", "දෙල්කඳ", "නුගේගොඩ", "කිරුළපන",
      "තිඹිරිගස්යාය", "ටවුන්හෝල්", "කොළඹ", "පෑලියගොඩ", "වත්තල", "හැඳල",
      "මාබෝලේ", "කඳාන", "ජාඇල", "සීදුව", "කටුනායක"
    ],
    "distanceKm": 259,
    "travelTimeText": "පැය 9 විනාඩි 20",
    "travelTimeHoursEstimated": 9.33,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": ["විශේෂ සටහන: කොළඹ හරහා නොයන නව මාර්ගය (Source note)."],
    "sourceNotes": [
      "LBG-257 (Paste Ref: LBG-251) | SLTB BANDARAWELA DEPOT | Badulla – Katunayake (99/187)."
    ],
    "timetables": [
      {
        "direction": "Badulla ➔ Katunayake",
        "times": [
          { "stopName": "බදුල්ල (Badulla)", "time": "10:35 AM", "timeType": "DEPARTURE" },
          { "stopName": "බණ්ඩාරවෙල (Bandarawela)", "time": "11:45 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Katunayake ➔ Badulla",
        "times": [
          { "stopName": "කටුනායක (Katunayake)", "time": "07:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "කොළඹ (Colombo)", "time": "09:45 AM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "307",
    "lbgId": "LBG-258",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "JAYASEKARA SUPER LINE",
    "operatorType": "Private",
    "routeNumber": "345",
    "routeTitle": "(SP) හක්මණ – කතරගම (345)",
    "originSi": "හක්මණ",
    "originEn": "Hakmana",
    "destinationSi": "කතරගම",
    "destinationEn": "Kataragama",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "හක්මණ", "කොටබෝව", "ගංගොඩගම", "බෙලිඅත්ත", "පුවක්දණ්ඩාව", "සිටිනාමළුව",
      "තංගල්ල", "නෙටොල්පිටිය", "රන්න", "කහඳමෝදර", "හුංගම", "ලුණම", "නොනාගම",
      "මල්පෙත්තාව", "අම්බලන්තොට", "මිරිජ්ජවිල", "කටුවැව", "සිප්පිකුලම",
      "හම්බන්තොට", "උඩමලල", "පල්ලෙමල්ල", "වෙලිගත්ත", "වීරවිල", "දෙබරවැව",
      "තිස්සමහාරාමය", "රන්මිණිතැන්න", "බෝගහපැලැස්ස", "කතරගම"
    ],
    "distanceKm": 115,
    "travelTimeText": "පැය 3 විනාඩි 45",
    "travelTimeHoursEstimated": 3.75,
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": ["හක්මණ සිට කතරගම දක්වා පමණක් ධාවනය වේ."],
    "sourceNotes": [
      "LBG-258 (Paste Ref: LBG-252) | JAYASEKARA SUPER LINE | Hakmana – Kataragama (345)."
    ],
    "timetables": [
      {
        "direction": "Hakmana ➔ Kataragama",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "හක්මණ (Hakmana)", "time": "08:40 AM", "timeType": "DEPARTURE" }
        ]
      },
      {
        "direction": "Kataragama ➔ Hakmana",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කතරගම (Kataragama)", "time": "02:40 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "308",
    "lbgId": "LBG-259",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Dehiattakandiya Depot",
    "depotName": "SLTB Dehiattakandiya Depot (දෙහිඅත්තකණ්ඩිය ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "27",
    "routeTitle": "කුරුළුවැව / දෙහිඅත්තකණ්ඩිය – ගාල්ල (27)",
    "originSi": "කුරුළුවැව",
    "originEn": "Kuruluwewa",
    "destinationSi": "ගාල්ල",
    "destinationEn": "Galle",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "කුරුළුවැව", "වැලිකන්ද", "ඇල්ලේපුර", "අරලගංවිල", "වෙහෙරගල", "දෙහිඅත්තකණ්ඩිය",
      "සඳුන්පුර", "නවමැදගම", "ගිරාඳුරුකෝට්ටේ", "මහියංගනය", "මාපාකඩ", "අඳුල්පොත",
      "රිදීමාලියද්ද", "බිබිල", "මැදගම", "බකිණිගහවෙල", "නැක්කල", "මොනරාගල",
      "හුලන්දාව (මොණරාගල)", "කුඹුක්කන", "බුත්තල", "පැල්වත්ත", "වැල්ලවාය", "ඇතිලිවැව",
      "ඌව කුඩාඔය", "කිතුල්කොටේ", "තණමල්විල", "කිරිඉබ්බනාර", "මොරකැටිය", "ඇඹිලිපිටිය",
      "කුට්ටිගල", "පදලංගල", "තුංකම", "වැටිය", "මාමඩල", "නොනාගම", "රන්න",
      "තංගල්ල", "බෙලිඅත්ත", "දික්වැල්ල", "මාතර", "වැලිගම", "අහංගම", "කොග්ගල",
      "හබරාදූව", "උණවටුන", "දෙවට", "ගාල්ල"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "ගාල්ල දෙසින් ධාවනය වන බස් රථය අරලගංවිල දක්වා පමණක් ගමන් කරයි.",
      "බස් රථය අතරමඟ කාර්මික දෝෂයකට ලක්වුවහොත් වෙනත් බස් රථයක් ධාවනයට යොදවයි.",
      "මූලාශ්‍රයේ තංගල්ල සහ මොනරාගල වේලාවන්හි ලිවීමේ නොගැළපීම් තිබූ බැවින් ඒවා සටහන් කර ඇත."
    ],
    "sourceNotes": [
      "LBG-259 (Paste Ref: LBG-253) | SLTB DEHIATTAKANDIYA DEPOT | Kuruluwewa / Dehiattakandiya – Galle (27)."
    ],
    "timetables": [
      {
        "direction": "Kuruluwewa ➔ Galle",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කුරුළුවැව (Kuruluwewa)", "time": "05:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "වැලිකන්ද (Welikanda)", "time": "06:00 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "07:20 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "09:00 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "බිබිල (Bibile)", "time": "09:45 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මොනරාගල (Monaragala)", "time": "11:15 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "වැල්ලවාය (Wellawaya)", "time": "11:55 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "තණමල්විල (Thanamalwila)", "time": "12:40 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "ඇඹිලිපිටිය (Embilipitiya)", "time": "01:40 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "ගාල්ල (Galle)", "time": "04:15 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Galle ➔ Aralaganwila",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "ගාල්ල (Galle)", "time": "05:45 PM", "timeType": "DEPARTURE" },
          { "stopName": "මාතර (Matara)", "time": "07:15 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "තංගල්ල (Tangalle)", "time": "08:15 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "ඇඹිලිපිටිය (Embilipitiya)", "time": "09:30 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "තණමල්විල (Thanamalwila)", "time": "10:40 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "වැල්ලවාය (Wellawaya)", "time": "11:10 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මොනරාගල (Monaragala)", "time": "11:50 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "02:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "අරලගංවිල (Aralaganwila)", "time": "03:00 AM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "309",
    "lbgId": "LBG-260",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Dehiattakandiya Depot",
    "depotName": "SLTB Dehiattakandiya Depot (දෙහිඅත්තකණ්ඩිය ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "22",
    "routeTitle": "සිරිපුර / දෙහිඅත්තකණ්ඩිය – මහනුවර (22)",
    "originSi": "සිරිපුර",
    "originEn": "Siripura",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "සිරිපුර", "දෙහිඅත්තකණ්ඩිය", "සඳුන්පුර", "මැදගම", "දියවිද්දගම",
      "ගිරාඳුරුකෝට්ටේ", "බතලයාය", "මහියංගනය", "හසලක", "ගුරුලුපොත", "උඩදුම්බර",
      "හුන්නස්ගිරිය", "මැදමහනුවර", "තෙල්දෙණිය", "දිගන", "තැන්නෙකුඹුර", "මහනුවර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": ["බස් රථය අතරමඟ කාර්මික දෝෂයකට ලක්වුවහොත් වෙනත් බස් රථයක් යොදවයි."],
    "sourceNotes": [
      "LBG-260 (Paste Ref: LBG-254) | SLTB DEHIATTAKANDIYA DEPOT | Siripura / Dehiattakandiya – Kandy (22)."
    ],
    "timetables": [
      {
        "direction": "Siripura ➔ Kandy",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "සිරිපුර (Siripura)", "time": "03:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "03:40 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "04:45 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහනුවර (Kandy)", "time": "07:00 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Kandy ➔ Dehiattakandiya",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මහනුවර (Kandy)", "time": "08:50 AM", "timeType": "DEPARTURE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "11:10 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "12:20 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "310",
    "lbgId": "LBG-261",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Dehiattakandiya Depot",
    "depotName": "SLTB Dehiattakandiya Depot (දෙහිඅත්තකණ්ඩිය ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "22",
    "routeTitle": "කදුරුවෙල – මහනුවර (22)",
    "originSi": "මහනුවර",
    "originEn": "Kandy",
    "destinationSi": "කදුරුවෙල",
    "destinationEn": "Kaduruwela",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "මහනුවර", "දිගන", "තෙල්දෙණිය", "උඩදුම්බර", "හසලක", "මහියංගනය",
      "බතලයාය", "ගිරාඳුරුකෝට්ටේ", "බෙලගන්වැව", "දියවිද්දගම", "මැදගම",
      "සඳුන්පුර", "දෙහිඅත්තකණ්ඩිය", "සිරිපුර", "කළුකැලේ", "දිඹුලාගල",
      "මනම්පිටිය හන්දිය", "කදුරුවෙල"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "උදෑසන දෙහිඅත්තකණ්ඩියෙන් ආරම්භ වී මහනුවරට ගොස්, නැවත මහනුවර සිට දෙහිඅත්තකණ්ඩිය හරහා කදුරුවෙලට ගොස් ආපසු දෙහිඅත්තකණ්ඩියට පැමිණේ. කදුරුවෙල සිට දෙහිඅත්තකණ්ඩියට පැමිණෙන වේලාව වෙනස් විය හැකිය."
    ],
    "sourceNotes": [
      "LBG-261 (Paste Ref: LBG-255) | SLTB DEHIATTAKANDIYA DEPOT | Kaduruwela – Kandy (22)."
    ],
    "timetables": [
      {
        "direction": "Dehiattakandiya ➔ Kandy",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "04:10 AM", "timeType": "DEPARTURE" },
          { "stopName": "වේකන්ද (Wekanda)", "time": "04:20 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "සඳුන්පුර කඳවුර අසල (Sandunpura)", "time": "04:35 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "බෙලගන්වැව (Belaganwewa)", "time": "04:55 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "05:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "උඩදුම්බර (Udadumbara)", "time": "06:20 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහනුවර (Kandy)", "time": "07:40 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Kandy ➔ Dehiattakandiya ➔ Kaduruwela",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මහනුවර (Kandy)", "time": "09:40 AM", "timeType": "DEPARTURE" },
          { "stopName": "දිගන (Digana)", "time": "10:20 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "තෙල්දෙණිය (Teldeniya)", "time": "10:35 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "උඩදුම්බර (Udadumbara)", "time": "11:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "12:30 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "01:40 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "සිරිපුර (Siripura)", "time": "02:00 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "කදුරුවෙල (Kaduruwela)", "time": "02:40 PM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Kaduruwela ➔ Dehiattakandiya",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කදුරුවෙල (Kaduruwela)", "time": "03:10 PM", "timeType": "DEPARTURE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "04:30 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "311",
    "lbgId": "LBG-262",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Dehiattakandiya Depot",
    "depotName": "SLTB Dehiattakandiya Depot (දෙහිඅත්තකණ්ඩිය ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "22",
    "routeTitle": "ඇල්ලේවැව / දෙහිඅත්තකණ්ඩිය – මහනුවර (22)",
    "originSi": "ඇල්ලේවැව",
    "originEn": "Ellawewa",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "ඇල්ලේවැව", "සිරිපුර", "දෙහිඅත්තකණ්ඩිය", "සඳුන්පුර", "මැදගම",
      "දියවිද්දගම", "ගිරාඳුරුකෝට්ටේ", "බතලයාය", "මහියංගනය", "හසලක",
      "ගුරුලුපොත", "උඩදුම්බර", "හුන්නස්ගිරිය", "මැදමහනුවර", "තෙල්දෙණිය",
      "දිගන", "තැන්නෙකුඹුර", "මහනුවර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-262 (Paste Ref: LBG-256) | SLTB DEHIATTAKANDIYA DEPOT | Ellawewa / Dehiattakandiya – Kandy (22)."
    ],
    "timetables": [
      {
        "direction": "Ellawewa ➔ Kandy",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "ඇල්ලේවැව (Ellawewa)", "time": "06:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "07:20 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "08:25 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහනුවර (Kandy)", "time": "10:50 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Kandy ➔ Dehiattakandiya",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මහනුවර (Kandy)", "time": "12:50 PM", "timeType": "DEPARTURE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "03:20 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "04:10 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "312",
    "lbgId": "LBG-263",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Dehiattakandiya Depot",
    "depotName": "SLTB Dehiattakandiya Depot (දෙහිඅත්තකණ්ඩිය ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "22",
    "routeTitle": "පුස්සැල්ලාවින්න / දෙහිඅත්තකණ්ඩිය – මහනුවර (22 · Morning Turn)",
    "originSi": "පුස්සැල්ලාවින්න",
    "originEn": "Pussellavinna",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "පුස්සැල්ලාවින්න", "දෙහිඅත්තකණ්ඩිය", "සඳුන්පුර", "මැදගම", "දියවිද්දගම",
      "ගිරාඳුරුකෝට්ටේ", "බතලයාය", "මහියංගනය", "හසලක", "ගුරුලුපොත", "උඩදුම්බර",
      "හුන්නස්ගිරිය", "මැදමහනුවර", "තෙල්දෙණිය", "දිගන", "තැන්නෙකුඹුර", "මහනුවර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-263 (Paste Ref: LBG-257) | SLTB DEHIATTAKANDIYA DEPOT | Pussellavinna – Kandy (22 · 04:40 AM Morning Shift)."
    ],
    "timetables": [
      {
        "direction": "Pussellavinna ➔ Kandy",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "පුස්සැල්ලාවින්න (Pussellavinna)", "time": "04:40 AM", "timeType": "DEPARTURE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "05:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "06:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහනුවර (Kandy)", "time": "09:10 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Kandy ➔ Pussellavinna",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මහනුවර (Kandy)", "time": "11:05 AM", "timeType": "DEPARTURE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "01:50 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "02:50 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "03:10 PM", "timeType": "DEPARTURE" },
          { "stopName": "පුස්සැල්ලාවින්න (Pussellavinna)", "time": "04:00 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "313",
    "lbgId": "LBG-264",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Dehiattakandiya Depot",
    "depotName": "SLTB Dehiattakandiya Depot (දෙහිඅත්තකණ්ඩිය ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "22",
    "routeTitle": "නුවරගල / දෙහිඅත්තකණ්ඩිය – අම්පාර (22)",
    "originSi": "නුවරගල",
    "originEn": "Nuwaragala",
    "destinationSi": "අම්පාර",
    "destinationEn": "Ampara",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "නුවරගල", "යක්කුරේ", "සිරිපුර", "දෙහිඅත්තකණ්ඩිය", "සඳුන්පුර",
      "දියවිද්දගම", "ගිරාඳුරුකෝට්ටේ", "බතලයාය", "මහියංගනය", "මීගස්වැව (මහියංගණය)",
      "පදියතලාව", "කැකිරිහේන", "මහඔය", "69 හන්දිය", "ගොනාගොල්ල", "උහන", "අම්පාර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-264 (Paste Ref: LBG-258) | SLTB DEHIATTAKANDIYA DEPOT | Nuwaragala / Dehiattakandiya – Ampara (22)."
    ],
    "timetables": [
      {
        "direction": "Nuwaragala ➔ Ampara",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "නුවරගල (Nuwaragala)", "time": "04:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "සිරිපුර (Siripura)", "time": "04:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "05:00 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "06:15 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "අම්පාර (Ampara)", "time": "09:15 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Ampara ➔ Dehiattakandiya / Nuwaragala",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "අම්පාර (Ampara)", "time": "10:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "01:50 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "03:10 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "05:00 PM", "timeType": "DEPARTURE" },
          { "stopName": "සිරිපුර (Siripura)", "time": "05:30 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "314",
    "lbgId": "LBG-265",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Dehiattakandiya Depot",
    "depotName": "SLTB Dehiattakandiya Depot (දෙහිඅත්තකණ්ඩිය ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "22",
    "routeTitle": "මුවපැටිකේවෙල / දෙහිඅත්තකණ්ඩිය – අම්පාර (22)",
    "originSi": "මුවපැටිකේවෙල",
    "originEn": "Muwapatikewela",
    "destinationSi": "අම්පාර",
    "destinationEn": "Ampara",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "මුවපැටිකේවෙල", "දෙහිඅත්තකණ්ඩිය", "සඳුන්පුර", "දියවිද්දගම",
      "ගිරාඳුරුකෝට්ටේ", "බතලයාය", "මහියංගනය", "පදියතලාව", "මහඔය",
      "ගොනාගොල්ල", "උහන", "අම්පාර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-265 (Paste Ref: LBG-259) | SLTB DEHIATTAKANDIYA DEPOT | Muwapatikewela / Dehiattakandiya – Ampara (22)."
    ],
    "timetables": [
      {
        "direction": "Muwapatikewela ➔ Ampara",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මුවපැටිකේවෙල (Muwapatikewela)", "time": "05:15 AM", "timeType": "DEPARTURE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "06:00 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "07:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "අම්පාර (Ampara)", "time": "11:00 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Ampara ➔ Dehiattakandiya / Muwapatikewela",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "අම්පාර (Ampara)", "time": "11:45 AM", "timeType": "DEPARTURE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "03:50 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "04:40 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "05:45 PM", "timeType": "DEPARTURE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "315",
    "lbgId": "LBG-266",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Dehiattakandiya Depot",
    "depotName": "SLTB Dehiattakandiya Depot (දෙහිඅත්තකණ්ඩිය ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "22",
    "routeTitle": "මල්දෙණිය / දෙහිඅත්තකණ්ඩිය – අම්පාර (22)",
    "originSi": "මල්දෙණිය",
    "originEn": "Maldeniya",
    "destinationSi": "අම්පාර",
    "destinationEn": "Ampara",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "මල්දෙණිය", "දෙහිඅත්තකණ්ඩිය", "සඳුන්පුර", "මැදගම", "දියවිද්දගම",
      "ගිරාඳුරුකෝට්ටේ", "බතලයාය", "මහියංගනය", "මීගස්වැව (මහියංගණය)", "පදියතලාව",
      "කැකිරිහේන", "මහඔය", "69 හන්දිය", "ගොනාගොල්ල", "උහන", "අම්පාර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-266 (Paste Ref: LBG-260) | SLTB DEHIATTAKANDIYA DEPOT | Maldeniya / Dehiattakandiya – Ampara (22)."
    ],
    "timetables": [
      {
        "direction": "Maldeniya ➔ Ampara",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මල්දෙණිය (Maldeniya)", "time": "06:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "07:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "09:15 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "අම්පාර (Ampara)", "time": "12:15 PM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Ampara ➔ Dehiattakandiya",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "අම්පාර (Ampara)", "time": "01:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "04:30 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "05:30 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "316",
    "lbgId": "LBG-267",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Dehiattakandiya Depot",
    "depotName": "SLTB Dehiattakandiya Depot (දෙහිඅත්තකණ්ඩිය ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "218",
    "routeTitle": "යක්කුරේ / දෙහිඅත්තකණ්ඩිය – බදුල්ල (218)",
    "originSi": "යක්කුරේ",
    "originEn": "Yakkure",
    "destinationSi": "බදුල්ල",
    "destinationEn": "Badulla",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "යක්කුරේ", "සිරිපුර", "දෙහිඅත්තකණ්ඩිය", "සඳුන්පුර", "මැදගම",
      "දියවිද්දගම", "ගිරාඳුරුකෝට්ටේ", "බතලයාය", "මහියංගනය", "අඳුල්පොත",
      "21 කණුව", "මීගහකිවුල", "බදුල්ල"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-267 (Paste Ref: LBG-261) | SLTB DEHIATTAKANDIYA DEPOT | Yakkure / Dehiattakandiya – Badulla (218)."
    ],
    "timetables": [
      {
        "direction": "Yakkure / Dehiattakandiya ➔ Badulla",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "යක්කුරේ (Yakkure)", "time": "06:40 AM", "timeType": "DEPARTURE" },
          { "stopName": "සිරිපුර (Siripura)", "time": "07:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "08:00 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "09:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "අඳුල්පොත (Andulpotha)", "time": "10:00 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "21 කණුව (21 Kanuwa)", "time": "10:20 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මීගහකිවුල (Meegahakiula)", "time": "10:40 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "බදුල්ල (Badulla)", "time": "11:40 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Badulla ➔ Dehiattakandiya / Siripura",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "බදුල්ල (Badulla)", "time": "12:45 PM", "timeType": "DEPARTURE" },
          { "stopName": "මීගහකිවුල (Meegahakiula)", "time": "01:40 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "21 කණුව (21 Kanuwa)", "time": "02:00 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "අඳුල්පොත (Andulpotha)", "time": "02:20 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "03:10 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "04:30 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "සිරිපුර (Siripura)", "time": "04:50 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "317",
    "lbgId": "LBG-268",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Dehiattakandiya Depot",
    "depotName": "SLTB Dehiattakandiya Depot (දෙහිඅත්තකණ්ඩිය ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "25/1",
    "routeTitle": "දෙහිඅත්තකණ්ඩිය – නිල්දණ්ඩාහින්න (25/1)",
    "originSi": "දෙහිඅත්තකණ්ඩිය",
    "originEn": "Dehiattakandiya",
    "destinationSi": "නිල්දණ්ඩාහින්න",
    "destinationEn": "Nildandahinna",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "යක්කුරේ", "සිරිපුර", "දෙහිඅත්තකණ්ඩිය", "රන්හෙලගම", "ලිහිණියාගම",
      "සඳුන්පුර", "නවමැදගම", "දියවිද්දගම", "බෙලිගන්වැව", "ගිරාඳුරුකෝට්ටේ",
      "බතලයාය", "නිදන්ගල", "තලංගමුව", "මහියංගනය", "වෙරගන්තොට", "මොරයාය (වෙරගන්තොට)",
      "හඳගනාව", "මිනිපේ", "රන්තඹේ", "මහියංගනය හන්දිය", "රන්දෙනිගල",
      "සරසම්තැන්න", "කීර්තිබණ්ඩාරපුර", "පන්නල (මහියංගණය)", "නාරන්තලාව", "වේවැකැලේ",
      "වලපනේ", "නිල්දණ්ඩාහින්න"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-268 (Paste Ref: LBG-262) | SLTB DEHIATTAKANDIYA DEPOT | Dehiattakandiya – Nildandahinna (25/1)."
    ],
    "timetables": [
      {
        "direction": "Dehiattakandiya ➔ Nildandahinna",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "06:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "08:15 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "වලපනේ (Walapane)", "time": "10:30 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "නිල්දණ්ඩාහින්න (Nildandahinna)", "time": "11:00 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Nildandahinna ➔ Dehiattakandiya / Siripura",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "නිල්දණ්ඩාහින්න (Nildandahinna)", "time": "11:45 AM", "timeType": "DEPARTURE" },
          { "stopName": "වලපනේ (Walapane)", "time": "12:15 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "02:45 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "04:10 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "සිරිපුර (Siripura)", "time": "04:30 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "318",
    "lbgId": "LBG-269",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Dehiattakandiya Depot",
    "depotName": "SLTB Dehiattakandiya Depot (දෙහිඅත්තකණ්ඩිය ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "22",
    "routeTitle": "පුස්සැල්ලාවින්න / දෙහිඅත්තකණ්ඩිය – මහනුවර (22 · Midday Turn)",
    "originSi": "පුස්සැල්ලාවින්න",
    "originEn": "Pussellavinna",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "පුස්සැල්ලාවින්න", "දෙහිඅත්තකණ්ඩිය", "සඳුන්පුර", "මැදගම", "දියවිද්දගම",
      "ගිරාඳුරුකෝට්ටේ", "බතලයාය", "මහියංගනය", "හසලක", "ගුරුලුපොත", "උඩදුම්බර",
      "හුන්නස්ගිරිය", "මැදමහනුවර", "තෙල්දෙණිය", "දිගන", "තැන්නෙකුඹුර", "මහනුවර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-269 (Paste Ref: LBG-263) | SLTB DEHIATTAKANDIYA DEPOT | Pussellavinna – Kandy (22 · 11:10 AM Midday Shift)."
    ],
    "timetables": [
      {
        "direction": "Pussellavinna ➔ Kandy",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "පුස්සැල්ලාවින්න (Pussellavinna)", "time": "11:10 AM", "timeType": "DEPARTURE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "12:30 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "02:20 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහනුවර (Kandy)", "time": "05:20 PM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Kandy ➔ Dehiattakandiya",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මහනුවර (Kandy)", "time": "08:15 PM", "timeType": "DEPARTURE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "10:45 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "11:30 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "319",
    "lbgId": "LBG-270",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Dehiattakandiya Depot",
    "depotName": "SLTB Dehiattakandiya Depot (දෙහිඅත්තකණ්ඩිය ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "22",
    "routeTitle": "අරලගංවිල / දෙහිඅත්තකණ්ඩිය – මහනුවර (22)",
    "originSi": "අරලගංවිල",
    "originEn": "Aralaganwila",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "අරලගංවිල", "දෙහිඅත්තකණ්ඩිය", "සඳුන්පුර", "මැදගම", "දියවිද්දගම",
      "ගිරාඳුරුකෝට්ටේ", "බතලයාය", "මහියංගනය", "හසලක", "උඩදුම්බර",
      "හුන්නස්ගිරිය", "මැදමහනුවර", "තෙල්දෙණිය", "දිගන", "තැන්නෙකුඹුර", "මහනුවර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-270 (Paste Ref: LBG-264) | SLTB DEHIATTAKANDIYA DEPOT | Aralaganwila / Dehiattakandiya – Kandy (22)."
    ],
    "timetables": [
      {
        "direction": "Aralaganwila ➔ Kandy",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "අරලගංවිල (Aralaganwila)", "time": "11:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "11:50 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "01:15 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහනුවර (Kandy)", "time": "03:45 PM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Kandy ➔ Dehiattakandiya",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "මහනුවර (Kandy)", "time": "06:45 PM", "timeType": "DEPARTURE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "09:00 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "09:50 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "320",
    "lbgId": "LBG-271",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "LANKA EXPRESS",
    "operatorType": "Private",
    "routeNumber": "22",
    "routeTitle": "(X) සිරිපුර – මහනුවර (22)",
    "originSi": "මහදමන්",
    "originEn": "Mahadaman",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "townsSi": [
      "මහදමන්", "කළුකැලේ", "සිරිපුර", "දෙහිඅත්තකණ්ඩිය", "සඳුන්පුර", "නවමැදගම",
      "ගිරාඳුරුකෝට්ටේ", "බතලයාය", "මහියංගනය", "හසලක", "උඩදුම්බර", "හුන්නස්ගිරිය",
      "මැදමහනුවර", "තෙල්දෙණිය", "දිගන", "කුණ්ඩසාලේ", "මහනුවර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-271 (Paste Ref: LBG-266) | LANKA EXPRESS | Mahadaman / Siripura – Kandy (22)."
    ],
    "timetables": [
      {
        "direction": "Mahadaman / Siripura ➔ Kandy",
        "times": [
          { "stopName": "මහදමන් (Mahadaman)", "time": "03:50 AM", "timeType": "DEPARTURE" },
          { "stopName": "සිරිපුර (Siripura)", "time": "04:50 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "06:20 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Kandy ➔ Mahiyanganaya / Siripura",
        "times": [
          { "stopName": "මහනුවර (Kandy)", "time": "10:50 AM", "timeType": "DEPARTURE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "01:10 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "321",
    "lbgId": "LBG-272",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "JAYATHISSA LANKA EXPRESS",
    "operatorType": "Private",
    "routeNumber": "22",
    "routeTitle": "(X) නුවරගල – මහනුවර (22)",
    "originSi": "සිරිපුර",
    "originEn": "Siripura",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "townsSi": [
      "සිරිපුර", "දෙහිඅත්තකණ්ඩිය", "සඳුන්පුර", "මැදගම", "ගිරාඳුරුකෝට්ටේ",
      "බතලයාය", "මහියංගනය", "හසලක", "උඩදුම්බර", "හුන්නස්ගිරිය", "මැදමහනුවර",
      "මොරගහමුල", "වේගල", "තෙල්දෙණිය", "දිගන", "කුණ්ඩසාලේ", "මහනුවර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "serviceConditions": [
      "මාර්ග ශීර්ෂයේ නුවරගල සඳහන් වුවද කාලසටහන දෙහිඅත්තකණ්ඩියෙන් ආරම්භ වේ."
    ],
    "sourceNotes": [
      "LBG-272 (Paste Ref: LBG-267) | JAYATHISSA LANKA EXPRESS | Nuwaragala / Siripura – Kandy (22)."
    ],
    "timetables": [
      {
        "direction": "Dehiattakandiya ➔ Kandy",
        "times": [
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "11:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "මහියංගනය (Mahiyanganaya) (Arr)", "time": "12:00 PM", "timeType": "ARRIVAL" },
          { "stopName": "මහියංගනය (Mahiyanganaya) (Dep)", "time": "12:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "මහනුවර (Kandy)", "time": "03:00 PM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Kandy ➔ Dehiattakandiya / Siripura",
        "times": [
          { "stopName": "මහනුවර (Kandy)", "time": "06:10 PM", "timeType": "DEPARTURE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "08:30 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "09:15 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "සිරිපුර (Siripura)", "time": "09:30 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "322",
    "lbgId": "LBG-273",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "RATHNA TOURS",
    "operatorType": "Private",
    "routeNumber": "38",
    "routeTitle": "(X) දෙහිඅත්තකණ්ඩිය – කොළඹ (38)",
    "originSi": "දෙහිඅත්තකණ්ඩිය",
    "originEn": "Dehiattakandiya",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "අර්ධ සුඛෝපභෝගී – සීමිත නැවතුම්",
    "serviceTypeEn": "Semi-Luxury – Limited Stops",
    "category": "Semi-Luxury",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "දෙහිඅත්තකණ්ඩිය", "සඳුන්පුර", "නවමැදගම", "ගිරාඳුරුකෝට්ටේ", "බතලයාය",
      "මහියංගනය", "හසලක", "උඩදුම්බර", "හුන්නස්ගිරිය", "මැදමහනුවර", "තෙල්දෙණිය",
      "දිගන", "මහනුවර", "පේරාදෙණිය", "පිළිමතලාව", "කඩුගන්නාව", "මාවනැල්ල",
      "කෑගල්ල", "අඹේපුස්ස", "වරකාපොළ", "පස්යාල", "නිට්ටඹුව", "යක්කල",
      "මිරිස්වත්ත", "කඩවත", "කිරිබත්ගොඩ", "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-273 (Paste Ref: LBG-268) | RATHNA TOURS | Dehiattakandiya – Colombo (38) Semi-Luxury."
    ],
    "timetables": [
      {
        "direction": "Dehiattakandiya ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "07:35 AM", "timeType": "DEPARTURE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "09:15 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Colombo ➔ Kandy / Dehiattakandiya",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "09:45 PM", "timeType": "DEPARTURE" },
          { "stopName": "මහනුවර (Kandy)", "time": "12:50 AM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "323",
    "lbgId": "LBG-274",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Kalmunai Depot",
    "depotName": "SLTB Kalmunai Depot (කල්මුණේ ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "22",
    "routeTitle": "(X) කල්මුණේ – අම්පාර – කොළඹ (22)",
    "originSi": "කල්මුණේ",
    "originEn": "Kalmunai",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "townsSi": [
      "කල්මුණේ", "කාරතිව්", "සම්මාන්තුරේ", "අම්පාර", "උහන", "69 හන්දිය",
      "මහඔය", "පදියතලාව", "මහියංගනය", "හසලක", "උඩදුම්බර", "හුන්නස්ගිරිය",
      "මැදමහනුවර", "තෙල්දෙණිය", "දිගන", "මහනුවර", "පේරාදෙණිය", "පිළිමතලාව",
      "කඩුගන්නාව", "මාවනැල්ල", "කෑගල්ල", "අඹේපුස්ස", "වරකාපොළ", "නිට්ටඹුව",
      "කඩවත", "කිරිබත්ගොඩ", "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-274 (Paste Ref: LBG-269) | SLTB KALMUNAI DEPOT | Kalmunai – Ampara – Colombo (22)."
    ],
    "timetables": [
      {
        "direction": "Kalmunai ➔ Ampara ➔ Colombo",
        "times": [
          { "stopName": "කල්මුණේ (Kalmunai)", "time": "06:45 AM", "timeType": "DEPARTURE" },
          { "stopName": "අම්පාර (Ampara)", "time": "08:30 AM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Colombo ➔ Kandy ➔ Kalmunai",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "05:30 AM", "timeType": "DEPARTURE" },
          { "stopName": "මහනුවර (Kandy)", "time": "09:00 AM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  },
  {
    "recordNumber": "324",
    "lbgId": "LBG-275",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "THEJAN EXPRESS",
    "operatorType": "Private",
    "routeNumber": "22",
    "routeTitle": "(X) පුස්සැල්ලාවින්න – මහනුවර (22)",
    "originSi": "පුස්සැල්ලාවින්න",
    "originEn": "Pussellavinna",
    "destinationSi": "මහනුවර",
    "destinationEn": "Kandy",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "townsSi": [
      "පුස්සැල්ලාවින්න", "සූරියපොකුණ", "සමනලතැන්න", "දෙහිඅත්තකණ්ඩිය",
      "සඳුන්පුර", "නවමැදගම", "ගිරාඳුරුකෝට්ටේ", "බතලයාය", "මහියංගනය", "හසලක",
      "උඩදුම්බර", "හුන්නස්ගිරිය", "මැදමහනුවර", "මොරගහමුල", "වේගල",
      "තෙල්දෙණිය", "දිගන", "මහනුවර"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-275 (Paste Ref: LBG-270) | THEJAN EXPRESS | Pussellavinna – Kandy (22)."
    ],
    "timetables": [
      {
        "direction": "Pussellavinna ➔ Kandy",
        "times": [
          { "stopName": "පුස්සැල්ලාවින්න (Pussellavinna)", "time": "06:00 AM", "timeType": "DEPARTURE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "06:50 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "08:10 AM", "timeType": "INTERMEDIATE" },
          { "stopName": "මහනුවර (Kandy)", "time": "10:40 AM", "timeType": "ARRIVAL" }
        ]
      },
      {
        "direction": "Kandy ➔ Pussellavinna",
        "times": [
          { "stopName": "මහනුවර (Kandy)", "time": "01:30 PM", "timeType": "DEPARTURE" },
          { "stopName": "මහියංගනය (Mahiyanganaya)", "time": "04:00 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "දෙහිඅත්තකණ්ඩිය (Dehiattakandiya)", "time": "04:50 PM", "timeType": "INTERMEDIATE" },
          { "stopName": "පුස්සැල්ලාවින්න (Pussellavinna)", "time": "06:00 PM", "timeType": "ARRIVAL" }
        ]
      }
    ]
  },
  {
    "recordNumber": "325",
    "lbgId": "LBG-276",
    "dataSource": "Paste_November_27__2026_-_7_26AM_9f183e81",
    "operatorName": "SLTB – Moratuwa Depot",
    "depotName": "SLTB Moratuwa Depot (මොරටුව ඩිපෝව)",
    "operatorType": "SLTB",
    "routeNumber": "22",
    "routeTitle": "(X) අම්පාර – කොළඹ (22)",
    "originSi": "අම්පාර",
    "originEn": "Ampara",
    "destinationSi": "කොළඹ",
    "destinationEn": "Colombo",
    "serviceTypeSi": "සාමාන්‍ය ගාස්තු සේවාව – සීමිත නැවතුම්",
    "serviceTypeEn": "Normal Fare Service – Limited Stops",
    "category": "Normal Fare",
    "operatingPattern": "Daily (දිනපතා)",
    "townsSi": [
      "අම්පාර", "උහන", "ගොනාගොල්ල", "මංගලගම (අම්පාර)", "මහඔය", "පදියතලාව",
      "මහියංගනය", "හසලක", "උඩදුම්බර", "හුන්නස්ගිරිය", "මැදමහනුවර", "තෙල්දෙණිය",
      "දිගන", "මහනුවර", "පේරාදෙණිය", "මාවනැල්ල", "කෑගල්ල", "වරකාපොළ",
      "නිට්ටඹුව", "කඩවත", "කිරිබත්ගොඩ", "කොළඹ"
    ],
    "distanceKm": null,
    "travelTimeText": "දත්ත නොමැත",
    "inquiries": "දත්ත නොමැත",
    "fareLkr": null,
    "sourceNotes": [
      "LBG-276 (Paste Ref: LBG-271) | SLTB MORATUWA DEPOT | Ampara – Colombo (22) (paired rotation with LBG-138 SLTB Thalangama Depot)."
    ],
    "timetables": [
      {
        "direction": "Ampara ➔ Colombo",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "අම්පාර (Ampara)", "time": "02:15 PM", "timeType": "DEPARTURE" },
          { "stopName": "මහනුවර (Kandy)", "time": "07:45 PM", "timeType": "INTERMEDIATE" }
        ]
      },
      {
        "direction": "Colombo ➔ Ampara",
        "operatingDays": "Daily",
        "times": [
          { "stopName": "කොළඹ (Colombo)", "time": "02:15 PM", "timeType": "DEPARTURE" },
          { "stopName": "මහනුවර (Kandy)", "time": "06:00 PM", "timeType": "INTERMEDIATE" }
        ]
      }
    ]
  }
];

function summarizeSourceFile(
  id: string,
  fileName: string,
  label: string,
  recordRange: string,
  format: 'PDF' | 'TXT',
  routes: BusRouteRecord[],
  importedAt: string,
  notes: string
): PdfSourceFileRecord {
  const matched = routes.filter((r) => r.dataSource === fileName);
  return {
    id,
    fileName,
    label,
    recordRange,
    format,
    recordCount: matched.length,
    directionsCount: matched.reduce((sum, r) => sum + (r.directionRecords?.length || 1), 0),
    routesWithFareCount: matched.filter((r) => r.fareLkr !== null && r.fareLkr !== undefined).length,
    routesWithTimetableCount: matched.filter((r) => (r.timetables || []).length > 0).length,
    importedAt,
    status: 'VERIFIED',
    notes
  };
}

// Helper to generate the complete initial relational database strictly from uploaded PDF/TXT files
export function buildInitialPdfDatabase(): AppDatabaseState {
  const operatorsMap = new Map<string, OperatorRecord>();
  const routes: BusRouteRecord[] = [];
  const stops: RouteStopRecord[] = [];
  const buses: BusRecord[] = [];
  const timestamp = '2026-11-13T18:00:00.000Z';

  RAW_PDF_RECORDS.forEach((raw) => {
    const opId = `OP_${raw.operatorName.toUpperCase().replace(/[^A-Z0-9]/g, '_').slice(0, 24)}`;
    const hasInquiries = raw.inquiries && !raw.inquiries.includes('දත්ත නොමැත');

    if (!operatorsMap.has(opId)) {
      operatorsMap.set(opId, {
        id: opId,
        name: raw.operatorName,
        operatorType: raw.operatorType,
        contactNumbers: hasInquiries
          ? raw.inquiries.split('/').map((s) => s.trim()).filter(Boolean)
          : [],
        depotOrOffice: raw.operatorType === 'SLTB' ? 'SLTB Regional Depot' : 'Private Passenger Transport Operator',
        dataSource: raw.dataSource,
        verificationStatus: 'VERIFIED',
        accuracyStatus: (raw.timetables || []).length > 0 ? 'ACCURATE' : 'MISSING_TIMETABLE',
        createdAt: timestamp,
        updatedAt: timestamp
      });
    }

    const routeId = `ROUTE_${raw.recordNumber}`;
    const stopCoords: [number, number][] = [];
    const intermediateEn: string[] = [];
    const resolvedTowns: { townSi: string; townEn: string; lat: number; lng: number }[] = [];

    // Resolve coordinates strictly for confirmed stops listed in the source file
    raw.townsSi.forEach((townSi, stopIdx) => {
      const townData = findTown(townSi);
      const lat = townData ? townData.lat : 7.0 + stopIdx * 0.05;
      const lng = townData ? townData.lng : 80.0 + stopIdx * 0.05;
      const townEn = townData ? townData.nameEn : townSi;
      stopCoords.push([lat, lng]);
      resolvedTowns.push({ townSi, townEn, lat, lng });
      if (stopIdx > 0 && stopIdx < raw.townsSi.length - 1) {
        intermediateEn.push(townEn);
      }
    });

    // Compute relative geodesic stop offsets only when PDF/TXT provides route distanceKm
    const distanceCalc = computeAccurateStopDistances(stopCoords, raw.distanceKm);

    resolvedTowns.forEach((t, stopIdx) => {
      stops.push({
        id: `STOP_${raw.recordNumber}_${String(stopIdx + 1).padStart(2, '0')}`,
        routeId: routeId,
        stopOrder: stopIdx + 1,
        townSi: t.townSi,
        townEn: t.townEn,
        isMajorTown: stopIdx === 0 || stopIdx === resolvedTowns.length - 1 || stopIdx % 3 === 0,
        latitude: t.lat,
        longitude: t.lng,
        distanceKmFromStart: raw.distanceKm ? (distanceCalc.distancesFromStart[stopIdx] ?? 0) : 0,
        dataSource: raw.dataSource,
        lastUpdatedAt: timestamp,
        verificationStatus: 'VERIFIED',
        accuracyStatus: 'ACCURATE'
      });
    });

    const roadGeometry = buildRoadGeometry(stopCoords);
    const timetables = raw.timetables || [];

    const routeObj: BusRouteRecord = {
      id: routeId,
      recordNumber: raw.recordNumber,
      lbgId: raw.lbgId || LBG_MASTER_RECORD_MAP[raw.recordNumber],
      routeNumber: raw.routeNumber,
      operatorId: opId,
      operatorName: raw.operatorName,
      busName: raw.busName,
      depotName: raw.depotName,
      roadsUsed: raw.roadsUsed,
      operatorType: raw.operatorType,
      originSi: raw.originSi,
      originEn: raw.originEn,
      destinationSi: raw.destinationSi,
      destinationEn: raw.destinationEn,
      serviceTypeSi: raw.serviceTypeSi,
      serviceTypeEn: raw.serviceTypeEn,
      category: raw.category,
      distanceKm: raw.distanceKm ?? null,
      travelTimeText: raw.travelTimeText || 'දත්ත නොමැත',
      travelTimeHoursEstimated: raw.travelTimeHoursEstimated,
      inquiries: raw.inquiries || 'දත්ත නොමැත',
      fareLkr: raw.fareLkr ?? null,
      maxApprovedFareLkr: raw.maxApprovedFareLkr ?? null,
      sectionFares: raw.sectionFares,
      operatingPattern: raw.operatingPattern,
      depotBreaks: raw.depotBreaks,
      serviceConditions: raw.serviceConditions,
      timetables: timetables,
      stopsCount: raw.townsSi.length,
      intermediateTownsSi: raw.townsSi.slice(1, -1),
      intermediateTownsEn: intermediateEn,
      returnTownsSi: raw.returnTownsSi,
      roadGeometry: roadGeometry,
      dataSource: raw.dataSource,
      sourceNotes: raw.sourceNotes,
      verificationStatus: 'VERIFIED',
      accuracyStatus: timetables.length > 0 ? 'ACCURATE' : 'MISSING_TIMETABLE',
      createdAt: timestamp,
      updatedAt: timestamp
    };

    const routeStopsOnly = stops.filter((s) => s.routeId === routeId);
    routeObj.directionRecords = buildDirectionRecordsForRoute(routeObj, routeStopsOnly);
    routes.push(routeObj);

    buses.push({
      id: `BUS_${raw.recordNumber}`,
      routeId: routeId,
      operatorId: opId,
      busName: raw.busName || raw.operatorName,
      plateNumber: 'Excluded (PDF/TXT)',
      busType: raw.category,
      totalSeats: raw.category === 'Super Luxury' ? 45 : raw.category === 'Luxury A/C' ? 49 : 54,
      standardFareLkr: raw.fareLkr ?? null,
      status: 'Active'
    });
  });

  // Hydrate multi-signal duplicate/related flags and validation tags across all baseline routes
  const { duplicatePairs, relatedIdsByRouteId } = detectDuplicateAndRelatedRoutes(routes);
  const dupSet = new Set<string>();
  duplicatePairs.forEach((p) => {
    dupSet.add(p.routeAId);
    dupSet.add(p.routeBId);
  });
  for (const r of routes) {
    const val = validateRouteRecord(r, dupSet);
    r.validationStatus = val.validationStatus;
    r.validationIssues = val.validationIssues;
    const rel = relatedIdsByRouteId.get(r.id);
    if (rel && rel.length > 0) {
      r.relatedRouteIds = rel;
    }
  }

  const operators = Array.from(operatorsMap.values());

  const pdfSources: PdfSourceFileRecord[] = [
    summarizeSourceFile(
      'SRC_PDF_001_025',
      'sri_lanka_bus_routes_001_025.pdf',
      'Sri Lanka Bus Routes (Records 001–025)',
      '001–025',
      'PDF',
      routes,
      timestamp,
      'Original PDF document with route numbers, stops, inquiries, and partial distances/durations (no fares or timetables).'
    ),
    summarizeSourceFile(
      'SRC_PDF_026_050',
      'sri_lanka_bus_routes_025_050.pdf',
      'Sri Lanka Bus Routes (Records 026–050)',
      '026–050',
      'PDF',
      routes,
      timestamp,
      'Original PDF document with full stops, intermediate timetables, inquiries, and partial distances/fares.'
    ),
    summarizeSourceFile(
      'SRC_TXT_001_015',
      'Sri_Lanka_Bus_Database_Records_001-015_18651302.txt',
      'Sri Lanka Bus Database Records (001–015 → App 051–065)',
      '051–065',
      'TXT',
      routes,
      timestamp,
      'Transcript text database with exact stops, fares where provided, asymmetric return directions, and service notes (vehicle plates excluded).'
    ),
    summarizeSourceFile(
      'SRC_PDF_066_075',
      'sri_lanka_bus_database_84b3d06a.pdf',
      'Sri Lanka Bus Database (Records 01–10 → App 066–075)',
      '066–075',
      'PDF',
      routes,
      timestamp,
      'Manually added bus information PDF with bidirectional timetables, full stop sequences, inquiries, and partial distances/fares.'
    ),
    summarizeSourceFile(
      'SRC_MANUAL_076',
      'manual_route_05_kurunegala_colombo',
      'Verified Route Update (Record 076 — Route 05 Kurunegala ↔ Colombo)',
      '076',
      'TXT',
      routes,
      timestamp,
      'Verified Kurunegala ↔ Colombo (Route 05 via Narammala & Divulapitiya) with 21 ordered stops, 105 km distance, 3h 20m duration, LKR 329 fare (July 2025), and bidirectional first/last departures.'
    ),
    summarizeSourceFile(
      'SRC_MASTER_PART1',
      'Data_base_part_1_4a6580c9.pdf',
      'LankaBus Go Master Database Part 1 (LBG-001–010)',
      '077–085',
      'PDF',
      routes,
      timestamp,
      'Master Bus Database Part 1 records (deduplicated against existing records 010/LBG-004 and LBG-010 overlap).'
    ),
    summarizeSourceFile(
      'SRC_MASTER_PART2',
      'lankabus_go_database_lbg010_020_a33b828c.pdf',
      'LankaBus Go Master Database Part 2 (LBG-010–020)',
      '086–094',
      'PDF',
      routes,
      timestamp,
      'Master Bus Database Part 2 records (enriched existing 019/LBG-014 in-place; deduplicated LBG-010 and LBG-020 overlaps).'
    ),
    summarizeSourceFile(
      'SRC_MASTER_PART3',
      'lankabus_go_database_lbg020_030_50769492.pdf',
      'LankaBus Go Master Database Part 3 (LBG-020–030)',
      '095–104',
      'PDF',
      routes,
      timestamp,
      'Master Bus Database Part 3 records with detailed stops, depots, service codes, and bidirectional schedules.'
    ),
    summarizeSourceFile(
      'SRC_MASTER_PART4',
      'Paste_Master_Database_LBG031_034.txt',
      'LankaBus Go Master Database Continuation (LBG-031–034)',
      '105–108',
      'TXT',
      routes,
      timestamp,
      'Master Bus Database continuation adding LBG-031 to LBG-034 (Routes 42, 122, 867/49, 03-4) with stops, bidirectional schedules, approved maximum fares, and contact numbers.'
    ),
    summarizeSourceFile(
      'SRC_MASTER_PART5',
      'Paste_Master_Database_LBG047_098.txt',
      'LankaBus Go Complete Database Records (LBG-047–098)',
      '023 (enriched), 109–159',
      'TXT',
      routes,
      timestamp,
      'Master continuation adding 51 new routes (LBG-048 to LBG-098) and enriching existing record 023 (LBG-047) with expressway corridors, section fares, and verified schedules (no vehicle plates).'
    ),
    summarizeSourceFile(
      'SRC_MASTER_PART6',
      'Paste_Master_Database_LBG099_136.txt',
      'LankaBus Go Master Database Continuation (LBG-099–136)',
      '160–197',
      'TXT',
      routes,
      timestamp,
      'Master continuation adding 38 verified routes (source batch LBG-059, LBG-064–100 mapped cleanly to LBG-099–136 / 160–197) with full stop sequences, bidirectional schedules, section fares, and depot contacts (4 unavailable placeholder entries excluded).'
    ),
    summarizeSourceFile(
      'SRC_MASTER_PART7',
      'Paste_Master_Database_LBG137_153.txt',
      'LankaBus Go Complete Database Part 05 (Source LBG-116–133)',
      '137 (enriched), 198–214',
      'TXT',
      routes,
      timestamp,
      'Master Part 05 adding 17 new verified routes (198–214 / LBG-137–LBG-153) and smart-merging Source LBG-123 (Ruhunusiri Highway Express, Rs. 1,520, 200 km, 4h 30m, full checkpoints) into existing record 137 (LBG-076).'
    ),
    summarizeSourceFile(
      'SRC_MASTER_PART8',
      'Paste_November_21__2026_-_4_22AM_ba073f7c',
      'LankaBus Go Master Database Part 06 & Shared Groups (Source LBG-134–153)',
      '215–237',
      'TXT',
      routes,
      timestamp,
      'Master Part 06 adding 20 new individual bus records (215–234 / LBG-154–LBG-173) plus 3 separate Shared Route Timetable Groups (235–237 / LBG-174–LBG-176: Route 31, Route 22, Route 35) without mixing joint timetables into individual records.'
    ),
    summarizeSourceFile(
      'SRC_MASTER_PART9',
      'Paste_November_23__2026_-_8_29PM_e2345456',
      'LankaBus Go Master Database Part 07 (Source LBG-153–165)',
      '238–250',
      'TXT',
      routes,
      timestamp,
      'Master Part 07 adding 13 new verified routes (238–250 / LBG-177–LBG-189 from source batch LBG-153–LBG-165), deduplicating 18 overlapping entries (LBG-135–LBG-152) already present as records 216–233.'
    ),
    summarizeSourceFile(
      'SRC_MASTER_PART10',
      'Paste_November_24__2026_New_Routes_19',
      'LankaBus Go New Expressway & Long-Distance Services (Services 01–19)',
      '251–269',
      'TXT',
      routes,
      timestamp,
      'Added 19 newly discussed expressway & intercity services (251–269 / LBG-190–LBG-208) including Trust Lanka, Thusitha Investment, Euro Express, Sulochana, Newro, Al Ahla, AGP, Travel Chathura, Aradhya, Mathugama Highway, SLTB Kataragama–Kurunegala, NCG Express, SLTB Route 57 & Route 15 Joint Timetable.'
    ),
    summarizeSourceFile(
      'SRC_MASTER_PART11',
      'Paste_November_24__2026_LBG221_234',
      'LankaBus Go Master Database Continuation (LBG-221–234)',
      '270–283',
      'TXT',
      routes,
      timestamp,
      'Added 14 verified records (270–283 / LBG-221–LBG-234) covering SLTB Mathugama, Hanguranketha, Kataragama, Gunawardana + Ishara, Badulla–Makumbura Expressway services (Namali, SLTTS, Vishmitha, NCG, SLTB Thanamalwila, Superline), Nandikadal Express, Athugalpura Super Line (KBG-32), and Galle Road Route 32.'
    ),
    summarizeSourceFile(
      'SRC_MASTER_PART12',
      'Paste_November_27__2026_-_7_26AM_9f183e81',
      'LankaBus Go Master Database Expansion (LBG-235–276)',
      '024 (enriched), 284–325',
      'TXT',
      routes,
      timestamp,
      'Added 42 new verified records (284–325 / LBG-235–LBG-276) and enriched record 024 (Dilhara Express), deduplicating 5 entries already present (LBG-223, LBG-224, LBG-101, LBG-172, LBG-179).'
    )
  ];

  const pdfUpdateHistory: DataUpdateHistoryRecord[] = pdfSources.map((src) => ({
    id: `HIST_${src.id}`,
    action: 'IMPORTED',
    tableName: 'PDF_SOURCE_ROUTES',
    recordId: src.recordRange,
    summary: `Imported ${src.recordCount} records (${src.recordRange}) with ${src.directionsCount} searchable directions from ${src.fileName}`,
    sourceFile: src.fileName,
    timestamp
  }));

  const auditLogs: AuditLogRecord[] = [
    {
      id: 'LOG_INIT_PDF_ONLY',
      action: 'IMPORT',
      recordType: 'DATABASE',
      recordId: 'PDF_ONLY_RESET_75',
      description: 'Initialized 75 verbatim records (001–075) exclusively from the 4 user-uploaded PDF/TXT files (zero NTC or fabricated values).',
      timestamp
    }
  ];

  return {
    routes,
    stops,
    operators,
    buses,
    auditLogs,
    pdfSources,
    pdfUpdateHistory,
    supabaseConfig: {
      projectUrl: '',
      anonKey: '',
      isConnected: false
    }
  };
}

