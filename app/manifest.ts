import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'AXIOM',
    short_name: 'AXIOM',
    description: 'Small actions compound. Track your day and your year.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f6f5ef',
    theme_color: '#f6f5ef',
    icons: [192, 512].map((size) => ({
      src: '/mark-' + size + '.png',
      type: 'image/png',
      sizes: size + 'x' + size,
    })),
  }
}
