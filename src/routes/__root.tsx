import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'

import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { NotFoundPage } from '@/components/error-pages'

import { APP } from '@/app.config'
import { DEFAULT_THEME, THEME_SCRIPT } from '@/lib/ui/theme'

import '../styles.css'

const siteName = `${APP.name}: ${APP.tagline}`
const siteDescription = APP.description

/** Bundled font files to preload, from public/fonts/ (without .woff2). */
const PRELOAD_FONTS = [
  'LibreFranklin-900',
  'Archivo-700',
  'Inter-400',
  'Inter-500',
  'JetBrainsMono-400',
  'JetBrainsMono-600',
]

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: siteName,
      },
      {
        name: 'description',
        content: siteDescription,
      },
      {
        property: 'og:title',
        content: siteName,
      },
      {
        property: 'og:description',
        content: siteDescription,
      },
      {
        property: 'og:type',
        content: 'website',
      },
      {
        name: 'twitter:card',
        content: 'summary_large_image',
      },
    ],
    links: [
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      ...PRELOAD_FONTS.map((name) => ({
        rel: 'preload',
        href: `/fonts/${name}.woff2`,
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous' as const,
      })),
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFoundPage,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    // The theme script may change the theme before hydration.
    <html
      lang="en"
      className="dark"
      data-theme={DEFAULT_THEME}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <HeadContent />
      </head>
      <body>
        <TooltipProvider>{children}</TooltipProvider>
        <Toaster />
        <Scripts />
      </body>
    </html>
  )
}
