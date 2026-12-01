"use client";

import * as React from "react";
import styles from "./ui.module.css";

export function TabsList({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={`${styles.tabsList} ${className}`}>{children}</div>;
}

export function TabsTrigger({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${styles.tabTrigger} ${active ? styles.tabTriggerActive : ""}`}
    >
      {children}
    </button>
  );
}
