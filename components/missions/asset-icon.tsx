/** A static SVG/PNG exported from Figma, served from /public/missions. */
export function AssetIcon({ name, size = 16, width, height, className }: {
  name: string; size?: number; width?: number; height?: number; className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/missions/${name}`} width={width ?? size} height={height ?? size} alt="" aria-hidden className={className} />
  );
}
