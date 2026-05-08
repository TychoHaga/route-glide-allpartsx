import React from 'react';
import { useSignedPhotoUrls } from '@/hooks/useSignedPhotoUrls';
import { getSignedPhotoUrl } from '@/hooks/useSignedPhotoUrls';

interface TaskPhotoGalleryProps {
  refs: Array<string | null | undefined>;
  alt: string;
  thumbClassName?: string;
}

/** Renders a row of clickable thumbnails resolved via signed URLs (private bucket). */
export const TaskPhotoGallery: React.FC<TaskPhotoGalleryProps> = ({
  refs,
  alt,
  thumbClassName = 'w-20 h-20 rounded object-cover cursor-pointer border',
}) => {
  const { signed } = useSignedPhotoUrls(refs);
  const list = refs.filter((r): r is string => !!r);
  if (list.length === 0) return null;

  return (
    <div className="flex gap-1.5 flex-wrap mt-2">
      {list.map((ref, i) => {
        const url = signed[ref];
        return (
          <img
            key={i}
            src={url || ''}
            alt={`${alt} ${i + 1}`}
            className={thumbClassName}
            onClick={async () => {
              const fresh = url || (await getSignedPhotoUrl(ref));
              if (fresh) window.open(fresh, '_blank');
            }}
          />
        );
      })}
    </div>
  );
};
