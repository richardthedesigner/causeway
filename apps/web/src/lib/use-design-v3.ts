"use client";
import { useEffect, useState } from "react";
import { designV3 } from "./design-flag";

/** Is design v3 on? False until mounted, as the exported page never knows it (design-flag.ts). */
export function useDesignV3(): boolean {
  const [v3, setV3] = useState(false);
  useEffect(() => setV3(designV3()), []);
  return v3;
}

/** What goes between facts on one line: commas in design v3, the slash before it. */
export const useJoiner = (): string => (useDesignV3() ? ", " : " / ");
