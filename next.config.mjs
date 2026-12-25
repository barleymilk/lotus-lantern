import { legacyPaths, skyDocument, skyPaths } from './lib/routes.mjs'

export default {
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    const headers = [{ key: 'X-Robots-Tag', value: 'noindex, follow' }]
    return [
      { source: '/demo', headers },
      ...['/', '/sky'].flatMap(source =>
        ['demo', 'lantern'].map(key => ({ source, has: [{ type: 'query', key }], headers })),
      ),
    ]
  },
  async redirects() {
    return legacyPaths.map(source => ({ source, destination: '/', permanent: true }))
  },
  async rewrites() {
    return {
      beforeFiles: skyPaths.map(source => ({ source, destination: skyDocument })),
    }
  },
}
