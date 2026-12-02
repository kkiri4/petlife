/* Файлы (сканы, PDF) хранятся в IndexedDB браузера — там помещается гораздо больше, чем в localStorage. */
import { useEffect, useState } from 'react';
import type { DocFile } from './types';

const DB = 'petlife-files', STORE = 'files';
let dbp: Promise<IDBDatabase> | null = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  });
  return dbp;
}
function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) {
  return db().then(d => new Promise<T>((res, rej) => {
    const t = d.transaction(STORE, mode); const q = fn(t.objectStore(STORE));
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  }));
}
export const putFile = (key: string, b: Blob) => tx('readwrite', s => s.put(b, key));
export const getFile = (key: string) => tx<Blob | undefined>('readonly', s => s.get(key));
export const delFile = (key: string) => tx('readwrite', s => s.delete(key)).catch(() => undefined);

export function dataUrlToBlob(data: string) {
  const [head, body] = data.split(',');
  const mime = head.match(/data:(.*?)[;,]/)?.[1] || 'application/octet-stream';
  const bin = atob(body);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

export const MAX_FILE = 25e6;

/** Сохраняет выбранный файл: фото сжимает, PDF кладёт как есть. Бросает ошибку с понятным текстом. */
export async function storeUpload(f: File, compress: (f: File) => Promise<string>): Promise<DocFile> {
  const isImg = f.type.startsWith('image/');
  const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
  if (!isImg && !isPdf) throw new Error('Подходят фото или PDF');
  if (f.size > MAX_FILE) throw new Error('Файл больше 25 МБ');
  const key = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let blob: Blob = f, type = isPdf ? 'application/pdf' : f.type;
  if (isImg) { blob = dataUrlToBlob(await compress(f)); type = 'image/jpeg'; }
  try { await putFile(key, blob); }
  catch { throw new Error('Браузер не дал сохранить файл — возможно, закончилось место'); }
  return { name: f.name, type, key, size: blob.size };
}

/** URL для показа файла (из IndexedDB или старого встроенного data:) */
export function useFileUrl(file?: DocFile) {
  const [url, setUrl] = useState<string | undefined>(file?.data);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (!file) { setUrl(undefined); return; }
    if (file.data) { setUrl(file.data); return; }
    if (!file.key) return;
    let u = '', alive = true;
    getFile(file.key).then(b => {
      if (!alive) return;
      if (!b) { setMissing(true); return; }
      u = URL.createObjectURL(b); setUrl(u);
    }).catch(() => alive && setMissing(true));
    return () => { alive = false; if (u) URL.revokeObjectURL(u); };
  }, [file?.key, file?.data]);
  return { url, missing };
}
