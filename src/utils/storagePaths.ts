/**
 * Helpers for the private 'task-photos' storage bucket.
 *
 * History: rows in the database may contain either:
 *  - a relative storage path (new format), e.g. "<taskId>/<timestamp>-0.jpg"
 *  - a legacy public URL like
 *      "https://<project>.supabase.co/storage/v1/object/public/task-photos/<path>"
 *  - a legacy signed URL like
 *      "https://<project>.supabase.co/storage/v1/object/sign/task-photos/<path>?token=..."
 *
 * Both must be normalized back to a path before we can sign them.
 */

const BUCKET = 'task-photos';

/** Extract a storage path from any of the supported reference formats. */
export const extractStoragePath = (ref: string | null | undefined): string | null => {
  if (!ref) return null;
  const trimmed = ref.trim();
  if (!trimmed) return null;

  // Already a relative path (no protocol).
  if (!/^https?:\/\//i.test(trimmed)) {
    return trimmed.replace(/^\/+/, '');
  }

  // URL form — find "/task-photos/" and take everything after it (strip any query).
  const marker = `/${BUCKET}/`;
  const idx = trimmed.indexOf(marker);
  if (idx === -1) return null;
  const after = trimmed.slice(idx + marker.length);
  const qIdx = after.indexOf('?');
  return qIdx === -1 ? after : after.slice(0, qIdx);
};

export const TASK_PHOTOS_BUCKET = BUCKET;
