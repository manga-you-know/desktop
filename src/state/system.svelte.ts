import type { Favorite } from "@/types";
import { OpenedObject, ValueState } from "./classes.svelte";

/* export const openedMangas = new ValueState<Record<string, Favorite>>({
  value: {},
}); */

export const mangaOpen = new OpenedObject<Favorite | undefined>({
  value: undefined
});
