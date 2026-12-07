import {
  LocationRecord,
  LocationType,
  NearbyBusStopSummary,
  RouteStopRecord
} from '../types/database';
import { SRI_LANKA_TOWNS, calculateDistanceKm } from './sriLankaTowns';

export interface SupplementalLocationSeed {
  id: string;
  nameSi: string;
  nameEn: string;
  latitude: number;
  longitude: number;
  location_type: LocationType;
  district: string;
  alternative_names: string[];
}

/**
 * Verified Sri Lankan villages, junctions, transit hubs, and coastal/upcountry localities
 * added cleanly to LOCATIONS (never fabricated as confirmed bus route stops unless present in BUS_STOPS).
 */
export const SUPPLEMENTAL_LOCATIONS: SupplementalLocationSeed[] = [
  {
    id: 'LOC_KUMARAKANDA',
    nameSi: 'කුමාරකන්ද',
    nameEn: 'Kumarakanda',
    latitude: 6.1128,
    longitude: 80.1278,
    location_type: 'VILLAGE',
    district: 'Galle',
    alternative_names: [
      'Kumarakanda',
      'Kumarakanda Junction',
      'Kumarakanda Viharaya',
      'කුමාරකන්ද',
      'කුමාරකන්ද හන්දිය',
      'කුමාරකන්ද මහ විහාරය'
    ]
  },
  {
    id: 'LOC_PATUWATHA',
    nameSi: 'පටුවත',
    nameEn: 'Patuwatha',
    latitude: 6.1204,
    longitude: 80.1225,
    location_type: 'VILLAGE',
    district: 'Galle',
    alternative_names: ['Patuwatha', 'පටුවත', 'Kumarakanda North']
  },
  {
    id: 'LOC_NARIGAMA',
    nameSi: 'නාරිගම',
    nameEn: 'Narigama',
    latitude: 6.1292,
    longitude: 80.1095,
    location_type: 'VILLAGE',
    district: 'Galle',
    alternative_names: ['Narigama', 'Narigama Beach', 'නාරිගම']
  },
  {
    id: 'LOC_SEENIGAMA',
    nameSi: 'සීනිගම',
    nameEn: 'Seenigama',
    latitude: 6.1618,
    longitude: 80.0928,
    location_type: 'JUNCTION',
    district: 'Galle',
    alternative_names: ['Seenigama', 'Sinigama', 'සීනිගම']
  },
  {
    id: 'LOC_GINTOTA',
    nameSi: 'ගිංතොට',
    nameEn: 'Gintota',
    latitude: 6.0665,
    longitude: 80.1795,
    location_type: 'TOWN',
    district: 'Galle',
    alternative_names: ['Gintota', 'ගිංතොට', 'Ginthota']
  },
  {
    id: 'LOC_DADALLA',
    nameSi: 'දඩල්ල',
    nameEn: 'Dadalla',
    latitude: 6.0468,
    longitude: 80.1945,
    location_type: 'VILLAGE',
    district: 'Galle',
    alternative_names: ['Dadalla', 'දඩල්ල']
  },
  {
    id: 'LOC_BAMBALAPITIYA',
    nameSi: 'බම්බලපිටිය',
    nameEn: 'Bambalapitiya',
    latitude: 6.8967,
    longitude: 79.8556,
    location_type: 'TOWN',
    district: 'Colombo',
    alternative_names: ['Bambalapitiya', 'Bamba', 'බම්බලපිටිය', 'Colombo 04']
  },
  {
    id: 'LOC_PETTAH_BASTIAN',
    nameSi: 'පිටකොටුව බැස්ටියන් මාවත',
    nameEn: 'Pettah / Bastian Mawatha',
    latitude: 6.9355,
    longitude: 79.8492,
    location_type: 'HUB',
    district: 'Colombo',
    alternative_names: ['Pettah', 'Bastian Mawatha', 'Colombo Central Bus Stand', 'පිටකොටුව', 'කොළඹ']
  },
  {
    id: 'LOC_BIA_KATUNAYAKE',
    nameSi: 'බණ්ඩාරනායක ජාත්‍යන්තර ගුවන්තොටුපළ',
    nameEn: 'Bandaranaike Airport (BIA)',
    latitude: 7.1808,
    longitude: 79.8841,
    location_type: 'HUB',
    district: 'Gampaha',
    alternative_names: ['BIA', 'Katunayake Airport', 'Airport', 'ගුවන්තොටුපළ']
  },
  {
    id: 'LOC_PERADENIYA_JCT',
    nameSi: 'පේරාදෙණිය හන්දිය (ගලහ)',
    nameEn: 'Peradeniya Galaha Junction',
    latitude: 7.2582,
    longitude: 80.5985,
    location_type: 'JUNCTION',
    district: 'Kandy',
    alternative_names: ['Galaha Junction', 'Peradeniya University', 'පේරාදෙණිය විශ්වවිද්‍යාලය']
  },
  {
    id: 'LOC_DALUGAMA',
    nameSi: 'දළුගම / කැලණිය විශ්වවිද්‍යාලය',
    nameEn: 'Dalugama / Kelaniya',
    latitude: 6.9736,
    longitude: 79.9158,
    location_type: 'TOWN',
    district: 'Gampaha',
    alternative_names: ['Dalugama', 'Kelaniya', 'Kelaniya University', 'දළුගම', 'කැලණිය']
  },
  {
    id: 'LOC_RAGAMA',
    nameSi: 'රාගම',
    nameEn: 'Ragama',
    latitude: 7.0281,
    longitude: 79.9219,
    location_type: 'TOWN',
    district: 'Gampaha',
    alternative_names: ['Ragama', 'රාගම']
  },
  {
    id: 'LOC_PILIYANDALA',
    nameSi: 'පිළියන්දල',
    nameEn: 'Piliyandala',
    latitude: 6.8018,
    longitude: 79.9227,
    location_type: 'TOWN',
    district: 'Colombo',
    alternative_names: ['Piliyandala', 'පිළියන්දල']
  },
  {
    id: 'LOC_KURUNDUGAHA',
    nameSi: 'කුරුඳුගහහැතැප්ම (අධිවේගී පිවිසුම)',
    nameEn: 'Kurundugaha Expressway Exit',
    latitude: 6.2389,
    longitude: 80.1356,
    location_type: 'HUB',
    district: 'Galle',
    alternative_names: ['Kurundugaha', 'Kurundugahahetekma', 'කුරුඳුගහ']
  },
  {
    id: 'LOC_PINNADUWA',
    nameSi: 'පින්නදූව (අධිවේගී පිවිසුම)',
    nameEn: 'Pinnaduwa Expressway Exit',
    latitude: 6.0642,
    longitude: 80.2644,
    location_type: 'HUB',
    district: 'Galle',
    alternative_names: ['Pinnaduwa', 'Pinnaduwa Interchange', 'පින්නදූව']
  },
  {
    id: 'LOC_GODAGAMA_MATARA',
    nameSi: 'ගොඩගම (මාතර අධිවේගී පිවිසුම)',
    nameEn: 'Godagama Matara Interchange',
    latitude: 5.9964,
    longitude: 80.5269,
    location_type: 'HUB',
    district: 'Matara',
    alternative_names: ['Godagama', 'Matara Expressway', 'ගොඩගම']
  },
  {
    id: 'LOC_BADDEGAMA',
    nameSi: 'බද්දේගම',
    nameEn: 'Baddegama',
    latitude: 6.1856,
    longitude: 80.1942,
    location_type: 'TOWN',
    district: 'Galle',
    alternative_names: ['Baddegama', 'බද්දේගම']
  },
  {
    id: 'LOC_KADUWELA_JCT',
    nameSi: 'කඩුවෙල අධිවේගී පිවිසුම',
    nameEn: 'Kaduwela Interchange',
    latitude: 6.9325,
    longitude: 79.9852,
    location_type: 'HUB',
    district: 'Colombo',
    alternative_names: ['Kaduwela Interchange', 'Kaduwela Highway']
  },
  {
    id: 'LOC_ATHURUGIRIYA',
    nameSi: 'අතුරුගිරිය',
    nameEn: 'Athurugiriya',
    latitude: 6.8772,
    longitude: 79.9896,
    location_type: 'TOWN',
    district: 'Colombo',
    alternative_names: ['Athurugiriya', 'අතුරුගිරිය']
  }
];

const TOWN_ALTERNATIVES: Record<string, string[]> = {
  Colombo: ['Colombo Fort', 'Pettah', 'Fort', 'Kolamba', 'කොළඹ', 'පිටකොටුව'],
  'Ja-Ela': ['Jaela', 'Ja Ela', 'ජා-ඇල', 'ජාඇල'],
  Kandy: ['Mahanuwara', 'Senkadagala', 'මහනුවර', 'නුවර'],
  Negombo: ['Meegamuwa', 'මීගමුව'],
  Kurunegala: ['Kurunagala', 'කුරුණෑගල'],
  Dehiwala: ['Dehiwela', 'දෙහිවල'],
  Aluthgama: ['Alutgama', 'අළුත්ගම', 'අලුත්ගම'],
  Dodanduwa: ['Dodanduwe', 'දොඩන්දූව', 'දොඩන්දුව'],
  Rathgama: ['Ratgama', 'රත්ගම'],
  Hikkaduwa: ['Hikkaduwe', 'හික්කඩුව'],
  Akuressa: ['Akurassa', 'අකුරැස්ස'],
  Deniyaya: ['Deniyaye', 'දෙනියාය'],
  Galle: ['Gaalla', 'Gaalle', 'ගාල්ල'],
  Matara: ['Maathara', 'මාතර'],
  'Makumbura Multimodal Hub': ['Makumbura', 'Kottawa Highway', 'මාකුඹුර', 'MMC'],
  Chilaw: ['Halawatha', 'හලාවත']
};

/**
 * Aggregates deduplicated confirmed BUS_STOPS across the entire route database,
 * recording exact coordinates and route counts for each unique stop.
 */
export function buildMasterConfirmedStops(allStops: RouteStopRecord[]): NearbyBusStopSummary[] {
  const stopMap = new Map<
    string,
    {
      townSi: string;
      townEn: string;
      latitude: number;
      longitude: number;
      routeIds: Set<string>;
    }
  >();

  for (const s of allStops) {
    const key = (s.townEn || s.townSi).toLowerCase().trim();
    if (!key) continue;
    const existing = stopMap.get(key);
    if (!existing) {
      stopMap.set(key, {
        townSi: s.townSi,
        townEn: s.townEn,
        latitude: s.latitude,
        longitude: s.longitude,
        routeIds: new Set([s.routeId])
      });
    } else {
      existing.routeIds.add(s.routeId);
    }
  }

  return [...stopMap.entries()].map(([key, val]) => ({
    stop_key: `STOP_MASTER_${key.replace(/[^a-z0-9]/gi, '_').toUpperCase()}`,
    townSi: val.townSi,
    townEn: val.townEn,
    latitude: val.latitude,
    longitude: val.longitude,
    distanceKm: 0,
    servingRoutesCount: val.routeIds.size,
    isConfirmedStop: true as const
  }));
}

/**
 * Generates the normalized LOCATIONS relational table uniting:
 * 1) Confirmed BUS_STOPS from the active route database
 * 2) Complete Sri Lankan town coordinates catalog (SRI_LANKA_TOWNS)
 * 3) Supplemental villages/junctions/hubs (e.g., Kumarakanda, Narigama, Patuwatha, BIA)
 */
export function buildMasterLocations(allStops: RouteStopRecord[]): LocationRecord[] {
  const confirmedStops = buildMasterConfirmedStops(allStops);
  const confirmedByKey = new Map<string, NearbyBusStopSummary>();
  for (const cs of confirmedStops) {
    confirmedByKey.set(cs.townEn.toLowerCase().trim(), cs);
  }

  const locationMap = new Map<string, LocationRecord>();

  const attachNearby = (lat: number, lng: number, selfNameEn: string): NearbyBusStopSummary[] => {
    return confirmedStops
      .map((cs) => ({
        ...cs,
        distanceKm: calculateDistanceKm(lat, lng, cs.latitude, cs.longitude)
      }))
      .filter((cs) => cs.distanceKm <= 12 || cs.townEn.toLowerCase() === selfNameEn.toLowerCase())
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 8);
  };

  // 1. Add all confirmed BUS_STOPS first
  for (const cs of confirmedStops) {
    const key = cs.townEn.toLowerCase().trim();
    const townMeta = Object.values(SRI_LANKA_TOWNS).find(
      (t) => t.nameEn.toLowerCase() === key || t.nameSi === cs.townSi
    );
    const alts = new Set<string>([
      cs.townEn,
      cs.townSi,
      ...(TOWN_ALTERNATIVES[cs.townEn] || [])
    ]);

    locationMap.set(key, {
      location_id: `LOC_${key.replace(/[^a-z0-9]/gi, '_').toUpperCase()}`,
      location_name: `${cs.townSi} (${cs.townEn})`,
      nameSi: cs.townSi,
      nameEn: cs.townEn,
      latitude: cs.latitude,
      longitude: cs.longitude,
      alternative_names: [...alts],
      nearby_bus_stops: attachNearby(cs.latitude, cs.longitude, cs.townEn),
      location_type: cs.servingRoutesCount >= 6 ? 'CITY' : 'BUS_STOP',
      district: townMeta?.district
    });
  }

  // 2. Add any town from SRI_LANKA_TOWNS not yet added
  for (const t of Object.values(SRI_LANKA_TOWNS)) {
    const key = t.nameEn.toLowerCase().trim();
    if (locationMap.has(key)) continue;
    const alts = new Set<string>([t.nameEn, t.nameSi, ...(TOWN_ALTERNATIVES[t.nameEn] || [])]);
    locationMap.set(key, {
      location_id: `LOC_${key.replace(/[^a-z0-9]/gi, '_').toUpperCase()}`,
      location_name: `${t.nameSi} (${t.nameEn})`,
      nameSi: t.nameSi,
      nameEn: t.nameEn,
      latitude: t.lat,
      longitude: t.lng,
      alternative_names: [...alts],
      nearby_bus_stops: attachNearby(t.lat, t.lng, t.nameEn),
      location_type: 'TOWN',
      district: t.district
    });
  }

  // 3. Add Supplemental villages/junctions/interchanges (including Kumarakanda!)
  for (const sup of SUPPLEMENTAL_LOCATIONS) {
    const key = sup.nameEn.toLowerCase().trim();
    if (locationMap.has(key)) continue;
    locationMap.set(key, {
      location_id: sup.id,
      location_name: `${sup.nameSi} (${sup.nameEn})`,
      nameSi: sup.nameSi,
      nameEn: sup.nameEn,
      latitude: sup.latitude,
      longitude: sup.longitude,
      alternative_names: sup.alternative_names,
      nearby_bus_stops: attachNearby(sup.latitude, sup.longitude, sup.nameEn),
      location_type: sup.location_type,
      district: sup.district
    });
  }

  return [...locationMap.values()].sort((a, b) => a.nameEn.localeCompare(b.nameEn));
}
