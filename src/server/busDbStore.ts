import fs from 'fs';
import path from 'path';
import type {
  BusRouteRecord,
  PendingAiRecord,
  RouteStopRecord,
  SmartMergeAuditEntry,
  UploadedBusDocumentRecord
} from '../types/database.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'bus-database.json');

export interface PersistedServerDatabase {
  approvedRoutesMap: Record<string, BusRouteRecord>;
  approvedStopsByRoute: Record<string, RouteStopRecord[]>;
  deletedRouteIds: string[];
  pendingAiRecords: PendingAiRecord[];
  documents: UploadedBusDocumentRecord[];
  smartMergeLogs: SmartMergeAuditEntry[];
  updatedAt: string;
}

const DEFAULT_DB: PersistedServerDatabase = {
  approvedRoutesMap: {},
  approvedStopsByRoute: {},
  deletedRouteIds: [],
  pendingAiRecords: [],
  documents: [],
  smartMergeLogs: [],
  updatedAt: new Date(0).toISOString()
};

let dbLock: Promise<unknown> = Promise.resolve();

function withDbLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = dbLock.then(fn, fn);
  dbLock = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readDbSync(): PersistedServerDatabase {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    return { ...DEFAULT_DB };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Partial<PersistedServerDatabase>;
    return {
      approvedRoutesMap: parsed.approvedRoutesMap || {},
      approvedStopsByRoute: parsed.approvedStopsByRoute || {},
      deletedRouteIds: Array.isArray(parsed.deletedRouteIds) ? parsed.deletedRouteIds : [],
      pendingAiRecords: Array.isArray(parsed.pendingAiRecords) ? parsed.pendingAiRecords : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      smartMergeLogs: Array.isArray(parsed.smartMergeLogs) ? parsed.smartMergeLogs : [],
      updatedAt: parsed.updatedAt || new Date().toISOString()
    };
  } catch {
    return { ...DEFAULT_DB };
  }
}

function writeDbSync(data: PersistedServerDatabase): void {
  ensureDataDir();
  const tempPath = `${DB_FILE}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_FILE);
}

export async function getApprovedPublicSnapshot(): Promise<{
  approvedRoutes: BusRouteRecord[];
  approvedStopsByRoute: Record<string, RouteStopRecord[]>;
  deletedRouteIds: string[];
  updatedAt: string;
}> {
  return withDbLock(async () => {
    const db = readDbSync();
    return {
      approvedRoutes: Object.values(db.approvedRoutesMap),
      approvedStopsByRoute: db.approvedStopsByRoute,
      deletedRouteIds: db.deletedRouteIds,
      updatedAt: db.updatedAt
    };
  });
}

export async function getAdminDatabaseSnapshot(): Promise<PersistedServerDatabase> {
  return withDbLock(async () => readDbSync());
}

export async function saveAdminDatabaseSnapshot(payload: {
  routes: BusRouteRecord[];
  stops: RouteStopRecord[];
  deletedRouteIds?: string[];
  pendingAiRecords?: PendingAiRecord[];
  documents?: UploadedBusDocumentRecord[];
  smartMergeLogs?: SmartMergeAuditEntry[];
}): Promise<PersistedServerDatabase> {
  return withDbLock(async () => {
    const prev = readDbSync();
    const now = new Date().toISOString();

    const approvedRoutesMap: Record<string, BusRouteRecord> = {};
    const approvedStopsByRoute: Record<string, RouteStopRecord[]> = {};

    // Deduplicate strictly by unique route.id (one main record per route ID)
    for (const route of payload.routes || []) {
      if (!route?.id) continue;
      approvedRoutesMap[route.id] = route;
    }

    for (const stop of payload.stops || []) {
      if (!stop?.routeId) continue;
      if (!approvedStopsByRoute[stop.routeId]) {
        approvedStopsByRoute[stop.routeId] = [];
      }
      approvedStopsByRoute[stop.routeId].push(stop);
    }

    const activeIds = new Set(Object.keys(approvedRoutesMap));
    const mergedDeleted = Array.from(
      new Set([...(prev.deletedRouteIds || []), ...(payload.deletedRouteIds || [])])
    ).filter((id) => !activeIds.has(id));

    const next: PersistedServerDatabase = {
      approvedRoutesMap,
      approvedStopsByRoute,
      deletedRouteIds: mergedDeleted,
      pendingAiRecords: Array.isArray(payload.pendingAiRecords)
        ? payload.pendingAiRecords
        : prev.pendingAiRecords,
      documents: Array.isArray(payload.documents) ? payload.documents : prev.documents,
      smartMergeLogs: Array.isArray(payload.smartMergeLogs)
        ? payload.smartMergeLogs.slice(0, 100)
        : prev.smartMergeLogs,
      updatedAt: now
    };

    writeDbSync(next);
    return next;
  });
}

export async function appendPendingAiRecordsServer(
  records: PendingAiRecord[]
): Promise<PendingAiRecord[]> {
  return withDbLock(async () => {
    const db = readDbSync();
    const existingIds = new Set(db.pendingAiRecords.map((r) => r.id));
    const uniqueNew = records.filter((r) => r?.id && !existingIds.has(r.id));
    db.pendingAiRecords = [...uniqueNew, ...db.pendingAiRecords].slice(0, 250);
    db.updatedAt = new Date().toISOString();
    writeDbSync(db);
    return db.pendingAiRecords;
  });
}
