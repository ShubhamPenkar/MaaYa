"use client";
import { createContext, useContext, type ReactNode } from "react";
const Media = createContext(false);
export const useSampleMedia = () => useContext(Media);
export function MediaGate({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  return <Media.Provider value={enabled}>{children}</Media.Provider>;
}
