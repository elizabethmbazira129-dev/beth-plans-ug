import { useEffect, useState } from 'react';
import {
  Check,
  Eye,
  ImagePlus,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ALLOWED_PORTFOLIO_IMAGE_TYPES,
  MAX_PORTFOLIO_IMAGE_BYTES,
  containsPortfolioContactInfo,
  saveOwnProviderPortfolio,
  uploadPortfolioImage,
} from '../client/firestoreService';
import {
  CATALOGS,
  DISTRICTS,
  safeArray,
  type CatalogId,
  type District,
  type PortfolioPackage,
  type ProviderPortfolio,
  type ProviderProfile,
} from '../shared/types';
import { PortfolioShowcaseCard } from './PortfolioShowcaseCard';

interface ProviderPortfolioEditorProps {
  providerProfile: ProviderProfile;
  existingPortfolio: ProviderPortfolio | null;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function ProviderPortfolioEditor({
  providerProfile,
  existingPortfolio,
  onNotify,
}: ProviderPortfolioEditorProps) {
  const [previewMode, setPreviewMode] = useState(false);

  const [businessName, setBusinessName] = useState(
    existingPortfolio?.businessName || providerProfile.businessName || ''
  );
  const [logoUrl, setLogoUrl] = useState(existingPortfolio?.logoUrl || '');
  const [logoPublicId, setLogoPublicId] = useState(existingPortfolio?.logoPublicId || '');
  const [bio, setBio] = useState(
    existingPortfolio?.bio || providerProfile.description || ''
  );
  const [catalog, setCatalog] = useState<CatalogId>(
    existingPortfolio?.catalog || providerProfile.catalog || 'food'
  );
  const [districtsServed, setDistrictsServed] = useState<District[]>(
    existingPortfolio?.districtsServed || [providerProfile.district || 'Kampala']
  );
  const [yearsExperience, setYearsExperience] = useState(
    String(existingPortfolio?.yearsExperience || providerProfile.yearsExperience || 1)
  );
  const [eventsCompleted, setEventsCompleted] = useState(
    String(existingPortfolio?.eventsCompleted ?? 0)
  );
  const [workPhotos, setWorkPhotos] = useState<string[]>(
    safeArray<string>(existingPortfolio?.workPhotos)
  );
  const [workPhotoPublicIds, setWorkPhotoPublicIds] = useState<string[]>(
    safeArray<string>(existingPortfolio?.workPhotoPublicIds)
  );
  const [startingPriceUgx, setStartingPriceUgx] = useState(
    String(existingPortfolio?.startingPriceUgx || 500000)
  );
  const [maxPriceUgx, setMaxPriceUgx] = useState(
    String(existingPortfolio?.maxPriceUgx || 3500000)
  );
  const [samplePackages, setSamplePackages] = useState<PortfolioPackage[]>(
    safeArray<PortfolioPackage>(existingPortfolio?.samplePackages)
  );
  const [registrationNumber, setRegistrationNumber] = useState(
    existingPortfolio?.registrationNumber || ''
  );
  const [licensingBody, setLicensingBody] = useState(
    existingPortfolio?.licensingBody || 'URSB & KCCA Trading Licence'
  );

  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [logoUploadProgress, setLogoUploadProgress] = useState(0);
  const [isUploadingWork, setIsUploadingWork] = useState(false);
  const [workUploadProgress, setWorkUploadProgress] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Sync form when Firestore portfolio loads for the first time
  useEffect(() => {
    if (!existingPortfolio) return;
    setBusinessName(existingPortfolio.businessName);
    setLogoUrl(existingPortfolio.logoUrl);
    setLogoPublicId(existingPortfolio.logoPublicId || '');
    setBio(existingPortfolio.bio);
    setCatalog(existingPortfolio.catalog);
    setDistrictsServed(safeArray<District>(existingPortfolio.districtsServed));
    setYearsExperience(String(existingPortfolio.yearsExperience));
    setEventsCompleted(String(existingPortfolio.eventsCompleted));
    setWorkPhotos(safeArray<string>(existingPortfolio.workPhotos));
    setWorkPhotoPublicIds(safeArray<string>(existingPortfolio.workPhotoPublicIds));
    setStartingPriceUgx(String(existingPortfolio.startingPriceUgx));
    setMaxPriceUgx(String(existingPortfolio.maxPriceUgx));
    setSamplePackages(safeArray<PortfolioPackage>(existingPortfolio.samplePackages));
    setRegistrationNumber(existingPortfolio.registrationNumber);
    setLicensingBody(existingPortfolio.licensingBody);
  }, [existingPortfolio]);

  const validateImageFile = (file: File): string | null => {
    if (
      !ALLOWED_PORTFOLIO_IMAGE_TYPES.includes(
        file.type as (typeof ALLOWED_PORTFOLIO_IMAGE_TYPES)[number]
      )
    ) {
      return `"${file.name}" rejected: only JPG, PNG, or WEBP images are allowed.`;
    }
    if (file.size <= 0 || file.size > MAX_PORTFOLIO_IMAGE_BYTES) {
      return `"${file.name}" exceeds the 5 MB file size limit.`;
    }
    return null;
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setFormError(err);
      onNotify(err, 'error');
      return;
    }

    try {
      setFormError('');
      setIsUploadingLogo(true);
      setLogoUploadProgress(0);
      const uploaded = await uploadPortfolioImage(
        providerProfile.uid,
        'logo',
        file,
        (percent) => setLogoUploadProgress(percent)
      );
      setLogoUrl(uploaded.secure_url);
      setLogoPublicId(uploaded.public_id);
      onNotify('Business logo uploaded.', 'success');
    } catch (uploadErr) {
      const msg = uploadErr instanceof Error ? uploadErr.message : 'Unable to upload logo.';
      setFormError(msg);
      onNotify(msg, 'error');
    } finally {
      setIsUploadingLogo(false);
      setLogoUploadProgress(0);
    }
  };

  const handleWorkPhotosUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = 10 - workPhotos.length;
    if (remainingSlots <= 0) {
      onNotify('Maximum of 10 past-work photos reached. Remove one to upload another.', 'error');
      return;
    }
    const batchFiles = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      onNotify(`Only ${remainingSlots} photo slot(s) remaining (max 10).`, 'info');
    }

    for (const file of batchFiles) {
      const err = validateImageFile(file);
      if (err) {
        setFormError(err);
        onNotify(err, 'error');
        return;
      }
    }

    try {
      setFormError('');
      setIsUploadingWork(true);
      setWorkUploadProgress(0);
      const uploadedUrls: string[] = [];
      const uploadedPublicIds: string[] = [];
      for (let i = 0; i < batchFiles.length; i += 1) {
        const file = batchFiles[i];
        const uploaded = await uploadPortfolioImage(
          providerProfile.uid,
          'work',
          file,
          (percent) => {
            const overall = Math.round(((i + percent / 100) / batchFiles.length) * 100);
            setWorkUploadProgress(overall);
          }
        );
        uploadedUrls.push(uploaded.secure_url);
        uploadedPublicIds.push(uploaded.public_id);
      }
      setWorkPhotos((prev) => [...safeArray<string>(prev), ...uploadedUrls].slice(0, 10));
      setWorkPhotoPublicIds((prev) =>
        [...safeArray<string>(prev), ...uploadedPublicIds].slice(0, 10)
      );
      onNotify(`Uploaded ${uploadedUrls.length} past-work photo(s) cleanly.`, 'success');
    } catch (uploadErr) {
      const msg =
        uploadErr instanceof Error ? uploadErr.message : 'Unable to upload work photos.';
      setFormError(msg);
      onNotify(msg, 'error');
    } finally {
      setIsUploadingWork(false);
      setWorkUploadProgress(0);
    }
  };

  const removeWorkPhoto = (idx: number) => {
    setWorkPhotos((prev) => safeArray<string>(prev).filter((_, i) => i !== idx));
    setWorkPhotoPublicIds((prev) => safeArray<string>(prev).filter((_, i) => i !== idx));
  };

  const toggleDistrict = (d: District) => {
    setDistrictsServed((prev) => {
      const current = safeArray<District>(prev);
      if (current.includes(d)) {
        if (current.length <= 1) return current;
        return current.filter((item) => item !== d);
      }
      return [...current, d];
    });
  };

  const addPackageRow = () => {
    if (samplePackages.length >= 6) return;
    setSamplePackages((prev) => [
      ...safeArray<PortfolioPackage>(prev),
      { name: '', description: '', startingUgx: Number(startingPriceUgx) || 500000 },
    ]);
  };

  const updatePackageRow = (idx: number, patch: Partial<PortfolioPackage>) => {
    setSamplePackages((prev) =>
      safeArray<PortfolioPackage>(prev).map((pkg, i) =>
        i === idx ? { ...pkg, ...patch } : pkg
      )
    );
  };

  const removePackageRow = (idx: number) => {
    setSamplePackages((prev) => safeArray<PortfolioPackage>(prev).filter((_, i) => i !== idx));
  };

  const handleSavePortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    try {
      setIsSaving(true);
      await saveOwnProviderPortfolio(providerProfile, existingPortfolio, {
        businessName,
        logoUrl,
        logoPublicId: logoPublicId || undefined,
        bio,
        catalog,
        districtsServed,
        yearsExperience: Number(yearsExperience),
        eventsCompleted: Number(eventsCompleted),
        workPhotos,
        workPhotoPublicIds: workPhotoPublicIds.length > 0 ? workPhotoPublicIds : undefined,
        startingPriceUgx: Number(startingPriceUgx),
        maxPriceUgx: Number(maxPriceUgx || startingPriceUgx),
        samplePackages,
        registrationNumber,
        licensingBody,
      });
      onNotify(
        existingPortfolio
          ? 'Portfolio updated successfully.'
          : 'Portfolio published for Admin verification.',
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save portfolio.';
      setFormError(msg);
      onNotify(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const hasLiveContactWarning =
    containsPortfolioContactInfo(businessName) ||
    containsPortfolioContactInfo(bio) ||
    containsPortfolioContactInfo(registrationNumber) ||
    containsPortfolioContactInfo(licensingBody);

  const previewPortfolio: ProviderPortfolio = {
    uid: providerProfile.uid,
    businessName: businessName || providerProfile.businessName,
    logoUrl,
    bio: bio || 'Preview your business bio here (minimum 20 characters).',
    catalog,
    districtsServed: districtsServed.length > 0 ? districtsServed : ['Kampala'],
    yearsExperience: Number(yearsExperience) || 1,
    eventsCompleted: Number(eventsCompleted) || 0,
    workPhotos,
    startingPriceUgx: Number(startingPriceUgx) || 50000,
    maxPriceUgx: Number(maxPriceUgx) || Number(startingPriceUgx) || 50000,
    samplePackages,
    registrationNumber: registrationNumber || 'URSB-PENDING',
    licensingBody: licensingBody || 'URSB & KCCA Trading Licence',
    verified: Boolean(existingPortfolio?.verified),
    verifiedAt: existingPortfolio?.verifiedAt || null,
    createdAt: existingPortfolio?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return (
    <div className="space-y-6">
      {/* Status & Mode Bar */}
      <div className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[var(--theme-accent-text)]">Provider Portfolio</span>
            <span aria-hidden="true">·</span>
            {existingPortfolio?.verified ? (
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--theme-primary)]">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--theme-accent)]" aria-hidden="true" />
                <span>Admin Verified</span>
              </span>
            ) : (
              <span className="font-medium text-[var(--theme-accent-text)]">
                {existingPortfolio
                  ? 'Saved — Awaiting Admin Verification'
                  : 'Not Created Yet'}
              </span>
            )}
          </div>
          <h2 className="text-xl font-extrabold text-[var(--theme-primary)]">
            Manage Your Public Portfolio
          </h2>
          <p className="text-xs text-[var(--theme-ink-muted)]">
            Only BETH EVENTS UG Admin and customers assigned to your requests can view this portfolio.
            Never include phone numbers, emails, or WhatsApp contacts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPreviewMode((p) => !p)}
          className="min-h-[44px] inline-flex items-center gap-2 border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] text-[var(--theme-primary)] text-xs font-bold px-4 py-2.5 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Eye className="w-4 h-4 text-[var(--theme-accent)]" aria-hidden="true" />
          <span>{previewMode ? 'Back to Editor' : 'Preview Portfolio'}</span>
        </button>
      </div>

      {previewMode ? (
        <PortfolioShowcaseCard portfolio={previewPortfolio} />
      ) : (
        <form
          onSubmit={handleSavePortfolio}
          noValidate
          className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-6 sm:p-8 space-y-8 shadow-sm"
        >
          {/* 1. Identity & Logo */}
          <div className="space-y-4">
            <h3 className="text-base font-bold text-[var(--theme-primary)]">
              01. Business Identity &amp; Logo
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-4 space-y-2">
                <span className="block text-xs font-semibold text-[var(--theme-ink)]">
                  Business Logo (JPG/PNG/WEBP, max 5 MB) *
                </span>
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] overflow-hidden flex items-center justify-center shrink-0">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt="Business logo preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Upload className="w-5 h-5 text-[var(--theme-ink-muted)]" aria-hidden="true" />
                    )}
                  </div>
                  <label
                    className={`min-h-[44px] inline-flex items-center gap-2 bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] text-white text-xs font-bold px-3.5 py-2.5 rounded-xl transition-colors ${
                      isUploadingLogo ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'
                    }`}
                  >
                    {isUploadingLogo ? (
                      <Loader2 className="w-4 h-4 text-white animate-spin" aria-hidden="true" />
                    ) : (
                      <ImagePlus className="w-4 h-4 text-white" aria-hidden="true" />
                    )}
                    <span>
                      {isUploadingLogo
                        ? logoUploadProgress > 0
                          ? `Uploading... ${logoUploadProgress}%`
                          : 'Uploading...'
                        : logoUrl
                          ? 'Replace Logo'
                          : 'Upload Logo'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={isUploadingLogo}
                      onChange={handleLogoUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="pf-biz-name"
                  className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                >
                  Business Name *
                </label>
                <input
                  id="pf-biz-name"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  maxLength={100}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="pf-catalog"
                  className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                >
                  Primary Catalog *
                </label>
                <select
                  id="pf-catalog"
                  value={catalog}
                  onChange={(e) => setCatalog(e.target.value as CatalogId)}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                >
                  {safeArray(CATALOGS).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="pf-bio"
                className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
              >
                Portfolio Bio &amp; Specialties (20–1,200 chars; no phone/email/WhatsApp) *
              </label>
              <textarea
                id="pf-bio"
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={1200}
                placeholder="Describe your signature setups, team capacity, equipment quality, and culinary or staging standards..."
                required
                className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
              />
              {hasLiveContactWarning && (
                <p role="alert" className="text-xs font-semibold text-red-700 dark:text-rose-300 mt-1">
                  Contact warning: Remove phone numbers, email addresses, or WhatsApp references
                  before saving.
                </p>
              )}
            </div>
          </div>

          {/* 2. Coverage, Track Record & Licence */}
          <div className="space-y-4 pt-6 border-t border-[var(--theme-border)]">
            <h3 className="text-base font-bold text-[var(--theme-primary)]">
              02. Districts Served, Experience &amp; Business Registration
            </h3>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[var(--theme-ink)]">
                Districts Served (select 1–20) *
              </span>
              <div className="flex flex-wrap gap-2">
                {safeArray(DISTRICTS).map((d) => {
                  const selected = districtsServed.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleDistrict(d)}
                      aria-pressed={selected}
                      className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                        selected
                          ? 'border-[var(--theme-accent)] bg-[var(--theme-card-subtle)] text-[var(--theme-primary)]'
                          : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-ink)] hover:bg-[var(--theme-card-subtle)]/50'
                      }`}
                    >
                      {selected && (
                        <Check className="w-3.5 h-3.5 text-[var(--theme-accent)]" aria-hidden="true" />
                      )}
                      <span>{d}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label
                  htmlFor="pf-years"
                  className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                >
                  Years of Experience *
                </label>
                <input
                  id="pf-years"
                  type="number"
                  min={1}
                  max={60}
                  value={yearsExperience}
                  onChange={(e) => setYearsExperience(e.target.value)}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="pf-completed"
                  className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                >
                  Events Completed *
                </label>
                <input
                  id="pf-completed"
                  type="number"
                  min={0}
                  max={10000}
                  value={eventsCompleted}
                  onChange={(e) => setEventsCompleted(e.target.value)}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="pf-reg"
                  className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                >
                  URSB / Licence Number *
                </label>
                <input
                  id="pf-reg"
                  type="text"
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value)}
                  placeholder="e.g. URSB-BN-2021-4821"
                  maxLength={80}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="pf-body"
                  className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                >
                  Licensing Authority *
                </label>
                <input
                  id="pf-body"
                  type="text"
                  value={licensingBody}
                  onChange={(e) => setLicensingBody(e.target.value)}
                  placeholder="e.g. URSB & KCCA Trading Licence"
                  maxLength={100}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
              </div>
            </div>
          </div>

          {/* 3. UGX Pricing Range & Sample Packages */}
          <div className="space-y-4 pt-6 border-t border-[var(--theme-border)]">
            <h3 className="text-base font-bold text-[var(--theme-primary)]">
              03. Indicative Pricing Range &amp; Sample Packages
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="pf-min-ugx"
                  className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                >
                  Starting From (UGX) *
                </label>
                <input
                  id="pf-min-ugx"
                  type="number"
                  min={50000}
                  step={50000}
                  value={startingPriceUgx}
                  onChange={(e) => setStartingPriceUgx(e.target.value)}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
              </div>
              <div>
                <label
                  htmlFor="pf-max-ugx"
                  className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                >
                  Typical Upper Range (UGX) *
                </label>
                <input
                  id="pf-max-ugx"
                  type="number"
                  min={50000}
                  step={50000}
                  value={maxPriceUgx}
                  onChange={(e) => setMaxPriceUgx(e.target.value)}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--theme-ink)]">
                  Sample Packages (optional, up to 6)
                </span>
                {samplePackages.length < 6 && (
                  <button
                    type="button"
                    onClick={addPackageRow}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--theme-accent-text)] hover:text-[var(--theme-primary)] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add Package</span>
                  </button>
                )}
              </div>

              {samplePackages.map((pkg, idx) => (
                <div
                  key={idx}
                  className="bg-[var(--theme-bg)] border border-[var(--theme-border)] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-start"
                >
                  <div className="sm:col-span-4">
                    <input
                      type="text"
                      placeholder="Package name (e.g. Executive 200-Guest Buffet)"
                      aria-label={`Package ${idx + 1} name`}
                      value={pkg.name}
                      maxLength={80}
                      onChange={(e) => updatePackageRow(idx, { name: e.target.value })}
                      className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-2 text-xs font-semibold text-[var(--theme-ink)]"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      placeholder="Short description of inclusions"
                      aria-label={`Package ${idx + 1} description`}
                      value={pkg.description}
                      maxLength={240}
                      onChange={(e) => updatePackageRow(idx, { description: e.target.value })}
                      className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-2 text-xs text-[var(--theme-ink)]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="number"
                      min={50000}
                      step={50000}
                      aria-label={`Package ${idx + 1} UGX price`}
                      value={pkg.startingUgx}
                      onChange={(e) =>
                        updatePackageRow(idx, { startingUgx: Number(e.target.value) })
                      }
                      className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-2 text-xs font-mono-tabular text-[var(--theme-ink)]"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removePackageRow(idx)}
                      aria-label={`Remove package ${idx + 1}`}
                      className="p-2 text-[var(--theme-ink-muted)] hover:text-red-700 dark:hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Past Work Gallery (5-10 Photos) */}
          <div className="space-y-4 pt-6 border-t border-[var(--theme-border)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--theme-primary)]">
                  04. Past Work Photos (5 to 10 required) *
                </h3>
                <p className="text-xs text-[var(--theme-ink-muted)]">
                  JPG, PNG, or WEBP only · Max 5 MB per photo (compressed automatically on upload)
                </p>
              </div>
              <span
                className={`font-mono-tabular text-xs font-bold ${
                  workPhotos.length >= 5 && workPhotos.length <= 10
                    ? 'text-[var(--theme-primary)]'
                    : 'text-[var(--theme-accent-text)]'
                }`}
              >
                {workPhotos.length} / 10 photos (min 5)
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {workPhotos.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-card-subtle)]"
                >
                  <img
                    src={url}
                    alt={`Uploaded past work ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeWorkPhoto(idx)}
                    aria-label={`Remove past work photo ${idx + 1}`}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-[#171717]/80 text-white hover:bg-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              {workPhotos.length < 10 && (
                <label
                  className={`aspect-[4/3] rounded-xl border-2 border-dashed border-[var(--theme-border)] bg-[var(--theme-bg)] hover:border-[var(--theme-accent)] flex flex-col items-center justify-center p-3 text-center transition-colors ${
                    isUploadingWork ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  {isUploadingWork ? (
                    <Loader2
                      className="w-6 h-6 text-[var(--theme-accent)] mb-1.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <ImagePlus
                      className="w-6 h-6 text-[var(--theme-accent)] mb-1.5"
                      aria-hidden="true"
                    />
                  )}
                  <span className="text-xs font-bold text-[var(--theme-primary)]">
                    {isUploadingWork
                      ? workUploadProgress > 0
                        ? `Uploading... ${workUploadProgress}%`
                        : 'Uploading...'
                      : 'Add Work Photos'}
                  </span>
                  <span className="text-[11px] text-[var(--theme-ink-muted)] mt-0.5">
                    Select 1 or more
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={isUploadingWork}
                    onChange={handleWorkPhotosUpload}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
            >
              {formError}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-[var(--theme-border)]">
            <p className="text-xs text-[var(--theme-ink-muted)]">
              Admin verification status is preserved when you edit your portfolio details.
            </p>
            <button
              type="submit"
              disabled={isSaving || isUploadingLogo || isUploadingWork || hasLiveContactWarning}
              className="min-h-[48px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-50 text-white font-bold text-sm px-7 py-3 rounded-xl shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSaving
                ? 'Saving Portfolio...'
                : existingPortfolio
                  ? 'Save Portfolio Changes'
                  : 'Create Portfolio'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
