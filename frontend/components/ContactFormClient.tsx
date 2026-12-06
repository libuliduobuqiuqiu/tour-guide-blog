'use client';

import { useState } from 'react';
import { Check, Copy, Mail, MapPin, MessageCircle, QrCode } from 'lucide-react';
import { sendContactMessage } from '@/lib/api';
import { withPublicOrigin } from '@/lib/url';

export type ContactSiteSettings = {
  contact_location: string;
  contact_email: string;
  contact_phone: string;
  wechat_id: string;
  wechat_qr_image: string;
  whatsapp_qr_image: string;
};

type ContactFormData = {
  name: string;
  email: string;
  subject: string;
  message: string;
  website: string;
};

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export default function ContactFormClient({
  initialSettings,
}: {
  initialSettings: ContactSiteSettings;
}) {
  const [formData, setFormData] = useState<ContactFormData>({
    name: '',
    email: '',
    subject: '',
    message: '',
    website: '',
  });
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedWechat, setCopiedWechat] = useState(false);

  const handleCopyWechat = async () => {
    if (!initialSettings.wechat_id) return;
    try {
      await navigator.clipboard.writeText(initialSettings.wechat_id);
      setCopiedWechat(true);
      window.setTimeout(() => setCopiedWechat(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!isValidEmail(formData.email)) {
      setStatus('error');
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setStatus('loading');
    try {
      await sendContactMessage(formData);
      setStatus('success');
      setFormData({ name: '', email: '', subject: '', message: '', website: '' });
    } catch (error: unknown) {
      console.error('Failed to send message:', error);
      setStatus('error');
      setErrorMessage(error instanceof Error ? error.message : 'Failed to send message. Please try again later.');
    }
  };

  return (
    <div className="min-h-[calc(100vh-74px)] bg-[#f2f8f7]/60 py-12 md:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <header className="fade-up mx-auto mb-12 max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0d9488]">
            Start Planning
          </p>
          <h1 className="font-display mt-3 text-4xl font-extrabold text-slate-900 md:text-5xl">
            Contact Me
          </h1>
          <p className="mt-3 text-base leading-7 text-slate-600 md:text-lg">
            Have questions or want a tailored private tour in Guangzhou? Send a message or reach out directly.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside className="space-y-4 lg:col-span-4">
            <div className="elevated-card p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <MapPin size={18} className="text-[#0d9488]" aria-hidden="true" />
                <span>Base Location</span>
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {initialSettings.contact_location || 'Guangzhou, China'}
              </p>
            </div>

            <div className="elevated-card p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Mail size={18} className="text-[#ea580c]" aria-hidden="true" />
                <span>Email</span>
              </h2>
              {initialSettings.contact_email ? (
                <a
                  href={`mailto:${initialSettings.contact_email}`}
                  className="mt-2 inline-block break-all text-sm font-semibold text-[#0f766e] underline decoration-[#0d9488]/35 underline-offset-4 hover:text-[#0d9488]"
                >
                  {initialSettings.contact_email}
                </a>
              ) : (
                <p className="mt-2 text-sm text-slate-500">
                  Please configure a valid contact email in admin settings.
                </p>
              )}
            </div>

            <div className="elevated-card p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <MessageCircle size={18} className="text-[#0d9488]" aria-hidden="true" />
                <span>Direct Messaging</span>
              </h2>
              <div className="mt-3 space-y-2.5 text-sm text-slate-600">
                <div className="flex items-center justify-between gap-2">
                  <span>WeChat: <strong className="font-semibold text-slate-900">{initialSettings.wechat_id}</strong></span>
                  {initialSettings.wechat_id && (
                    <button
                      type="button"
                      onClick={handleCopyWechat}
                      className="inline-flex items-center gap-1 rounded-full border border-[#e2eceb] bg-[#f2f8f7] px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:border-[#0d9488] hover:text-[#0f766e]"
                    >
                      {copiedWechat ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                      <span>{copiedWechat ? 'Copied' : 'Copy'}</span>
                    </button>
                  )}
                </div>
                <div>
                  WhatsApp:{' '}
                  <strong className="font-semibold text-slate-900">
                    {initialSettings.contact_phone || 'Not configured'}
                  </strong>
                </div>
              </div>
            </div>

            {(initialSettings.wechat_qr_image || initialSettings.whatsapp_qr_image) && (
              <div className="elevated-card p-6">
                <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
                  <QrCode size={18} className="text-[#0d9488]" aria-hidden="true" />
                  <span>Scan to Connect</span>
                </h2>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-[#f2f8f7] p-3 text-center">
                    <div className="mx-auto flex aspect-square w-full max-w-[150px] items-center justify-center overflow-hidden rounded-xl border border-[#e2eceb] bg-white">
                      {initialSettings.wechat_qr_image ? (
                        <img
                          src={withPublicOrigin(initialSettings.wechat_qr_image)}
                          alt="WeChat QR code"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="px-3 text-xs text-slate-400">WeChat QR not configured</span>
                      )}
                    </div>
                    <p className="mt-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-slate-700">WeChat</p>
                  </div>
                  <div className="rounded-2xl bg-[#f2f8f7] p-3 text-center">
                    <div className="mx-auto flex aspect-square w-full max-w-[150px] items-center justify-center overflow-hidden rounded-xl border border-[#e2eceb] bg-white">
                      {initialSettings.whatsapp_qr_image ? (
                        <img
                          src={withPublicOrigin(initialSettings.whatsapp_qr_image)}
                          alt="WhatsApp QR code"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="px-3 text-xs text-slate-400">WhatsApp QR not configured</span>
                      )}
                    </div>
                    <p className="mt-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-slate-700">WhatsApp</p>
                  </div>
                </div>
              </div>
            )}
          </aside>

          <div className="lg:col-span-8">
            <form onSubmit={handleSubmit} className="elevated-card fade-up space-y-6 p-7 md:p-9">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900">Send a Tour Inquiry</h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Let me know your dates, party size, and what you&apos;d love to see or eat in Guangzhou.
                </p>
              </div>

              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={formData.website}
                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                className="hidden"
                aria-hidden="true"
              />

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="mb-2 block text-sm font-semibold text-slate-800">
                    Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="field-input"
                    placeholder="Your Name"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="mb-2 block text-sm font-semibold text-slate-800">
                    Email
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="field-input"
                    placeholder="your@email.com"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-subject" className="mb-2 block text-sm font-semibold text-slate-800">
                  Subject
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  required
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  className="field-input"
                  placeholder="e.g., 2-day private food & heritage tour in October"
                />
              </div>

              <div>
                <label htmlFor="contact-message" className="mb-2 block text-sm font-semibold text-slate-800">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  required
                  rows={5}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  className="field-input"
                  placeholder="Tell me about your travel dates, group size, and interests..."
                />
              </div>

              <button
                type="submit"
                disabled={status === 'loading'}
                className={`w-full min-h-12 py-3.5 text-sm sm:text-base ${
                  status === 'loading'
                    ? 'cursor-not-allowed rounded-full bg-slate-400 font-semibold text-white'
                    : 'btn-primary'
                }`}
              >
                {status === 'loading' ? 'Sending...' : 'Send Message'}
              </button>

              {status === 'success' && (
                <div
                  role="status"
                  className="rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-4 py-3 text-center text-sm font-medium text-[#0f766e]"
                >
                  Message sent successfully! I&apos;ll get back to you soon.
                </div>
              )}
              {status === 'error' && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm font-medium text-[#dc2626]"
                >
                  {errorMessage || 'Failed to send message. Please try again later.'}
                </div>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
