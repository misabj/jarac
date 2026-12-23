import { apiJson, apiOptions } from '@/lib/mobile/http';
import type { MetaPayload } from '@/lib/mobile/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const payload: MetaPayload = {
    api_version: 1,
    min_app_version: process.env.MOBILE_MIN_APP_VERSION?.trim() || '1.0.0',
    server_time: new Date().toISOString(),
    site_url: process.env.PUBLIC_SITE_URL?.trim() || 'https://jarac.rs',
  };
  return apiJson(payload, 300);
}

export const OPTIONS = apiOptions;
