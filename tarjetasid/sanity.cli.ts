import {defineCliConfig} from 'sanity/cli'

export default defineCliConfig({
  api: {
    projectId: 'is1jgv0a',
    dataset: 'production'
  },
  studioHost: 'conectarqr-studio',
  deployment: {
    appId: 'ra7h54sh9kx01qqrzyg9oyy1',
    autoUpdates: true,
  },
})
