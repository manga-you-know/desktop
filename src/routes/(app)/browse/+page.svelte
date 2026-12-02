<script lang="ts">
  import { SearchCard, SelectSource } from "@/components";
  import {
    Badge,
    Button,
    Checkbox,
    Input,
    Label,
    Switch,
  } from "@/lib/components";
  import { cn } from "@/lib/utils";
  import { downloadManager, openSearch, selectedSource } from "@/store";
  import Icon from "@iconify/svelte";
  import { ScrollingValue } from "svelte-ux";
  import type { Favorite } from "@/types";
  import { VList } from "virtua/svelte";
  import { fade } from "svelte/transition";
  import { animate } from "animejs";
  import { onMount } from "svelte";
  import { searchNsfw, showInLibrary } from "@/state/stored.svelte";
  import { dbHelper } from "@/state/system.svelte";
  import type { NewFavorite } from "@/types/favorite";
  import { MANGASOURCES } from "@/constants";

  type Result = {
    mangas: NewFavorite[];
    loading?: boolean;
    hasNextPage?: boolean;
    error?: boolean;
    message?: string;
  };

  let searchQuery = $state("");
  let resultsQuery = $state("");
  let fetchedMangaData = $state<Record<string, Record<number, Result>>>({});

  let currentKey = $derived(
    `${searchQuery}::${$selectedSource}::${searchNsfw.value ? "+18" : "SFW"}`,
  );
  let pages = $derived(Object.values(fetchedMangaData[currentKey] ?? {}));
  let lastPage = $derived(pages.at(-1));
  let searchState = $derived<"idle" | "loading" | "error">(
    lastPage?.error ? "error" : lastPage?.loading ? "loading" : "idle",
  );
  let results = $derived<NewFavorite[]>(pages.flatMap((p) => p.mangas) ?? []);

  // $inspect(searchState);

  let scrollContainer: HTMLDivElement = $state(null!);
  let sentinel: HTMLDivElement = $state(null!);
  let observerRef: IntersectionObserver | null = null;
  let divWidth = $state(0);
  let divOffset = $state(0);

  let filteredManga: NewFavorite[] = $derived(
    results.filter(
      (m) =>
        m.name.toLowerCase().includes(resultsQuery.toLowerCase()) &&
        (showInLibrary.value
          ? true
          : dbHelper.mangasBySourceNSourceId[m.source + m.sourceId] ===
            undefined),
    ),
  );

  const CARD_WIDTH = 266;

  let itemsPerRow = $derived(Math.floor(divWidth / CARD_WIDTH));

  let rowedMangas: NewFavorite[][] = $derived.by(() => {
    if (!scrollContainer || divWidth < CARD_WIDTH) return [filteredManga];
    return filteredManga.reduce((acc: NewFavorite[][], _, i) => {
      if (i % itemsPerRow === 0)
        acc.push(filteredManga.slice(i, i + itemsPerRow));
      return acc;
    }, []);
  });

  // $inspect(rowedMangas);

  const search = async (goBeyoundTwo: boolean = false) => {
    if ($selectedSource === undefined || !$selectedSource) return;
    const key = currentKey;
    const lastData = Object.values(fetchedMangaData[key] ?? {});
    if (lastData.length > 0 && !lastPage?.hasNextPage && !lastPage?.error)
      return;
    const page = lastData.length + 1;
    if (page === 1) {
      fetchedMangaData[key] = {};
    }
    if ((page >= 3 && !goBeyoundTwo) || fetchedMangaData[key][page]?.loading)
      return;
    fetchedMangaData[key][page] = {
      mangas: [],
      loading: true,
      hasNextPage: false,
    };
    await $downloadManager
      .search(searchQuery, $selectedSource, page, searchNsfw.value)
      .then((data) => {
        fetchedMangaData[key][page] = data;
      });
    /* await suwaManager
      .fetchSourceManga({
        source: selectedSourceId.value,
        type: searchType.value,
        query: searchInput.value,
        page: page,
        filters: changes,
      })
      .then((data) => {
        fetchedMangaData[key][page] = data;
        if (data.hasNextPage && page === 1) {
          search();
        }
      })
      .catch((e) => {
        fetchedMangaData[key][page] = {
          mangas: [],
          hasNextPage: false,
          error: true,
          message: e.toString(),
        };
      }); */
  };

  let debounceTimer: ReturnType<typeof setTimeout>;

  const handleInput = () => {
    /* if (searchType.value !== "SEARCH") {
      searchType.value = "SEARCH";
    } */
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      resultsQuery = "";
      search();
    }, 400);
  };

  /* $effect(() => {
    if (
      rowedMangas.length < 3 &&
      results.length < 100 &&
      searchState === "idle"
    ) {
      search(true);
    }
  });

  $effect(() => {
    if (selectedSource && results.length === 0 && searchState === "idle") {
      search(false);
    }
  }); */

  $effect(() => {
    if (!sentinel || !scrollContainer) return;
    observerRef = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && rowedMangas.length > 4) {
          observerRef?.unobserve(sentinel);
          search(true).then(() => {
            observerRef?.observe(sentinel);
          });
        }
      },
      { root: scrollContainer, rootMargin: "300px 0px" },
    );
    observerRef.observe(sentinel);
    return () => observerRef?.disconnect();
  });

  /* selectedSource.subscribe(() => {
    search();
  }); */

  onMount(() => {
    search();
  });

  const sourceById = Object.fromEntries(MANGASOURCES.map((m) => [m.id, m]));

  searchNsfw.onchange = (v) => {
    search();
  };
</script>

<div class="mr-4 flex h-full flex-col overflow-hidden">
  <div class="flex justify-center gap-2 p-2">
    <Badge class="min-w-12 justify-center" variant="outline">
      <ScrollingValue value={filteredManga.length} />
    </Badge>
    <div
      class="flex items-center rounded-xl border border-secondary bg-background/30 pl-3 pr-0.5 transition-all duration-300 hover:bg-secondary/50 dark:text-slate-200"
    >
      <Icon
        class={cn(
          "transition-all",
          searchState === "loading" && "animate-spin",
        )}
        icon={searchState === "loading"
          ? "mingcute:loading-fill"
          : "lucide:search"}
      />
      <Input
        class="w-[17rem]"
        variant="link"
        placeholder="Search..."
        deleteButton
        oninput={handleInput}
        ondelete={() => {
          search();
        }}
        bind:value={searchQuery}
      />
    </div>

    <SelectSource onChange={() => search()} />
  </div>
  <div
    class="parent flex h-full w-full items-start justify-center gap-5 scroll-smooth p-1"
    bind:this={scrollContainer}
    bind:clientWidth={divWidth}
  >
    <div
      class="absolute z-[2] mt-0.5 flex items-center justify-center gap-2 rounded-2xl border border-background bg-background/30 p-1 backdrop-blur-sm"
    >
      <Button
        class="px-3 font-semibold"
        variant="outline"
        onclick={async (e) => {
          animate(e.currentTarget, {
            filter: ["blur(2px)", "blur(4px)", "blur(0px)"],
            duration: 800,
            easing: "easeOutQuad",
          });
          if (!showInLibrary.value) {
            animate("#div-mangas", {
              filter: ["blur(4px)", "blur(6px)", "blur(0px)"],
              duration: 600,
              easing: "easeOutQuad",
            });
            await animate(".fetch-card", {
              opacity: [1, 0.5, 0],
              translateY: -50,
              duration: 500,
              easing: "easeInQuad",
            });
          } else {
            animate("#div-mangas", {
              filter: ["blur(4px)", "blur(6px)", "blur(0px)"],
              scale: [1, 0.994, 1],
              duration: 600,
              easing: "easeOutQuad",
            });
          }
          showInLibrary.value = !showInLibrary.value;
        }}
      >
        <Checkbox class="pointer-events-none" checked={showInLibrary.value} />
        Show in library
      </Button>
      <Button
        variant="outline"
        disabled={!sourceById[$selectedSource].supportsNsfw}
        onclick={() => {
          searchNsfw.toggle();
        }}
      >
        <Checkbox class="pointer-events-none" checked={searchNsfw.value} />
        <Label class="text-md cursor-pointer font-bold !text-red-500">
          NSFW
        </Label>
      </Button>
    </div>
    <div class="absolute flex w-full justify-end pr-8 pt-12">
      <Button
        class={cn(
          "w-13 z-[1] h-12 opacity-100 backdrop-blur-sm transition-opacity duration-500",
          divOffset < 400 && "pointer-events-none opacity-0",
        )}
        variant="outline"
        onclick={() => {
          document.getElementById("div-mangas")?.scrollTo({
            top: 0,
            behavior: "smooth",
          });
        }}
      >
        <Icon class="size-5!" icon="lucide:arrow-up-from-dot" />
      </Button>
    </div>
    <VList
      class={cn(
        "scrollbar scrollbar-thin flex w-full items-center justify-center scroll-smooth",
        rowedMangas.length === 0 && "!h-0",
      )}
      id="div-mangas"
      data={rowedMangas}
      getKey={(_, i) => i}
      onscroll={(off) => {
        divOffset = off;
      }}
    >
      {#snippet children(row, index)}
        {#if index === 0}
          <div class="mt-12 flex w-full flex-col justify-center p-2"></div>
        {/if}
        <div class="flex w-full justify-center">
          <div class="mb-0.5 inline-flex gap-0.5">
            {#each row as manga, i (manga.source + manga.sourceId + i)}
              <SearchCard {manga} />
            {/each}
            {#if row?.length < itemsPerRow}
              {#each { length: itemsPerRow - row.length }}
                {#if searchState === "loading"}
                  <div
                    class="flex h-[23.75rem] w-64 animate-pulse items-center justify-center rounded-xl bg-secondary p-0.5"
                    in:fade
                  >
                    <Icon
                      class={cn("size-10 animate-spin")}
                      icon="mingcute:loading-fill"
                    />
                  </div>
                {:else}
                  <div class="h-[23.75rem] w-64 p-0.5"></div>
                {/if}
              {/each}
            {/if}
          </div>
        </div>
        {#if searchState === "loading" && index === rowedMangas.length - 1}
          <div class="mb-0.5 flex w-full justify-center gap-0.5">
            {#each { length: itemsPerRow }, i (i)}
              <div
                class="flex h-[23.75rem] w-64 animate-pulse items-center justify-center rounded-xl bg-secondary p-0.5"
                in:fade
              >
                <Icon
                  class="size-10 animate-spin text-primary"
                  icon="mingcute:loading-fill"
                />
              </div>
            {/each}
          </div>
        {/if}
        {#if rowedMangas.length < 6 ? index === rowedMangas.length - 1 : index === rowedMangas.length - 5}
          <div bind:this={sentinel} class="h-0 w-full"></div>
        {/if}
        <div
          class={cn(
            "flex justify-center",
            searchState === "idle" &&
              lastPage?.hasNextPage &&
              index === rowedMangas.length - 1
              ? "mt-4 h-fit opacity-100 transition-opacity duration-400"
              : "pointer-events-none h-0 opacity-0",
          )}
        >
          <Button onclick={() => search(true)}>
            <Icon icon="lucide:corner-down-right" />
            Load more
          </Button>
        </div>
      {/snippet}
    </VList>

    {#if searchState === "error" && results.length === 0}
      <div
        class="text-md absolute flex w-full justify-center px-10 pt-12 text-primary"
      >
        {lastPage?.message}
      </div>
    {/if}
  </div>
</div>
