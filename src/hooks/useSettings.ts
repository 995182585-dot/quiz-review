import { create } from 'zustand'
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type AppSettings } from '../data/storage'

interface SettingsState {
  settings: AppSettings
  loaded: boolean
  load: () => Promise<void>
  update: (patch: Partial<AppSettings>) => Promise<void>
}

export function applyAppearance(settings: AppSettings): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && prefersDark)
  root.classList.toggle('dark', dark)
  root.style.setProperty('--app-font-size', `${settings.fontSize}px`)
}

export const useSettings = create<SettingsState>((set) => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,
  load: async () => {
    const settings = await loadSettings()
    applyAppearance(settings)
    set({ settings, loaded: true })
  },
  update: async (patch) => {
    const settings = await saveSettings(patch)
    applyAppearance(settings)
    set({ settings })
  }
}))
