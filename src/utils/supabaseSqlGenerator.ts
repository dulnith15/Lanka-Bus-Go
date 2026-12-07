import { AppDatabaseState } from '../types/database';
import { buildPdfRelationalSnapshot } from './pdfAuditEngine';

export function generateSupabaseSql(db: AppDatabaseState): string {
  const lines: string[] = [];
  const tables = buildPdfRelationalSnapshot(db);

  lines.push(`-- ====================================================================
-- LankaBus Go — Strict PDF/TXT-Only PostgreSQL / Supabase Database Schema
-- Generated at: ${new Date().toISOString()}
-- Tables: BUS_OPERATORS, BUS_ROUTES, BUS_STOPS, ROUTE_STOPS,
--         BUS_TIMETABLES, ROUTE_DIRECTIONS, DIRECTION_STOPS,
--         DATA_SOURCES, LOCATIONS, LOCATION_ROUTE_MAPPING
-- ====================================================================\n`);

  lines.push(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";\n`);

  lines.push(`-- 1. BUS_OPERATORS`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.bus_operators (`);
  lines.push(`    id VARCHAR(64) PRIMARY KEY,`);
  lines.push(`    name VARCHAR(255) NOT NULL,`);
  lines.push(`    operator_type VARCHAR(32) NOT NULL CHECK (operator_type IN ('SLTB', 'Private')),`);
  lines.push(`    contact_numbers TEXT[] DEFAULT '{}',`);
  lines.push(`    depot_or_office VARCHAR(255),`);
  lines.push(`    data_source VARCHAR(255) NOT NULL,`);
  lines.push(`    verification_status VARCHAR(32) DEFAULT 'VERIFIED',`);
  lines.push(`    accuracy_status VARCHAR(32) DEFAULT 'ACCURATE',`);
  lines.push(`    last_updated_at TIMESTAMPTZ DEFAULT NOW()`);
  lines.push(`);\n`);

  lines.push(`-- 2. BUS_ROUTES`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.bus_routes (`);
  lines.push(`    id VARCHAR(64) PRIMARY KEY,`);
  lines.push(`    record_number VARCHAR(16) NOT NULL UNIQUE,`);
  lines.push(`    route_number VARCHAR(64) NOT NULL,`);
  lines.push(`    operator_id VARCHAR(64) REFERENCES public.bus_operators(id) ON DELETE SET NULL,`);
  lines.push(`    origin_si VARCHAR(128) NOT NULL,`);
  lines.push(`    origin_en VARCHAR(128) NOT NULL,`);
  lines.push(`    destination_si VARCHAR(128) NOT NULL,`);
  lines.push(`    destination_en VARCHAR(128) NOT NULL,`);
  lines.push(`    category VARCHAR(64) NOT NULL,`);
  lines.push(`    distance_km NUMERIC(8, 2),`);
  lines.push(`    travel_time_text VARCHAR(128),`);
  lines.push(`    fare_lkr NUMERIC(8, 2),`);
  lines.push(`    data_source VARCHAR(255) NOT NULL,`);
  lines.push(`    verification_status VARCHAR(32) DEFAULT 'VERIFIED',`);
  lines.push(`    accuracy_status VARCHAR(32) DEFAULT 'ACCURATE',`);
  lines.push(`    last_updated_at TIMESTAMPTZ DEFAULT NOW()`);
  lines.push(`);\n`);

  lines.push(`-- 3. BUS_STOPS (Master Geotagged Stop Dictionary)`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.bus_stops (`);
  lines.push(`    id VARCHAR(64) PRIMARY KEY,`);
  lines.push(`    town_si VARCHAR(128) NOT NULL,`);
  lines.push(`    town_en VARCHAR(128) NOT NULL,`);
  lines.push(`    latitude NUMERIC(10, 6) NOT NULL,`);
  lines.push(`    longitude NUMERIC(10, 6) NOT NULL,`);
  lines.push(`    data_source VARCHAR(255) NOT NULL,`);
  lines.push(`    verification_status VARCHAR(32) DEFAULT 'VERIFIED',`);
  lines.push(`    accuracy_status VARCHAR(32) DEFAULT 'ACCURATE',`);
  lines.push(`    last_updated_at TIMESTAMPTZ DEFAULT NOW()`);
  lines.push(`);\n`);

  lines.push(`-- 4. ROUTE_STOPS (Ordered Route Sequences)`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.route_stops (`);
  lines.push(`    id VARCHAR(64) PRIMARY KEY,`);
  lines.push(`    route_id VARCHAR(64) NOT NULL REFERENCES public.bus_routes(id) ON DELETE CASCADE,`);
  lines.push(`    stop_order INTEGER NOT NULL,`);
  lines.push(`    town_si VARCHAR(128) NOT NULL,`);
  lines.push(`    town_en VARCHAR(128) NOT NULL,`);
  lines.push(`    distance_km_from_start NUMERIC(8, 2) DEFAULT 0,`);
  lines.push(`    data_source VARCHAR(255) NOT NULL,`);
  lines.push(`    verification_status VARCHAR(32) DEFAULT 'VERIFIED',`);
  lines.push(`    accuracy_status VARCHAR(32) DEFAULT 'ACCURATE',`);
  lines.push(`    last_updated_at TIMESTAMPTZ DEFAULT NOW(),`);
  lines.push(`    CONSTRAINT uq_route_stop_order UNIQUE (route_id, stop_order)`);
  lines.push(`);\n`);

  lines.push(`-- 5. BUS_TIMETABLES (Strict PDF/TXT Verbatim Timetables)`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.bus_timetables (`);
  lines.push(`    id VARCHAR(64) PRIMARY KEY,`);
  lines.push(`    route_id VARCHAR(64) NOT NULL REFERENCES public.bus_routes(id) ON DELETE CASCADE,`);
  lines.push(`    route_number VARCHAR(64) NOT NULL,`);
  lines.push(`    direction VARCHAR(255) NOT NULL,`);
  lines.push(`    first_departure VARCHAR(32),`);
  lines.push(`    last_departure VARCHAR(32),`);
  lines.push(`    departure_times JSONB DEFAULT '[]'::jsonb,`);
  lines.push(`    operating_days VARCHAR(64) DEFAULT 'Daily',`);
  lines.push(`    has_verified_times BOOLEAN DEFAULT FALSE,`);
  lines.push(`    data_source VARCHAR(255) NOT NULL,`);
  lines.push(`    verification_status VARCHAR(32) DEFAULT 'VERIFIED',`);
  lines.push(`    accuracy_status VARCHAR(32) DEFAULT 'ACCURATE',`);
  lines.push(`    last_updated_at TIMESTAMPTZ DEFAULT NOW()`);
  lines.push(`);\n`);

  lines.push(`-- 6. DATA_SOURCES (Uploaded PDF & TXT Archive Files)`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.data_sources (`);
  lines.push(`    id VARCHAR(64) PRIMARY KEY,`);
  lines.push(`    file_name VARCHAR(255) NOT NULL,`);
  lines.push(`    label VARCHAR(255) NOT NULL,`);
  lines.push(`    record_range VARCHAR(32) NOT NULL,`);
  lines.push(`    format VARCHAR(16) NOT NULL,`);
  lines.push(`    record_count INTEGER DEFAULT 0,`);
  lines.push(`    directions_count INTEGER DEFAULT 0,`);
  lines.push(`    status VARCHAR(32) NOT NULL,`);
  lines.push(`    imported_at TIMESTAMPTZ DEFAULT NOW()`);
  lines.push(`);\n`);

  lines.push(`-- INDEXES`);
  lines.push(`CREATE INDEX IF NOT EXISTS idx_bus_routes_num ON public.bus_routes(route_number);`);
  lines.push(`CREATE INDEX IF NOT EXISTS idx_route_stops_town ON public.route_stops(town_en, town_si);\n`);

  lines.push(`-- SEED BUS_OPERATORS (${tables.BUS_OPERATORS.length} records)`);
  for (const op of tables.BUS_OPERATORS) {
    const contactsSql = `ARRAY[${op.contactNumbers.map((c) => `'${c.replace(/'/g, "''")}'`).join(', ')}]`;
    lines.push(
      `INSERT INTO public.bus_operators (id, name, operator_type, contact_numbers, depot_or_office, data_source, verification_status, accuracy_status, last_updated_at) ` +
        `VALUES ('${op.id}', '${op.name.replace(/'/g, "''")}', '${op.operatorType}', ${contactsSql}, '${(op.depotOrOffice || '').replace(/'/g, "''")}', '${op.dataSource.replace(/'/g, "''")}', '${op.verificationStatus}', '${op.accuracyStatus}', '${op.lastUpdatedAt}') ON CONFLICT (id) DO NOTHING;`
    );
  }
  lines.push('');

  lines.push(`-- SEED BUS_ROUTES (${tables.BUS_ROUTES.length} records)`);
  for (const r of tables.BUS_ROUTES) {
    lines.push(
      `INSERT INTO public.bus_routes (id, record_number, route_number, origin_si, origin_en, destination_si, destination_en, category, distance_km, travel_time_text, fare_lkr, data_source, verification_status, accuracy_status, last_updated_at) ` +
        `VALUES ('${r.id}', '${r.recordNumber}', '${r.routeNumber}', '${r.originSi.replace(/'/g, "''")}', '${r.originEn.replace(/'/g, "''")}', '${r.destinationSi.replace(/'/g, "''")}', '${r.destinationEn.replace(/'/g, "''")}', '${r.category}', ${r.distanceKm ?? 'NULL'}, '${r.travelTimeText.replace(/'/g, "''")}', ${r.fareLkr ?? 'NULL'}, '${r.dataSource.replace(/'/g, "''")}', '${r.verificationStatus}', '${r.accuracyStatus}', '${r.lastUpdatedAt}') ON CONFLICT (record_number) DO UPDATE SET fare_lkr = EXCLUDED.fare_lkr, verification_status = EXCLUDED.verification_status;`
    );
  }
  lines.push('');

  lines.push(`-- SEED DATA_SOURCES (${tables.DATA_SOURCES.length} records)`);
  for (const s of tables.DATA_SOURCES) {
    lines.push(
      `INSERT INTO public.data_sources (id, file_name, label, record_range, format, record_count, directions_count, status, imported_at) ` +
        `VALUES ('${s.id}', '${s.fileName.replace(/'/g, "''")}', '${s.label.replace(/'/g, "''")}', '${s.recordRange}', '${s.format}', ${s.recordCount}, ${s.directionsCount}, '${s.status}', '${s.importedAt}') ON CONFLICT (id) DO UPDATE SET record_count = EXCLUDED.record_count, directions_count = EXCLUDED.directions_count;`
    );
  }
  lines.push('');

  lines.push(`-- 7. ROUTE_DIRECTIONS (Independent Bidirectional Searchable Records)`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.route_directions (`);
  lines.push(`    direction_id VARCHAR(96) PRIMARY KEY,`);
  lines.push(`    route_id VARCHAR(64) NOT NULL REFERENCES public.bus_routes(id) ON DELETE CASCADE,`);
  lines.push(`    route_number VARCHAR(64) NOT NULL,`);
  lines.push(`    route_name VARCHAR(255) NOT NULL,`);
  lines.push(`    direction_type VARCHAR(16) NOT NULL CHECK (direction_type IN ('FORWARD', 'REVERSE')),`);
  lines.push(`    direction_name VARCHAR(255) NOT NULL,`);
  lines.push(`    origin VARCHAR(160) NOT NULL,`);
  lines.push(`    destination VARCHAR(160) NOT NULL,`);
  lines.push(`    service_type VARCHAR(128) NOT NULL,`);
  lines.push(`    operating_days VARCHAR(64) NOT NULL DEFAULT 'Daily'`);
  lines.push(`);\n`);

  lines.push(`-- 8. DIRECTION_STOPS (Ordered Stops & Per-Direction Timetables)`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.direction_stops (`);
  lines.push(`    id VARCHAR(128) PRIMARY KEY,`);
  lines.push(`    direction_id VARCHAR(96) NOT NULL REFERENCES public.route_directions(direction_id) ON DELETE CASCADE,`);
  lines.push(`    route_id VARCHAR(64) NOT NULL REFERENCES public.bus_routes(id) ON DELETE CASCADE,`);
  lines.push(`    stop_sequence INTEGER NOT NULL,`);
  lines.push(`    stop_name VARCHAR(160) NOT NULL,`);
  lines.push(`    arrival_time VARCHAR(64),`);
  lines.push(`    departure_time VARCHAR(64),`);
  lines.push(`    CONSTRAINT uq_dir_stop_seq UNIQUE (direction_id, stop_sequence)`);
  lines.push(`);\n`);

  for (const r of db.routes) {
    for (const dir of r.directionRecords || []) {
      lines.push(
        `INSERT INTO public.route_directions (direction_id, route_id, route_number, route_name, direction_type, direction_name, origin, destination, service_type, operating_days) ` +
          `VALUES ('${dir.direction_id}', '${dir.route_id}', '${dir.route_number.replace(/'/g, "''")}', '${dir.route_name.replace(/'/g, "''")}', '${dir.direction_type}', '${dir.direction_name.replace(/'/g, "''")}', '${dir.origin.replace(/'/g, "''")}', '${dir.destination.replace(/'/g, "''")}', '${dir.service_type.replace(/'/g, "''")}', '${dir.operating_days.replace(/'/g, "''")}') ON CONFLICT (direction_id) DO NOTHING;`
      );
      for (const st of dir.stops) {
        const stopId = `${dir.direction_id}_${st.stop_sequence}`;
        const arrSql = st.arrival_time ? `'${st.arrival_time.replace(/'/g, "''")}'` : 'NULL';
        const depSql = st.departure_time ? `'${st.departure_time.replace(/'/g, "''")}'` : 'NULL';
        lines.push(
          `INSERT INTO public.direction_stops (id, direction_id, route_id, stop_sequence, stop_name, arrival_time, departure_time) ` +
            `VALUES ('${stopId}', '${dir.direction_id}', '${dir.route_id}', ${st.stop_sequence}, '${st.stop_name.replace(/'/g, "''")}', ${arrSql}, ${depSql}) ON CONFLICT (id) DO NOTHING;`
        );
      }
    }
  }
  lines.push('');

  lines.push(`-- 9. LOCATIONS (Villages, Towns, Cities, Junctions, Confirmed Hubs)`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.locations (`);
  lines.push(`    location_id VARCHAR(96) PRIMARY KEY,`);
  lines.push(`    location_name VARCHAR(255) NOT NULL,`);
  lines.push(`    name_si VARCHAR(160) NOT NULL,`);
  lines.push(`    name_en VARCHAR(160) NOT NULL,`);
  lines.push(`    latitude NUMERIC(10, 6) NOT NULL,`);
  lines.push(`    longitude NUMERIC(10, 6) NOT NULL,`);
  lines.push(`    alternative_names TEXT[] DEFAULT '{}',`);
  lines.push(`    location_type VARCHAR(32) NOT NULL,`);
  lines.push(`    district VARCHAR(64)`);
  lines.push(`);\n`);

  lines.push(`-- 10. LOCATION_ROUTE_MAPPING`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.location_route_mapping (`);
  lines.push(`    mapping_id VARCHAR(128) PRIMARY KEY,`);
  lines.push(`    location_id VARCHAR(96) NOT NULL REFERENCES public.locations(location_id) ON DELETE CASCADE,`);
  lines.push(`    route_id VARCHAR(64) NOT NULL REFERENCES public.bus_routes(id) ON DELETE CASCADE,`);
  lines.push(`    direction_id VARCHAR(96) NOT NULL REFERENCES public.route_directions(direction_id) ON DELETE CASCADE,`);
  lines.push(`    direction_bucket VARCHAR(32) NOT NULL CHECK (direction_bucket IN ('TOWARDS_COLOMBO', 'OPPOSITE_DIRECTION')),`);
  lines.push(`    confirmed_stop_en VARCHAR(160) NOT NULL,`);
  lines.push(`    distance_km NUMERIC(6, 2) NOT NULL,`);
  lines.push(`    departure_time VARCHAR(64)`);
  lines.push(`);\n`);

  lines.push(`-- SEED LOCATIONS (${tables.LOCATIONS.length} records)`);
  for (const loc of tables.LOCATIONS) {
    const altsSql = `ARRAY[${loc.alternative_names.map((a) => `'${a.replace(/'/g, "''")}'`).join(', ')}]`;
    lines.push(
      `INSERT INTO public.locations (location_id, location_name, name_si, name_en, latitude, longitude, alternative_names, location_type, district) ` +
        `VALUES ('${loc.location_id}', '${loc.location_name.replace(/'/g, "''")}', '${loc.nameSi.replace(/'/g, "''")}', '${loc.nameEn.replace(/'/g, "''")}', ${loc.latitude}, ${loc.longitude}, ${altsSql}, '${loc.location_type}', '${(loc.district || '').replace(/'/g, "''")}') ON CONFLICT (location_id) DO NOTHING;`
    );
  }
  lines.push('');

  lines.push(`-- SEED LOCATION_ROUTE_MAPPING (${tables.LOCATION_ROUTE_MAPPING.length} mappings)`);
  for (const mp of tables.LOCATION_ROUTE_MAPPING.slice(0, 500)) {
    const depSql = mp.departure_time ? `'${mp.departure_time.replace(/'/g, "''")}'` : 'NULL';
    lines.push(
      `INSERT INTO public.location_route_mapping (mapping_id, location_id, route_id, direction_id, direction_bucket, confirmed_stop_en, distance_km, departure_time) ` +
        `VALUES ('${mp.mapping_id}', '${mp.location_id}', '${mp.route_id}', '${mp.direction_id}', '${mp.direction_bucket}', '${mp.confirmed_stop_en.replace(/'/g, "''")}', ${mp.distance_km}, ${depSql}) ON CONFLICT (mapping_id) DO NOTHING;`
    );
  }

  return lines.join('\n');
}
