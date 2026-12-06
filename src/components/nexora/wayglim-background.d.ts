import type { CSSProperties, ComponentType } from "react";

export type WayglimBackgroundProps = {
  className?: string;
  style?: CSSProperties;
  layout?: "fill" | "block";
  paused?: boolean;
  label?: string;
};

declare const WayglimBackground: ComponentType<WayglimBackgroundProps>;

export default WayglimBackground;
