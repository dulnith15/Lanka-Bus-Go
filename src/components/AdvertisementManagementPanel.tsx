import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  CloudUpload,
  Edit2,
  ExternalLink,
  Eye,
  ImagePlus,
  Link2,
  Megaphone,
  Monitor,
  Plus,
  Power,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import {
  AD_DESCRIPTION_MAX_LEN,
  AD_MAX_IMAGES_PER_AD,
  AD_TITLE_MAX_LEN,
  AD_URL_MAX_LEN,
  AdvertisementBannerSlide,
  AdvertisementImageRef,
  AdvertisementRecord,
  AdvertisementScheduleStatus
} from '../types/advertisement';
import {
  addDaysToDateString,
  formatLocalDateInputValue,
  getAdvertisementScheduleStatus,
  sanitizeAdDestinationUrl,
  sortAdvertisements
} from '../utils/adScheduler';
import {
  deleteAdvertisementAdmin,
  deleteAdvertisementFromFirestore,
  saveAdvertisementAdmin,
  syncAdvertisementToFirestore,
  uploadAdvertisementImageFile
} from '../utils/adStorage';
import { AdBanner } from './AdBanner';
import { useUserAuth } from '../contexts/UserAuthContext';

interface AdvertisementManagementPanelProps {
  advertisements: AdvertisementRecord[];
  language: 'si' | 'en';
  onAdvertisementsChange: (nextAds: AdvertisementRecord[], toastMsg?: string) => void;
}

type StatusFilter = 'ALL' | AdvertisementScheduleStatus;

function formatBytes(bytes: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const AdvertisementManagementPanel: React.FC<AdvertisementManagementPanelProps> = ({
  advertisements,
  language,
  onAdvertisementsChange
}) => {
  const { user, isAdminEmail, signInWithGoogle } = useUserAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  // Editor form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [startDate, setStartDate] = useState(() => formatLocalDateInputValue());
  const [endDate, setEndDate] = useState(() =>
    addDaysToDateString(formatLocalDateInputValue(), 30)
  );
  const [isActive, setIsActive] = useState(true);
  const [displayOrder, setDisplayOrder] = useState(0);
  const [images, setImages] = useState<AdvertisementImageRef[]>([]);

  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const nowMs = Date.now();

  const statusCounts = useMemo(() => {
    const counts = {
      ALL: advertisements.length,
      ACTIVE: 0,
      SCHEDULED: 0,
      EXPIRED: 0,
      INACTIVE: 0
    };
    for (const ad of advertisements) {
      const st = getAdvertisementScheduleStatus(ad, nowMs);
      counts[st]++;
    }
    return counts;
  }, [advertisements, nowMs]);

  const filteredAds = useMemo(() => {
    const sorted = sortAdvertisements(advertisements);
    if (statusFilter === 'ALL') return sorted;
    return sorted.filter((ad) => getAdvertisementScheduleStatus(ad, nowMs) === statusFilter);
  }, [advertisements, statusFilter, nowMs]);

  const openNewAdForm = () => {
    const today = formatLocalDateInputValue();
    setEditingAdId(null);
    setTitle('');
    setDescription('');
    setDestinationUrl('');
    setStartDate(today);
    setEndDate(addDaysToDateString(today, 30));
    setIsActive(true);
    setDisplayOrder(advertisements.length);
    setImages([]);
    setFormError(null);
    setFormSuccess(null);
    setShowLivePreview(true);
    setIsEditorOpen(true);
  };

  const openEditAdForm = (ad: AdvertisementRecord) => {
    setEditingAdId(ad.id);
    setTitle(ad.title);
    setDescription(ad.description || '');
    setDestinationUrl(ad.destinationUrl || '');
    setStartDate(ad.startDate || formatLocalDateInputValue());
    setEndDate(ad.endDate || addDaysToDateString(formatLocalDateInputValue(), 30));
    setIsActive(ad.isActive);
    setDisplayOrder(ad.displayOrder ?? 0);
    setImages(ad.images || []);
    setFormError(null);
    setFormSuccess(null);
    setShowLivePreview(true);
    setIsEditorOpen(true);
  };

  const handleImageFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setFormError(null);

    const remainingSlots = AD_MAX_IMAGES_PER_AD - images.length;
    if (remainingSlots <= 0) {
      setFormError(
        language === 'si'
          ? `එක් දැන්වීමක් සඳහා උපරිම රූප ${AD_MAX_IMAGES_PER_AD}ක් පමණි.`
          : `Maximum ${AD_MAX_IMAGES_PER_AD} images allowed per advertisement.`
      );
      return;
    }

    const filesToUpload = Array.from(fileList).slice(0, remainingSlots);
    setIsUploading(true);
    try {
      const uploaded: AdvertisementImageRef[] = [];
      for (const file of filesToUpload) {
        const ref = await uploadAdvertisementImageFile(file);
        uploaded.push(ref);
      }
      setImages((prev) => [...prev, ...uploaded]);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to upload image.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveImage = (imgId: string) => {
    setImages((prev) => prev.filter((img) => img.id !== imgId));
  };

  const handleMoveImage = (idx: number, delta: -1 | 1) => {
    setImages((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const previewSlides: AdvertisementBannerSlide[] = useMemo(() => {
    const safeUrl = sanitizeAdDestinationUrl(destinationUrl);
    return images.map((img, idx) => ({
      slideId: `preview_${img.id || idx}`,
      adId: editingAdId || 'preview',
      title:
        title.trim() ||
        (language === 'si' ? 'ඔබේ දැන්වීමේ මාතෘකාව මෙතැන දිස්වේ' : 'Your Advertisement Title Preview'),
      description: description.trim(),
      destinationUrl: safeUrl,
      imageUrl: img.imageUrl,
      mobileImageUrl: img.mobileImageUrl,
      width: img.width || 1600,
      height: img.height || 900,
      imageIndex: idx,
      totalImagesInAd: images.length
    }));
  }, [images, editingAdId, title, description, destinationUrl, language]);

  const handleSaveAdvertisement = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError(
        language === 'si' ? 'දැන්වීමේ මාතෘකාව ඇතුළත් කරන්න.' : 'Please enter an advertisement title.'
      );
      return;
    }
    if (images.length === 0) {
      setFormError(
        language === 'si'
          ? 'අවම වශයෙන් එක් දැන්වීම් රූපයක්වත් උඩුගත කරන්න.'
          : 'Please upload at least one JPG, PNG, or WebP banner image.'
      );
      return;
    }
    if (!startDate || !endDate) {
      setFormError(
        language === 'si'
          ? 'ආරම්භක සහ අවසන් දිනයන් තෝරන්න.'
          : 'Please choose both start and end schedule dates.'
      );
      return;
    }
    if (endDate < startDate) {
      setFormError(
        language === 'si'
          ? 'අවසන් දිනය ආරම්භක දිනයට පසු දිනයක් විය යුතුය.'
          : 'End date cannot be earlier than start date.'
      );
      return;
    }
    const rawUrl = destinationUrl.trim();
    const cleanUrl = rawUrl ? sanitizeAdDestinationUrl(rawUrl) : '';
    if (rawUrl && !cleanUrl) {
      setFormError(
        language === 'si'
          ? 'වලංගු https:// හෝ http:// වෙබ් ලිපිනයක් ඇතුළත් කරන්න.'
          : 'Destination URL must be a valid http:// or https:// web address.'
      );
      return;
    }

    setIsSaving(true);
    try {
      const { ad: savedAd, ads: updatedAds } = await saveAdvertisementAdmin({
        id: editingAdId || undefined,
        title: trimmedTitle,
        description: description.trim(),
        destinationUrl: cleanUrl,
        images,
        startDate,
        endDate,
        isActive,
        displayOrder,
        createdByUid: user?.uid || 'admin'
      });

      if (isAdminEmail && user?.uid) {
        await syncAdvertisementToFirestore(savedAd, user.uid);
      }

      onAdvertisementsChange(
        updatedAds,
        language === 'si'
          ? `"${savedAd.title}" දැන්වීම සාර්ථකව සුරකින ලදී!`
          : `Advertisement "${savedAd.title}" saved and synced to homepage!`
      );
      setIsEditorOpen(false);
      setEditingAdId(null);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save advertisement.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (ad: AdvertisementRecord) => {
    try {
      const { ad: updatedAd, ads: updatedAds } = await saveAdvertisementAdmin({
        ...ad,
        isActive: !ad.isActive
      });
      if (isAdminEmail && user?.uid) {
        await syncAdvertisementToFirestore(updatedAd, user.uid);
      }
      onAdvertisementsChange(
        updatedAds,
        updatedAd.isActive
          ? language === 'si'
            ? `"${updatedAd.title}" සක්‍රිය කරන ලදී.`
            : `"${updatedAd.title}" activated.`
          : language === 'si'
          ? `"${updatedAd.title}" අක්‍රිය කරන ලදී.`
          : `"${updatedAd.title}" deactivated.`
      );
    } catch (err: any) {
      setFormError(err?.message || 'Failed to toggle advertisement status.');
    }
  };

  const handleMoveAdOrder = async (ad: AdvertisementRecord, delta: -1 | 1) => {
    const sorted = sortAdvertisements(advertisements);
    const idx = sorted.findIndex((item) => item.id === ad.id);
    const swapIdx = idx + delta;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;

    const targetAd = sorted[swapIdx];
    try {
      await saveAdvertisementAdmin({ ...ad, displayOrder: swapIdx });
      const { ads: updatedAds } = await saveAdvertisementAdmin({ ...targetAd, displayOrder: idx });
      if (isAdminEmail && user?.uid) {
        await syncAdvertisementToFirestore({ ...ad, displayOrder: swapIdx }, user.uid);
        await syncAdvertisementToFirestore({ ...targetAd, displayOrder: idx }, user.uid);
      }
      onAdvertisementsChange(updatedAds);
    } catch {
      // ignore ordering error
    }
  };

  const handleDeleteAd = async (ad: AdvertisementRecord) => {
    try {
      const { ads: updatedAds } = await deleteAdvertisementAdmin(ad.id);
      if (isAdminEmail) {
        await deleteAdvertisementFromFirestore(ad.id);
      }
      setConfirmDeleteId(null);
      if (editingAdId === ad.id) {
        setIsEditorOpen(false);
        setEditingAdId(null);
      }
      onAdvertisementsChange(
        updatedAds,
        language === 'si'
          ? `"${ad.title}" දැන්වීම මකා දමන ලදී.`
          : `Advertisement "${ad.title}" deleted.`
      );
    } catch (err: any) {
      setFormError(err?.message || 'Failed to delete advertisement.');
    }
  };

  const handleSyncAllToFirestore = async () => {
    if (!isAdminEmail || !user?.uid || isSyncingCloud) return;
    setIsSyncingCloud(true);
    try {
      for (const ad of advertisements) {
        await syncAdvertisementToFirestore(ad, user.uid);
      }
      setFormSuccess(
        language === 'si'
          ? 'සියලු දැන්වීම් Firestore Cloud වෙත සාර්ථකව සමමුහුර්ත කරන ලදී!'
          : 'All advertisements synchronized to Firestore Cloud!'
      );
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const renderStatusBadge = (status: AdvertisementScheduleStatus) => {
    if (status === 'ACTIVE') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-[#00E676] border border-emerald-500/30">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-[#00E676] animate-pulse" />
          {language === 'si' ? 'සජීවී (Active)' : 'Live Now'}
        </span>
      );
    }
    if (status === 'SCHEDULED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
          <Calendar className="w-3 h-3" />
          {language === 'si' ? 'නියමිතයි (Scheduled)' : 'Scheduled'}
        </span>
      );
    }
    if (status === 'EXPIRED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
          {language === 'si' ? 'කල් ඉකුත් (Expired)' : 'Expired'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-200 dark:bg-[#111A15] text-slate-600 dark:text-[#8FA899] border border-slate-300 dark:border-[#1E3126]">
        {language === 'si' ? 'අක්‍රියයි (Inactive)' : 'Inactive'}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Cloud Sync Strip */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-emerald-600 dark:text-[#00E676]">
            <Megaphone className="w-4 h-4" />
            <span className="text-xs font-extrabold uppercase tracking-wider">
              {language === 'si' ? 'මුල් පිටුවේ බැනර් කළමනාකරණය' : 'Homepage Banner Engine'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-[#F2F7F4] mt-0.5">
            Advertisement Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#8FA899] mt-0.5">
            {language === 'si'
              ? 'මුල් පිටුවේ ඉහළ බැනරය සඳහා රූප උඩුගත කරන්න, දින කාලසටහන් සකසන්න සහ සජීවී පෙරදසුන බලන්න.'
              : 'Upload banner images (JPG/PNG/WebP), schedule active dates, preview before publishing, and auto-sync to the homepage.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!user ? (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-300 dark:border-[#1E3126] text-slate-800 dark:text-[#C5D8CD] text-xs font-bold flex items-center gap-1.5 hover:border-[#00E676]"
            >
              <CloudUpload className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
              <span>Connect Google for Firestore Sync</span>
            </button>
          ) : (
            isAdminEmail && (
              <button
                type="button"
                disabled={isSyncingCloud || advertisements.length === 0}
                onClick={() => void handleSyncAllToFirestore()}
                className="px-3.5 py-2 rounded-xl bg-[#111A15] border border-[#00E676]/40 text-[#00E676] text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>{isSyncingCloud ? 'Syncing...' : 'Sync Ads to Firestore'}</span>
              </button>
            )
          )}

          <button
            type="button"
            onClick={openNewAdForm}
            className="px-4 py-2 rounded-xl bg-emerald-600 dark:bg-[#00E676] hover:bg-emerald-700 dark:hover:bg-[#33EB91] text-white dark:text-[#04140A] text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-emerald-600/20 dark:shadow-[#00E676]/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{language === 'si' ? 'නව දැන්වීමක් එක් කරන්න' : 'Create Advertisement'}</span>
          </button>
        </div>
      </div>

      {/* Metrics Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21]">
          <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-[#8FA899]">
            Live on Homepage
          </div>
          <div className="text-2xl font-extrabold font-mono text-emerald-600 dark:text-[#00E676] mt-1 tabular-nums">
            {statusCounts.ACTIVE}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21]">
          <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-[#8FA899]">
            Scheduled
          </div>
          <div className="text-2xl font-extrabold font-mono text-sky-600 dark:text-sky-300 mt-1 tabular-nums">
            {statusCounts.SCHEDULED}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21]">
          <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-[#8FA899]">
            Expired (Auto-Hidden)
          </div>
          <div className="text-2xl font-extrabold font-mono text-amber-600 dark:text-amber-300 mt-1 tabular-nums">
            {statusCounts.EXPIRED}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21]">
          <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-[#8FA899]">
            Paused / Inactive
          </div>
          <div className="text-2xl font-extrabold font-mono text-slate-700 dark:text-[#C5D8CD] mt-1 tabular-nums">
            {statusCounts.INACTIVE}
          </div>
        </div>
      </div>

      {formSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-[#00E676]/15 border border-emerald-200 dark:border-[#00E676]/40 text-emerald-700 dark:text-[#00E676] text-xs font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{formSuccess}</span>
          </div>
          <button type="button" onClick={() => setFormSuccess(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Create / Edit + Live Preview Editor */}
      {isEditorOpen && (
        <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border-2 border-emerald-500/40 dark:border-[#00E676]/40 shadow-xl space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#1B2B21]">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
              <h3 className="text-base font-extrabold text-slate-900 dark:text-[#F2F7F4]">
                {editingAdId
                  ? language === 'si'
                    ? 'දැන්වීම සංස්කරණය කරන්න'
                    : 'Edit Advertisement'
                  : language === 'si'
                  ? 'නව දැන්වීමක් සාදන්න'
                  : 'Create New Advertisement'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setIsEditorOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSaveAdvertisement} className="space-y-5">
            {/* Image Upload Section */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-800 dark:text-[#F2F7F4] flex items-center gap-1.5">
                  <ImagePlus className="w-4 h-4 text-emerald-600 dark:text-[#00E676]" />
                  <span>
                    {language === 'si'
                      ? 'දැන්වීම් බැනර් රූප (JPG, JPEG, PNG, WebP)'
                      : 'Advertisement Banner Images (JPG, JPEG, PNG, WebP)'}
                  </span>
                </label>
                <span className="text-[11px] font-mono text-slate-500 dark:text-[#8FA899]">
                  {images.length}/{AD_MAX_IMAGES_PER_AD} images · Original quality preserved
                </span>
              </div>

              <div
                onClick={() => !isUploading && fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleImageFilesSelected(e.dataTransfer.files);
                }}
                className="border-2 border-dashed border-slate-300 dark:border-[#1E3126] hover:border-emerald-500 dark:hover:border-[#00E676] rounded-2xl p-6 text-center cursor-pointer bg-slate-50/70 dark:bg-[#111A15]/60 transition-colors"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleImageFilesSelected(e.target.files)}
                />
                <Upload className="w-7 h-7 text-emerald-600 dark:text-[#00E676] mx-auto mb-2" />
                <div className="text-xs font-bold text-slate-800 dark:text-[#F2F7F4]">
                  {isUploading
                    ? language === 'si'
                      ? 'රූප උඩුගත කරමින් සහ ජංගම ප්‍රශස්තකරණය කරමින්...'
                      : 'Uploading original & optimizing mobile variant...'
                    : language === 'si'
                    ? 'රූප තේරීමට ක්ලික් කරන්න හෝ මෙහි අදින්න (බහු රූප සහාය දක්වයි)'
                    : 'Click to browse or drag & drop images here (multiple files supported)'}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-[#8FA899] mt-1">
                  Recommended wide landscape banner (e.g. 16:9 or 21:9). Aspect ratio preserved without stretching.
                </p>
              </div>

              {/* Uploaded Images Preview Strip */}
              {images.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {images.map((img, idx) => (
                    <div
                      key={img.id || idx}
                      className="rounded-xl border border-slate-200 dark:border-[#1E3126] bg-slate-50 dark:bg-[#111A15] overflow-hidden"
                    >
                      <div className="relative h-28 bg-black/30">
                        <img
                          src={img.imageUrl}
                          alt={img.fileName}
                          className="w-full h-full object-cover object-center"
                        />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-mono font-bold">
                          Slide #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(img.id)}
                          aria-label="Remove image"
                          className="absolute top-2 right-2 p-1 rounded-lg bg-red-600/90 hover:bg-red-600 text-white"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-2.5 flex items-center justify-between gap-2 text-[10px]">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 dark:text-[#F2F7F4] truncate">
                            {img.fileName}
                          </div>
                          <div className="text-slate-500 dark:text-[#8FA899] font-mono">
                            {img.width}×{img.height} · {formatBytes(img.sizeBytes)}
                            {img.mobileSizeBytes ? ` (Mobile: ${formatBytes(img.mobileSizeBytes)})` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveImage(idx, -1)}
                            className="p-1 rounded bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] disabled:opacity-30"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === images.length - 1}
                            onClick={() => handleMoveImage(idx, 1)}
                            className="p-1 rounded bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] disabled:opacity-30"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Metadata Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-[#C5D8CD]">
                    {language === 'si' ? 'දැන්වීමේ මාතෘකාව *' : 'Advertisement Title *'}
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">
                    {title.length}/{AD_TITLE_MAX_LEN}
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={AD_TITLE_MAX_LEN}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Southern Expressway Luxury Seat Booking Open"
                  className="w-full h-11 px-3.5 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-300 dark:border-[#1E3126] text-slate-900 dark:text-[#F2F7F4] outline-none focus:ring-2 focus:ring-[#00E676]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-[#C5D8CD] flex items-center gap-1">
                    <Link2 className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
                    <span>{language === 'si' ? 'ක්ලික් කළ හැකි URL ලිපිනය' : 'Clickable Destination URL'}</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">
                    {destinationUrl.length}/{AD_URL_MAX_LEN}
                  </span>
                </div>
                <input
                  type="url"
                  maxLength={AD_URL_MAX_LEN}
                  value={destinationUrl}
                  onChange={(e) => setDestinationUrl(e.target.value)}
                  placeholder="https://example.com/offer"
                  className="w-full h-11 px-3.5 text-xs font-mono rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-300 dark:border-[#1E3126] text-slate-900 dark:text-[#F2F7F4] outline-none focus:ring-2 focus:ring-[#00E676]"
                />
              </div>

              <div className="md:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-[#C5D8CD]">
                    {language === 'si' ? 'දැන්වීමේ විස්තරය' : 'Advertisement Description'}
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">
                    {description.length}/{AD_DESCRIPTION_MAX_LEN}
                  </span>
                </div>
                <textarea
                  rows={2}
                  maxLength={AD_DESCRIPTION_MAX_LEN}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short promotional copy shown over the banner gradient..."
                  className="w-full p-3 text-xs rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-300 dark:border-[#1E3126] text-slate-900 dark:text-[#F2F7F4] outline-none focus:ring-2 focus:ring-[#00E676]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
                  {language === 'si' ? 'ආරම්භක දිනය *' : 'Start Date (Inclusive) *'}
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full h-11 px-3 text-xs font-mono rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-300 dark:border-[#1E3126] text-slate-900 dark:text-[#F2F7F4] outline-none focus:ring-2 focus:ring-[#00E676]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
                  {language === 'si' ? 'අවසන් දිනය *' : 'End Date (Inclusive) *'}
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full h-11 px-3 text-xs font-mono rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-300 dark:border-[#1E3126] text-slate-900 dark:text-[#F2F7F4] outline-none focus:ring-2 focus:ring-[#00E676]"
                />
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
                <div>
                  <div className="text-xs font-bold text-slate-800 dark:text-[#F2F7F4]">
                    {language === 'si' ? 'දැන්වීමේ තත්ත්වය' : 'Publish Status'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#8FA899]">
                    {isActive
                      ? 'Active (shown automatically within schedule dates)'
                      : 'Paused / Inactive (hidden from homepage)'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsActive(!isActive)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#00E676] text-[#04140A]'
                      : 'bg-slate-300 dark:bg-[#1E3126] text-slate-700 dark:text-[#C5D8CD]'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{isActive ? 'Active' : 'Inactive'}</span>
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#C5D8CD] mb-1">
                  {language === 'si' ? 'ප්‍රදර්ශන පිළිවෙළ (Order)' : 'Slideshow Priority Order'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(Math.max(0, parseInt(e.target.value || '0', 10)))}
                  className="w-full h-11 px-3 text-xs font-mono rounded-xl bg-slate-50 dark:bg-[#111A15] border border-slate-300 dark:border-[#1E3126] text-slate-900 dark:text-[#F2F7F4] outline-none focus:ring-2 focus:ring-[#00E676]"
                />
              </div>
            </div>

            {/* Live Pre-Publish Banner Preview */}
            <div className="p-4 rounded-2xl bg-[#042422] border border-white/15 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowLivePreview(!showLivePreview)}
                  className="flex items-center gap-2 text-xs font-extrabold text-[#2EE59D]"
                >
                  <Eye className="w-4 h-4" />
                  <span>
                    {language === 'si'
                      ? 'පළ කිරීමට පෙර සජීවී මුල් පිටු පෙරදසුන'
                      : 'Before-Publish Homepage Banner Preview'}
                  </span>
                </button>

                <div className="flex items-center gap-1 p-1 rounded-xl bg-black/30 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('desktop')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                      previewDevice === 'desktop'
                        ? 'bg-[#2EE59D] text-[#042422]'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Desktop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('mobile')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                      previewDevice === 'mobile'
                        ? 'bg-[#2EE59D] text-[#042422]'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Mobile</span>
                  </button>
                </div>
              </div>

              {showLivePreview && (
                <div className={previewDevice === 'mobile' ? 'max-w-[390px] mx-auto' : 'w-full'}>
                  <AdBanner
                    advertisements={[]}
                    previewSlides={previewSlides}
                    language={language}
                  />
                </div>
              )}
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#1E3126] text-xs font-bold text-slate-700 dark:text-[#C5D8CD]"
              >
                {language === 'si' ? 'අවලංගු කරන්න' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isSaving || isUploading}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 dark:bg-[#00E676] hover:bg-emerald-700 dark:hover:bg-[#33EB91] text-white dark:text-[#04140A] text-xs font-extrabold disabled:opacity-50 cursor-pointer"
              >
                {isSaving
                  ? language === 'si'
                    ? 'සුරකිමින් පවතී...'
                    : 'Publishing...'
                  : editingAdId
                  ? language === 'si'
                    ? 'වෙනස්කම් සුරකින්න'
                    : 'Save Advertisement Changes'
                  : language === 'si'
                  ? 'දැන්වීම පළ කරන්න'
                  : 'Publish Advertisement'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Existing Advertisements Manager List */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1B2B21] shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4]">
            {language === 'si' ? 'සියලුම වෙළඳ දැන්වීම්' : 'Managed Advertisements'} ({advertisements.length})
          </h3>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126]">
            {(['ALL', 'ACTIVE', 'SCHEDULED', 'EXPIRED', 'INACTIVE'] as StatusFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-white dark:bg-[#00E676] text-slate-900 dark:text-[#04140A] shadow-2xs'
                    : 'text-slate-600 dark:text-[#8FA899] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab === 'ALL'
                  ? `All (${statusCounts.ALL})`
                  : tab === 'ACTIVE'
                  ? `Live (${statusCounts.ACTIVE})`
                  : tab === 'SCHEDULED'
                  ? `Scheduled (${statusCounts.SCHEDULED})`
                  : tab === 'EXPIRED'
                  ? `Expired (${statusCounts.EXPIRED})`
                  : `Inactive (${statusCounts.INACTIVE})`}
              </button>
            ))}
          </div>
        </div>

        {filteredAds.length === 0 ? (
          <div className="text-center py-12 px-4 rounded-2xl bg-slate-50 dark:bg-[#111A15]/60 border border-dashed border-slate-300 dark:border-[#1E3126]">
            <Megaphone className="w-10 h-10 text-slate-400 dark:text-[#6B8575] mx-auto mb-2.5" />
            <div className="text-sm font-bold text-slate-800 dark:text-[#F2F7F4]">
              {language === 'si'
                ? 'මෙම කාණ්ඩයේ දැන්වීම් කිසිවක් නොමැත'
                : 'No advertisements in this view yet'}
            </div>
            <p className="text-xs text-slate-500 dark:text-[#8FA899] mt-1 mb-4">
              {language === 'si'
                ? 'මුල් පිටුවේ බැනරය සඳහා නව දැන්වීම් රූප උඩුගත කිරීමට පහත බොත්තම ඔබන්න.'
                : 'Upload banner images to launch a dynamic slideshow directly on the LankaBus Go homepage.'}
            </p>
            <button
              type="button"
              onClick={openNewAdForm}
              className="px-4 py-2 rounded-xl bg-emerald-600 dark:bg-[#00E676] text-white dark:text-[#04140A] text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Advertisement</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAds.map((ad, idx) => {
              const scheduleStatus = getAdvertisementScheduleStatus(ad, nowMs);
              const thumbUrl = ad.images?.[0]?.mobileImageUrl || ad.images?.[0]?.imageUrl || ad.imageUrls?.[0];

              return (
                <div
                  key={ad.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111A15] border border-slate-200 dark:border-[#1E3126] flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div className="w-28 sm:w-36 h-20 rounded-xl overflow-hidden bg-black/30 border border-slate-200 dark:border-[#1E3126] shrink-0 relative">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={ad.title}
                          className="w-full h-full object-cover object-center"
                        />
                      ) : null}
                      {ad.images.length > 1 && (
                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] font-mono font-bold">
                          +{ad.images.length}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-[#F2F7F4] truncate">
                          {ad.title}
                        </h4>
                        {renderStatusBadge(scheduleStatus)}
                      </div>

                      {ad.description && (
                        <p className="text-xs text-slate-600 dark:text-[#C5D8CD] line-clamp-2">
                          {ad.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-[#8FA899] font-mono">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-emerald-600 dark:text-[#00E676]" />
                          {ad.startDate} → {ad.endDate}
                        </span>
                        <span>{ad.images.length} image(s)</span>
                        {ad.destinationUrl && (
                          <a
                            href={ad.destinationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-600 dark:text-[#00E676] hover:underline truncate max-w-xs"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            <span className="truncate">{ad.destinationUrl}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Row Controls */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-end md:self-center">
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(ad)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 border transition-colors cursor-pointer ${
                        ad.isActive
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-[#00E676] border-emerald-500/35'
                          : 'bg-slate-200 dark:bg-[#0B110E] text-slate-700 dark:text-[#8FA899] border-slate-300 dark:border-[#1E3126]'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{ad.isActive ? 'Deactivate' : 'Activate'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void handleMoveAdOrder(ad, -1)}
                      title="Move Up"
                      className="p-2 rounded-xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === filteredAds.length - 1}
                      onClick={() => void handleMoveAdOrder(ad, 1)}
                      title="Move Down"
                      className="p-2 rounded-xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditAdForm(ad)}
                      title="Edit Advertisement"
                      className="p-2 rounded-xl bg-white dark:bg-[#0B110E] border border-slate-200 dark:border-[#1E3126] text-slate-700 dark:text-[#C5D8CD] hover:border-[#00E676]"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    {confirmDeleteId === ad.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDeleteAd(ad)}
                          className="px-2.5 py-1.5 rounded-xl bg-red-600 text-white text-[11px] font-bold"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 rounded-xl bg-slate-200 dark:bg-[#0B110E] text-xs"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(ad.id)}
                        title="Delete Advertisement"
                        className="p-2 rounded-xl bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
