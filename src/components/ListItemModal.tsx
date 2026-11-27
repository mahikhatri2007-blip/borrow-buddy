import { useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  ALLOWED_CATEGORIES,
  ITEM_CONDITIONS,
} from '../types/borrowbuddy';
import type {
  CampusItem,
  ItemCategory,
  ItemCondition,
  PriceEstimateInfo,
  PriceStatusLabel,
} from '../types/borrowbuddy';

interface ListItemModalProps {
  token: string;
  editItem?: CampusItem | null;
  onClose: () => void;
  onSaved: () => void;
}

const SAMPLE_PHOTOS: { label: string; category: ItemCategory; path: string }[] = [
  {
    label: 'USB-C Charger',
    category: 'Charger',
    path: '/src/assets/images/cat_charger_1795812488790.jpg',
  },
  {
    label: 'Scientific Calculator',
    category: 'Calculator',
    path: '/src/assets/images/cat_calculator_1795812490318.jpg',
  },
  {
    label: 'Folding Umbrella',
    category: 'Umbrella',
    path: '/src/assets/images/cat_umbrella_1795812489289.jpg',
  },
  {
    label: 'Lab Coat',
    category: 'Lab Coat',
    path: '/src/assets/images/cat_lab_coat_1795812490383.jpg',
  },
  {
    label: 'Lecture Notes',
    category: 'Notes',
    path: '/src/assets/images/cat_notes_1795812489880.jpg',
  },
];

async function imageUrlToBase64(url: string): Promise<string> {
  if (url.startsWith('data:image/')) return url;
  const resp = await fetch(url);
  const blob = await resp.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to encode image'));
    };
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(blob);
  });
}

export function ListItemModal({
  token,
  editItem,
  onClose,
  onSaved,
}: ListItemModalProps) {
  const [title, setTitle] = useState(editItem?.title || '');
  const [category, setCategory] = useState<ItemCategory>(editItem?.category || 'Charger');
  const [brand, setBrand] = useState(editItem?.brand || '');
  const [model, setModel] = useState(editItem?.model || '');
  const [description, setDescription] = useState(editItem?.description || '');
  const [condition, setCondition] = useState<ItemCondition>(editItem?.condition || 'Like New');
  const [ageHint, setAgeHint] = useState('');
  const [isAvailable, setIsAvailable] = useState(editItem?.isAvailable ?? true);
  const [preferredDuration, setPreferredDuration] = useState(
    editItem?.preferredDuration || '1-3 days'
  );
  const [additionalInstructions, setAdditionalInstructions] = useState(
    editItem?.additionalInstructions || ''
  );
  const [imageUrl, setImageUrl] = useState(
    editItem?.imageUrl || '/src/assets/images/cat_charger_1795812488790.jpg'
  );
  const [optionalInvoiceName, setOptionalInvoiceName] = useState(
    editItem?.optionalInvoiceName || ''
  );

  // Price transparency state
  const [estimatedValueInr, setEstimatedValueInr] = useState<string>(
    editItem?.priceEstimate.estimatedValueInr
      ? String(editItem.priceEstimate.estimatedValueInr)
      : ''
  );
  const [priceStatusLabel, setPriceStatusLabel] = useState<PriceStatusLabel>(
    editItem?.priceEstimate.statusLabel || 'Price Not Available'
  );
  const [priceSource, setPriceSource] = useState(
    editItem?.priceEstimate.priceSource || 'Not Yet Estimated'
  );
  const [confidenceLevel, setConfidenceLevel] = useState<
    PriceEstimateInfo['confidenceLevel']
  >(editItem?.priceEstimate.confidenceLevel || 'Unavailable');
  const [priceReasoning, setPriceReasoning] = useState(
    editItem?.priceEstimate.reasoning || ''
  );
  const [lastCheckDate, setLastCheckDate] = useState(
    editItem?.priceEstimate.lastPriceCheckDate || new Date().toISOString().slice(0, 10)
  );
  const [detectedProduct, setDetectedProduct] = useState(
    editItem?.priceEstimate.detectedProduct || ''
  );

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiNotice, setAiNotice] = useState('');
  const [ownerConfirmedDetails, setOwnerConfirmedDetails] = useState(Boolean(editItem));

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError('Image size must be under 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        setAiError('');
        setAiNotice('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAIRecognize = async () => {
    setAiError('');
    setAiNotice('');
    setAiLoading(true);
    try {
      const base64 = await imageUrlToBase64(imageUrl);
      const res = await api.recognizeItemWithAI(token, {
        imageBase64: base64,
        condition,
        ageHint,
      });

      if (!res.isSupportedCategory || !res.category) {
        setAiError(
          res.unsupportedReason ||
            'AI could not match this photo to one of the 5 supported categories (Charger, Umbrella, Notes, Lab Coat, Calculator). Please select the category and enter details manually.'
        );
      } else {
        setCategory(res.category);
        setAiNotice(
          `AI detected "${res.suggestedTitle}" (${res.category}). Review and edit any details below before confirming.`
        );
      }

      if (res.suggestedTitle) setTitle(res.suggestedTitle);
      if (res.brand) setBrand(res.brand);
      if (res.model) setModel(res.model);
      if (res.suggestedDescription) setDescription(res.suggestedDescription);

      setDetectedProduct(res.priceEstimate.detectedProduct);
      setEstimatedValueInr(
        res.priceEstimate.estimatedValueInr ? String(res.priceEstimate.estimatedValueInr) : ''
      );
      setPriceStatusLabel(res.priceEstimate.statusLabel);
      setPriceSource(res.priceEstimate.priceSource);
      setConfidenceLevel(res.priceEstimate.confidenceLevel);
      setLastCheckDate(res.priceEstimate.lastPriceCheckDate);
      setPriceReasoning(res.priceEstimate.reasoning || '');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI recognition unavailable.';
      setAiError(msg);
      setPriceStatusLabel(estimatedValueInr ? 'Manually Entered' : 'Price Not Available');
      setPriceSource('Manual Fallback Entry');
      setConfidenceLevel('Unavailable');
    } finally {
      setAiLoading(false);
    }
  };

  const handleManualPriceChange = (val: string) => {
    setEstimatedValueInr(val);
    if (val.trim() && Number(val) > 0) {
      setPriceStatusLabel('Manually Entered');
      setPriceSource('Owner Manual Entry');
      setLastCheckDate(new Date().toISOString().slice(0, 10));
    } else {
      setPriceStatusLabel('Price Not Available');
      setPriceSource('No Estimate Provided');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!ownerConfirmedDetails) {
      setError('Please confirm that the product details and condition are accurate before publishing.');
      return;
    }

    const numericVal = estimatedValueInr.trim() ? Math.round(Number(estimatedValueInr)) : null;
    const priceEstimate: PriceEstimateInfo = {
      detectedProduct: detectedProduct || title.trim(),
      brand: brand.trim() || 'Unbranded',
      model: model.trim() || 'Standard',
      estimatedValueInr: numericVal && numericVal > 0 ? numericVal : null,
      priceSource: priceSource || (numericVal ? 'Manually Entered' : 'Price Not Available'),
      lastPriceCheckDate: lastCheckDate,
      confidenceLevel: numericVal ? confidenceLevel : 'Unavailable',
      statusLabel: numericVal ? priceStatusLabel : 'Price Not Available',
      reasoning: priceReasoning || undefined,
    };

    setSaving(true);
    try {
      if (editItem) {
        await api.updateItem(token, editItem.id, {
          title,
          category,
          brand,
          model,
          description,
          condition,
          isAvailable,
          preferredDuration,
          additionalInstructions,
          priceEstimate,
        });
      } else {
        await api.createItem(token, {
          title,
          category,
          brand,
          model,
          description,
          condition,
          isAvailable,
          preferredDuration,
          additionalInstructions,
          imageUrl,
          optionalInvoiceName: optionalInvoiceName || undefined,
          priceEstimate,
        });
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save listing.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-[#E6E4F0] rounded-2xl max-w-3xl w-full p-6 sm:p-8 shadow-xl my-8">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E6E4F0]">
          <div>
            <p className="text-xs font-semibold text-violet-700">
              Smart AI Item Recognition &amp; Fair Price Estimation
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#1E1B4B]">
              {editItem ? 'Edit Listed Item' : 'List a Campus Item (Invoice-Free)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close list item modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Step A: Photo + AI Recognition */}
          <div className="bg-[#FAFAFC] border border-[#E6E4F0] rounded-2xl p-4 sm:p-5">
            <div className="grid sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-4 aspect-[4/3] rounded-xl overflow-hidden border border-[#E6E4F0] bg-white">
                <img
                  src={imageUrl}
                  alt="Selected item preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="sm:col-span-8 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1E1B4B] bg-white hover:bg-violet-50 border border-[#E6E4F0] rounded-xl cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-violet-700" />
                    <span>Upload Photo</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={handleAIRecognize}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{aiLoading ? 'Analyzing Photo...' : 'Scan Photo with AI'}</span>
                  </button>
                </div>

                {/* Quick sample photo selector for testing */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500 flex items-center gap-1">
                    <Camera className="w-3 h-3" /> Quick sample:
                  </span>
                  {SAMPLE_PHOTOS.map((sp) => (
                    <button
                      key={sp.label}
                      type="button"
                      onClick={() => {
                        setImageUrl(sp.path);
                        setCategory(sp.category);
                      }}
                      className="px-2 py-0.5 rounded-md bg-white border border-[#E6E4F0] hover:border-violet-400 text-slate-700 cursor-pointer"
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  No purchase bill required. AI attempts to detect category, brand, model, and
                  condition-adjusted replacement value in INR—or lets you enter details manually.
                </p>
              </div>
            </div>

            {aiError && (
              <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{aiError}</span>
              </div>
            )}
            {aiNotice && (
              <div className="mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{aiNotice}</span>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Form Fields */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Item Name *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Samsung 25W PD Fast Charger"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category (5 Allowed Categories Only) *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0] bg-white"
              >
                {ALLOWED_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Samsung, Casio, Wildcraft, Handwritten"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Model</label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="e.g. EP-TA800 / FX-991EX"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Item Condition *
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ItemCondition)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0] bg-white"
              >
                {ITEM_CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Approx. Age (Optional, helps AI fair pricing)
              </label>
              <input
                type="text"
                value={ageHint}
                onChange={(e) => setAgeHint(e.target.value)}
                placeholder="e.g. 6 months old"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Preferred Borrowing Duration
              </label>
              <input
                type="text"
                value={preferredDuration}
                onChange={(e) => setPreferredDuration(e.target.value)}
                placeholder="e.g. 1-3 days"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Availability Status
              </label>
              <select
                value={isAvailable ? 'available' : 'unavailable'}
                onChange={(e) => setIsAvailable(e.target.value === 'available')}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0] bg-white"
              >
                <option value="available">Available for Requests</option>
                <option value="unavailable">Unavailable (Paused)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description *
            </label>
            <textarea
              required
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe working condition, included accessories, or course subject for notes..."
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Additional Pickup / Care Instructions
              </label>
              <input
                type="text"
                value={additionalInstructions}
                onChange={(e) => setAdditionalInstructions(e.target.value)}
                placeholder="e.g. Pickup near Central Library, dry umbrella before folding"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Purchase Invoice / Bill (Optional — Not Required)
              </label>
              <label className="flex items-center justify-between px-3.5 py-2 text-xs rounded-xl border border-dashed border-[#E6E4F0] bg-[#FAFAFC] cursor-pointer hover:border-violet-400">
                <span className="flex items-center gap-2 text-slate-600 truncate">
                  <FileText className="w-4 h-4 text-violet-700 shrink-0" />
                  {optionalInvoiceName || 'Attach optional receipt (PDF/Image)'}
                </span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setOptionalInvoiceName(f.name);
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Transparent Replacement Value Card */}
          <div className="p-4 rounded-xl bg-violet-50/40 border border-violet-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1E1B4B]">
                Estimated Replacement Value Transparency (INR)
              </span>
              <span className="text-xs font-mono font-semibold text-violet-700">
                Status: {priceStatusLabel} · Confidence: {confidenceLevel}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Estimated Value in ₹ INR (Leave blank for Notes / N/A)
                </label>
                <input
                  type="number"
                  min={0}
                  value={estimatedValueInr}
                  onChange={(e) => handleManualPriceChange(e.target.value)}
                  placeholder="e.g. 800 or blank if unavailable"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0] bg-white font-mono tabular-nums"
                />
              </div>
              <div className="text-xs text-slate-600 space-y-1">
                <p>
                  <strong>Source:</strong> {priceSource}
                </p>
                <p>
                  <strong>Last Checked:</strong> <span className="font-mono">{lastCheckDate}</span>
                </p>
                {priceReasoning && <p className="text-slate-500">{priceReasoning}</p>}
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={ownerConfirmedDetails}
                onChange={(e) => setOwnerConfirmedDetails(e.target.checked)}
                className="mt-0.5 accent-violet-700"
              />
              <span>
                I confirm the detected/entered product details, condition ({condition}), and
                replacement estimate status are accurate to publish.
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-[#E6E4F0] hover:bg-slate-50 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : editItem ? 'Save Changes' : 'Publish Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
