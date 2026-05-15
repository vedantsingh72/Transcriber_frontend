export type UserApiKeys = {
  mistralApiKey: string
  sarvamApiKey: string
}

const STORAGE_KEY = 'transcriber_user_api_keys'

export function loadApiKeys(): UserApiKeys {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { mistralApiKey: '', sarvamApiKey: '' }
    const parsed = JSON.parse(raw) as Partial<UserApiKeys>
    return {
      mistralApiKey: parsed.mistralApiKey ?? '',
      sarvamApiKey: parsed.sarvamApiKey ?? '',
    }
  } catch {
    return { mistralApiKey: '', sarvamApiKey: '' }
  }
}

export function saveApiKeys(keys: UserApiKeys): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(keys))
}

export function keysPayload(keys: UserApiKeys) {
  return {
    mistral_api_key: keys.mistralApiKey.trim() || undefined,
    sarvam_api_key: keys.sarvamApiKey.trim() || undefined,
  }
}
