import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { extractStoragePath, TASK_PHOTOS_BUCKET } from '@/utils/storagePaths';

const SIGNED_URL_TTL_SECONDS = 60 * 60; // 1 hour
const CACHE_TTL_MS = 50 * 60 * 1000; // refresh ~10 min before expiry

interface CacheEntry {
  url: string;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<string | null>>();

const signPath = async (path: string): Promise<string | null> => {
  const now = Date.now();
  const cached = cache.get(path);
  if (cached && cached.expiresAt > now) return cached.url;

  const existing = inflight.get(path);
  if (existing) return existing;

  const promise = (async () => {
    const { data, error } = await supabase.storage
      .from(TASK_PHOTOS_BUCKET)
      .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
    if (error || !data?.signedUrl) {
      console.warn('[useSignedPhotoUrls] failed to sign', path, error);
      return null;
    }
    cache.set(path, { url: data.signedUrl, expiresAt: now + CACHE_TTL_MS });
    return data.signedUrl;
  })();

  inflight.set(path, promise);
  try {
    return await promise;
  } finally {
    inflight.delete(path);
  }
};

/**
 * Resolve an array of photo references (paths OR legacy public/signed URLs)
 * into freshly signed URLs that work with the private task-photos bucket.
 *
 * Returns a map keyed by the ORIGINAL reference, so callers can do:
 *   <img src={signed[originalRef] ?? originalRef} />
 */
export const useSignedPhotoUrls = (refs: Array<string | null | undefined>) => {
  // Stable list of unique non-empty refs.
  const uniqueRefs = useMemo(() => {
    const set = new Set<string>();
    refs.forEach((r) => {
      if (r && typeof r === 'string') set.add(r);
    });
    return Array.from(set);
  }, [refs.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  const [signed, setSigned] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (uniqueRefs.length === 0) {
      setSigned({});
      return;
    }

    let cancelled = false;
    setLoading(true);

    (async () => {
      const entries = await Promise.all(
        uniqueRefs.map(async (ref) => {
          const path = extractStoragePath(ref);
          if (!path) return [ref, ''] as const;
          const url = await signPath(path);
          return [ref, url ?? ''] as const;
        })
      );

      if (cancelled) return;
      setSigned(Object.fromEntries(entries));
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [uniqueRefs]);

  return { signed, loading };
};

/** One-shot signer for callers outside React (e.g. window.open handlers). */
export const getSignedPhotoUrl = async (ref: string | null | undefined): Promise<string | null> => {
  const path = extractStoragePath(ref);
  if (!path) return null;
  return signPath(path);
};
