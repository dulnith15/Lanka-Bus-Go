import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileCode2,
  Filter,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wand2
} from 'lucide-react';
import { AppDatabaseState } from '../types/database';
import { getAdminAuthHeaders } from '../utils/adminAuth';

interface FilterFormatterStats {
  recordsDetected: number;
  duplicatesRemoved: number;
  irrelevantRemoved: number;
  vehiclePlatesRemoved: number;
  startingLbgId: string;
  endingLbgId: string;
}

interface AiDatabaseFilterFormatterProps {
  databaseState: AppDatabaseState;
  nextLbgId: string;
  language: 'si' | 'en';
  onSendToSmartImport?: (formattedText: string) => void;
}

export function AiDatabaseFilterFormatter({
  databaseState,
  nextLbgId,
  language,
  onSendToSmartImport
}: AiDatabaseFilterFormatterProps) {
  const [rawText, setRawText] = useState('');
  const [startingLbgId, setStartingLbgId] = useState(nextLbgId);
  const [crossCheckExistingDb, setCrossCheckExistingDb] = useState(true);
  const [activePreviewTab, setActivePreviewTab] = useState<'formatted' | 'filtered'>('formatted');
  const [filteredOutput, setFilteredOutput] = useState('');
  const [formattedOutput, setFormattedOutput] = useState('');
  const [stats, setStats] = useState<FilterFormatterStats | null>(null);
  const [filterSummary, setFilterSummary] = useState<string>('');
  const [activeAction, setActiveAction] = useState<'filter' | 'format' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const inputMetrics = useMemo(() => {
    const trimmed = rawText.trim();
    if (!trimmed) return { chars: 0, lines: 0 };
    return {
      chars: rawText.length,
      lines: rawText.split(/\r?\n/).length
    };
  }, [rawText]);

  const activeOutputText =
    activePreviewTab === 'filtered'
      ? filteredOutput || formattedOutput
      : formattedOutput || filteredOutput;

  const existingRoutesSummary = useMemo(() => {
    if (!crossCheckExistingDb) return [];
    return databaseState.routes.map((r) => ({
      lbgId: r.lbgId,
      recordNumber: r.recordNumber,
      routeNumber: r.routeNumber,
      originSi: r.originSi,
      originEn: r.originEn,
      destinationSi: r.destinationSi,
      destinationEn: r.destinationEn,
      operatorName: r.busName || r.operatorName
    }));
  }, [crossCheckExistingDb, databaseState.routes]);

  const runProcessor = async (mode: 'filter' | 'format') => {
    const sourceToProcess =
      mode === 'format' && activePreviewTab === 'filtered' && filteredOutput.trim()
        ? filteredOutput
        : rawText;

    if (!sourceToProcess.trim()) {
      setErrorMsg(
        language === 'si'
          ? 'කරුණාකර පළමුව බස් සේවා දත්ත ඇතුළත් (Paste) කරන්න.'
          : 'Please paste raw bus service text into the input area first.'
      );
      return;
    }

    setErrorMsg(null);
    setCopied(false);
    setActiveAction(mode);

    try {
      const res = await fetch('/api/admin/database-formatter', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...getAdminAuthHeaders()
        },
        body: JSON.stringify({
          rawText: sourceToProcess,
          mode,
          nextLbgId: startingLbgId.trim() || nextLbgId,
          existingRoutesSummary
        })
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(
          data?.error ||
            `Request failed with status ${res.status}. Please verify your session and try again.`
        );
      }

      setFilteredOutput(String(data.filteredText || ''));
      setFormattedOutput(String(data.formattedText || ''));
      setStats(data.stats || null);
      setFilterSummary(String(data.filterSummary || ''));
      setActivePreviewTab(mode === 'filter' ? 'filtered' : 'formatted');
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (language === 'si'
            ? 'AI පෙරහන් කිරීමේදී දෝෂයක් ඇතිවිය.'
            : 'Failed to process text with AI Database Filter & Formatter.')
      );
    } finally {
      setActiveAction(null);
    }
  };

  const handleCopyAll = async () => {
    if (!activeOutputText.trim()) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(activeOutputText);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      try {
        const tempEl = document.createElement('textarea');
        tempEl.value = activeOutputText;
        tempEl.setAttribute('readonly', '');
        tempEl.style.position = 'fixed';
        tempEl.style.opacity = '0';
        document.body.appendChild(tempEl);
        tempEl.select();
        document.execCommand('copy');
        document.body.removeChild(tempEl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      } catch {
        setErrorMsg(
          language === 'si'
            ? 'පිටපත් කිරීම අසාර්ථක විය — පෙළ තෝරා අතින් copy කරන්න.'
            : 'Could not access clipboard automatically — please select and copy the preview text manually.'
        );
      }
    }
  };

  const handleReset = () => {
    setRawText('');
    setFilteredOutput('');
    setFormattedOutput('');
    setStats(null);
    setFilterSummary('');
    setErrorMsg(null);
    setCopied(false);
    setStartingLbgId(nextLbgId);
    setActivePreviewTab('formatted');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-600/10 dark:bg-[#00E676]/12 border border-emerald-500/30 dark:border-[#00E676]/30 text-emerald-700 dark:text-[#00E676] text-[11px] font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Database Filter & Formatter</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-[#F2F7F4]">
              {language === 'si'
                ? 'AI දත්ත පෙරහන සහ ආකෘතිකරණ පද්ධතිය'
                : 'AI Database Filter & Formatter'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-[#8FA899] max-w-3xl">
              {language === 'si'
                ? 'ඕනෑම අවිධිමත් බස් සේවා පණිවිඩ හෝ බහු-වාර්තා පෙළ Paste කරන්න. AI මඟින් අනවශ්‍ය කොටස්, වාහන ලියාපදිංචි අංක සහ ද්විත්ව වාර්තා ඉවත් කර LankaBus Go Master Database ආකෘතියට සකසයි.'
                : 'Paste large raw bus service notes, chat dumps, or multiple records. AI extracts verified route details, strips vehicle registration plates & irrelevant chatter, prevents duplicates, omits empty time sections, and generates clean copyable LankaBus Go Master Database text.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
              <label
                htmlFor="formatter-start-lbg"
                className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#8FA899]"
              >
                Starting Master ID
              </label>
              <input
                id="formatter-start-lbg"
                type="text"
                value={startingLbgId}
                onChange={(e) => setStartingLbgId(e.target.value.toUpperCase())}
                placeholder={nextLbgId}
                className="w-24 mt-0.5 bg-transparent font-mono text-xs font-extrabold text-emerald-700 dark:text-[#00E676] outline-none"
              />
            </div>

            <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] cursor-pointer select-none min-h-[44px]">
              <input
                type="checkbox"
                checked={crossCheckExistingDb}
                onChange={(e) => setCrossCheckExistingDb(e.target.checked)}
                className="accent-emerald-600 dark:accent-[#00E676] w-4 h-4 rounded"
              />
              <span className="text-xs font-bold text-slate-700 dark:text-[#C5D8CD]">
                Cross-check {databaseState.routes.length} DB routes
              </span>
            </label>
          </div>
        </div>

        {/* Strict Integrity Guardrails */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#1B2B21] flex flex-wrap gap-x-5 gap-y-1.5 text-[11px] text-slate-600 dark:text-[#8FA899]">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
            Zero invented fares, times, or stops
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
            Vehicle registration plates automatically stripped
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
            Empty departure time sections omitted
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
            Duplicate services automatically consolidated
          </span>
        </div>
      </div>

      {/* Main Split Workspace (Responsive Mobile-First Stack -> Side-by-Side Desktop) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Left: Raw Input Panel */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4] flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
                <span>
                  {language === 'si' ? 'අමු බස් සේවා දත්ත (Raw Input)' : 'Raw Bus Service Input'}
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#8FA899] mt-0.5">
                {language === 'si'
                  ? 'WhatsApp පණිවිඩ, PDF කොටස් හෝ බහු මාර්ග විස්තර මෙහි Paste කරන්න.'
                  : 'Paste raw text containing one or multiple bus schedules, stops, fares & notes.'}
              </p>
            </div>
            <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-[#8FA899] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#111A15]">
              {inputMetrics.lines} lines · {inputMetrics.chars.toLocaleString()} chars
            </span>
          </div>

          {/* 1. Large Text Input Area */}
          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={15}
            spellCheck={false}
            placeholder={
              language === 'si'
                ? 'උදා: බස් සේවා පණිවිඩ, මාර්ග අංක, නැවතුම්, වේලාවන්, ගාස්තු හෝ බහු-වාර්තා පෙළ මෙහි Paste කරන්න...'
                : 'Paste raw bus service information, WhatsApp timetables, multiple routes, or messy database text here...\n\nExample:\nGood morning friends!\nRoute 42 Thawalama - Colombo (WP ND-1234) Bhagya Super Line\nOpatha dep 4.30am -> Colombo 8.30am\nContact 0713744588...'
            }
            className="w-full min-h-[300px] sm:min-h-[360px] p-4 rounded-xl border border-slate-300 dark:border-[#1E3126] bg-slate-50 dark:bg-[#070B09] text-slate-900 dark:text-[#F2F7F4] placeholder:text-slate-400 dark:placeholder:text-[#4F6859] text-xs sm:text-sm font-mono leading-relaxed outline-none focus:ring-2 focus:ring-emerald-600 dark:focus:ring-[#00E676] resize-y"
          />

          {/* Primary Action Buttons: AUTO FILTER, GENERATE FORMAT, RESET */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* 2. AUTO FILTER button */}
            <button
              type="button"
              disabled={activeAction !== null || !rawText.trim()}
              onClick={() => void runProcessor('filter')}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-[#111A15] border border-slate-700 dark:border-[#00E676]/50 hover:bg-slate-800 dark:hover:bg-[#17251D] text-white dark:text-[#00E676] text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 transition-all disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {activeAction === 'filter' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Filter className="w-4 h-4" />
              )}
              <span>AUTO FILTER</span>
            </button>

            {/* 3. GENERATE FORMAT button */}
            <button
              type="button"
              disabled={activeAction !== null || !rawText.trim()}
              onClick={() => void runProcessor('format')}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 dark:bg-[#00E676] hover:bg-emerald-700 dark:hover:bg-[#33EB91] text-white dark:text-[#04140A] text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 dark:shadow-[#00E676]/20 transition-all disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {activeAction === 'format' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Wand2 className="w-4 h-4" />
              )}
              <span>GENERATE FORMAT</span>
            </button>

            {/* 6. RESET button */}
            <button
              type="button"
              disabled={activeAction !== null}
              onClick={handleReset}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] hover:bg-red-50 dark:hover:bg-red-950/30 hover:border-red-300 dark:hover:border-red-800 text-slate-700 dark:text-[#C5D8CD] hover:text-red-600 dark:hover:text-red-400 text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 transition-all disabled:opacity-45"
            >
              <RotateCcw className="w-4 h-4" />
              <span>RESET</span>
            </button>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Right: Structured Output Preview Panel */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4]">
                {language === 'si'
                  ? 'ව්‍යුහගත ප්‍රතිදාන පෙරදසුන (Structured Output)'
                  : 'Structured Output Preview'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#8FA899] mt-0.5">
                {stats
                  ? `${stats.recordsDetected} record(s) · ${stats.startingLbgId}${
                      stats.recordsDetected > 1 ? ` – ${stats.endingLbgId}` : ''
                    }`
                  : language === 'si'
                  ? 'Copy කළ හැකි පිරිසිදු Plain-Text ආකෘතිය මෙහි දිස්වේ'
                  : 'Clean copyable plain text matching LankaBus Go database structure'}
              </p>
            </div>

            {/* 5. COPY ALL button */}
            <button
              type="button"
              disabled={!activeOutputText.trim()}
              onClick={() => void handleCopyAll()}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                copied
                  ? 'bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A]'
                  : 'bg-slate-900 dark:bg-[#111A15] border border-slate-700 dark:border-[#00E676]/45 text-white dark:text-[#00E676] hover:bg-slate-800 dark:hover:bg-[#17251D]'
              }`}
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'COPIED' : 'COPY ALL'}</span>
            </button>
          </div>

          {/* Factual Extraction Stats Strip (shown only after a real run) */}
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-[#8FA899]">
                  Services Found
                </div>
                <div className="text-lg font-extrabold font-mono text-emerald-700 dark:text-[#00E676]">
                  {stats.recordsDetected}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-[#8FA899]">
                  Duplicates Merged
                </div>
                <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-[#F2F7F4]">
                  {stats.duplicatesRemoved}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-[#8FA899]">
                  Noise Filtered
                </div>
                <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-[#F2F7F4]">
                  {stats.irrelevantRemoved}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-[#8FA899]">
                  Plates Stripped
                </div>
                <div className="text-lg font-extrabold font-mono text-amber-600 dark:text-amber-300">
                  {stats.vehiclePlatesRemoved}
                </div>
              </div>
            </div>
          )}

          {/* Switch between Formatted DB View and Clean Filtered View when available */}
          {(formattedOutput || filteredOutput) && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
                <button
                  type="button"
                  onClick={() => setActivePreviewTab('formatted')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    activePreviewTab === 'formatted'
                      ? 'bg-white dark:bg-[#00E676] text-slate-900 dark:text-[#04140A] shadow-2xs'
                      : 'text-slate-600 dark:text-[#8FA899]'
                  }`}
                >
                  LankaBus Go Format
                </button>
                <button
                  type="button"
                  onClick={() => setActivePreviewTab('filtered')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    activePreviewTab === 'filtered'
                      ? 'bg-white dark:bg-[#00E676] text-slate-900 dark:text-[#04140A] shadow-2xs'
                      : 'text-slate-600 dark:text-[#8FA899]'
                  }`}
                >
                  Filtered Text
                </button>
              </div>

              {onSendToSmartImport && formattedOutput && (
                <button
                  type="button"
                  onClick={() => onSendToSmartImport(formattedOutput)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600/10 dark:bg-[#00E676]/12 border border-emerald-500/35 dark:border-[#00E676]/35 text-emerald-700 dark:text-[#00E676] text-xs font-bold hover:bg-emerald-600/20"
                >
                  Open in Smart AI Import
                </button>
              )}
            </div>
          )}

          {filterSummary && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-[#00E676]/10 border border-emerald-200 dark:border-[#00E676]/25 text-xs text-emerald-800 dark:text-[#C5D8CD]">
              {filterSummary}
            </div>
          )}

          {/* 4. Structured Output Preview */}
          <div className="relative flex-1 min-h-[300px] sm:min-h-[360px] rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#070B09] overflow-hidden flex flex-col">
            {activeAction ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
                <Loader2 className="w-7 h-7 text-emerald-600 dark:text-[#00E676] animate-spin" />
                <div className="text-xs font-bold text-slate-700 dark:text-[#C5D8CD]">
                  {activeAction === 'filter'
                    ? 'Filtering irrelevant content, stripping plates, & deduplicating...'
                    : 'Formatting extracted records into LankaBus Go Master Database format...'}
                </div>
              </div>
            ) : activeOutputText ? (
              <pre className="flex-1 p-4 text-xs sm:text-[13px] font-mono text-slate-900 dark:text-[#E5F2EA] whitespace-pre-wrap break-words overflow-y-auto max-h-[540px] select-all leading-relaxed">
                {activeOutputText}
              </pre>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-2 text-slate-400 dark:text-[#5F7A6A]">
                <Wand2 className="w-8 h-8 opacity-50" />
                <p className="text-xs font-semibold max-w-xs">
                  {language === 'si'
                    ? 'වම් පස ඇති කොටුවට දත්ත ඇතුළත් කර AUTO FILTER හෝ GENERATE FORMAT ඔබන්න.'
                    : 'Paste raw bus text on the left and click AUTO FILTER or GENERATE FORMAT to preview structured copyable output.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
