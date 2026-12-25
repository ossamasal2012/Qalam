import type {
  AppSettings,
  CustomFontAsset,
  DocumentRecord,
  DocumentTemplate,
  VersionSnapshot,
} from '../document-model/types';
import {DEFAULT_APP_SETTINGS} from '../document-model/types';

const DB_NAME = 'qalam-studio-db';
const DB_VERSION = 1;

const STORE_DOCS = 'documents';
const STORE_VERSIONS = 'versions';
const STORE_TEMPLATES = 'templates';
const STORE_FONTS = 'fonts';
const STORE_META = 'meta';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DOCS)) {
        db.createObjectStore(STORE_DOCS, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(STORE_VERSIONS)) {
        const vs = db.createObjectStore(STORE_VERSIONS, {keyPath: 'id'});
        vs.createIndex('documentId', 'documentId', {unique: false});
      }
      if (!db.objectStoreNames.contains(STORE_TEMPLATES)) {
        db.createObjectStore(STORE_TEMPLATES, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(STORE_FONTS)) {
        db.createObjectStore(STORE_FONTS, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, {keyPath: 'key'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listDocuments(): Promise<DocumentRecord[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_DOCS, 'readonly');
    const all = await reqToPromise(tx.objectStore(STORE_DOCS).getAll());
    return (all as DocumentRecord[]).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export async function getDocument(id: string): Promise<DocumentRecord | null> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_DOCS, 'readonly');
    const doc = await reqToPromise(tx.objectStore(STORE_DOCS).get(id));
    return (doc as DocumentRecord) || null;
  } catch {
    return null;
  }
}

export async function saveDocument(doc: DocumentRecord): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_DOCS, 'readwrite');
  await reqToPromise(tx.objectStore(STORE_DOCS).put(doc));
}

export async function deleteDocumentPermanently(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORE_DOCS, STORE_VERSIONS], 'readwrite');
  tx.objectStore(STORE_DOCS).delete(id);
  const idx = tx.objectStore(STORE_VERSIONS).index('documentId');
  const keys = await reqToPromise(idx.getAllKeys(IDBKeyRange.only(id)));
  for (const key of keys) {
    tx.objectStore(STORE_VERSIONS).delete(key);
  }
}

export async function clearAllDocuments(): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORE_DOCS, STORE_VERSIONS], 'readwrite');
  tx.objectStore(STORE_DOCS).clear();
  tx.objectStore(STORE_VERSIONS).clear();
}

export async function listVersions(documentId: string): Promise<VersionSnapshot[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_VERSIONS, 'readonly');
    const idx = tx.objectStore(STORE_VERSIONS).index('documentId');
    const items = await reqToPromise(idx.getAll(IDBKeyRange.only(documentId)));
    return (items as VersionSnapshot[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function saveVersion(snapshot: VersionSnapshot, maxPerDoc = 20): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_VERSIONS, 'readwrite');
  const store = tx.objectStore(STORE_VERSIONS);
  await reqToPromise(store.put(snapshot));
  const idx = store.index('documentId');
  const all = (await reqToPromise(idx.getAll(IDBKeyRange.only(snapshot.documentId)))) as VersionSnapshot[];
  all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (all.length > maxPerDoc) {
    for (const old of all.slice(maxPerDoc)) {
      store.delete(old.id);
    }
  }
}

export async function listCustomTemplates(): Promise<DocumentTemplate[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_TEMPLATES, 'readonly');
    return (await reqToPromise(tx.objectStore(STORE_TEMPLATES).getAll())) as DocumentTemplate[];
  } catch {
    return [];
  }
}

export async function saveCustomTemplate(tpl: DocumentTemplate): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_TEMPLATES, 'readwrite');
  await reqToPromise(tx.objectStore(STORE_TEMPLATES).put(tpl));
}

export async function deleteCustomTemplate(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_TEMPLATES, 'readwrite');
  await reqToPromise(tx.objectStore(STORE_TEMPLATES).delete(id));
}

export async function listCustomFonts(): Promise<CustomFontAsset[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_FONTS, 'readonly');
    return (await reqToPromise(tx.objectStore(STORE_FONTS).getAll())) as CustomFontAsset[];
  } catch {
    return [];
  }
}

export async function saveCustomFont(font: CustomFontAsset): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_FONTS, 'readwrite');
  await reqToPromise(tx.objectStore(STORE_FONTS).put(font));
}

export async function deleteCustomFont(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_FONTS, 'readwrite');
  await reqToPromise(tx.objectStore(STORE_FONTS).delete(id));
}

export async function loadSettings(): Promise<AppSettings> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_META, 'readonly');
    const row = await reqToPromise(tx.objectStore(STORE_META).get('settings'));
    if (row && row.value) {
      return {...DEFAULT_APP_SETTINGS, ...(row.value as Partial<AppSettings>)};
    }
  } catch {
    // Fallback to localStorage for settings only
    try {
      const raw = localStorage.getItem('qalam-settings');
      if (raw) return {...DEFAULT_APP_SETTINGS, ...JSON.parse(raw)};
    } catch {
      // ignore
    }
  }
  return {...DEFAULT_APP_SETTINGS};
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_META, 'readwrite');
    await reqToPromise(tx.objectStore(STORE_META).put({key: 'settings', value: settings}));
  } catch {
    // fallback
  }
  try {
    localStorage.setItem('qalam-settings', JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export async function loadPersonalDictionary(): Promise<string[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_META, 'readonly');
    const row = await reqToPromise(tx.objectStore(STORE_META).get('dictionary'));
    return Array.isArray(row?.value) ? (row.value as string[]) : [];
  } catch {
    return [];
  }
}

export async function savePersonalDictionary(words: string[]): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_META, 'readwrite');
    await reqToPromise(tx.objectStore(STORE_META).put({key: 'dictionary', value: Array.from(new Set(words))}));
  } catch {
    // ignore
  }
}

export async function getStorageEstimate(): Promise<{usageBytes: number; quotaBytes: number} | null> {
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        usageBytes: est.usage || 0,
        quotaBytes: est.quota || 0,
      };
    } catch {
      return null;
    }
  }
  return null;
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
