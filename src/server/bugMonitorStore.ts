import fs from 'fs';
import path from 'path';
import type {
  BugMonitorCategory,
  BugMonitorSeverity,
  BugMonitorStatus,
  BugReportRecord
} from '../types/database.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const BUG_MONITOR_FILE = path.join(DATA_DIR, 'bug-monitor.json');

interface PersistedBugMonitorStore {
  bugs: BugReportRecord[];
  updatedAt: string;
}

const DEFAULT_BUG_STORE: PersistedBugMonitorStore = {
  bugs: [],
  updatedAt: new Date(0).toISOString()
};

const VALID_CATEGORIES = new Set<BugMonitorCategory>([
  'SEARCH',
  'DATABASE',
  'TIMETABLE',
  'SYNC',
  'MOBILE_UI',
  'RUNTIME'
]);

const VALID_SEVERITIES = new Set<BugMonitorSeverity>([
  'CRITICAL',
  'HIGH',
  'MEDIUM',
  'LOW'
]);

const VALID_STATUSES = new Set<BugMonitorStatus>([
  'PENDING',
  'INVESTIGATING',
  'RESOLVED'
]);

let bugLock: Promise<unknown> = Promise.resolve();

function withBugLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = bugLock.then(fn, fn);
  bugLock = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readBugStoreSync(): PersistedBugMonitorStore {
  ensureDir();
  if (!fs.existsSync(BUG_MONITOR_FILE)) {
    return { ...DEFAULT_BUG_STORE };
  }
  try {
    const parsed = JSON.parse(
      fs.readFileSync(BUG_MONITOR_FILE, 'utf8')
    ) as Partial<PersistedBugMonitorStore>;
    return {
      bugs: Array.isArray(parsed.bugs) ? parsed.bugs : [],
      updatedAt: parsed.updatedAt || new Date().toISOString()
    };
  } catch {
    return { ...DEFAULT_BUG_STORE };
  }
}

function writeBugStoreSync(store: PersistedBugMonitorStore): void {
  ensureDir();
  const tempPath = `${BUG_MONITOR_FILE}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tempPath, BUG_MONITOR_FILE);
}

function sanitizeBugRecord(raw: Partial<BugReportRecord>): BugReportRecord | null {
  const signature = String(raw.rootCauseSignature || '').trim().slice(0, 180);
  const title = String(raw.title || '').trim().slice(0, 240);
  if (!signature || !title) return null;

  const nowIso = new Date().toISOString();
  const category: BugMonitorCategory = VALID_CATEGORIES.has(raw.category as BugMonitorCategory)
    ? (raw.category as BugMonitorCategory)
    : 'RUNTIME';
  const severity: BugMonitorSeverity = VALID_SEVERITIES.has(raw.severity as BugMonitorSeverity)
    ? (raw.severity as BugMonitorSeverity)
    : 'MEDIUM';
  const status: BugMonitorStatus = VALID_STATUSES.has(raw.status as BugMonitorStatus)
    ? (raw.status as BugMonitorStatus)
    : 'PENDING';

  return {
    id: String(raw.id || `BUG_${Date.now()}`).slice(0, 128),
    rootCauseSignature: signature,
    title,
    details: String(raw.details || '').trim().slice(0, 2000),
    category,
    severity,
    affectedFeature: String(raw.affectedFeature || 'General').trim().slice(0, 160),
    affectedRouteId: raw.affectedRouteId ? String(raw.affectedRouteId).slice(0, 128) : undefined,
    affectedRouteLabel: raw.affectedRouteLabel
      ? String(raw.affectedRouteLabel).slice(0, 200)
      : undefined,
    detectedAt: String(raw.detectedAt || nowIso).slice(0, 64),
    lastSeenAt: String(raw.lastSeenAt || nowIso).slice(0, 64),
    updatedAt: String(raw.updatedAt || nowIso).slice(0, 64),
    status,
    resolutionNote: raw.resolutionNote ? String(raw.resolutionNote).slice(0, 800) : undefined,
    resolvedAt: raw.resolvedAt ? String(raw.resolvedAt).slice(0, 64) : undefined,
    occurrenceCount: Number.isFinite(Number(raw.occurrenceCount))
      ? Math.max(1, Math.round(Number(raw.occurrenceCount)))
      : 1,
    isLiveFailing: Boolean(raw.isLiveFailing)
  };
}

export async function getStoredBugReportsServer(): Promise<{
  bugs: BugReportRecord[];
  updatedAt: string;
}> {
  return withBugLock(async () => {
    return readBugStoreSync();
  });
}

export async function saveStoredBugReportsServer(
  rawBugs: Partial<BugReportRecord>[]
): Promise<{
  bugs: BugReportRecord[];
  updatedAt: string;
}> {
  return withBugLock(async () => {
    const sanitized = rawBugs
      .map((b) => sanitizeBugRecord(b))
      .filter((b): b is BugReportRecord => Boolean(b))
      .slice(0, 500);

    const store: PersistedBugMonitorStore = {
      bugs: sanitized,
      updatedAt: new Date().toISOString()
    };
    writeBugStoreSync(store);
    return store;
  });
}
