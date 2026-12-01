import * as React from "react";
import styles from "./ui.module.css";

export function Button({
  variant = "default",
  active = false,
  className = "",
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "primary";
  active?: boolean;
}) {
  return (
    <button
      className={`${styles.button} ${variant === "primary" ? styles.buttonPrimary : ""} ${active ? styles.buttonActive : ""} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
