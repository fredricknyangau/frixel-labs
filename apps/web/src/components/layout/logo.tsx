import Image from "next/image";
import { siteConfig } from "@/config/site";

/**
 * Official wordmark (public/brand/frixel-wordmark.svg, viewBox 1060x343).
 * Width/height are the intrinsic ratio; CSS sets the rendered height. SVG sources are
 * served as-is by next/image (no optimizer round-trip).
 */
export function Logo({ className = "h-7" }: { className?: string }) {
  return (
    <Image
      src="/brand/frixel-wordmark.svg"
      alt={siteConfig.name}
      width={1060}
      height={343}
      priority
      className={`w-auto ${className}`}
    />
  );
}
