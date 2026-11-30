import {defineCliConfig} from 'sanity/cli'

export default defineCliConfig({
  api: {
    projectId: 'is1jgv0a',
    dataset: 'production'
  },
  studioHost: 'conectaqr-nelson',
  deployment: {
    appId: 'stbj0b2fcydqhov3e2y31skb',
    autoUpdates: true,
  },
})
