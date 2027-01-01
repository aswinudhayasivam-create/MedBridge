import { canEnablePublicDemo, createPublicDemoClient } from './public-demo-client.js';

export const PUBLIC_DEMO_ENABLED = canEnablePublicDemo({
  build: __MEDBRIDGE_PUBLIC_DEMO_BUILD__,
  enabled: import.meta.env.VITE_ENABLE_PUBLIC_DEMO,
  apiOrigin: import.meta.env.VITE_PUBLIC_DEMO_API_ORIGIN || '',
  origin: typeof window === 'undefined' ? '' : window.location.origin,
});
const client = createPublicDemoClient({ enabled: PUBLIC_DEMO_ENABLED, apiOrigin: import.meta.env.VITE_PUBLIC_DEMO_API_ORIGIN || '' });
export const publicDemoRequest = client.request;
export const publicDemoReadiness = client.readiness;
