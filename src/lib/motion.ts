import { settingsStore } from './settings'

/** Movement is off when the device asks for it or Settings → Fewer animations is on. */
export const reducedMotion = () => settingsStore.get().reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const scrollBehavior = (): ScrollBehavior => (reducedMotion() ? 'instant' : 'smooth')
