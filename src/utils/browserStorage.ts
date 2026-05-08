type StorageKind = 'local' | 'session'

const fallbackStorage: Record<StorageKind, Map<string, string>> = {
  local: new Map(),
  session: new Map(),
}

const getStorage = (kind: StorageKind): Storage | null => {
  if (typeof window === 'undefined') return null

  try {
    const storage = kind === 'local' ? window.localStorage : window.sessionStorage
    const probeKey = `allparts-${kind}-storage-probe`
    storage.setItem(probeKey, '1')
    storage.removeItem(probeKey)
    return storage
  } catch {
    return null
  }
}

const createSafeStorage = (kind: StorageKind) => ({
  getItem(key: string) {
    const storage = getStorage(kind)

    if (storage) {
      try {
        return storage.getItem(key)
      } catch {
        // Fall back to in-memory storage below
      }
    }

    return fallbackStorage[kind].get(key) ?? null
  },
  setItem(key: string, value: string) {
    const storage = getStorage(kind)

    if (storage) {
      try {
        storage.setItem(key, value)
        fallbackStorage[kind].delete(key)
        return
      } catch {
        // Fall back to in-memory storage below
      }
    }

    fallbackStorage[kind].set(key, value)
  },
  removeItem(key: string) {
    const storage = getStorage(kind)

    if (storage) {
      try {
        storage.removeItem(key)
      } catch {
        // Ignore storage access issues and clear fallback below
      }
    }

    fallbackStorage[kind].delete(key)
  },
  clear() {
    const storage = getStorage(kind)

    if (storage) {
      try {
        storage.clear()
      } catch {
        // Ignore storage access issues and clear fallback below
      }
    }

    fallbackStorage[kind].clear()
  },
})

export const safeLocalStorage = createSafeStorage('local')
export const safeSessionStorage = createSafeStorage('session')