import React, { useState } from 'react';
import { AppDatabaseState } from '../types/database';
import { generateSupabaseSql } from '../utils/supabaseSqlGenerator';
import { X, Database, Copy, Check, Download, Upload, RefreshCw, Key, ShieldCheck, FileText, AlertCircle } from 'lucide-react';

interface SupabaseSyncModalProps {
  databaseState: AppDatabaseState;
  language: 'si' | 'en';
  onClose: () => void;
  onImportJson: (json: string) => { success: boolean; error?: string };
  onResetToPdf: () => void;
  onSaveSupabaseConfig: (url: string, key: string) => void;
}

export function SupabaseSyncModal({
  databaseState,
  language,
  onClose,
  onImportJson,
  onResetToPdf,
  onSaveSupabaseConfig
}: SupabaseSyncModalProps) {
  const [activeTab, setActiveTab] = useState<'sql' | 'config' | 'json' | 'reset'>('sql');
  const [copied, setCopied] = useState(false);
  const [projectUrl, setProjectUrl] = useState(databaseState.supabaseConfig?.projectUrl || '');
  const [anonKey, setAnonKey] = useState(databaseState.supabaseConfig?.anonKey || '');
  const [configSaved, setConfigSaved] = useState(false);

  // Import JSON state
  const [importText, setImportText] = useState('');
  const [importStatus, setImportStatus] = useState<{ success: boolean; msg: string } | null>(null);

  const generatedSql = generateSupabaseSql(databaseState);

  const handleCopySql = () => {
    navigator.clipboard.writeText(generatedSql);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadSql = () => {
    const blob = new Blob([generatedSql], { type: 'text/sql' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sri_lanka_bus_routes_supabase_${new Date().toISOString().split('T')[0]}.sql`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(databaseState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sri_lanka_bus_database_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = () => {
    if (!importText.trim()) return;
    const res = onImportJson(importText);
    if (res.success) {
      setImportStatus({
        success: true,
        msg: language === 'si' ? 'දත්ත සාර්ථකව ආයාත කරන ලදී!' : 'Database successfully imported!'
      });
      setImportText('');
    } else {
      setImportStatus({
        success: false,
        msg: res.error || (language === 'si' ? 'ආයාත කිරීම අසාර්ථකයි.' : 'Import failed.')
      });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setImportText(content);
    };
    reader.readAsText(file);
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSupabaseConfig(projectUrl.trim(), anonKey.trim());
    setConfigSaved(true);
    setTimeout(() => setConfigSaved(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white font-bold shadow-md shadow-emerald-500/20">
              <Database className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Supabase PostgreSQL
                </span>
                <span className="text-xs text-slate-300">
                  {databaseState.routes.length} {language === 'si' ? 'මාර්ග' : 'Routes'} · {databaseState.stops.length} {language === 'si' ? 'නැවතුම්' : 'Stops'}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white mt-0.5">
                {language === 'si' ? 'Supabase දත්ත සමුදාය සහ අපනයන මධ්‍යස්ථානය' : 'Supabase PostgreSQL & Data Management'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab navigation */}
        <div className="px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('sql')}
            className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'sql'
                ? 'border-blue-600 text-blue-600 dark:text-cyan-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{language === 'si' ? 'PostgreSQL / Supabase SQL' : 'Supabase SQL Script'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('config')}
            className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'config'
                ? 'border-blue-600 text-blue-600 dark:text-cyan-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>{language === 'si' ? 'Supabase සබැඳියාව (API Sync)' : 'Supabase Connect'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('json')}
            className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'json'
                ? 'border-blue-600 text-blue-600 dark:text-cyan-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{language === 'si' ? 'JSON ආයාත / අපනයන' : 'JSON Import / Export'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reset')}
            className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'reset'
                ? 'border-blue-600 text-blue-600 dark:text-cyan-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{language === 'si' ? 'මුල් PDF දත්ත වලට යළි පිහිටුවන්න' : 'Restore PDF Records'}</span>
          </button>
        </div>

        {/* Tab 1: SQL Script Viewer */}
        {activeTab === 'sql' && (
          <div className="flex-1 overflow-hidden flex flex-col p-6">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                  {language === 'si'
                    ? 'මෙම SQL විධානය පිටපත් කර ඔබේ Supabase SQL Editor හි Run කරන්න. DDL වගු සහ 001–075 සියලු වාර්තා සම්පූර්ණයෙන් සකස් වේ.'
                    : 'Copy and run this PostgreSQL script in Supabase SQL Editor to provision tables and seed all 001–075 bus records.'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? (language === 'si' ? 'පිටපත් විය!' : 'Copied!') : (language === 'si' ? 'SQL පිටපත් කරන්න' : 'Copy SQL')}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadSql}
                  className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>.SQL Download</span>
                </button>
              </div>
            </div>

            {/* Code Box */}
            <div className="flex-1 overflow-y-auto bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-[11px] text-emerald-400 leading-relaxed select-all">
              <pre>{generatedSql}</pre>
            </div>
          </div>
        )}

        {/* Tab 2: Supabase Credentials */}
        {activeTab === 'config' && (
          <div className="p-6 overflow-y-auto space-y-6">
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-700 dark:text-slate-300 space-y-1">
                <div className="font-bold text-slate-900 dark:text-white">
                  {language === 'si' ? 'සජීවී Supabase PostgreSQL සම්බන්ධතාවය' : 'Direct Supabase Cloud Synchronization'}
                </div>
                <p>
                  {language === 'si'
                    ? 'ඔබට අවශ්‍ය නම් ඔබේම Supabase ව්‍යාපෘතියේ Project URL සහ Anon Key මෙහි ඇතුළත් කළ හැක. එසේ නොමැතිවද දේශීයව සම්පූර්ණ PDF/TXT දත්ත සමුදාය සහ සිතියම් පද්ධතිය ක්‍රියා කරයි.'
                    : `Optionally link your Supabase project credentials for cloud synchronization. All ${databaseState.routes.length} PDF/TXT records are preserved and operational locally.`}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveConfig} className="space-y-4 max-w-xl">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Supabase Project URL
                </label>
                <input
                  type="url"
                  value={projectUrl}
                  onChange={(e) => setProjectUrl(e.target.value)}
                  placeholder="https://xyzcompany.supabase.co"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Supabase Anon / Public Key
                </label>
                <input
                  type="password"
                  value={anonKey}
                  onChange={(e) => setAnonKey(e.target.value)}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {configSaved && (
                <div className="p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold rounded-lg flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  <span>{language === 'si' ? 'සැකසුම් සාර්ථකව සුරකින ලදී!' : 'Configuration successfully saved!'}</span>
                </div>
              )}

              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors shadow-md"
              >
                {language === 'si' ? 'සැකසුම් සුරකින්න' : 'Save Supabase Credentials'}
              </button>
            </form>
          </div>
        )}

        {/* Tab 3: JSON Import & Export */}
        {activeTab === 'json' && (
          <div className="p-6 overflow-y-auto space-y-6">
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  {language === 'si' ? 'දත්ත සමුදාය JSON ලෙස බාගත කරන්න' : 'Export Full Relational Database (JSON)'}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {language === 'si'
                    ? `මාර්ග ${databaseState.routes.length}, නැවතුම් ${databaseState.stops.length}, ධාවකයින් හා බස් රථ සියල්ල ඇතුළත් වේ (PDF/TXT පමණි)`
                    : `Includes ${databaseState.routes.length} routes, ${databaseState.stops.length} stops, operators, and PDF/TXT records only`}
                </p>
              </div>

              <button
                type="button"
                onClick={handleDownloadJson}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Export JSON</span>
              </button>
            </div>

            {/* Import JSON */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  {language === 'si' ? 'දත්ත සමුදාය JSON ගොනුවකින් ආයාත කරන්න' : 'Import Database from JSON'}
                </h4>
                <label className="cursor-pointer px-3 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{language === 'si' ? 'ගොනුව තෝරන්න (.json)' : 'Upload File (.json)'}</span>
                  <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>

              <textarea
                rows={6}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder='Paste database JSON here or click "Upload File" above...'
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono outline-none"
              />

              {importStatus && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                    importStatus.success
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                      : 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/30'
                  }`}
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{importStatus.msg}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleImportSubmit}
                disabled={!importText.trim()}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-lg text-xs font-bold transition-colors"
              >
                {language === 'si' ? 'දත්ත ආයාත කර ක්‍රියාත්මක කරන්න' : 'Import & Restore Database'}
              </button>
            </div>
          </div>
        )}

        {/* Tab 4: Restore Original PDF Records */}
        {activeTab === 'reset' && (
          <div className="p-6 space-y-4 max-w-lg">
            <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl">
              <h4 className="text-xs font-bold text-amber-800 dark:text-amber-300 mb-1">
                {language === 'si' ? 'මුල් PDF දත්ත නැවත පිහිටුවීම' : 'Restore Original PDF Records'}
              </h4>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                {language === 'si'
                  ? 'මෙමගින් ඔබ විසින් එකතු කළ හෝ වෙනස් කළ ඕනෑම වාර්තාවක් ඉවත් කර, නිල ලේඛනවල අඩංගු (001–075) මුල් වාර්තා 75 පමණක් යළි පිහිටුවනු ඇත.'
                  : 'This will reset the database back to the pristine 75 records (001–075) extracted from your uploaded official database documents.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                onResetToPdf();
                onClose();
              }}
              className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-2 transition-colors shadow-md"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{language === 'si' ? 'ඔව්, මුල් PDF වාර්තා වලට පිහිටුවන්න' : 'Confirm: Reset to Original PDF Data'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
