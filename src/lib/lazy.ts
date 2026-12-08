/**
 * After a new version is published, a page that was already open still asks for the old
 * file names; the server answers with the HTML page and the browser says
 * "'text/html' is not a valid JavaScript MIME type". When that happens we reload once to get the
 * new version (the design is saved, so nothing is lost).
 */
import { lazy, type ComponentType } from 'react'

const KEY = 'muna-reloaded-at'

export function reloadForNewVersion(): boolean {
  const last = Number(sessionStorage.getItem(KEY) || 0)
  if (Date.now() - last < 30_000) return false // already tried: don't loop
  sessionStorage.setItem(KEY, String(Date.now()))
  location.reload()
  return true
}

export function importFresh<T>(load: () => Promise<T>): Promise<T> {
  return load().catch((e) => {
    if (reloadForNewVersion()) return new Promise<T>(() => {}) // the page is reloading
    throw e
  })
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyFresh<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(() => importFresh(load))
}
