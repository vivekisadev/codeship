import * as React from "react";
import styles from "./ui.module.css";

type BadgeVariant = "default" | "emerald" | "amber" | "rose" | "indigo";

const variantClass: Record<BadgeVariant, string> = {
  default: "",
  emerald: styles.badgeEmerald,
  amber: styles.badgeAmber,
  rose: styles.badgeRose,
  indigo: styles.badgeIndigo,
};

export function Badge({
  variant = "default",
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={`${styles.badge} ${variantClass[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
