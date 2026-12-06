import ContactFormClient, { type ContactSiteSettings } from '@/components/ContactFormClient';
import { getServerApiBaseUrl } from '@/lib/server-api';

const defaultSiteSettings: ContactSiteSettings = {
  contact_location: 'Guangzhou, China',
  contact_email: '',
  contact_phone: '',
  wechat_id: 'JanetTravels',
  wechat_qr_image: '',
  whatsapp_qr_image: '',
};

export default async function ContactPage() {
  const API_BASE_URL = getServerApiBaseUrl();
  let settings: ContactSiteSettings = defaultSiteSettings;

  try {
    const res = await fetch(`${API_BASE_URL}/config/site_settings`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as Partial<ContactSiteSettings>;
      settings = { ...defaultSiteSettings, ...data };
    }
  } catch {
    // keep defaults
  }

  return <ContactFormClient initialSettings={settings} />;
}
