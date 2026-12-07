// Sri Lanka Bus Network - Offline Satellite Map Tile Caching Utility

const CACHE_NAME = 'sri-lanka-satellite-tiles-v1';

// Convert Lat/Lng to slippy map tile coordinates
export function latLngToTile(lat: number, lng: number, zoom: number): { x: number; y: number; z: number } {
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return { x: Math.max(0, Math.min(n - 1, x)), y: Math.max(0, Math.min(n - 1, y)), z: zoom };
}

// Generate satellite tile URL (Esri World Imagery)
export function getSatelliteTileUrl(x: number, y: number, z: number): string {
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
}

// Generate hybrid labels tile URL (Esri Reference Boundaries and Places)
export function getHybridLabelTileUrl(x: number, y: number, z: number): string {
  return `https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/${z}/${y}/${x}`;
}

// Pre-cache satellite tiles along a bus route bounding box
export async function cacheRouteSatelliteTiles(
  coords: [number, number][],
  onProgress?: (progress: { loaded: number; total: number; percent: number }) => void
): Promise<{ success: boolean; cachedCount: number; error?: string }> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { success: false, cachedCount: 0, error: 'CacheStorage not supported' };
  }

  if (coords.length === 0) {
    return { success: false, cachedCount: 0, error: 'No coordinates provided' };
  }

  try {
    let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
    coords.forEach(([lat, lng]) => {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
    });

    // Add padding margin around route
    const pad = 0.05;
    minLat = Math.max(5.8, minLat - pad);
    maxLat = Math.min(9.9, maxLat + pad);
    minLng = Math.max(79.6, minLng - pad);
    maxLng = Math.min(81.9, maxLng + pad);

    // Collect tile URLs for practical zoom levels (8 to 13 covers regional to corridor view)
    const zoomLevels = [8, 9, 10, 11, 12, 13];
    const tileUrls: string[] = [];

    zoomLevels.forEach((z) => {
      const nw = latLngToTile(maxLat, minLng, z);
      const se = latLngToTile(minLat, maxLng, z);

      for (let x = nw.x; x <= se.x; x++) {
        for (let y = nw.y; y <= se.y; y++) {
          tileUrls.push(getSatelliteTileUrl(x, y, z));
          tileUrls.push(getHybridLabelTileUrl(x, y, z));
        }
      }
    });

    // Limit to reasonable batch to avoid flooding connection
    const uniqueUrls = Array.from(new Set(tileUrls)).slice(0, 150);
    const cache = await caches.open(CACHE_NAME);
    let loaded = 0;

    for (const url of uniqueUrls) {
      try {
        const match = await cache.match(url);
        if (!match) {
          const resp = await fetch(url, { mode: 'cors', cache: 'force-cache' });
          if (resp.ok) {
            await cache.put(url, resp.clone());
          }
        }
      } catch {
        // Continue gracefully on individual tile fetch failure
      }
      loaded++;
      if (onProgress) {
        onProgress({
          loaded,
          total: uniqueUrls.length,
          percent: Math.round((loaded / uniqueUrls.length) * 100)
        });
      }
    }

    return { success: true, cachedCount: loaded };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return { success: false, cachedCount: 0, error: message };
  }
}

// Check if route tiles are cached
export async function isRouteCached(coords: [number, number][]): Promise<boolean> {
  if (typeof window === 'undefined' || !('caches' in window) || coords.length === 0) {
    return false;
  }
  try {
    const cache = await caches.open(CACHE_NAME);
    const mid = coords[Math.floor(coords.length / 2)];
    const tile = latLngToTile(mid[0], mid[1], 10);
    const testUrl = getSatelliteTileUrl(tile.x, tile.y, tile.z);
    const match = await cache.match(testUrl);
    return !!match;
  } catch {
    return false;
  }
}

// Detailed coordinates for Sri Lanka island coastline outline polygon
// Used for high-fidelity offline vector fallback basemap
export const SRI_LANKA_COASTLINE_GEOJSON: [number, number][] = [
  [9.8356, 80.2450], // Point Pedro
  [9.6615, 80.0255], // Jaffna
  [9.3803, 80.3770], // Kilinochchi
  [9.2671, 80.8142], // Mullaitivu
  [8.8475, 80.9500], // Pulmoddai
  [8.5874, 81.2152], // Trincomalee
  [8.2500, 81.3500], // Foul Point
  [7.9250, 81.5639], // Pasikudah
  [7.7958, 81.5647], // Chenkalady
  [7.7102, 81.6924], // Batticaloa
  [7.4116, 81.8344], // Kalmunai
  [7.2181, 81.8506], // Akkaraipattu
  [6.8711, 81.8286], // Pottuvil
  [6.6000, 81.7000], // Kumana
  [6.4136, 81.3325], // Yala
  [6.2797, 81.2878], // Kirinda
  [6.1429, 81.1212], // Hambantota
  [6.1242, 81.0264], // Ambalantota
  [6.0244, 80.7941], // Tangalle
  [5.9667, 80.7000], // Dickwella
  [5.9240, 80.5880], // Dondra Head (Southernmost point)
  [5.9496, 80.5469], // Matara
  [5.9750, 80.4297], // Weligama
  [5.9723, 80.3664], // Ahangama
  [6.0535, 80.2210], // Galle
  [6.1402, 80.1017], // Hikkaduwa
  [6.2359, 80.0543], // Ambalangoda
  [6.4259, 79.9984], // Bentota
  [6.5854, 79.9607], // Kalutara
  [6.7130, 79.9074], // Panadura
  [6.7730, 79.8816], // Moratuwa
  [6.9344, 79.8428], // Colombo Port
  [7.2008, 79.8736], // Negombo
  [7.4167, 79.8167], // Marawila
  [7.5758, 79.7953], // Chilaw
  [8.0362, 79.8283], // Puttalam Lagoon
  [8.3500, 79.7500], // Kalpitiya
  [8.5500, 79.9000], // Wilpattu Coast
  [8.9800, 79.9000], // Mannar Island
  [9.3000, 80.1000], // Pooneryn
  [9.6000, 80.1500], // Elephant Pass
  [9.8356, 80.2450]  // Back to Point Pedro
];

// Central Mountain Massif Contour (for offline satellite elevation relief)
export const SRI_LANKA_CENTRAL_HIGHLANDS: [number, number][] = [
  [7.40, 80.60], // Matale/Knuckles north
  [7.35, 80.85], // Rangala / Medamahanuwara
  [7.20, 80.95], // Randenigala
  [7.05, 81.08], // Badulla east
  [6.85, 81.05], // Demodara/Ella
  [6.75, 80.95], // Beragala / Haputale
  [6.68, 80.75], // Belihuloya
  [6.65, 80.55], // Pelmadulla
  [6.80, 80.45], // Adam's Peak west
  [6.95, 80.42], // Kitulgala ridge
  [7.15, 80.50], // Kadugannawa
  [7.30, 80.58], // Kandy
  [7.40, 80.60]  // Back to Knuckles
];
