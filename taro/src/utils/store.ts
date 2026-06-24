import type { DesignBead } from "./types";

// 跨页轻量通信：灵感广场「套用改款」→ 工坊
export const store: {
  applyDesign: { beads: DesignBead[]; wristCm: number; productTypeSlug: string } | null;
} = {
  applyDesign: null,
};
