'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import api from '@/lib/axios';
import { uploadAdminImage } from '@/lib/admin-upload';
import AdminNumberInput from '@/components/admin/AdminNumberInput';
import ImageCropInline from '@/components/admin/ImageCropInline';
import { HOME_HERO_IMAGE_HEIGHT, HOME_HERO_IMAGE_WIDTH } from '@/lib/hero-image';
import { Save, RefreshCcw, Download, Upload, Package } from 'lucide-react';
import { withPublicOrigin } from '@/lib/url';
import type { Review } from '@/lib/reviews';
import type { SocialAdminSettings, SocialBundleImportResult, SocialStatus } from '@/lib/social';

interface WhyChooseMeCard {
  title: string;
  description: string;
}

interface SiteSettings {
  home_hero_title: string;
  home_hero_subtitle: string;
  home_static_image: string;
  home_featured_review_ids: number[];
  why_choose_me_cards: WhyChooseMeCard[];
  about_content: string;
  about_image: string;
  contact_email: string;
  contact_phone: string;
  wechat_id: string;
  contact_location: string;
  wechat_qr_image: string;
  whatsapp_qr_image: string;
  social_tiktok: string;
  social_instagram: string;
  social_xiaohongshu: string;
  social_youtube: string;
  social_x: string;
  footer_title: string;
  footer_description: string;
  icp_number: string;
  public_security_beian: string;
}

const defaultWhyChooseMeCards: WhyChooseMeCard[] = [
  {
    title: 'Local Insider, Deeper Access',
    description: 'I grew up here and stay current with the city’s hidden lanes, best viewpoints, and real local food spots.',
  },
  {
    title: 'Smart, Flexible Itineraries',
    description: 'Routes are built around your pace and interests, with real-time adjustments to weather, crowds, and energy.',
  },
  {
    title: 'Service That Feels Personal',
    description: 'Clear communication, thoughtful details, and a calm, friendly pace so you feel cared for at every step.',
  },
];

const defaultSettings: SiteSettings = {
  home_hero_title: 'Private Tour Guide in Guangzhou',
  home_hero_subtitle: 'Explore historic Cantonese alleys, Pearl River views, and authentic local food with Janet.',
  home_static_image: '',
  home_featured_review_ids: [0, 0, 0, 0],
  why_choose_me_cards: defaultWhyChooseMeCards,
  about_content: '',
  about_image: '',
  contact_email: 'janet@example.com',
  contact_phone: '+86 123 4567 8901',
  wechat_id: 'janet_tours',
  contact_location: 'Guangzhou, China',
  wechat_qr_image: '',
  whatsapp_qr_image: '',
  social_tiktok: '',
  social_instagram: '',
  social_xiaohongshu: '',
  social_youtube: '',
  social_x: '',
  footer_title: 'Private tours with clear local guidance.',
  footer_description: 'Your personal private tour guide in Guangzhou — hidden lanes, local Cantonese food, and tailored itineraries.',
  icp_number: '',
  public_security_beian: '',
};

const defaultSocialSettings: SocialAdminSettings = {
  instagram: {
    username: '',
    profile_url: '',
    post_limit: 12,
    account_id: '',
    client_id: '',
    client_secret: '',
    redirect_uri: '',
    access_token: '',
    refresh_token: '',
  },
  tiktok: {
    username: '',
    profile_url: '',
    post_limit: 12,
    account_id: '',
    client_id: '',
    client_secret: '',
    redirect_uri: '',
    access_token: '',
    refresh_token: '',
  },
};

const defaultSocialStatus: SocialStatus = {
  instagram: {
    configured: false,
    connected: false,
    username: '',
    item_count: 0,
    last_sync_at: '',
    last_sync_error: '',
  },
  tiktok: {
    configured: false,
    connected: false,
    username: '',
    item_count: 0,
    last_sync_at: '',
    last_sync_error: '',
  },
};

function normalizeFeaturedReviewIds(value: unknown) {
  const values = Array.isArray(value) ? value : [];
  const ids = values
    .map((item) => Number(item))
    .filter((item) => Number.isInteger(item) && item > 0)
    .slice(0, 4);

  while (ids.length < 4) {
    ids.push(0);
  }

  return ids;
}

function normalizeWhyChooseMeCards(value: unknown) {
  const rawCards = Array.isArray(value) ? value : [];
  const cards = rawCards.slice(0, 3).map((item, index) => {
    const fallback = defaultWhyChooseMeCards[index];
    return {
      title: typeof item?.title === 'string' ? item.title : fallback.title,
      description: typeof item?.description === 'string' ? item.description : fallback.description,
    };
  });

  while (cards.length < 3) {
    cards.push(defaultWhyChooseMeCards[cards.length]);
  }

  return cards;
}

export default function SettingsAdmin() {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [homeStaticCropFile, setHomeStaticCropFile] = useState<File | null>(null);
  const [syncingPlatform, setSyncingPlatform] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [exportingBundle, setExportingBundle] = useState(false);
  const [importingBundle, setImportingBundle] = useState(false);
  const [bundleFeedback, setBundleFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(defaultSettings);
  const [socialSettings, setSocialSettings] = useState<SocialAdminSettings>(defaultSocialSettings);
  const [socialStatus, setSocialStatus] = useState<SocialStatus>(defaultSocialStatus);
  const activeReviews = reviews.filter((review) => review.is_active !== false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const [settingsRes, reviewsRes, socialSettingsRes, socialStatusRes, socialConfigRes] = await Promise.all([
          api.get('/api/config/site_settings').catch(() => null),
          api.get('/api/admin/reviews').catch(() => null),
          api.get('/api/admin/social/settings').catch(() => null),
          api.get('/api/admin/social/status').catch(() => null),
          api.get('/api/config/social_settings').catch(() => null),
        ]);

        if (settingsRes?.data) {
          const parsed = typeof settingsRes.data === 'string' ? JSON.parse(settingsRes.data) : settingsRes.data;
          const parsedWithoutLegacyTourSettings = {
            ...((parsed && typeof parsed === 'object' ? parsed : {}) as Record<string, unknown>),
          };
          delete parsedWithoutLegacyTourSettings.tour_price_suffix;
          delete parsedWithoutLegacyTourSettings.tour_minimum_notice;
          delete parsedWithoutLegacyTourSettings.tour_cancellation_policy;
          setSettings({
            ...defaultSettings,
            ...parsedWithoutLegacyTourSettings,
            home_featured_review_ids: normalizeFeaturedReviewIds(parsedWithoutLegacyTourSettings?.home_featured_review_ids),
            why_choose_me_cards: normalizeWhyChooseMeCards(parsedWithoutLegacyTourSettings?.why_choose_me_cards),
          });
        }

        const reviewPayload = reviewsRes?.data;
        const reviewList = Array.isArray(reviewPayload)
          ? reviewPayload
          : Array.isArray(reviewPayload?.data)
            ? reviewPayload.data
            : Array.isArray(reviewPayload?.list)
              ? reviewPayload.list
              : [];
        setReviews(reviewList);
        const socialSettingsPayload = socialSettingsRes?.data || socialConfigRes?.data;
        if (socialSettingsPayload) {
          setSocialSettings({
            instagram: { ...defaultSocialSettings.instagram, ...socialSettingsPayload.instagram },
            tiktok: { ...defaultSocialSettings.tiktok, ...socialSettingsPayload.tiktok },
          });
        }
        if (socialStatusRes?.data) {
          setSocialStatus({
            instagram: { ...defaultSocialStatus.instagram, ...socialStatusRes.data.instagram },
            tiktok: { ...defaultSocialStatus.tiktok, ...socialStatusRes.data.tiktok },
          });
        }
      } catch (err) {
        console.log('No existing settings found, using defaults');
      }
    };
    fetchSettings();
  }, []);

  const handleAboutImageUpload = async (file?: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadAdminImage(file);
      setSettings((prev) => ({ ...prev, about_image: url }));
    } catch (err) {
      alert('Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const handleHomeStaticImageUpload = async (file?: File | null) => {
    if (!file) return;
    setHomeStaticCropFile(file);
  };

  const handleCroppedHomeStaticImageUpload = async (file: File) => {
    setUploading(true);
    try {
      const url = await uploadAdminImage(file);
      setSettings((prev) => ({ ...prev, home_static_image: url }));
      setHomeStaticCropFile(null);
    } catch (err) {
      alert('Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const handleContactQrUpload = async (field: 'wechat_qr_image' | 'whatsapp_qr_image', file?: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadAdminImage(file);
      setSettings((prev) => ({ ...prev, [field]: url }));
    } catch (err) {
      alert('Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const settingsPayload = { ...(settings as SiteSettings & Record<string, unknown>) };
      delete settingsPayload.tour_price_suffix;
      delete settingsPayload.tour_minimum_notice;
      delete settingsPayload.tour_cancellation_policy;
      await Promise.all([
        api.put('/api/admin/config/site_settings', {
          value: JSON.stringify(settingsPayload)
        }),
        api.put('/api/admin/config/social_settings', {
          value: JSON.stringify(socialSettings)
        }),
        api.put('/api/admin/config/about', {
          value: JSON.stringify({
            name: 'Janet',
            bio: settings.about_content,
            image: settings.about_image || '/images/janet.jpg'
          })
        }),
      ]);

      const statusRes = await api.get('/api/admin/social/status').catch(() => null);
      if (statusRes?.data) {
        setSocialStatus({
          instagram: { ...defaultSocialStatus.instagram, ...statusRes.data.instagram },
          tiktok: { ...defaultSocialStatus.tiktok, ...statusRes.data.tiktok },
        });
      }
      alert('Settings saved successfully!');
    } catch (err: unknown) {
      const message =
        typeof err === 'object' && err !== null && 'response' in err
          ? ((err as { response?: { data?: { error?: string } } }).response?.data?.error || 'Failed to save settings')
          : 'Failed to save settings';
      alert(message);
    } finally {
      setLoading(false);
    }
  };

  const updateFeaturedReview = (index: number, value: string) => {
    const next = [...settings.home_featured_review_ids];
    next[index] = Number.parseInt(value, 10) || 0;
    setSettings({ ...settings, home_featured_review_ids: next });
  };

  const updateWhyChooseMeCard = (index: number, field: keyof WhyChooseMeCard, value: string) => {
    const next = settings.why_choose_me_cards.map((card, cardIndex) =>
      cardIndex === index ? { ...card, [field]: value } : card,
    );
    setSettings({ ...settings, why_choose_me_cards: next });
  };

  const updateSocialPlatform = (
    platform: 'instagram' | 'tiktok',
    field: keyof SocialAdminSettings['instagram'],
    value: string | number
  ) => {
    const nextValue =
      field === 'post_limit'
        ? Math.max(1, Math.min(24, typeof value === 'number' ? value : Number.parseInt(value, 10) || 12))
        : value;

    setSocialSettings((prev) => ({
      ...prev,
      [platform]: {
        ...prev[platform],
        [field]: nextValue,
      },
    }));
  };

  const handleSocialSync = async (platform: 'instagram' | 'tiktok' | 'all') => {
    setSyncingPlatform(platform);
    setSyncFeedback(null);
    try {
      await api.put('/api/admin/config/social_settings', {
        value: JSON.stringify(socialSettings)
      });
      await api.post('/api/admin/social/sync', { platform }, { timeout: 120_000 });
      setSyncFeedback({
        type: 'success',
        text: `Social sync completed for ${platform}.`,
      });
    } catch (err: unknown) {
      let message = 'Social sync failed';
      if (axios.isAxiosError(err)) {
        const backendError = (err.response?.data as { error?: string } | undefined)?.error;
        if (backendError) {
          message = backendError;
        } else if (err.response?.status) {
          message = `Request failed with HTTP ${err.response.status}${err.response.status >= 500 ? ' (proxy/server timeout or upstream error; check backend logs)' : ''}`;
        } else if (err.message) {
          message = err.message;
        }
      }
      setSyncFeedback({ type: 'error', text: message });
    } finally {
      const statusRes = await api.get('/api/admin/social/status').catch(() => null);
      if (statusRes?.data) {
        setSocialStatus({
          instagram: { ...defaultSocialStatus.instagram, ...statusRes.data.instagram },
          tiktok: { ...defaultSocialStatus.tiktok, ...statusRes.data.tiktok },
        });
      }
      setSyncingPlatform(null);
    }
  };

  const handleExportSocialBundle = async (scope: 'all' | 'instagram' | 'tiktok' = 'all') => {
    setExportingBundle(true);
    setBundleFeedback(null);
    try {
      const response = await api.get('/api/admin/social/export', {
        params: { scope },
        responseType: 'blob',
      });

      const disposition = String(response.headers['content-disposition'] || '');
      const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
      const fallbackStamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
      const filename = filenameMatch?.[1] || `tour-janet-social-${scope}-${fallbackStamp}.zip`;

      const blob = new Blob([response.data], { type: 'application/zip' });
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(blobUrl);

      setBundleFeedback({
        type: 'success',
        text: `Exported offline bundle: ${filename}`,
      });
    } catch (err: unknown) {
      let message = 'Failed to export social bundle';
      if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
        try {
          const text = (await err.response.data.text()).trim();
          try {
            const parsed = JSON.parse(text) as { error?: string };
            if (parsed?.error) message = parsed.error;
            else if (text) message = `HTTP ${err.response.status}: ${text}`;
          } catch {
            if (text) message = `HTTP ${err.response.status}: ${text}`;
          }
        } catch {
          if (err.response?.status) message = `Failed to export social bundle (HTTP ${err.response.status})`;
        }
      } else if (axios.isAxiosError(err)) {
        message =
          (err.response?.data as { error?: string } | undefined)?.error ||
          (err.response?.status ? `Failed to export social bundle (HTTP ${err.response.status})` : err.message || message);
      }
      setBundleFeedback({ type: 'error', text: message });
    } finally {
      setExportingBundle(false);
    }
  };

  const handleImportSocialBundle = async (file?: File | null) => {
    if (!file) return;

    const confirmed = window.confirm(
      'Importing this .zip bundle will delete existing social cards and local images for the platform(s) included in the bundle and overwrite them with the imported data (and sync non-empty Profile URLs to Footer links). Continue?'
    );
    if (!confirmed) return;

    setImportingBundle(true);
    setBundleFeedback(null);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await api.post<{
        message: string;
        result: SocialBundleImportResult;
        status?: SocialStatus;
        settings?: SocialAdminSettings;
      }>('/api/admin/social/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const result = res.data.result;
      if (res.data.status) {
        setSocialStatus({
          instagram: { ...defaultSocialStatus.instagram, ...res.data.status.instagram },
          tiktok: { ...defaultSocialStatus.tiktok, ...res.data.status.tiktok },
        });
      }
      if (res.data.settings) {
        const nextSocial = {
          instagram: { ...defaultSocialSettings.instagram, ...res.data.settings.instagram },
          tiktok: { ...defaultSocialSettings.tiktok, ...res.data.settings.tiktok },
        };
        setSocialSettings(nextSocial);

        if (result?.footer_links_synced) {
          setSettings((prev) => ({
            ...prev,
            social_instagram:
              (result.scope === 'all' || result.scope === 'instagram') && nextSocial.instagram.profile_url
                ? nextSocial.instagram.profile_url
                : prev.social_instagram,
            social_tiktok:
              (result.scope === 'all' || result.scope === 'tiktok') && nextSocial.tiktok.profile_url
                ? nextSocial.tiktok.profile_url
                : prev.social_tiktok,
          }));
        }
      }

      setBundleFeedback({
        type: 'success',
        text: `Imported (${result.scope}): Instagram ${result.instagram_count} items, TikTok ${result.tiktok_count} items, ${result.assets_imported} images saved, ${result.removed_old_assets} obsolete images cleaned${result.footer_links_synced ? ', Footer links synced.' : '.'}`,
      });
    } catch (err: unknown) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data as { error?: string } | undefined)?.error || 'Failed to import social bundle'
        : 'Failed to import social bundle';
      setBundleFeedback({ type: 'error', text: message });
    } finally {
      setImportingBundle(false);
    }
  };

  return (
    <div>
      <h1 className="font-display text-2xl font-bold text-slate-950 mb-8">Site Settings</h1>

      <form onSubmit={handleSave} className="space-y-8">
        <section className="admin-panel p-8">
          <h2 className="font-display text-lg font-bold mb-6 border-b border-[#e2eceb] pb-3 text-[#0f766e]">Home Page (Hero Section)</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Hero Title</label>
              <input
                type="text"
                value={settings.home_hero_title}
                onChange={(e) => setSettings({ ...settings, home_hero_title: e.target.value })}
                className="w-full px-4 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Hero Subtitle</label>
              <textarea
                rows={2}
                value={settings.home_hero_subtitle}
                onChange={(e) => setSettings({ ...settings, home_hero_subtitle: e.target.value })}
                className="w-full px-4 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Home Static Image</label>
              <div className="flex flex-col md:flex-row gap-4 md:items-center">
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={(e) => handleHomeStaticImageUpload(e.target.files?.[0])}
                  className="w-full md:w-auto"
                />
                <input
                  type="text"
                  value={settings.home_static_image}
                  onChange={(e) => setSettings({ ...settings, home_static_image: e.target.value })}
                  placeholder="Or paste image URL"
                  className="flex-1 px-4 py-2"
                />
              </div>
              <p className="text-xs text-gray-500 mt-2">Upload image will open an inline crop area here. Target size: 1920 × 720px, matching the current desktop homepage hero window.</p>
              {homeStaticCropFile && (
                <ImageCropInline
                  file={homeStaticCropFile}
                  title="Crop Home Hero Image"
                  outputWidth={HOME_HERO_IMAGE_WIDTH}
                  outputHeight={HOME_HERO_IMAGE_HEIGHT}
                  onCancel={() => setHomeStaticCropFile(null)}
                  onConfirm={handleCroppedHomeStaticImageUpload}
                />
              )}
              {settings.home_static_image && (
                <div className="mt-4">
                  <img
                    src={withPublicOrigin(settings.home_static_image)}
                    alt="Home static preview"
                    className="w-full max-w-[720px] aspect-[8/3] rounded-2xl object-cover object-top border"
                  />
                </div>
              )}
              <p className="text-xs text-gray-500 mt-2">Used as homepage hero image when no carousel image is configured.</p>
            </div>
          </div>
        </section>

        <section className="admin-panel p-8">
          <h2 className="font-display text-lg font-bold mb-6 border-b border-[#e2eceb] pb-3 text-[#0f766e]">About Me</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Guide Avatar</label>
              <div className="flex flex-col md:flex-row gap-4 md:items-center">
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={(e) => handleAboutImageUpload(e.target.files?.[0])}
                  className="w-full md:w-auto"
                />
                <input
                  type="text"
                  value={settings.about_image}
                  onChange={(e) => setSettings({ ...settings, about_image: e.target.value })}
                  placeholder="Or paste image URL"
                  className="flex-1 px-4 py-2"
                />
              </div>
              {settings.about_image && (
                <div className="mt-4">
                  <img
                    src={withPublicOrigin(settings.about_image)}
                    alt="About preview"
                    className="w-32 h-32 rounded-2xl object-cover border"
                  />
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Introduction Content</label>
              <textarea
                rows={6}
                value={settings.about_content}
                onChange={(e) => setSettings({ ...settings, about_content: e.target.value })}
                className="w-full px-4 py-2"
                placeholder="Tell your story..."
              />
            </div>
          </div>
        </section>

        <section className="admin-panel p-8">
          <h2 className="font-display text-lg font-bold mb-6 border-b border-[#e2eceb] pb-3 text-[#0f766e]">Why Choose Me Cards</h2>
          <div className="space-y-5">
            <div>
              <p className="text-sm text-slate-700">Edit the 3 cards shown in the Why Choose Me section on the homepage.</p>
              <p className="text-xs text-slate-500 mt-1">Card order here matches the homepage display order.</p>
            </div>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
              {settings.why_choose_me_cards.map((card, index) => (
                <div key={index} className="rounded-2xl border border-[#e2eceb] bg-[#f2f8f7]/70 p-5">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0f766e]">Card {index + 1}</h3>
                  <div className="mt-4 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Title</label>
                      <input
                        type="text"
                        value={card.title}
                        onChange={(e) => updateWhyChooseMeCard(index, 'title', e.target.value)}
                        className="w-full px-4 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                      <textarea
                        rows={5}
                        value={card.description}
                        onChange={(e) => updateWhyChooseMeCard(index, 'description', e.target.value)}
                        className="w-full px-4 py-2"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="admin-panel p-8">
          <h2 className="font-display text-lg font-bold mb-6 border-b border-[#e2eceb] pb-3 text-[#0f766e]">Home Page Reviews</h2>
          <div className="space-y-5">
            <div>
              <p className="text-sm text-gray-700">Choose the 4 review cards shown below the Why Choose Me section on the homepage.</p>
              <p className="text-xs text-gray-500 mt-1">Only active reviews can be selected here. Leaving a slot empty will fall back to the next active review automatically.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {settings.home_featured_review_ids.map((reviewId, index) => (
                <div key={index}>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Review Card {index + 1}
                  </label>
                  <select
                    value={reviewId}
                    onChange={(e) => updateFeaturedReview(index, e.target.value)}
                    className="w-full px-4 py-2"
                  >
                    <option value={0}>Auto select</option>
                    {activeReviews.map((review) => (
                      <option key={review.id} value={review.id}>
                        {review.username} · {review.country || 'Unknown country'} · {review.review_date ? review.review_date.slice(0, 7) : 'No date'}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="admin-panel p-8">
          <div className="flex flex-col gap-4 border-b border-[#e2eceb] pb-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0f766e]">Social Integrations</h2>
              <p className="mt-1 text-sm text-slate-500">
                Add the Instagram or TikTok profile URL below, then sync the latest posts used by the homepage social carousels.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => handleSocialSync('instagram')}
                disabled={syncingPlatform !== null}
                className="btn-secondary px-4 py-2 text-sm disabled:opacity-60"
              >
                {syncingPlatform === 'instagram' ? 'Syncing Instagram...' : 'Sync Instagram'}
              </button>
              <button
                type="button"
                onClick={() => handleSocialSync('tiktok')}
                disabled={syncingPlatform !== null}
                className="btn-secondary px-4 py-2 text-sm disabled:opacity-60"
              >
                {syncingPlatform === 'tiktok' ? 'Syncing TikTok...' : 'Sync TikTok'}
              </button>
              <button
                type="button"
                onClick={() => handleSocialSync('all')}
                disabled={syncingPlatform !== null}
                className="btn-primary px-4 py-2 text-sm disabled:opacity-60"
              >
                {syncingPlatform === 'all' ? 'Syncing All...' : 'Sync All'}
              </button>
            </div>
          </div>

          {syncFeedback && (
            <div
              className={`mt-5 rounded-xl border px-4 py-3 text-sm break-words ${
                syncFeedback.type === 'success'
                  ? 'border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e]'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {syncFeedback.text}
            </div>
          )}

          <div className="mt-5 rounded-2xl border border-[#e2eceb] bg-[#f2f8f7]/80 p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f0fdfa] text-[#0d9488] ring-1 ring-[#99f6e4]">
                  <Package size={18} />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-950">Offline Bundle Transfer (.zip)</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    Sync on a connected machine and export a single .zip package (cards, links &amp; local images), then import it on a no-proxy server to cleanly wipe obsolete files and overwrite with the latest data.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleExportSocialBundle('all')}
                  disabled={exportingBundle || importingBundle}
                  className="btn-secondary inline-flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-60"
                >
                  <Download size={16} />
                  {exportingBundle ? 'Exporting...' : 'Export Bundle (.zip)'}
                </button>
                <label
                  className={`btn-primary inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-sm ${
                    importingBundle || exportingBundle ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  <Upload size={16} />
                  <span>{importingBundle ? 'Importing...' : 'Import & Overwrite (.zip)'}</span>
                  <input
                    type="file"
                    accept=".zip,application/zip"
                    disabled={importingBundle || exportingBundle}
                    className="hidden"
                    onChange={(event) => {
                      const selectedFile = event.target.files?.[0] || null;
                      event.target.value = '';
                      void handleImportSocialBundle(selectedFile);
                    }}
                  />
                </label>
              </div>
            </div>

            {bundleFeedback && (
              <div
                className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                  bundleFeedback.type === 'success'
                    ? 'border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e]'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {bundleFeedback.text}
              </div>
            )}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
            {(['instagram', 'tiktok'] as const).map((platform) => {
              const platformSettings = socialSettings[platform];
              const platformStatus = socialStatus[platform];
              const title = platform === 'instagram' ? 'Instagram' : 'TikTok';
              const profilePlaceholder =
                platform === 'instagram'
                  ? 'https://www.instagram.com/yourhandle/'
                  : 'https://www.tiktok.com/@yourhandle';

              return (
                <div key={platform} className="rounded-2xl border border-[#e2eceb] bg-[#f2f8f7]/70 p-5 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-950">{title}</h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Configured: {platformStatus.configured ? 'Yes' : 'No'} · Connected: {platformStatus.connected ? 'Yes' : 'No'} · Items: {platformStatus.item_count}
                      </p>
                    </div>
                    <div className="text-right text-xs text-slate-500">
                      <div>{platformStatus.username || 'No username set'}</div>
                      <div>{platformStatus.last_sync_at ? `Last sync: ${platformStatus.last_sync_at}` : 'Not synced yet'}</div>
                    </div>
                  </div>

                  {platformStatus.last_sync_error && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                      {platformStatus.last_sync_error}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4">
                    <div className="rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-4 py-3 text-sm text-[#0f766e]">
                      Save the profile URL first, then use the sync buttons above to refresh the homepage feed. Other platform credentials are no longer required here.
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Profile URL</label>
                      <input
                        type="url"
                        value={platformSettings.profile_url}
                        onChange={(e) => updateSocialPlatform(platform, 'profile_url', e.target.value)}
                        className="w-full px-4 py-2"
                        placeholder={profilePlaceholder}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Sync Item Count</label>
                      <AdminNumberInput
                        key={`${platform}-post-limit`}
                        min={1}
                        max={24}
                        step={1}
                        fallbackValue={1}
                        value={platformSettings.post_limit}
                        onValueChange={(value) => updateSocialPlatform(platform, 'post_limit', value)}
                        className="w-full px-4 py-2"
                      />
                      <p className="mt-1 text-xs text-gray-500">Range: 1-24. This controls how many posts are fetched per sync.</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="admin-panel p-8">
          <h2 className="font-display text-lg font-bold mb-6 border-b border-[#e2eceb] pb-3 text-[#0f766e]">Contact Information</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Location</label>
              <input
                type="text"
                value={settings.contact_location}
                onChange={(e) => setSettings({ ...settings, contact_location: e.target.value })}
                className="w-full px-4 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
              <input
                type="email"
                value={settings.contact_email}
                onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })}
                className="w-full px-4 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">WhatsApp</label>
              <input
                type="text"
                value={settings.contact_phone}
                onChange={(e) => setSettings({ ...settings, contact_phone: e.target.value })}
                className="w-full px-4 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">WeChat ID</label>
              <input
                type="text"
                value={settings.wechat_id}
                onChange={(e) => setSettings({ ...settings, wechat_id: e.target.value })}
                className="w-full px-4 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">WeChat QR</label>
              <div className="flex flex-col gap-4">
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={(e) => handleContactQrUpload('wechat_qr_image', e.target.files?.[0])}
                  className="w-full"
                />
                <input
                  type="text"
                  value={settings.wechat_qr_image}
                  onChange={(e) => setSettings({ ...settings, wechat_qr_image: e.target.value })}
                  placeholder="Or paste image URL"
                  className="w-full px-4 py-2"
                />
                {settings.wechat_qr_image && (
                  <img
                    src={withPublicOrigin(settings.wechat_qr_image)}
                    alt="WeChat QR preview"
                    className="h-32 w-32 rounded-2xl border object-contain bg-white"
                  />
                )}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">WhatsApp QR</label>
              <div className="flex flex-col gap-4">
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={(e) => handleContactQrUpload('whatsapp_qr_image', e.target.files?.[0])}
                  className="w-full"
                />
                <input
                  type="text"
                  value={settings.whatsapp_qr_image}
                  onChange={(e) => setSettings({ ...settings, whatsapp_qr_image: e.target.value })}
                  placeholder="Or paste image URL"
                  className="w-full px-4 py-2"
                />
                {settings.whatsapp_qr_image && (
                  <img
                    src={withPublicOrigin(settings.whatsapp_qr_image)}
                    alt="WhatsApp QR preview"
                    className="h-32 w-32 rounded-2xl border object-contain bg-white"
                  />
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="admin-panel p-8">
          <h2 className="font-display text-lg font-bold mb-6 border-b border-[#e2eceb] pb-3 text-[#0f766e]">Footer Social Links</h2>
          <div className="mb-6 grid grid-cols-1 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Footer Title</label>
              <input
                type="text"
                value={settings.footer_title}
                onChange={(e) => setSettings({ ...settings, footer_title: e.target.value })}
                className="w-full px-4 py-2"
                placeholder="Private tours with clear local guidance."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Footer Description</label>
              <textarea
                rows={3}
                value={settings.footer_description}
                onChange={(e) => setSettings({ ...settings, footer_description: e.target.value })}
                className="w-full px-4 py-2"
                placeholder="Your personal private tour guide in Guangzhou."
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">TikTok</label>
              <input
                type="url"
                value={settings.social_tiktok}
                onChange={(e) => setSettings({ ...settings, social_tiktok: e.target.value })}
                className="w-full px-4 py-2"
                placeholder="https://www.tiktok.com/@yourhandle"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Instagram</label>
              <input
                type="url"
                value={settings.social_instagram}
                onChange={(e) => setSettings({ ...settings, social_instagram: e.target.value })}
                className="w-full px-4 py-2"
                placeholder="https://www.instagram.com/yourhandle"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">YouTube</label>
              <input
                type="url"
                value={settings.social_youtube}
                onChange={(e) => setSettings({ ...settings, social_youtube: e.target.value })}
                className="w-full px-4 py-2"
                placeholder="https://www.youtube.com/@yourchannel"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">X</label>
              <input
                type="url"
                value={settings.social_x}
                onChange={(e) => setSettings({ ...settings, social_x: e.target.value })}
                className="w-full px-4 py-2"
                placeholder="https://x.com/yourhandle"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">Xiaohongshu</label>
              <input
                type="url"
                value={settings.social_xiaohongshu}
                onChange={(e) => setSettings({ ...settings, social_xiaohongshu: e.target.value })}
                className="w-full px-4 py-2"
                placeholder="https://www.xiaohongshu.com/user/profile/..."
              />
            </div>
          </div>
        </section>

        <section className="admin-panel p-8">
          <h2 className="font-display text-lg font-bold mb-6 border-b border-[#e2eceb] pb-3 text-[#0f766e]">Footer Filing</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">ICP Registration Number</label>
              <input
                type="text"
                value={settings.icp_number}
                onChange={(e) => setSettings({ ...settings, icp_number: e.target.value })}
                className="w-full px-4 py-2"
                placeholder="e.g. 粤ICP备12345678号"
              />
              <p className="text-xs text-gray-500 mt-2">Shown in the site footer, links to the MIIT备案 site.</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Public Security Filing Number</label>
              <input
                type="text"
                value={settings.public_security_beian}
                onChange={(e) => setSettings({ ...settings, public_security_beian: e.target.value })}
                className="w-full px-4 py-2"
                placeholder="e.g. 粤公网安备44010402001234号"
              />
              <p className="text-xs text-gray-500 mt-2">Shown in the site footer as the 公安备案号.</p>
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || uploading}
            className="flex items-center gap-2 px-8 py-3 btn-primary disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? <RefreshCcw className="animate-spin" size={20} /> : <Save size={20} />}
            {loading ? 'Saving...' : 'Save All Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
