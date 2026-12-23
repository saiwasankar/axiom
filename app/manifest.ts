import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'AXIOM',
    short_name: 'AXIOM',
    description: 'Small actions compound. Track your day and your year.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0B0D12',
    theme_color: '#0B0D12',
    icons: [192, 512].map((size) => ({
      src: '/mark-' + size + '.png',
      type: 'image/png',
      sizes: size + 'x' + size,
    })),
  }
}
