import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Lock,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { CAMPUS_LOCATIONS, ITEM_CATEGORIES } from '../data/demoData';
import { analyzeItemWithAI } from '../services/api';
import { useReclaim } from '../services/store';
import { MatchRecord, ReportType } from '../types';
import { AgentPipelinePanel } from './AgentPipelinePanel';

interface ReportItemFormProps {
  mode: ReportType;
}

function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image canvas.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export const ReportItemForm: React.FC<ReportItemFormProps> = ({ mode }) => {
  const { submitReport, setView, setSelectedMatchId, isOrchestrating, showToast } = useReclaim();

  const isLost = mode === 'lost';
  const nowDefault = new Date().toISOString().slice(0, 16).replace('T', ' ');

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<string>(ITEM_CATEGORIES[0]);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [sampleImageUrl, setSampleImageUrl] = useState<string>('');
  const [dragActive, setDragActive] = useState(false);
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('');
  const [brand, setBrand] = useState('');
  const [visibleFeatures, setVisibleFeatures] = useState('');
  const [location, setLocation] = useState<string>(CAMPUS_LOCATIONS[0]);
  const [customLocation, setCustomLocation] = useState('');
  const [dateTime, setDateTime] = useState(nowDefault);
  const [privateDetails, setPrivateDetails] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [analyzing, setAnalyzing] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [resultBanner, setResultBanner] = useState<{
    itemName: string;
    matches: MatchRecord[];
    aiError?: string;
  } | null>(null);

  const handleLoadSample = () => {
    setErrors({});
    setSubmitError(null);
    setAiNote(null);
    setResultBanner(null);
    if (isLost) {
      setItemName('Sage Mint Insulated Water Bottle (24oz)');
      setCategory('Drinkware');
      setSampleImageUrl('/src/assets/images/item_mint_bottle_1796717074600.jpg');
      setImagePreview('');
      setColor('Sage Mint');
      setBrand('Oak & Ash');
      setVisibleFeatures('Matte mint powder coat, black twist loop lid');
      setDescription(
        'Left my matte sage-mint 24oz stainless steel water bottle with a black loop cap on the stone bench near the Science Commons coffee counter.'
      );
      setLocation('Science Commons — Coffee Counter');
      setDateTime('2026-12-08 08:45');
      setPrivateDetails(
        'Bottom base has a small dent near the rim and a clear vinyl sticker of a mountain ridge on the lower back.'
      );
    } else {
      setItemName('Graphite TI-84 Graphing Calculator & Kraft Notebook');
      setCategory('Books & Notes');
      setSampleImageUrl('/src/assets/images/item_graphing_calc_1796717074522.jpg');
      setImagePreview('');
      setColor('Graphite Black');
      setBrand('Texas Instruments');
      setVisibleFeatures('Graphite faceplate, blue and white function keys, kraft paper notebook');
      setDescription(
        'Found a dark graphite TI-84 Plus CE calculator tucked beside a brown kraft paper notebook on the stone benches in Central Quad.'
      );
      setLocation('Central Quad — Stone Benches');
      setDateTime('2026-12-07 16:30');
    }
  };

  const processFile = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((prev) => ({ ...prev, image: 'Please select a JPG, PNG, or WebP image.' }));
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setImagePreview(dataUrl);
      setSampleImageUrl('');
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.image;
        return copy;
      });
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        image: err instanceof Error ? err.message : 'Unable to preview image.',
      }));
    }
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    await processFile(e.target.files?.[0]);
  };

  const handleDrop = async (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragActive(false);
    await processFile(e.dataTransfer.files?.[0]);
  };

  const handleAnalyzeWithAI = async () => {
    if (!imagePreview && !sampleImageUrl && !itemName.trim() && !description.trim()) {
      setAiNote('Upload an image or enter a brief item name/description first.');
      return;
    }
    setAnalyzing(true);
    setAiNote(null);
    try {
      const effectiveLoc = location === '__custom' ? customLocation.trim() : location;
      const res = await analyzeItemWithAI({
        imageDataUrl: imagePreview || undefined,
        imageUrl: !imagePreview && sampleImageUrl ? sampleImageUrl : undefined,
        itemName: itemName.trim() || undefined,
        description: description.trim() || undefined,
        location: effectiveLoc,
        dateTime,
      });
      if (res.suggestedName && !itemName.trim()) setItemName(res.suggestedName);
      if (res.category && ITEM_CATEGORIES.includes(res.category as (typeof ITEM_CATEGORIES)[number])) {
        setCategory(res.category);
      }
      if (res.color && !color.trim()) setColor(res.color);
      if (res.brand && !brand.trim()) setBrand(res.brand);
      if (res.visibleFeatures && !visibleFeatures.trim()) setVisibleFeatures(res.visibleFeatures);
      if (res.summary && !description.trim()) setDescription(res.summary);
      setAiNote(
        'Agents 1 & 2 extracted verifiable visual and text attributes. Review before submitting.'
      );
      showToast({
        title: 'AI extraction complete',
        description: 'Review the pre-filled item attributes before submitting.',
        variant: 'info',
      });
    } catch (err) {
      setAiNote(err instanceof Error ? err.message : 'AI inspection failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (itemName.trim().length < 2) next.itemName = 'Enter an item name (at least 2 characters).';
    if (!category) next.category = 'Select a category.';
    if (description.trim().length < 10) {
      next.description = 'Provide a clear description (at least 10 characters).';
    }
    if (!color.trim()) next.color = 'Specify the primary color.';
    if (isLost && !brand.trim()) next.brand = 'Enter brand or write "Unbranded".';
    if (!isLost && visibleFeatures.trim().length < 5) {
      next.visibleFeatures = 'Describe visible features (scratches, logos, accessories).';
    }
    const effectiveLoc = location === '__custom' ? customLocation.trim() : location;
    if (effectiveLoc.length < 2) next.location = 'Specify the campus location.';
    if (dateTime.trim().length < 4) next.dateTime = 'Provide approximate date and time.';
    if (isLost && privateDetails.trim().length < 8) {
      next.privateDetails =
        'Provide private identifying details only you know (at least 8 characters).';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    const effectiveLoc = location === '__custom' ? customLocation.trim() : location;
    setSubmitting(true);
    try {
      const res = await submitReport({
        type: mode,
        itemName: itemName.trim(),
        category,
        imageDataUrl: imagePreview || undefined,
        imageUrl: !imagePreview && sampleImageUrl ? sampleImageUrl : undefined,
        description: description.trim(),
        color: color.trim(),
        brand: brand.trim() || 'Unspecified',
        visibleFeatures: visibleFeatures.trim(),
        location: effectiveLoc,
        dateTime: dateTime.trim(),
        privateDetails: isLost ? privateDetails.trim() : undefined,
      });

      setResultBanner({
        itemName: res.report.itemName,
        matches: res.createdMatches,
        aiError: res.aiError,
      });

      showToast({
        title: `${isLost ? 'Lost' : 'Found'} report saved`,
        description:
          res.createdMatches.length > 0
            ? `AI Match Detective ranked ${res.createdMatches.length} candidate pair(s).`
            : 'Report indexed and monitored across campus.',
        variant: 'success',
      });

      setItemName('');
      setImagePreview('');
      setSampleImageUrl('');
      setDescription('');
      setColor('');
      setBrand('');
      setVisibleFeatures('');
      setPrivateDetails('');
      setAiNote(null);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save report.');
    } finally {
      setSubmitting(false);
    }
  };

  const activePreviewUrl = imagePreview || sampleImageUrl;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAF0] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#6558D3] uppercase">
            {isLost ? 'Owner Lost Intake' : 'Campus Found Intake'}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#202433]">
            {isLost ? 'Report a Lost Item' : 'Report a Found Item'}
          </h1>
          <p className="mt-1 text-sm text-[#777D8C]">
            {isLost
              ? 'Analyzes image & text, ranks top 3 found candidates, and protects private ownership details.'
              : 'Runs reverse matching against open lost reports without exposing owner vault secrets.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadSample}
          className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-[#EAEAF0] bg-white px-3.5 py-2 text-xs font-semibold text-[#202433] transition hover:border-[#6558D3] hover:text-[#6558D3] sm:self-auto"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#6558D3]" />
          Load Sample {isLost ? 'Lost' : 'Found'} Item
        </button>
      </div>

      {(isOrchestrating || resultBanner) && <AgentPipelinePanel />}

      {resultBanner && (
        <div className="rounded-2xl border border-[#259B72]/30 bg-[#EAF7F2] p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#259B72]" />
            <div className="flex-1">
              <h2 className="font-display text-sm font-bold text-[#202433]">
                Report saved for &ldquo;{resultBanner.itemName}&rdquo;
              </h2>
              {resultBanner.aiError ? (
                <p className="mt-1 text-xs text-amber-800">
                  Report was saved, though orchestration encountered an issue: {resultBanner.aiError}
                </p>
              ) : resultBanner.matches.length > 0 ? (
                <div className="mt-1.5 space-y-1">
                  <p className="text-xs text-[#202433]/85">
                    Match Detective ranked top{' '}
                    <span className="font-semibold">{resultBanner.matches.length}</span> candidate
                    match(es) and triggered notifications:
                  </p>
                  <ul className="space-y-0.5 font-mono text-xs text-[#202433] tabular-nums">
                    {resultBanner.matches.map((m, i) => (
                      <li key={m.id}>
                        #{i + 1} · {m.confidence}% (
                        {m.confidence >= 80
                          ? 'High priority match'
                          : m.confidence >= 60
                          ? 'Possible match'
                          : 'Low priority, keep searching'}
                        )
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="mt-1 text-xs text-[#202433]/85">
                  Your report is indexed and monitored by the Recovery Coordinator.
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2.5">
                {resultBanner.matches.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMatchId(resultBanner.matches[0].id);
                      setView('matching');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#6558D3] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#5548C2]"
                  >
                    Inspect AI Match
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setView('dashboard')}
                  className="rounded-xl border border-[#EAEAF0] bg-white px-3.5 py-2 text-xs font-medium text-[#202433] transition hover:bg-[#F8F8F6]"
                >
                  Return to Overview
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Image Upload + AI Extraction */}
        <section className="space-y-4 rounded-2xl border border-[#EAEAF0] bg-white p-6 lg:col-span-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#202433]">
              Item Visual {isLost ? '(Optional)' : '(Recommended)'}
            </h2>
            <p className="mt-1 text-xs text-[#777D8C]">
              Upload a clear photo so Image Intelligence can extract visible shape, color, and
              markings.
            </p>
          </div>

          {activePreviewUrl ? (
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#EAEAF0] bg-[#F8F8F6]">
              <img
                src={activePreviewUrl}
                alt="Uploaded item preview"
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => {
                  setImagePreview('');
                  setSampleImageUrl('');
                }}
                aria-label="Remove uploaded image"
                className="absolute top-2.5 right-2.5 rounded-lg bg-[#202433]/80 p-1.5 text-white transition hover:bg-[#202433]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`flex aspect-[4/3] w-full cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition ${
                dragActive
                  ? 'border-[#6558D3] bg-[#F1F0FA]'
                  : 'border-[#EAEAF0] bg-[#F8F8F6] hover:border-[#6558D3]/60'
              }`}
            >
              <span className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#6558D3] shadow-2xs">
                <Upload className="h-4.5 w-4.5" />
              </span>
              <span className="text-xs font-semibold text-[#202433]">
                Drag &amp; drop or click to upload
              </span>
              <span className="mt-1 text-[11px] text-[#777D8C]">JPG, PNG, or WebP up to 3MB</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageSelect}
                className="hidden"
              />
            </label>
          )}

          {errors.image && <p className="text-xs text-rose-600">{errors.image}</p>}

          <button
            type="button"
            onClick={handleAnalyzeWithAI}
            disabled={analyzing}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#6558D3]/30 bg-[#F1F0FA] px-4 py-2.5 text-xs font-semibold text-[#6558D3] transition hover:bg-[#E7E5F8] disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {analyzing ? 'Running Agents 1 & 2...' : 'Extract Details with AI Agents'}
          </button>

          {aiNote && <p className="text-xs leading-relaxed text-[#777D8C]">{aiNote}</p>}
        </section>

        {/* Right Column: Clean Form Fields */}
        <section className="space-y-6 rounded-2xl border border-[#EAEAF0] bg-white p-6 sm:p-7 lg:col-span-8">
          <div className="space-y-4">
            <h2 className="border-b border-[#EAEAF0] pb-2 font-display text-sm font-semibold text-[#202433]">
              Item Details
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`${mode}-name`}
                  className="mb-1.5 block text-xs font-semibold text-[#202433]"
                >
                  Item Name *
                </label>
                <input
                  id={`${mode}-name`}
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder={
                    isLost ? 'e.g., Sony WH-1000XM5 Headphones' : 'e.g., Navy Wireless Headphones'
                  }
                  className="w-full rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2.5 text-sm text-[#202433] focus:border-[#6558D3] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6558D3]/15"
                />
                {errors.itemName && <p className="mt-1 text-xs text-rose-600">{errors.itemName}</p>}
              </div>

              <div>
                <label
                  htmlFor={`${mode}-cat`}
                  className="mb-1.5 block text-xs font-semibold text-[#202433]"
                >
                  Category *
                </label>
                <select
                  id={`${mode}-cat`}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2.5 text-sm text-[#202433] focus:border-[#6558D3] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6558D3]/15"
                >
                  {ITEM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                {errors.category && <p className="mt-1 text-xs text-rose-600">{errors.category}</p>}
              </div>

              <div>
                <label
                  htmlFor={`${mode}-color`}
                  className="mb-1.5 block text-xs font-semibold text-[#202433]"
                >
                  Primary Color *
                </label>
                <input
                  id={`${mode}-color`}
                  type="text"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  placeholder="e.g., Midnight Navy, Sage Mint, Charcoal"
                  className="w-full rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2.5 text-sm text-[#202433] focus:border-[#6558D3] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6558D3]/15"
                />
                {errors.color && <p className="mt-1 text-xs text-rose-600">{errors.color}</p>}
              </div>

              <div>
                <label
                  htmlFor={`${mode}-brand`}
                  className="mb-1.5 block text-xs font-semibold text-[#202433]"
                >
                  {isLost ? 'Brand / Model *' : 'Brand (if visible)'}
                </label>
                <input
                  id={`${mode}-brand`}
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g., Sony, Apple, Bellroy, Oak & Ash"
                  className="w-full rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2.5 text-sm text-[#202433] focus:border-[#6558D3] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6558D3]/15"
                />
                {errors.brand && <p className="mt-1 text-xs text-rose-600">{errors.brand}</p>}
              </div>
            </div>

            {!isLost && (
              <div>
                <label
                  htmlFor="found-features"
                  className="mb-1.5 block text-xs font-semibold text-[#202433]"
                >
                  Visible Features &amp; Condition *
                </label>
                <input
                  id="found-features"
                  type="text"
                  value={visibleFeatures}
                  onChange={(e) => setVisibleFeatures(e.target.value)}
                  placeholder="e.g., Brushed silver sliders, slight scuff on left cup, zipper pocket"
                  className="w-full rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2.5 text-sm text-[#202433] focus:border-[#6558D3] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6558D3]/15"
                />
                {errors.visibleFeatures && (
                  <p className="mt-1 text-xs text-rose-600">{errors.visibleFeatures}</p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor={`${mode}-desc`}
                className="mb-1.5 block text-xs font-semibold text-[#202433]"
              >
                Description *
              </label>
              <textarea
                id={`${mode}-desc`}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  isLost
                    ? 'Describe where you were sitting or walking and any outer details...'
                    : 'Describe where the item was discovered and where it is currently held...'
                }
                className="w-full resize-y rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2.5 text-sm text-[#202433] focus:border-[#6558D3] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6558D3]/15"
              />
              {errors.description && (
                <p className="mt-1 text-xs text-rose-600">{errors.description}</p>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="border-b border-[#EAEAF0] pb-2 font-display text-sm font-semibold text-[#202433]">
              Campus Location &amp; Time
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`${mode}-loc`}
                  className="mb-1.5 block text-xs font-semibold text-[#202433]"
                >
                  {isLost ? 'Last Seen Location *' : 'Found Location *'}
                </label>
                <select
                  id={`${mode}-loc`}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2.5 text-sm text-[#202433] focus:border-[#6558D3] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6558D3]/15"
                >
                  {CAMPUS_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                  <option value="__custom">Other campus location...</option>
                </select>
                {location === '__custom' && (
                  <input
                    type="text"
                    value={customLocation}
                    onChange={(e) => setCustomLocation(e.target.value)}
                    placeholder="Enter building and room/area"
                    className="mt-2 w-full rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2 text-sm text-[#202433] focus:border-[#6558D3] focus:bg-white focus:outline-none"
                  />
                )}
                {errors.location && <p className="mt-1 text-xs text-rose-600">{errors.location}</p>}
              </div>

              <div>
                <label
                  htmlFor={`${mode}-dt`}
                  className="mb-1.5 block text-xs font-semibold text-[#202433]"
                >
                  {isLost ? 'Date & Approximate Time *' : 'Date & Time Found *'}
                </label>
                <input
                  id={`${mode}-dt`}
                  type="text"
                  value={dateTime}
                  onChange={(e) => setDateTime(e.target.value)}
                  placeholder="YYYY-MM-DD HH:MM"
                  className="w-full rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2.5 font-mono text-sm text-[#202433] focus:border-[#6558D3] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6558D3]/15"
                />
                {errors.dateTime && <p className="mt-1 text-xs text-rose-600">{errors.dateTime}</p>}
              </div>
            </div>
          </div>

          {isLost && (
            <div className="rounded-2xl border border-[#EAEAF0] bg-[#F8F8F6] p-5">
              <div className="mb-1.5 flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#6558D3]" />
                <label htmlFor="lost-private" className="text-xs font-bold text-[#202433]">
                  Private Identifying Details (Only You Know) *
                </label>
              </div>
              <p className="mb-3 text-xs leading-relaxed text-[#777D8C]">
                Stored in an isolated owner-only vault. Never disclosed to finders or public campus
                listings. Used solely by Agent 4 for blind ownership verification.
              </p>
              <textarea
                id="lost-private"
                rows={2}
                value={privateDetails}
                onChange={(e) => setPrivateDetails(e.target.value)}
                placeholder="e.g., Crescent moon sticker inside right hinge, Bluetooth name 'Maya-WH1000', lockscreen photo, initials inside battery cover..."
                className="w-full resize-y rounded-xl border border-[#EAEAF0] bg-white px-3.5 py-2.5 text-sm text-[#202433] focus:border-[#6558D3] focus:outline-none focus:ring-2 focus:ring-[#6558D3]/15"
              />
              {errors.privateDetails && (
                <p className="mt-1 text-xs text-rose-600">{errors.privateDetails}</p>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-[#EAEAF0] pt-4">
            <button
              type="button"
              onClick={() => setView('dashboard')}
              className="rounded-xl border border-[#EAEAF0] bg-white px-4 py-2.5 text-sm font-medium text-[#202433] transition hover:bg-[#F8F8F6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#6558D3] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5548C2] disabled:opacity-60"
            >
              {submitting
                ? 'Orchestrating 5 Agents...'
                : isLost
                ? 'Submit Lost Report'
                : 'Submit Found Report'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </form>
    </div>
  );
};
