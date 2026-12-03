import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  // Gardez ici vos configurations existantes (images, etc.)
};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);