import FarmPhoto from './FarmPhoto';

export default function PageHero({ image, label, title, description, children, className = '' }) {
  return (
    <section className={`photo-hero page-hero ${className}`} aria-labelledby="page-hero-title">
      <FarmPhoto className="photo-hero-image" src={image} fetchPriority="high" />
      <div>
        {label && <p className="page-hero-label">{label}</p>}
        <h1 id="page-hero-title">{title}</h1>
        <p className="page-hero-description">{description}</p>
        {children && <div className="page-hero-actions">{children}</div>}
      </div>
    </section>
  );
}
