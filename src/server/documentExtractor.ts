import { GoogleGenAI, Type } from '@google/genai';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import WordExtractor from 'word-extractor';
import type {
  ContactDetails,
  OperatorType,
  SectionFareRecord,
  ServiceCategory,
  SmartBusExtractionResult,
  SmartDirectionDraft,
  StopTimeType
} from '../types/database.ts';

const ALLOWED_EXTENSIONS = new Set(['pdf', 'doc', 'docx', 'txt', 'jpg', 'jpeg', 'png']);

function getExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function normalizeNullableString(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed || /^(null|none|n\/a|na|unknown|not specified|not provided|-+|—+)$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

function normalizeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of val) {
    const clean = normalizeNullableString(item);
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      out.push(clean);
    }
  }
  return out;
}

function normalizeTimeType(val: unknown, fallback: StopTimeType = 'INTERMEDIATE'): StopTimeType {
  if (typeof val !== 'string') return fallback;
  const upper = val.trim().toUpperCase();
  if (upper === 'DEPARTURE' || upper === 'INTERMEDIATE' || upper === 'ARRIVAL' || upper === 'UNSPECIFIED') {
    return upper;
  }
  return fallback;
}

function normalizeCategory(val: unknown): ServiceCategory {
  if (typeof val !== 'string') return 'Normal Fare';
  const lower = val.toLowerCase();
  if (lower.includes('super')) return 'Super Luxury';
  if (lower.includes('luxury') || lower.includes('a/c') || lower.includes('ac')) {
    if (lower.includes('semi')) return 'Semi-Luxury';
    return 'Luxury A/C';
  }
  if (lower.includes('semi')) return 'Semi-Luxury';
  if (lower.includes('temp')) return 'Temporary Service';
  return 'Normal Fare';
}

function normalizeOperatorType(val: unknown, operatorName: string): OperatorType {
  const combined = `${String(val || '')} ${operatorName}`.toLowerCase();
  if (
    combined.includes('sltb') ||
    combined.includes('ctb') ||
    combined.includes('depot') ||
    combined.includes('ලංගම') ||
    combined.includes('ඩිපෝ')
  ) {
    return 'SLTB';
  }
  return 'Private';
}

function normalizeDirectionDraft(rawDir: any, indexLabel: string, fallbackEnabled: boolean): SmartDirectionDraft {
  const depLoc = normalizeNullableString(rawDir?.departureLocation);
  const destLoc = normalizeNullableString(rawDir?.destinationLocation);
  const depTime = normalizeNullableString(rawDir?.departureTime);
  const arrTime = normalizeNullableString(rawDir?.arrivalTime);

  const rawStops = Array.isArray(rawDir?.intermediateStops) ? rawDir.intermediateStops : [];
  const intermediateStops = rawStops
    .map((s: any, idx: number) => {
      const stopName = normalizeNullableString(s?.stopName);
      if (!stopName) return null;
      const stopTime = normalizeNullableString(s?.stopTime);
      let timeType = normalizeTimeType(s?.timeType, stopTime ? 'INTERMEDIATE' : 'UNSPECIFIED');
      if (timeType === 'ARRIVAL' && (!destLoc || stopName.toLowerCase() !== destLoc.toLowerCase())) {
        timeType = 'INTERMEDIATE';
      }
      return {
        id: `${indexLabel}_stop_${idx + 1}_${Date.now()}`,
        stopName,
        stopNameSi: normalizeNullableString(s?.stopNameSi),
        stopTime,
        timeType
      };
    })
    .filter(
      (s: SmartDirectionDraft['intermediateStops'][number] | null): s is SmartDirectionDraft['intermediateStops'][number] =>
        s !== null
    );

  const hasContent = Boolean(depLoc || destLoc || depTime || arrTime || intermediateStops.length > 0);
  const enabled = fallbackEnabled ? true : Boolean(rawDir?.enabled && hasContent);

  return {
    enabled,
    directionLabel:
      normalizeNullableString(rawDir?.directionLabel) ||
      (depLoc && destLoc
        ? `${depLoc} ➔ ${destLoc}`
        : indexLabel === 'dir1'
        ? 'Direction 1 (Outbound)'
        : 'Direction 2 (Return)'),
    departureLocation: depLoc,
    departureLocationSi: normalizeNullableString(rawDir?.departureLocationSi),
    departureTime: depTime,
    intermediateStops,
    destinationLocation: destLoc,
    destinationLocationSi: normalizeNullableString(rawDir?.destinationLocationSi),
    arrivalTime: arrTime,
    operatingDays: normalizeNullableString(rawDir?.operatingDays)
  };
}

function normalizeContactDetails(rawContacts: any): ContactDetails | undefined {
  if (!rawContacts || typeof rawContacts !== 'object') return undefined;
  const driver = normalizeStringArray(rawContacts.driver);
  const conductor = normalizeStringArray(rawContacts.conductor);
  const owner = normalizeStringArray(rawContacts.owner);
  const depot = normalizeStringArray(rawContacts.depot);
  const other = normalizeStringArray(rawContacts.other);

  if (!driver.length && !conductor.length && !owner.length && !depot.length && !other.length) {
    return undefined;
  }

  return {
    ...(driver.length ? { driver } : {}),
    ...(conductor.length ? { conductor } : {}),
    ...(owner.length ? { owner } : {}),
    ...(depot.length ? { depot } : {}),
    ...(other.length ? { other } : {})
  };
}

function buildFlatContactNumbers(rawString: string, details?: ContactDetails): string {
  const flat: string[] = [];
  const seen = new Set<string>();
  const pushNum = (num: string) => {
    const cleaned = num.trim();
    const key = cleaned.replace(/[\s\-()]/g, '');
    if (cleaned && key && !seen.has(key)) {
      seen.add(key);
      flat.push(cleaned);
    }
  };

  if (rawString) {
    rawString.split(/[\/,;|\n]+/).forEach(pushNum);
  }
  if (details) {
    [
      ...(details.driver || []),
      ...(details.conductor || []),
      ...(details.owner || []),
      ...(details.depot || []),
      ...(details.other || [])
    ].forEach(pushNum);
  }

  return flat.join(' / ');
}

function sanitizeExtractionPayload(raw: any, fallbackExtractedText: string): SmartBusExtractionResult {
  const depotOrOperatorName = normalizeNullableString(raw?.depotOrOperatorName);
  const busName = normalizeNullableString(raw?.busName) || depotOrOperatorName;
  const operatorType = normalizeOperatorType(raw?.operatorType, `${depotOrOperatorName} ${busName}`);
  const category = normalizeCategory(raw?.category || raw?.serviceTypeEn);

  const parseNumeric = (v: unknown): number | null => {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return v;
    if (typeof v === 'string') {
      const num = parseFloat(v.replace(/[^\d.]/g, ''));
      return Number.isFinite(num) && num >= 0 ? num : null;
    }
    return null;
  };

  const sectionFares = Array.isArray(raw?.sectionFares)
    ? raw.sectionFares
        .map((sf: any): SectionFareRecord | null => {
          const fromStop = normalizeNullableString(sf?.fromStop);
          const toStop = normalizeNullableString(sf?.toStop);
          const fareLkr = parseNumeric(sf?.fareLkr);
          if (!fromStop || !toStop || fareLkr === null) return null;
          return {
            fromStop,
            toStop,
            fareLkr,
            fareCategory: normalizeNullableString(sf?.fareCategory) || undefined
          };
        })
        .filter((x: SectionFareRecord | null): x is SectionFareRecord => x !== null)
    : [];

  const direction1 = normalizeDirectionDraft(raw?.direction1, 'dir1', true);
  const direction2 = normalizeDirectionDraft(raw?.direction2, 'dir2', false);

  const contactDetails = normalizeContactDetails(raw?.contactDetails);
  const contactNumbers = buildFlatContactNumbers(
    normalizeNullableString(raw?.contactNumbers),
    contactDetails
  );
  const roadsUsed = normalizeStringArray(raw?.roadsUsed);

  const reviewFlags: string[] = Array.isArray(raw?.reviewFlags)
    ? raw.reviewFlags.map((f: unknown) => String(f || '').trim()).filter(Boolean)
    : [];

  if (!direction1.departureTime) {
    reviewFlags.push('Direction 1 starting departure time was not clearly specified — please verify manually.');
  }
  if (!direction1.arrivalTime) {
    reviewFlags.push('Direction 1 destination arrival time was not explicitly marked as arrival — left blank per accuracy rules.');
  }

  return {
    busName,
    depotOrOperatorName: depotOrOperatorName || busName,
    operatorType,
    routeNumber: normalizeNullableString(raw?.routeNumber),
    serviceTypeEn: normalizeNullableString(raw?.serviceTypeEn) || category,
    serviceTypeSi: normalizeNullableString(raw?.serviceTypeSi),
    category,
    fareLkr: parseNumeric(raw?.fareLkr),
    maxApprovedFareLkr: parseNumeric(raw?.maxApprovedFareLkr),
    sectionFares,
    distanceKm: parseNumeric(raw?.distanceKm),
    travelTimeText: normalizeNullableString(raw?.travelTimeText),
    contactNumbers,
    contactDetails,
    roadsUsed,
    operatingPattern: normalizeNullableString(raw?.operatingPattern),
    additionalInfo: normalizeNullableString(raw?.additionalInfo),
    direction1,
    direction2,
    extractedText: normalizeNullableString(raw?.ocrTranscript) || fallbackExtractedText,
    reviewFlags: Array.from(new Set(reviewFlags))
  };
}

const EXTRACTION_SYSTEM_INSTRUCTION = `You are a strict Sri Lankan Bus Schedule & Fare Document Extraction Engine for LankaBus Go.

CRITICAL DATA INTEGRITY RULES:
1. ZERO FABRICATION: Extract ONLY facts explicitly written in the document/image/text. NEVER invent route numbers, telephone numbers, fares, maximum approved fares, distances, intermediate stops, roads/highways, departure times, or arrival times. If any field is missing or unreadable, return null (for numbers) or "" / [] (for strings/arrays).
2. MULTI-RECORD SUPPORT: If the document or pasted text contains MULTIPLE distinct bus routes or records (e.g. [RECORD: LBG-001], [RECORD: LBG-002], etc.), extract EVERY distinct route as a separate item in "records". If it describes one route (possibly with outbound + return directions), return 1 item in "records".
3. STRICT TIME FILTERING SYSTEM:
   - Distinguish STARTING DEPARTURE TIME (timeType: "DEPARTURE") vs INTERMEDIATE STOP TIME (timeType: "INTERMEDIATE") vs DESTINATION ARRIVAL TIME (timeType: "ARRIVAL").
   - ONLY populate direction.arrivalTime when the document clearly indicates that the bus arrives at that destination (e.g. "Arrival:", "Arr:", "(Arr)", "Reaches", "Ends at", "පැමිණීම", or an explicit Arrival column/row at the final destination).
   - Do NOT classify intermediate passing times or ordinary stop times as arrival times.
   - Intermediate stop rows belong inside intermediateStops with timeType "INTERMEDIATE" (or "UNSPECIFIED" if no time exists).
   - If a stop has no time listed, leave stopTime as "".
4. STRICT TWO-DIRECTION SEPARATION:
   - Direction 1 (Outbound) and Direction 2 (Return / Reverse) MUST NEVER share or mix schedules.
   - Set direction2.enabled = true ONLY if the document explicitly contains return/opposite-direction route or schedule details. Do NOT guess or mirror Direction 1 times into Direction 2.
5. ROADS & CONTACTS EXTRACTION:
   - Extract explicitly mentioned roads/highways/expressways into roadsUsed (e.g., "A1", "E01 Southern Expressway", "Kandy Road", "AB10").
   - Classify phone numbers into contactDetails.driver, contactDetails.conductor, contactDetails.owner, contactDetails.depot, or contactDetails.other based on labels in the source text, and summarize all unique phone numbers in contactNumbers.
6. MULTILINGUAL SUPPORT: Support both Sinhala and English Sri Lankan place names accurately. Preserve exact stop order from the document.
7. UNCLEAR DATA FLAGS: Add clear warnings to reviewFlags when information is blurry, ambiguous, or incomplete.`;

const DIRECTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    enabled: { type: Type.BOOLEAN },
    directionLabel: { type: Type.STRING },
    departureLocation: { type: Type.STRING },
    departureLocationSi: { type: Type.STRING },
    departureTime: { type: Type.STRING },
    intermediateStops: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stopName: { type: Type.STRING },
          stopNameSi: { type: Type.STRING },
          stopTime: { type: Type.STRING },
          timeType: {
            type: Type.STRING,
            description: 'DEPARTURE, INTERMEDIATE, ARRIVAL, or UNSPECIFIED'
          }
        }
      }
    },
    destinationLocation: { type: Type.STRING },
    destinationLocationSi: { type: Type.STRING },
    arrivalTime: {
      type: Type.STRING,
      description: 'ONLY populate if clearly marked as destination arrival time in source.'
    },
    operatingDays: { type: Type.STRING }
  }
};

const ROUTE_RECORD_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    busName: { type: Type.STRING },
    depotOrOperatorName: { type: Type.STRING },
    operatorType: { type: Type.STRING, description: 'SLTB or Private' },
    routeNumber: { type: Type.STRING },
    serviceTypeEn: { type: Type.STRING },
    serviceTypeSi: { type: Type.STRING },
    category: {
      type: Type.STRING,
      description: 'Normal Fare, Semi-Luxury, Luxury A/C, Super Luxury, or Temporary Service'
    },
    fareLkr: { type: Type.NUMBER, nullable: true },
    maxApprovedFareLkr: { type: Type.NUMBER, nullable: true },
    sectionFares: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          fromStop: { type: Type.STRING },
          toStop: { type: Type.STRING },
          fareLkr: { type: Type.NUMBER },
          fareCategory: { type: Type.STRING }
        }
      }
    },
    distanceKm: { type: Type.NUMBER, nullable: true },
    travelTimeText: { type: Type.STRING },
    contactNumbers: { type: Type.STRING },
    contactDetails: {
      type: Type.OBJECT,
      properties: {
        driver: { type: Type.ARRAY, items: { type: Type.STRING } },
        conductor: { type: Type.ARRAY, items: { type: Type.STRING } },
        owner: { type: Type.ARRAY, items: { type: Type.STRING } },
        depot: { type: Type.ARRAY, items: { type: Type.STRING } },
        other: { type: Type.ARRAY, items: { type: Type.STRING } }
      }
    },
    roadsUsed: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    },
    operatingPattern: { type: Type.STRING },
    additionalInfo: { type: Type.STRING },
    direction1: DIRECTION_SCHEMA,
    direction2: DIRECTION_SCHEMA,
    ocrTranscript: { type: Type.STRING },
    reviewFlags: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    }
  }
};

const MULTI_EXTRACTION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    records: {
      type: Type.ARRAY,
      items: ROUTE_RECORD_SCHEMA
    },
    ocrTranscript: { type: Type.STRING }
  }
};

export async function extractBusDocumentsWithAI(params: {
  fileName?: string;
  mimeType?: string;
  base64Data?: string;
  rawText?: string;
  sourceName?: string;
}): Promise<{ records: SmartBusExtractionResult[]; rawTranscript: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }

  let extractedRawText = '';
  const parts: any[] = [];

  if (params.rawText && params.rawText.trim()) {
    extractedRawText = params.rawText.trim();
    const label = params.sourceName || params.fileName || 'Pasted Bus Schedule Text';
    parts.push({
      text: `Extract all Sri Lankan bus route records (one object per distinct bus route/service) with strict time filtering, intermediate stops, roads/highways, fares, and categorized contact numbers from this text (${label}):\n\n${extractedRawText}`
    });
  } else {
    const fileName = String(params.fileName || '');
    const mimeType = String(params.mimeType || 'application/octet-stream');
    const base64Data = String(params.base64Data || '');
    const ext = getExtension(fileName);

    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new Error(
        `Unsupported file format ".${ext}". Supported formats: PDF, DOC, DOCX, TXT, JPG, JPEG, PNG.`
      );
    }

    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length === 0) {
      throw new Error('Uploaded file is empty.');
    }

    if (ext === 'txt') {
      extractedRawText = buffer.toString('utf8');
      parts.push({
        text: `Extract all structured Sri Lankan bus route records, time-filtered schedules, roads used, fares, and contact details from this TXT document (${fileName}):\n\n${extractedRawText}`
      });
    } else if (ext === 'docx') {
      const res = await mammoth.extractRawText({ buffer });
      extractedRawText = (res.value || '').trim();
      if (!extractedRawText) {
        throw new Error('Could not extract readable text from the DOCX file.');
      }
      parts.push({
        text: `Extract all structured Sri Lankan bus route records, time-filtered schedules, roads used, fares, and contact details from this DOCX document (${fileName}):\n\n${extractedRawText}`
      });
    } else if (ext === 'doc') {
      const extractor = new WordExtractor();
      const doc = await extractor.extract(buffer);
      extractedRawText = (doc.getBody() || '').trim();
      if (!extractedRawText) {
        throw new Error('Could not extract readable text from the legacy DOC file.');
      }
      parts.push({
        text: `Extract all structured Sri Lankan bus route records, time-filtered schedules, roads used, fares, and contact details from this DOC document (${fileName}):\n\n${extractedRawText}`
      });
    } else if (ext === 'pdf') {
      try {
        const parser = new PDFParse({ data: buffer });
        const pdfRes = await parser.getText();
        extractedRawText = (pdfRes.text || '').trim();
        await parser.destroy();
      } catch {
        extractedRawText = '';
      }
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: base64Data
        }
      });
      parts.push({
        text: extractedRawText
          ? `Extract ALL Sri Lankan bus route records, time-filtered schedules, roads used, fares, and categorized contact numbers from this PDF (${fileName}). Raw text layer excerpt:\n${extractedRawText.slice(0, 18000)}`
          : `Perform OCR and extract ALL Sri Lankan bus route records, time-filtered schedules, roads used, fares, and categorized contact numbers from this PDF (${fileName}). Include full OCR transcript in ocrTranscript.`
      });
    } else {
      const safeMime =
        mimeType && mimeType.startsWith('image/')
          ? mimeType
          : ext === 'png'
          ? 'image/png'
          : 'image/jpeg';
      parts.push({
        inlineData: {
          mimeType: safeMime,
          data: base64Data
        }
      });
      parts.push({
        text: `Perform full OCR on this Sri Lankan bus timetable/notice image (${fileName}) and extract all structured bus route records, time-filtered schedules, roads used, fares, and contact details. Put the full visible OCR text in ocrTranscript.`
      });
    }
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction: EXTRACTION_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: MULTI_EXTRACTION_RESPONSE_SCHEMA
    }
  });

  const jsonText = (response.text ?? '{}').trim();
  let parsed: any;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('AI returned an invalid structured response while reading the document.');
  }

  const transcript = normalizeNullableString(parsed?.ocrTranscript) || extractedRawText;
  const rawRecords = Array.isArray(parsed?.records)
    ? parsed.records
    : parsed && typeof parsed === 'object'
    ? [parsed]
    : [];

  if (rawRecords.length === 0) {
    throw new Error('No bus route records could be identified in the provided source.');
  }

  const records = rawRecords.map((rec: any) => sanitizeExtractionPayload(rec, transcript));
  return { records, rawTranscript: transcript };
}

export async function extractBusDocumentWithAI(params: {
  fileName: string;
  mimeType: string;
  base64Data: string;
}): Promise<SmartBusExtractionResult> {
  const { records } = await extractBusDocumentsWithAI(params);
  return records[0];
}
