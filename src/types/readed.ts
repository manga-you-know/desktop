import type { readed } from "@/lib/db";

/* export interface Readed {
  id: number;
  chapter_id: string;
  source: string;
  language?: string;
  favorite_id: number;
} */
export type Readed = typeof readed.$inferSelect;
export type NewReaded = typeof readed.$inferInsert;
