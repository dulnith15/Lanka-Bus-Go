import React, { useState } from 'react';
import {
  CheckCircle2,
  Image as ImageIcon,
  Monitor,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Upload,
  AlertCircle
} from 'lucide-react';
import {
  FEATURE_BACKGROUND_SLOTS,
  FeatureBackgroundId,
  FeatureBackgroundRecord
} from '../types/featureBackground';
import {
  deleteFeatureBackgroundAdmin,
  saveFeatureBackgroundAdmin,
  uploadFeatureBackgroundFile
} from '../utils/featureBackgroundStorage';
import type { UploadedFeatureBgRef } from '../server/featureBackgroundStore';

interface FeatureImageManagementPanelProps {
  backgrounds: FeatureBackgroundRecord[];
  language: 'si' | 'en';
  onBackgroundsChange: (
    nextBackgrounds: FeatureBackgroundRecord[],
    toastMsg?: string
  ) => void;
}

export function FeatureImageManagementPanel({
  backgrounds,
  language,
  onBackgroundsChange
}: FeatureImageManagementPanelProps) {
  const [drafts, setDrafts] = useState<
    Partial<Record<FeatureBackgroundId, UploadedFeatureBgRef>>
  >({});
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [busySlot, setBusySlot] = useState<FeatureBackgroundId | null>(null);
  const [slotErrors, setSlotErrors] = useState<Partial<Record<FeatureBackgroundId, string>>>(
    {}
  );

  const bgByFeature = new Map(backgrounds.map((b) => [b.featureId, b]));

  const handleFileSelect = async (
    featureId: FeatureBackgroundId,
    file: File | undefined
  ) => {
    if (!file) return;
    setBusySlot(featureId);
    setSlotErrors((prev) => ({ ...prev, [featureId]: undefined }));
    try {
      const uploaded = await uploadFeatureBackgroundFile(file);
      setDrafts((prev) => ({ ...prev, [featureId]: uploaded }));
    } catch (err: any) {
      setSlotErrors((prev) => ({
        ...prev,
        [featureId]: err?.message || 'Failed to upload image file.'
      }));
    } finally {
      setBusySlot(null);
    }
  };

  const handlePublish = async (featureId: FeatureBackgroundId) => {
    const draft = drafts[featureId];
    if (!draft) return;
    setBusySlot(featureId);
    setSlotErrors((prev) => ({ ...prev, [featureId]: undefined }));
    try {
      const res = await saveFeatureBackgroundAdmin(featureId, {
        ...draft,
        isActive: true
      });
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[featureId];
        return copy;
      });
      onBackgroundsChange(
        res.backgrounds,
        `Published new background image for ${featureId.replace(/_/g, ' ')}!`
      );
    } catch (err: any) {
      setSlotErrors((prev) => ({
        ...prev,
        [featureId]: err?.message || 'Failed to publish background image.'
      }));
    } finally {
      setBusySlot(null);
    }
  };

  const handleRevertDefault = async (featureId: FeatureBackgroundId) => {
    setBusySlot(featureId);
    setSlotErrors((prev) => ({ ...prev, [featureId]: undefined }));
    try {
      const res = await deleteFeatureBackgroundAdmin(featureId);
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[featureId];
        return copy;
      });
      onBackgroundsChange(
        res.backgrounds,
        `Reverted ${featureId.replace(/_/g, ' ')} back to default visual style.`
      );
    } catch (err: any) {
      setSlotErrors((prev) => ({
        ...prev,
        [featureId]: err?.message || 'Failed to revert background image.'
      }));
    } finally {
      setBusySlot(null);
    }
  };

  const handleDiscardDraft = (featureId: FeatureBackgroundId) => {
    setDrafts((prev) => {
      const copy = { ...prev };
      delete copy[featureId];
      return copy;
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header + Preview Viewport Switcher */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-emerald-600 dark:text-[#00E676]" />
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-[#F2F7F4]">
              {language === 'si'
                ? 'විශේෂාංග පසුබිම් රූප කළමනාකරණය'
                : 'Feature Background Image Management'}
            </h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-[#8FA899] mt-1">
            Upload, preview, update, or revert independent background images for each bus service category and the main LankaBus Go backdrop. Supports JPG, PNG, and WebP up to 14 MB with automatic mobile optimization.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] shrink-0 w-fit">
          <button
            type="button"
            onClick={() => setPreviewMode('desktop')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              previewMode === 'desktop'
                ? 'bg-white dark:bg-[#00E676] text-slate-900 dark:text-[#04140A] shadow-xs'
                : 'text-slate-600 dark:text-[#8FA899]'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Desktop Preview</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode('mobile')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              previewMode === 'mobile'
                ? 'bg-white dark:bg-[#00E676] text-slate-900 dark:text-[#04140A] shadow-xs'
                : 'text-slate-600 dark:text-[#8FA899]'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Mobile Preview</span>
          </button>
        </div>
      </div>

      {/* Independent Slot Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {FEATURE_BACKGROUND_SLOTS.map((slot) => {
          const published = bgByFeature.get(slot.featureId);
          const draft = drafts[slot.featureId];
          const isBusy = busySlot === slot.featureId;
          const err = slotErrors[slot.featureId];

          const displayUrl = draft
            ? previewMode === 'mobile' && draft.mobileImageUrl
              ? draft.mobileImageUrl
              : draft.imageUrl
            : published
            ? previewMode === 'mobile' && published.mobileImageUrl
              ? published.mobileImageUrl
              : published.imageUrl
            : null;

          return (
            <div
              key={slot.featureId}
              className="p-5 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4]">
                        {language === 'si' ? slot.labelSi : slot.labelEn}
                      </h3>
                      {draft ? (
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold">
                          UNSAVED PREVIEW
                        </span>
                      ) : published ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-[#00E676] text-[10px] font-extrabold">
                          LIVE CUSTOM IMAGE
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] text-slate-600 dark:text-[#8FA899] text-[10px] font-bold">
                          DEFAULT STYLE
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-[#8FA899] mt-0.5">
                      {language === 'si' ? slot.descriptionSi : slot.descriptionEn}
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                    {slot.recommendedAspect}
                  </span>
                </div>

                {/* Live Preview Frame (Desktop vs Mobile proportions) */}
                <div className="flex justify-center bg-slate-100 dark:bg-[#111A15] rounded-xl p-3 border border-slate-200 dark:border-[#1E3126]">
                  <div
                    className={`relative overflow-hidden rounded-xl border border-white/20 bg-[#042A27] flex items-end p-3 text-white shadow-inner transition-all ${
                      previewMode === 'mobile'
                        ? 'w-48 aspect-[9/14]'
                        : 'w-full aspect-[16/7]'
                    }`}
                  >
                    {displayUrl ? (
                      <>
                        <img
                          src={displayUrl}
                          alt={slot.labelEn}
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#031F1D]/90 via-[#042A27]/60 to-[#042A27]/35" />
                      </>
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-br from-[#042A27] via-[#063834] to-[#031F1D]" />
                    )}

                    <div className="relative z-10 space-y-0.5">
                      <span className="inline-block px-2 py-0.5 rounded bg-[#2EE59D] text-[#042422] font-mono text-[10px] font-extrabold">
                        {slot.matchedCategory || 'APP BACKDROP'}
                      </span>
                      <div className="text-xs font-extrabold drop-shadow">
                        {displayUrl
                          ? `${previewMode === 'mobile' ? 'Mobile' : 'Desktop'} Preview`
                          : 'Default Visual Style (No custom image)'}
                      </div>
                    </div>
                  </div>
                </div>

                {err && (
                  <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{err}</span>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#1B2B21]">
                <label className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] hover:border-emerald-500 dark:hover:border-[#00E676] text-xs font-bold text-slate-800 dark:text-[#F2F7F4] flex items-center gap-1.5 cursor-pointer transition-colors">
                  {isBusy ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600 dark:text-[#00E676]" />
                  ) : (
                    <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
                  )}
                  <span>
                    {published || draft ? 'Upload / Replace Image' : 'Upload Image'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={isBusy}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleFileSelect(slot.featureId, f);
                    }}
                    className="hidden"
                  />
                </label>

                <div className="flex items-center gap-2">
                  {draft && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDiscardDraft(slot.featureId)}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E3126] text-xs font-semibold text-slate-600 dark:text-[#8FA899]"
                      >
                        Discard
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePublish(slot.featureId)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 dark:bg-[#00E676] hover:bg-emerald-700 dark:hover:bg-[#33EB91] text-white dark:text-[#04140A] text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Save & Publish</span>
                      </button>
                    </>
                  )}

                  {!draft && published && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRevertDefault(slot.featureId)}
                      className="px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-xs font-bold flex items-center gap-1.5 hover:bg-red-100 dark:hover:bg-red-950/60"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Revert to Default</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
