import { getSwitchIconForCategory } from '../data/charatData';

const TSHIRT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M18 2H6a2 2 0 0 0-2 2v1l2 2 2-2V4h10v2l2 2 2-2V4a2 2 0 0 0-2-2zm-4 4H10L8 8v12h8V8l-2-2z"/></svg>`;

interface CategoryIconProps {
  category: string;
  generatorId?: string;
  className?: string;
  size?: number;
  title?: string;
}
export function CategoryIcon({ category, generatorId, className = '', size = 24, title }: CategoryIconProps) {
  // Prefer SWITCH from generator JSON when available (icons match original charat design)
  const switchSvg = generatorId ? getSwitchIconForCategory(generatorId, category) : null;
  const svgToUse = switchSvg || TSHIRT_SVG;
  const svgWithSize = svgToUse.replace(/<svg\s/, `<svg width="${size}" height="${size}" `);
  return (
    <span
      className={className}
      style={{ width: size, height: size, display: 'inline-block' }}
      aria-hidden={!title}
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      dangerouslySetInnerHTML={{ __html: svgWithSize }}
    />
  );
}
