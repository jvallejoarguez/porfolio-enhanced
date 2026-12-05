interface ProjectPictureProps {
  src: string;
  fallback: string;
  alt: string;
  eager?: boolean;
  className?: string;
}

export default function ProjectPicture({
  src,
  fallback,
  alt,
  eager = false,
  className,
}: ProjectPictureProps) {
  // A smaller modern format is offered first, with the original behind it.
  const type = src.endsWith('.avif')
    ? 'image/avif'
    : src.endsWith('.webp')
      ? 'image/webp'
      : null;

  return (
    <picture className={className}>
      {type && src !== fallback && <source srcSet={src} type={type} />}
      <img
        src={fallback}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : 'auto'}
        decoding="async"
      />
    </picture>
  );
}
