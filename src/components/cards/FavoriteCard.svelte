<script lang="ts">
  import { ScrollingValue } from "svelte-ux";
  import { toast } from "svelte-sonner";
  import { Button, Badge, Label } from "@/lib/components";
  import {
    ReadFavorite,
    // EditFavorite,
    FavoriteContext,
    AskDelete,
    Tooltip,
    WatchFavorite,
    PickTags,
    Image,
  } from "@/components";
  import {
    downloadManager,
    globalChapters,
    favoritesLoaded,
    preferableLanguage,
    useMpv,
    coversLoaded,
    openFavoriteChapter,
  } from "@/store";
  import { FavoriteDB, MarkFavoriteDB, ReadedDB } from "@/repositories";
  import {
    isReaded,
    openPlayer,
    addReadedBelow,
    loadFavoriteChapters,
  } from "@/functions";
  import type { Favorite, Chapter, Readed } from "@/types";
  import { goto } from "$app/navigation";
  import { getBool, strNotEmpty } from "@/utils";
  import { cn } from "@/lib/utils";
  import type { MarkFavorites } from "@/types";
  import Icon from "@iconify/svelte";
  import { IS_MOBILE } from "@/constants";

  const { favorite }: { favorite: Favorite } = $props();
  let isOpen = $state(false);
  let isEdit = $state(false);
  let isDelete = $state(false);
  let isContext = $state(false);
  let isPicking = $state(false);
  let isUltraFavorite = $state(getBool(favorite.is_ultra_favorite));
  let markeds: MarkFavorites[] = $state([]);
  let nextChaptersImages: string[] = $state([]);
  let favoriteLoad = $derived($favoritesLoaded[strNotEmpty(favorite.id)]);
  let variant:
    "destructive" | "secondary" | "info" | "default" | "outline" | undefined =
    $derived(favoriteLoad.toReadCount > 0 ? "info" : "secondary");

  async function updateReaded() {
    favoriteLoad.readeds = await ReadedDB.getReadeds(favorite);
  }

  $effect.pre(() => {
    if (favoriteLoad) {
    } else {
      $favoritesLoaded[strNotEmpty(favorite.id)] = {
        self: favorite,
        isLoaded: false,
        isLoading: false,
        chapters: [],
        readeds: [],
        toReadCount: 0,
        startLoading: () => loadFavoriteChapters(favorite),
        nextChapter: null,
        nextImages: [],
      };
    }
    if (!favoriteLoad.isLoaded && !favoriteLoad.isLoading) {
      favoriteLoad.startLoading();
    }
    updateReaded();
    preloadChapter();
  });
  async function preloadChapter(): Promise<void> {
    if (favorite.type === "anime") return;
    while (!favoriteLoad.isLoaded) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const chapter = favoriteLoad.nextChapter;
    if (chapter) {
      nextChaptersImages = await $downloadManager.getChapterImages(chapter);
    }
  }

  async function gotoNext(e?: Event) {
    e?.stopPropagation();
    globalChapters.set(favoriteLoad.chapters);
    const chapter = favoriteLoad.nextChapter ?? favoriteLoad.chapters[0];
    if (favorite.type === "anime") {
      toast.promise($downloadManager.getEpisodeContent(chapter), {
        loading: `Loading episode ${chapter.number}...`,
        success: `Opening the player...`,
        duration: 10000,
      });
      if ($useMpv) {
        const episode = await $downloadManager.getEpisodeContent(chapter);
        await openPlayer(episode, chapter.title);
        await addReadedBelow(
          chapter,
          $globalChapters.map((c) => {
            c.chapter_id = c.chapter_id.split("<token>")[0];
            return c;
          }),
          favorite,
        );
        await loadFavoriteChapters(favorite);
      } else {
        goto(`/player/${favorite.id}/${chapter.number}`);
      }
    } else {
      toast.promise($downloadManager.getChapterImages(chapter), {
        loading: `Requesting chapter images...`,
        duration: 10000,
      });
      globalChapters.set(favoriteLoad.chapters);
      goto(
        `/reader/${favorite.id}/${$globalChapters.indexOf(
          favoriteLoad.nextChapter ?? favoriteLoad.chapters[0],
        )}`,
      );
    }
  }
  // onMount(async () => {
  //   await getToRead();
  // });
</script>

{#if favorite.type === "anime"}
  <WatchFavorite {favorite} bind:open={isOpen} />
{:else}
  <ReadFavorite {favorite} bind:open={isOpen} />
{/if}
<!-- <EditFavorite {favorite} bind:open={isEdit} /> -->
<AskDelete {favorite} bind:open={isDelete} />
<PickTags {favorite} bind:open={isPicking} bind:markeds />
<FavoriteContext
  {favorite}
  bind:markeds
  bind:isUltraFavorite
  bind:open={isContext}
  bind:openRead={isOpen}
  bind:openTags={isPicking}
  bind:openEdit={isEdit}
  bind:openDelete={isDelete}
>
  <button
    class={cn(
      "transition-* hover:border-1 no-blurry group relative flex h-[234px] max-h-[234px] w-[158px] max-w-[158px] transform flex-col items-center justify-center rounded-2xl border-transparent bg-gray-400 p-1 outline-none duration-200 ease-in-out hover:bg-gray-300 hover:bg-transparent hover:opacity-100 focus:bg-slate-400 focus:shadow-lg dark:bg-secondary dark:hover:border-gray-500 dark:hover:bg-secondary/50 dark:hover:shadow-lg dark:focus:bg-gray-800",
      favoriteLoad.toReadCount > 0 ? "opacity-100" : "opacity-60",
      IS_MOBILE ? "" : "hover:scale-[1.08]",
      isContext && "!border-1 !scale-[1.15] !border-white opacity-100",
    )}
    onclick={() => {
      if (favoriteLoad.nextChapter === null || !$openFavoriteChapter) {
        isOpen = true;
      } else {
        gotoNext();
      }
    }}
    tabindex={favoriteLoad?.toReadCount > 0 ? 0 : -1}
  >
    <Image
      src={$coversLoaded[favorite.cover] ?? favorite.cover}
      alt={favorite.name}
      class="max-h-[225px] w-[155px] min-w-[155px] max-w-[155px] rounded-2xl !bg-transparent object-contain"
      id={strNotEmpty(favorite.id)}
    />
    <div
      class="fixed -m-[5.5px] flex h-full w-full flex-col items-center justify-between rounded-t-[80%]"
    >
      <!-- <Badge
            class=" w-40 max-w-40 flex justify-center rounded-xl bg-"
            {variant}
          > -->
      <div
        class="flex h-52 w-[158px] max-w-[158px] justify-center rounded-t-2xl bg-gradient-to-b from-background to-transparent to-50%"
      >
        <Label
          class="mt-[7px] max-w-[145px] truncate text-sm text-gray-600 opacity-100 dark:text-white"
        >
          {favorite.name}
        </Label>
      </div>
      <!-- </Badge> -->

      <div
        class={cn(
          "fixed flex h-full w-full transform flex-col items-start justify-end px-[5px] transition-all duration-300 ease-in-out group-hover:translate-x-0",
          favoriteLoad.toReadCount > 0
            ? "translate-x-0 opacity-100"
            : IS_MOBILE
              ? ""
              : "-translate-x-[15%] opacity-0 group-hover:opacity-100",
        )}
      >
        <Badge
          class={cn(
            "mb-1 flex h-10 min-w-10 max-w-12 cursor-default justify-center rounded-xl text-center ",
            favoriteLoad.toReadCount > 0 &&
              "transition-all duration-500 group-hover:scale-[0.9] group-hover:ring-2 group-hover:ring-info/90 group-hover:ring-offset-2 group-hover:ring-offset-white",
          )}
          {variant}
          tabindex={-1}
        >
          {#if favoriteLoad.isLoading}
            <Icon icon="line-md:loading-alt-loop" class="h-5 w-5" />
          {:else if favoriteLoad.toReadCount > 0}
            <Label class="text-nowrap" tabindex={-1}>
              +<ScrollingValue axis="y" value={favoriteLoad.toReadCount ?? 0} />
            </Label>
          {:else}
            <Icon icon="mingcute:check-2-fill" class="h-5 w-5" />
          {/if}
        </Badge>
      </div>
      <div
        class={cn(
          "fixed flex h-full w-full transform items-end justify-center transition-all duration-300 ease-in-out",
          !IS_MOBILE &&
            (favoriteLoad.chapters.length > 0 || favoriteLoad.isLoading) &&
            "translate-y-[15%] opacity-0 group-hover:translate-y-0 group-hover:opacity-100",
        )}
      >
        <Badge
          {variant}
          class="-px-[0.2px] mb-1 flex w-14 justify-center text-xs"
        >
          {`${
            favoriteLoad.chapters.length - favoriteLoad.toReadCount
          }/${favoriteLoad.chapters.length}`}
        </Badge>
      </div>
      <div
        class={cn(
          "fixed flex h-full w-full items-end justify-end p-1 transition-all duration-300 ease-in-out",
          !IS_MOBILE && favoriteLoad.nextChapter
            ? "translate-x-0 opacity-100 group-hover:translate-x-[15%] group-hover:opacity-0"
            : "hidden",
        )}
      >
        <Badge class="h-8 rounded-xl" variant="info">
          <Label>{favoriteLoad?.nextChapter?.number}</Label>
        </Badge>
      </div>

      <div
        class={cn(
          "h-22 flex w-full transform flex-col items-end justify-end p-1  transition-all duration-300 ease-in-out",
          !IS_MOBILE &&
            "translate-x-[10%] opacity-0 group-hover:translate-x-0 group-hover:opacity-100",
        )}
      >
        <div
          class="mr-0.5 flex flex-col justify-end rounded-xl shadow-sm"
          role="group"
        >
          <Button
            class="rounded-b-none rounded-t-2xl"
            size="sm"
            tabindex={-1}
            disabled={favoriteLoad.nextChapter === null}
            onclick={gotoNext}
            {variant}
          >
            <Icon icon="lucide:chevrons-right" class="!size-4" />
          </Button>
          <Button
            class="-my-[1px] rounded-none"
            size="sm"
            tabindex={-1}
            {variant}
            onclick={(e) => {
              e.stopPropagation();
              isEdit = true;
            }}
          >
            <Icon icon="lucide:square-pen" class="!size-4" />
          </Button>
          <Button
            class="rounded-b-2xl rounded-t-none"
            size="sm"
            tabindex={-1}
            onclick={(e: Event) => {
              e.stopPropagation();
              isOpen = true;
            }}
            {variant}
          >
            <Icon
              icon={favorite.type === "anime"
                ? "lucide:tv-minimal-play"
                : "lucide:book-open-text"}
              class="!size-4"
            />
          </Button>
        </div>
      </div>
    </div>
  </button>
</FavoriteContext>
{#each nextChaptersImages as image}
  <img class="hidden" src={image} alt="Prefetched" data-sveltekit-prefetch />
{/each}
