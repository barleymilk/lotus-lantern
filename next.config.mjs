import { legacyPaths, skyDocument, skyPaths } from './lib/routes.mjs'

export default {
  devIndicators: false,
  poweredByHeader: false,
  async redirects() {
    return legacyPaths.map(source => ({ source, destination: '/', permanent: true }))
  },
  async rewrites() {
    return {
      beforeFiles: skyPaths.map(source => ({ source, destination: skyDocument })),
    }
  },
}
