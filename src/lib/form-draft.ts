"use client";

import { useAuth } from "@/lib/auth";
import { useEffect, useRef, useState, type SetStateAction } from "react";

export function useDraftKey(scope: string) {
  const { user } = useAuth();
  return user ? `rse.form.v1.${user.id}.${scope}` : null;
}

export function readDraft<T>(key: string | null, fallback: T): T {
  try {
    const value = key && localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch { return fallback; }
}

function writeDraft<T>(key: string | null, value: T) {
  try { if (key) localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

export function clearDraft(key: string | null) {
  try { if (key) localStorage.removeItem(key); } catch {}
}

export function useDraftState<T>(scope: string, initial: T) {
  const key = useDraftKey(scope);
  const [state, setState] = useState<{ key: string | null; value: T }>();
  const value = state?.key === key ? state.value : initial;
  useEffect(() => {
    setState({ key, value: readDraft(key, initial) });
    // Reload only when the account or entity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  function update(next: SetStateAction<T>) {
    const resolved = typeof next === "function" ? (next as (previous: T) => T)(value) : next;
    writeDraft(key, resolved);
    setState({ key, value: resolved });
  }
  return [value, update, () => clearDraft(key)] as const;
}

export function useFormFields(scope: string) {
  const key = useDraftKey(scope);
  const ref = useRef<HTMLFormElement>(null);
  const saved = useRef<Record<string, string>>({});
  useEffect(() => { saved.current = readDraft(key, {}); }, [key]);
  useEffect(() => {
    for (const [name, value] of Object.entries(saved.current)) {
      const field = ref.current?.elements.namedItem(name);
      if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement) {
        if (field.type !== "file" && field.type !== "password" && field.value !== value) {
          if (!(field instanceof HTMLSelectElement) || Array.from(field.options).some((option) => option.value === value)) field.value = value;
        }
      }
    }
  });
  return {
    bind: { ref, onChange: (event: React.FormEvent<HTMLFormElement>) => {
      const field = event.target;
      if ((field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)
        && field.name && !["file", "password", "checkbox", "radio"].includes(field.type)) {
        saved.current = { ...saved.current, [field.name]: field.value };
        writeDraft(key, saved.current);
      }
    } },
    clear: () => { saved.current = {}; clearDraft(key); },
  };
}

function fileDraft<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("rse-form-files", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("uploads");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("uploads", mode);
      const result = operation(tx.objectStore("uploads"));
      tx.oncomplete = () => { db.close(); resolve(result.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

export function restoreFiles(key: string) {
  return fileDraft<File[] | undefined>("readonly", (store) => store.get(key));
}

function saveFiles(key: string, files: File[]) {
  return files.length
    ? fileDraft("readwrite", (store) => store.put(files, key))
    : fileDraft("readwrite", (store) => store.delete(key));
}

export function useDraftFiles(scope: string) {
  const key = useDraftKey(scope);
  const [state, setState] = useState<{ key: string; files: File[] }>();
  const [error, setError] = useState("");
  const files = state?.key === key ? state.files : [];
  useEffect(() => {
    if (!key) return;
    let active = true;
    void restoreFiles(key).then((files) => {
      if (active) setState((current) => current?.key === key ? current : { key, files: files ?? [] });
    }).catch(() => {
      if (active) {
        setState((current) => current?.key === key ? current : { key, files: [] });
        setError("Não foi possível retomar os ficheiros neste dispositivo.");
      }
    });
    return () => { active = false; };
  }, [key]);
  async function replace(next: File[]) {
    if (!key) return;
    if (next.some((file) => !file.size || file.size > 8 * 1024 * 1024)) {
      setError("Seleccione ficheiros até 8 MB.");
      return;
    }
    setError("");
    setState({ key, files: next });
    try { await saveFiles(key, next); }
    catch { setError("Não foi possível guardar os ficheiros para retoma neste dispositivo."); }
  }
  return { files, error, ready: Boolean(key && state?.key === key), replace, clear: () => replace([]) };
}
