import type { SVGProps } from "react";

export type NeatIconName =
  | "arrow-down"
  | "arrow-left"
  | "arrow-up-right"
  | "book-open"
  | "check"
  | "chevron-left"
  | "chevron-right"
  | "download"
  | "receipt"
  | "home"
  | "plus"
  | "search"
  | "bag"
  | "sliders"
  | "trash"
  | "chart-bar"
  | "utensils"
  | "wallet"
  | "close"
  | "train"
  | "headphones"
  | "briefcase"
  | "undo";

type Props = SVGProps<SVGSVGElement> & {
  name: NeatIconName;
  size?: number;
  variant?: "line" | "solid";
};

export default function NeatIcon({
  name,
  size = 24,
  variant = "line",
  ...props
}: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <use href={`/icons/neat/icons.svg#${name}-${variant}`} />
    </svg>
  );
}
