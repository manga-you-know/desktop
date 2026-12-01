import type { chapters } from "@/lib/db";
/* export interface Chapter {
  number: string;
  title?: string;
  chapter_id: string;
  source: string;
  path?: string;
  language?: string;
  scan?: string;
  thumbnail?: string;
} */

export type Chapter = typeof chapters.$inferSelect;
export type NewChapter = typeof chapters.$inferInsert;
