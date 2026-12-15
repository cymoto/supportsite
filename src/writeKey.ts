// The editing key (the Worker's WRITE_KEY secret), saved in this browser after it's typed once.

const STORAGE_KEY = 'sup-write-key'

export function savedWriteKey(): string {
  return localStorage.getItem(STORAGE_KEY) ?? ''
}

export function saveWriteKey(key: string): void {
  localStorage.setItem(STORAGE_KEY, key)
}

export function forgetWriteKey(): void {
  localStorage.removeItem(STORAGE_KEY)
}
