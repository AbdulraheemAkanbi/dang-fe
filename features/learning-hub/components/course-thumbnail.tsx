import Image from 'next/image';
import { cn } from '@/lib/cn';

interface CourseThumbnailProps {
  src: string;
  alt?: string;
  className?: string;
}

export function CourseThumbnail({ src, alt = '', className }: CourseThumbnailProps) {
  return (
    <Image
      src={src}
      alt={alt}
      width={64}
      height={64}
      className={cn('size-14 shrink-0 rounded-lg bg-gray-100 object-cover', className)}
    />
  );
}
