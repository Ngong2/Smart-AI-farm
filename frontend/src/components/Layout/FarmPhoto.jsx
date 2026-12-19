// Static farm photography has a 720px WebP variant for phones and smaller panels.
export default function FarmPhoto({ src, alt = '', ...props }) {
  const small = src.replace('/media/', '/media/mobile/').replace(/\.jpg$/, '.webp');
  return (
    <picture className="contents">
      <source media="(max-width: 720px)" srcSet={small} type="image/webp" />
      <img {...props} alt={alt} src={src} />
    </picture>
  );
}
