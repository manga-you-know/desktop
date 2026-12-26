<script lang="ts">
  import { Image } from "@/components";
  import Tooltip from "@/components/common/Tooltip.svelte";
  import {
    Badge,
    Button,
    ContextMenu,
    Input,
    Label,
    Popover,
  } from "@/lib/components";
  // import { suwaManager } from "@/lib/helpers";
  import {
    cn,
    fromEpochMillis,
    fromEpochSeconds,
    timeAgo,
    titleCase,
  } from "@/lib/utils";
  /* import {
    crEvent,
    dbHelper,
    enabledSources,
    openedExtension,
    openedManga,
    openedMangas,
    selectedSourceId,
    suwayomi,
    themeMode,
    timeH,
  } from "@/states"; */
  import { dbHelper, mangaOpen, timeH } from "@/state/system.svelte";
  import type { Chapter } from "@/types/chapter";
  import Icon from "@iconify/svelte";
  import { ScrollingValue } from "svelte-ux";
  import { VList } from "virtua/svelte";
  import { marked } from "marked";
  import DOMPurify from "dompurify";
  import { copyText } from "@/functions";
  import { fly, slide } from "svelte/transition";
  import { quartIn, quintIn } from "svelte/easing";
  import { delay } from "@/utils";
  import { openUrl } from "@tauri-apps/plugin-opener";
  // import type { Source as SourceDB } from "@/lib/types/db";
  import { goto } from "$app/navigation";
  import { downloadManager, theme } from "@/store";
  import { IsoLanguages, MANGASOURCES } from "@/constants";
  import { db, mangas } from "@/lib/db";
  import { eq } from "drizzle-orm";
  import AddCover from "@/components/modals/AddCover.svelte";

  let chaptersCache: Record<string, Chapter[]> = $state({});

  // openedManga.onvaluechange = () => {
  // if ("m" in manga && openedManga.value !== undefined) {
  // const key = openedManga.value;
  /* suwaManager.getMangaScreen(manga.m.id).then((m) => {
        openedMangas.value[key] = { ...openedMangas.value[key], m: m };
        if (!m.initialized) {
          crEvent.val[key] = true;
          suwaManager.fetchManga(m.id).then((mf) => {
            openedMangas.value[key] = { ...openedMangas.value[key], m: mf };
            delay(1000).then(() => {
              crEvent.val[key] = false;
            });
          });
        }
      });
      if (!chaptersCache[key] || chaptersCache[key].length === 0) {
        const mangaId = manga.m.id;
        suwaManager.getChaptersManga(mangaId).then((r) => {
          if (r.totalCount === 0) {
            suwaManager
              .refreshManga(mangaId, {
                fetchManga: false,
                fetchChapters: true,
              })
              .then((r2) => {
                if (r2.chapters?.length) {
                  suwaManager.getChaptersManga(mangaId, true).then((r3) => {
                    console.log(r3);
                    chaptersCache[key] = r3.nodes;
                  });
                }
              });
          } else {
            chaptersCache[key] = r.nodes;
          }
        });
      } */
  // }
  // };

  let showDesc = $state(false);
  // let manga = $derived(openedMangas.value[openedManga.value]);

  type MangaState = {
    isFetchingChapters?: boolean;
    isFetchingDetails?: boolean;
    errorFetchingChapters?: boolean;
    errorMessage?: any | string;
  };

  let mangaState: Record<string, MangaState> = $state({});

  let currentMangaState: MangaState = $derived(
    mangaState[mangaOpen.manga?.id ?? ""] ?? {},
  );

  let currentChapters: Chapter[] = $derived(
    chaptersCache[mangaOpen.manga?.id ?? ""] ?? [],
  );
  let chaptersFilter = $state("");
  let filteredChapters = $derived(
    currentChapters.filter((c) =>
      c.chapterTitle?.toLowerCase().includes(chaptersFilter),
    ),
  );
  /* let groupedChapters = $derived(
    Object.entries(
      Object.groupBy(
        filteredChapters,
        (c) => c.chapterNumber ?? c.chapterTitle ?? c.chapterId,
      ),
    ),
  ); */

  // let lastFetchedAt = $derived(currentChapters.at(0)?.fetchedAt ?? new Date());

  const renderer = new marked.Renderer();
  renderer.link = ({ href, title, text }) => {
    const titleAttr = title ? ` title="${title}"` : "";
    return `<button type="button" class="px-2 py-0.5 transition-all duration-400 hover:bg-background/60 mr-1 border border-background rounded-lg cursor-pointer" data-type="copy" data-url="${href}">Copy</button> <button type="button" class="manga-link underline cursor-pointer text-blue-500 hover:text-blue-400" data-type="open" data-url="${href}"${titleAttr}>${text}</button>`;
  };

  let mdDesc = $derived(
    mangaOpen.manga?.description
      ? DOMPurify.sanitize(
          marked.parse(mangaOpen.manga?.description, {
            async: false,
            breaks: false,
            renderer,
          }),
          { ADD_TAGS: ["button"], ADD_ATTR: ["data-url", "type"] },
        )
      : "",
  );

  function handleDescClick(e: MouseEvent) {
    const target = e.target as HTMLElement;
    const btn = target.closest<HTMLButtonElement>("button[data-url]");
    if (!btn) return;
    if (btn.dataset.type === "open") {
      openUrl(btn.dataset.url!);
    } else {
      copyText(btn.dataset.url!, "URL");
    }
  }

  /* let sources = $derived<{ s: Source } | { ss: SourceDB[] }>(
    mangaOpen.manga? !== undefined
      ? "s" in manga
        ? { s: suwayomi.sourcesById[mangaOpen.manga?.sourceId] }
        : { ss: manga.db.sourceLinks.map((sl) => sl.source) }
      : { ss: [] },
  ); */

  const sourceIcon = Object.fromEntries(
    MANGASOURCES.map((m) => [m.id, m.iconPath]),
  );

  const sourceName = Object.fromEntries(
    MANGASOURCES.map((m) => [m.id, m.name]),
  );

  const nextChapter = $derived(currentChapters.filter((c) => !c.isRead).at(-1));

  const checkInitialized = () => {
    if (!mangaOpen.manga?.isInitialized && mangaOpen.manga) {
      const id = mangaOpen.manga.id;
      mangaState[id] = {
        ...mangaState[id],
        isFetchingDetails: true,
      };
      $downloadManager.initializeManga(mangaOpen.manga).then((m) => {
        mangaState[id] = {
          ...mangaState[id],
          isFetchingDetails: false,
        };
        if (mangaOpen.manga?.id === m.id) {
          mangaOpen.silentlySetManga(m);
        }
      });
    }
  };

  let focusedCover = $state("");

  let track = $state<HTMLDivElement>();

  function scroll(dir: 1 | -1) {
    track?.scrollBy({ left: dir * 184, behavior: "smooth" });
  }

  function onwheel(e: WheelEvent) {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    e.preventDefault();
    track?.scrollBy({ left: e.deltaY });
  }

  async function selectCover(cover: string) {
    if (!mangaOpen.manga) return;
    mangaOpen.manga.currentCover = cover;
    const updated = await dbHelper.updateManga(mangaOpen.manga);
    mangaOpen.silentlySetManga(updated);
  }

  mangaOpen.onMangaChange = (m) => {
    if (m) {
      focusedCover = m.currentCover;
      dbHelper.getManga(m.id).then((mUpdated) => {
        mangaOpen.silentlySetManga(mUpdated);
        checkInitialized();
        if (!chaptersCache[m.id]) {
          if (
            mangaOpen.manga?.lastFetchedChapters === null &&
            mangaOpen.manga?.id === m.id
          ) {
            mangaState[m.id] = {
              ...mangaState[m.id],
              isFetchingChapters: true,
            };
            $downloadManager
              .getChaptersSource(m)
              .then((data) => {
                mangaState[m.id] = {
                  ...mangaState[m.id],
                  isFetchingChapters: false,
                  errorFetchingChapters: false,
                  errorMessage: "",
                };
                chaptersCache[m.id] = data.chapters;
                mangaOpen.silentlySetManga(data.manga);
                // dbHelper.getManga(m.id).then((mUpdated) => {
                // });
              })
              .catch((e) => {
                mangaState[m.id] = {
                  ...mangaState[m.id],
                  isFetchingChapters: false,
                  errorFetchingChapters: true,
                  errorMessage: e,
                };
              });
          } else {
            $downloadManager.getChaptersDb(m).then((data) => {
              chaptersCache[m.id] = data;
            });
          }
        }
      });
    }
  };

  let addCoverOpen = $state(false);
</script>

<AddCover bind:open={addCoverOpen} />
<div
  class={cn(
    "flex h-full w-full flex-col items-center gap-4 overflow-hidden rounded-lg backdrop-blur-md",
    $theme === "dark" ? "bg-accent/95" : "bg-accent/65",
  )}
>
  {#if mangaOpen.manga}
    <div class="flex w-full justify-between p-3">
      <div class="flex w-[calc(100%-19rem)] items-center gap-3">
        <Button
          class="h-10 w-[3.25rem]"
          variant="ghost"
          onclick={() => mangaOpen.close()}
        >
          <Icon class="!size-5" icon="lucide:chevron-left" />
        </Button>
        <Label class="truncate text-nowrap pr-5 text-2xl">
          {mangaOpen.manga?.title}
        </Label>
      </div>
      <div class="flex w-[19rem] justify-end">
        <div
          class="parent flex justify-start gap-1 rounded-xl bg-background/30 p-1"
        >
          <Button
            class={cn(
              "pointer-events-none absolute h-9 w-24 rounded-lg transition-all duration-200",
              mangaOpen.tab === "edit" && "translate-x-0",
              mangaOpen.tab === "read" && "translate-x-[6.25rem]",
              mangaOpen.tab === "images" && "translate-x-[12.5rem]",
            )}
          ></Button>
          <Button
            class={cn(
              "z-[2] h-9 w-24 rounded-lg",
              mangaOpen.tab === "edit"
                ? "!text-background hover:bg-secondary/10 hover:!text-background/80"
                : "hover:bg-secondary/40 hover:!text-primary/80",
            )}
            variant="ghost"
            disabled={!mangaOpen.manga.inLibrary}
            onclick={() => {
              mangaOpen.tab = "edit";
            }}
          >
            <Icon icon="lucide:pen" /> Edit
          </Button>
          <Button
            class={cn(
              "z-[2] h-9 w-24 rounded-lg",
              mangaOpen.tab === "read"
                ? "!text-background hover:bg-secondary/10 hover:!text-background/80"
                : "hover:bg-secondary/40 hover:!text-primary/80",
            )}
            variant="ghost"
            onclick={() => {
              mangaOpen.tab = "read";
            }}
          >
            <Icon icon="lucide:book-open-text" /> Read
          </Button>
          <Button
            class={cn(
              "z-[2] h-9 w-24 rounded-lg",
              mangaOpen.tab === "images"
                ? "!text-background hover:bg-secondary/10 hover:!text-background/80"
                : "hover:bg-secondary/40 hover:!text-primary/80",
            )}
            variant="ghost"
            disabled={!mangaOpen.manga.inLibrary}
            onclick={() => {
              mangaOpen.tab = "images";
            }}
          >
            <Icon icon="lucide:image" /> Images
          </Button>
        </div>
      </div>
    </div>
    <!-- <div class="bg-accent h-px w-full rounded-lg"></div> -->
    <div
      class="flex h-full max-h-[calc(100%-90px)] transition-transform duration-400 ease-in-out"
      style="width: 300%; transform: translateX({mangaOpen.tab === 'edit'
        ? '33.3333%'
        : mangaOpen.tab === 'read'
          ? '0%'
          : '-33.3333%'})"
    >
      <!-- <div class="flex h-full w-full justify-between gap-3"> -->
      <div class="flex w-1/3 gap-3">
        <div class="flex w-full flex-col items-center gap-2">
          <div
            class="relative flex h-72 w-[34rem] items-center overflow-hidden rounded-xl bg-background/60 py-2"
          >
            <div
              class="flex h-full items-center -space-x-2 pl-[calc(50%-5.5rem)] transition-transform duration-500"
              style:transform="translateX(-{mangaOpen.manga.covers.indexOf(
                focusedCover,
              ) * 10.15}rem)"
            >
              {#each mangaOpen.manga.covers as cover, i (cover)}
                <button
                  type="button"
                  class={cn(
                    "h-[17rem] w-44 shrink-0 overflow-hidden rounded-lg border-2 border-transparent transition duration-500",
                    cover !== focusedCover && "scale-90 opacity-50",
                    cover === mangaOpen.manga.currentCover && "border-primary",
                  )}
                  onclick={() => {
                    if (mangaOpen.manga) {
                      mangaOpen.manga.currentCover = cover;
                      dbHelper.updateManga(mangaOpen.manga).then((m) => {
                        mangaOpen.silentlySetManga(m);
                      });
                      if (focusedCover !== cover) {
                        focusedCover = cover;
                      }
                    }
                  }}
                >
                  <Image class="size-full object-cover" src={cover} />
                </button>
              {/each}
            </div>

            {#each [-1, 1] as const as dir}
              <Button
                type="button"
                aria-label={dir === -1 ? "Previous" : "Next"}
                class={cn(
                  "absolute top-1/2 -translate-y-1/2 rounded-lg bg-background/80 p-1 text-primary transition duration-500 focus-visible:opacity-100 disabled:invisible",
                  dir === -1 ? "left-3" : "right-3",
                )}
                disabled={mangaOpen.manga.covers.length < 2}
                onclick={() => {
                  if (mangaOpen.manga) {
                    const index =
                      mangaOpen.manga.covers.indexOf(focusedCover) ?? 0;
                    if (
                      index + dir < 0 ||
                      index + dir > mangaOpen.manga.covers.length - 1
                    )
                      return;
                    focusedCover = mangaOpen.manga.covers[index + dir];
                  }
                }}
              >
                <Icon
                  icon={dir === -1
                    ? "lucide:chevron-left"
                    : "lucide:chevron-right"}
                />
              </Button>
            {/each}
            <Button
              class="absolute right-2 top-2 size-10 rounded-lg"
              variant="outline"
              onclick={() => {
                addCoverOpen = true;
              }}
            >
              <Icon icon="lucide:plus" />
            </Button>
          </div>

          <!-- <div
            class="flex h-72 w-[34rem] items-center gap-2 rounded-xl bg-background p-2"
          >
            {#each mangaOpen.manga.covers as cover}
              <Image
                class={cn(
                  "h-[17rem] w-44 rounded-lg  object-cover",
                  cover === mangaOpen.manga.currentCover &&
                    "border-2 border-primary",
                )}
                src={cover}
                onclick={() => {
                  if (mangaOpen.manga) {
                    mangaOpen.manga.currentCover = cover;
                    dbHelper.updateManga(mangaOpen.manga).then((m) => {
                      mangaOpen.silentlySetManga(m);
                    });
                  }
                }}
              />
            {/each}
          </div> -->
        </div>
        <div class="flex h-full flex-col justify-center">
          <Button
            class="h-[3.25rem] w-10 rounded-r-none border-r-0"
            variant="outline"
            onclick={() => {
              mangaOpen.tab = "read";
            }}
          >
            <Icon icon="lucide:book-open-text" />
          </Button>
        </div>
      </div>
      <div class="flex w-1/3 gap-3 pb-4">
        <div class="flex h-full flex-col justify-center">
          <Button
            class="h-[3.25rem] w-10 rounded-l-none border-l-0"
            variant="outline"
            disabled={!mangaOpen.manga.inLibrary}
            onclick={() => {
              mangaOpen.tab = "edit";
            }}
          >
            <Icon icon="lucide:pen" />
          </Button>
        </div>
        <div
          class="scrollbar flex h-full w-[54.5455%] flex-col gap-2 overflow-y-auto overflow-x-hidden"
        >
          <div class="flex w-full gap-2">
            <Image class="cover" src={mangaOpen.manga?.currentCover} />
            <div
              class="xl:max-h-[33.75rem] xl:w-[calc(100%-23rem)] flex max-h-[26.25rem] w-[calc(100%-18rem)] flex-col items-center *:justify-between *:rounded-lg *:text-sm *:font-semibold"
            >
              <Badge
                class="group mb-0.5 w-full gap-1"
                variant="background"
                onclick={() => {
                  copyText(mangaOpen.manga?.title ?? "manga title", "Title");
                }}
              >
                <div class="text-wrap text-base">
                  {mangaOpen.manga?.title}
                </div>
                <div>
                  <Icon
                    class="!size-4 opacity-0 transition-opacity duration-400 group-hover:opacity-100"
                    icon="lucide:copy"
                  />
                </div>
              </Badge>
              {#if mangaOpen.manga?.author}
                <div
                  class="mt-0.5 w-full"
                  in:slide={{
                    duration: 500,
                    easing: quintIn,
                  }}
                >
                  <Badge
                    class="group w-full justify-between gap-2 rounded-lg text-sm font-semibold"
                    variant="outline"
                    onclick={() => {
                      copyText(mangaOpen.manga?.author ?? "", "author");
                    }}
                  >
                    <div class="text-wrap">
                      <span class="mr-1 text-gray-400">Author</span>
                      {mangaOpen.manga?.author}
                    </div>
                    <div>
                      <Icon
                        class="!size-4 shrink-0 opacity-0 transition-opacity duration-400 group-hover:opacity-100"
                        icon="lucide:copy"
                      />
                    </div>
                  </Badge>
                </div>
              {/if}
              {#if mangaOpen.manga?.artist}
                <div
                  class="mt-0.5 w-full"
                  in:slide={{
                    duration: 500,
                    easing: quintIn,
                  }}
                >
                  <Badge
                    class="group w-full justify-between gap-2 rounded-lg text-sm font-semibold"
                    variant="outline"
                    onclick={() => {
                      copyText(mangaOpen.manga?.artist ?? "", "artist");
                    }}
                  >
                    <div class="text-wrap">
                      <span class="mr-1 text-gray-400">Artist</span>
                      {mangaOpen.manga?.artist}
                    </div>
                    <div>
                      <Icon
                        class="!size-4 opacity-0 transition-opacity duration-400 group-hover:opacity-100"
                        icon="lucide:copy"
                      />
                    </div>
                  </Badge>
                </div>
              {/if}
              {#if mangaOpen.manga?.status && mangaOpen.manga?.status !== "unknown"}
                <div
                  class="mt-0.5 w-full"
                  in:slide={{
                    duration: 500,
                    easing: quintIn,
                  }}
                >
                  <Badge
                    class="group w-full justify-between gap-2 rounded-lg text-sm font-semibold"
                    variant="outline"
                    onclick={() => {
                      copyText(mangaOpen.manga?.status ?? "", "status");
                    }}
                  >
                    <div>
                      <span class="mr-1 text-gray-400">Status</span>
                      {titleCase(mangaOpen.manga?.status)}
                    </div>
                    <div>
                      <Icon
                        class="!size-4 opacity-0 transition-opacity duration-400 group-hover:opacity-100"
                        icon="lucide:copy"
                      />
                    </div>
                  </Badge>
                </div>
              {/if}
              <div class="mt-2 flex w-full items-center">
                <span class="text-base text-primary !transition-none">
                  Source
                </span>
                <!-- <div class="flex gap-1">
                  <Button
                    class="size-8 overflow-hidden rounded-lg"
                    variant="ghost"
                    // disabled={"s" in manga}
                  >
                    <Icon class="!size-4" icon="lucide:arrow-down-up" />
                  </Button>
                  <Button
                    class="size-8 overflow-hidden rounded-lg"
                    variant="ghost"
                    // disabled={"s" in manga}
                  >
                    <Icon class="!size-4" icon="lucide:plus" />
                  </Button>
                </div> -->
              </div>
              <!-- {#if "s" in sources} -->
              {let wasOpen = $state(false)}
              <ContextMenu.Root
                onOpenChange={(v) => {
                  delay(300).then(() => {
                    wasOpen = v;
                  });
                }}
              >
                <ContextMenu.Trigger
                  class={cn(
                    "w-full",
                    !mangaOpen.active && "!pointer-events-none",
                  )}
                  disabled={!mangaOpen.active}
                >
                  <Button
                    class="group relative flex w-full overflow-hidden rounded-lg pl-1 pr-2"
                    variant="ghost"
                  >
                    <div class="flex w-full items-center gap-1">
                      <img
                        class="size-10 shrink-0 object-cover"
                        src={sourceIcon[mangaOpen.manga.source] ?? "/icon.png"}
                        alt="huh"
                      />
                      <span class="truncate font-semibold">
                        {sourceName[mangaOpen.manga.source] ??
                          mangaOpen.manga.source}
                      </span>
                    </div>
                    <Button
                      class="absolute right-1 top-1 h-8 w-7 rounded-lg px-2 opacity-0 backdrop-blur transition-opacity duration-400 group-hover:opacity-100"
                      variant="ghost"
                      onclick={(e) => {
                        e.stopPropagation();
                        if (wasOpen) return;
                        const event = new MouseEvent("contextmenu", {
                          bubbles: true,
                          clientX: e.clientX,
                          clientY: e.clientY,
                        });
                        e.currentTarget.parentElement?.dispatchEvent(event);
                      }}
                    >
                      <Icon icon="lucide:ellipsis-vertical" />
                    </Button>
                  </Button>
                </ContextMenu.Trigger>
                <ContextMenu.Content>
                  <ContextMenu.Item
                    onclick={() => {
                      openUrl(mangaOpen.manga?.realUrl ?? "");
                    }}
                  >
                    <Icon icon="lucide:external-link" />Open in browser
                  </ContextMenu.Item>
                  <ContextMenu.Separator />
                  <ContextMenu.Item
                    onclick={() => {
                      /* selectedSourceId.value = sources.s.id;
                        if (!enabledSources.value[sources.s.id]) {
                          enabledSources.value = {
                            ...enabledSources.value,
                            [sources.s.id]: true,
                          };
                        } */
                      goto("/browse");
                      mangaOpen.close();
                    }}
                  >
                    <Icon icon="lucide:search" />
                    Search with source
                  </ContextMenu.Item>
                  <ContextMenu.Item
                    onclick={() => {
                      /* openedExtension.open({
                          extension:
                            suwayomi.extensionsByPkgName[
                              sources.s.extension.pkgName
                            ],
                        }); */
                    }}
                  >
                    <Icon icon="lucide:info" />
                    See extension
                  </ContextMenu.Item>
                  <ContextMenu.Item
                    //disabled={!sources.s?.isConfigurable}
                    onclick={() => {
                      /* openedExtension.open({
                          source: sources.s,
                          extension:
                            suwayomi.extensionsByPkgName[
                              sources.s.extension.pkgName
                            ],
                        }); */
                    }}
                  >
                    <Icon icon="lucide:settings" />
                    Configure
                  </ContextMenu.Item>

                  <!-- {#if sources.s.extension.hasUpdate} -->
                  <ContextMenu.Item
                    class="text-info data-[highlighted]:text-info/90"
                    onclick={() => {
                      /* suwaManager.patchExtension(
                            sources.s.extension.pkgName,
                            "update",
                          ); */
                    }}
                  >
                    <Icon icon="lucide:refresh-cw" />
                    Update extension
                  </ContextMenu.Item>
                  <!-- {/if} -->
                </ContextMenu.Content>
              </ContextMenu.Root>
              <!-- {/if} -->
              {#each [] as _source, i (i)}
                {let wasOpen = $state(false)}
                <!-- {let sourceSuwa = $derived(
                  suwayomi.sourcesById[source.sourceId],
                )} -->
                <ContextMenu.Root
                  onOpenChange={(v) => {
                    delay(300).then(() => {
                      wasOpen = v;
                    });
                  }}
                >
                  <ContextMenu.Trigger
                    class={cn(
                      "w-full",
                      !mangaOpen.active && "!pointer-events-none",
                    )}
                    disabled={!mangaOpen.active}
                  >
                    <Button
                      class="group relative flex w-full overflow-hidden rounded-lg pl-1 pr-2"
                      variant="ghost"
                    >
                      <div class="flex w-full items-center gap-1">
                        <img
                          class="size-10 shrink-0 object-cover"
                          src={sourceIcon[mangaOpen.manga.source] ??
                            "/icon.png"}
                          alt="source icon"
                        />
                        <span class="truncate">
                          <!-- {source.sourceName} -->
                        </span>
                      </div>
                      <Button
                        class="absolute right-1 top-1 h-8 w-7 rounded-lg px-2 opacity-0 backdrop-blur transition-opacity duration-400 group-hover:opacity-100"
                        variant="ghost"
                        onclick={(e) => {
                          e.stopPropagation();
                          if (wasOpen) return;
                          const event = new MouseEvent("contextmenu", {
                            bubbles: true,
                            clientX: e.clientX,
                            clientY: e.clientY,
                          });
                          e.currentTarget.parentElement?.dispatchEvent(event);
                        }}
                      >
                        <Icon icon="lucide:ellipsis-vertical" />
                      </Button>
                    </Button>
                  </ContextMenu.Trigger>
                  <ContextMenu.Content>
                    <ContextMenu.Item
                      onclick={() => {
                        // openUrl(source.realUrl ?? "");
                      }}
                    >
                      <Icon icon="lucide:external-link" />Open in browser
                    </ContextMenu.Item>
                    <ContextMenu.Separator />
                    <ContextMenu.Item
                      onclick={() => {
                        /* selectedSourceId.value = source.sourceId;
                        if (!enabledSources.value[source.sourceId]) {
                          enabledSources.value = {
                            ...enabledSources.value,
                            [source.id]: true,
                          };
                        } */
                        goto("/browse");
                        mangaOpen.close();
                      }}
                    >
                      <Icon icon="lucide:search" />
                      Search with source
                    </ContextMenu.Item>
                    <ContextMenu.Item
                      onclick={() => {
                        /* openedExtension.open({
                          extension:
                            suwayomi.extensionsByPkgName[source.extensionId],
                        }); */
                      }}
                    >
                      <Icon icon="lucide:info" />
                      See extension
                    </ContextMenu.Item>
                    <ContextMenu.Item
                      //disabled={!sourceSuwa?.isConfigurable}
                      onclick={() => {
                        /* openedExtension.open({
                          source: sourceSuwa,
                          extension:
                            suwayomi.extensionsByPkgName[source.extensionId],
                        }); */
                      }}
                    >
                      <Icon icon="lucide:settings" />
                      Configure
                    </ContextMenu.Item>

                    <!-- {#if sourceSuwa?.extension.hasUpdate}
                      <ContextMenu.Item
                        class="data-highlighted:text-info/90 text-info"
                        onclick={() => {
                          suwaManager.patchExtension(
                            source.extensionId,
                            "update",
                          );
                        }}
                      >
                        <Icon icon="lucide:refresh-cw" />
                        Update extension
                      </ContextMenu.Item>
                    {/if} -->
                  </ContextMenu.Content>
                </ContextMenu.Root>
              {/each}

              <div class="my-2 flex w-full items-center">
                <span class="text-base text-primary !transition-none">
                  Language
                </span>
              </div>
              <Button
                class="group relative flex w-[80%] overflow-hidden rounded-lg pl-1 pr-2"
                variant="outline"
              >
                <div class="flex w-full items-center gap-1">
                  {IsoLanguages[mangaOpen.manga.language ?? ""]?.nativeName}
                </div>
              </Button>
              <!-- <Icon icon="lucide:square-arrow-out-up-right" /> -->
            </div>
          </div>
          <div class="flex w-full flex-col items-center">
            {let wasOpen = $state(false)}
            <ContextMenu.Root
              onOpenChange={(v) => {
                delay(300).then(() => {
                  wasOpen = v;
                });
              }}
            >
              <ContextMenu.Trigger
                class={cn(
                  "flex w-full gap-1",
                  !mangaOpen.active && "!pointer-events-none",
                )}
                disabled={!mangaOpen.active}
              >
                <Button
                  class="w-36 justify-between"
                  variant={mangaOpen.manga.inLibrary ? "default" : "outline"}
                  onclick={async () => {
                    if (mangaOpen.manga) {
                      if (!mangaOpen.manga.inLibrary) {
                        dbHelper.addToLibrary(mangaOpen.manga).then((m) => {
                          mangaOpen.silentlySetManga(m);
                        });
                      } else {
                        dbHelper
                          .removeFromLibrary(mangaOpen.manga)
                          .then((m) => {
                            mangaOpen.silentlySetManga(m);
                          });
                      }
                    }
                    //if ("m" in manga) {
                    // const key = openedManga.value;
                    /* const m = manga.m;
                      const s = manga.s; */
                    // crEvent.val[key] = true;
                    // const nManga = await dbHelper.addSource(m, s);
                    // if (nManga === undefined) return;
                    /* openedMangas.value[key] = {
                        db: nManga,
                      }; */
                    /* delay(1000).then(() => {
                        crEvent.val[key] = false;
                      }); */
                    // }
                  }}
                >
                  <Icon
                    icon={mangaOpen.manga.inLibrary
                      ? "lucide:bookmark"
                      : "lucide:bookmark-off"}
                  />
                  <span class="w-full">
                    {mangaOpen.manga.inLibrary
                      ? "In library"
                      : "Add to library"}
                  </span>
                </Button>
                <Button
                  variant="background"
                  onclick={() => {
                    /* if (
                          !isDB ||
                          ("ss" in sources && sources.ss.length >= 1)
                        ) {
                          openUrl(
                            ("s" in sources
                              ? mangaOpen.manga?.realUrl
                              : sources.ss[0].realUrl) ?? "",
                          );
                        } */
                  }}
                >
                  <Icon icon="lucide:external-link" />
                </Button>
                <!-- <Popover.Root>
                  <Popover.Trigger>
                  </Popover.Trigger>
                  <Popover.Content
                    // disabled={!isDB ||
                    // ("ss" in sources && sources.ss.length >= 1)}
                  ></Popover.Content>
                </Popover.Root> -->
                <Button
                  class="w-8"
                  variant="ghost"
                  onclick={(e) => {
                    e.stopPropagation();
                    if (wasOpen) return;
                    const event = new MouseEvent("contextmenu", {
                      bubbles: true,
                      clientX: e.clientX,
                      clientY: e.clientY,
                    });
                    e.currentTarget.parentElement?.dispatchEvent(event);
                  }}
                >
                  <Icon icon="lucide:ellipsis-vertical" />
                </Button>
              </ContextMenu.Trigger>
              <ContextMenu.Content>
                <ContextMenu.Item
                  onclick={() => {
                    // if ("s" in manga) {
                    // const key = openedManga.value;
                    // crEvent.val[key] = true;
                    /* suwaManager.fetchManga(manga.m.id).then((mf) => {
                        openedMangas.value[key] = {
                          ...openedMangas.value[key],
                          m: mf,
                        };
                        delay(1000).then(() => {
                          crEvent.val[key] = false;
                        });
                      }); */
                    // }

                    if (mangaOpen.manga) {
                      $downloadManager
                        .initializeManga(mangaOpen.manga)
                        .then((m) => {
                          if (mangaOpen.manga?.id === m.id) {
                            mangaOpen.silentlySetManga(m);
                          }
                        });
                    }
                  }}
                >
                  <Icon icon="lucide:refresh-cw" /> Refresh data
                </ContextMenu.Item>
              </ContextMenu.Content>
            </ContextMenu.Root>
            {#if mdDesc.length > 0}
              <div
                class="flex w-full flex-col items-center"
                in:slide={{
                  duration: 500,
                  easing: quintIn,
                }}
              >
                <!-- svelte-ignore a11y_click_events_have_key_events -->
                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <div
                  class={cn(
                    "manga-desc prose prose-invert mt-2 block w-full min-w-0 max-w-none select-auto overflow-hidden px-2 pt-0.5 text-sm text-primary transition-[max-height] duration-400",
                    showDesc ? "max-h-[150rem]" : "max-h-16",
                  )}
                  onclick={handleDescClick}
                >
                  {@html mdDesc}
                </div>
                <Button
                  class={cn(
                    "mb-2 h-6 rounded-lg backdrop-blur transition-all duration-400",
                    showDesc ? "" : "-mt-3",
                  )}
                  variant="ghost"
                  onclick={() => {
                    showDesc = !showDesc;
                  }}
                >
                  <Icon
                    class={cn(
                      "transition-all duration-400",
                      showDesc && "rotate-180",
                    )}
                    icon="lucide:chevron-down"
                  />
                </Button>
              </div>
            {/if}
            {#if mangaOpen.manga?.genre}
              <div
                class="flex w-full flex-wrap"
                in:slide={{
                  duration: 500,
                  easing: quintIn,
                }}
              >
                {#each mangaOpen.manga?.genre as genre, i (i)}
                  <div
                    class="ml-0.5 mt-0.5"
                    in:slide={{
                      duration: 500,
                      easing: quintIn,
                      axis: "x",
                    }}
                  >
                    <Badge
                      class="text-sm"
                      variant="outline"
                      onclick={() => {
                        copyText(genre, "genre");
                      }}
                    >
                      {genre}
                    </Badge>
                  </div>
                {/each}
              </div>
            {/if}
          </div>
        </div>
        <div
          class="flex h-full w-[45.4545%] flex-col gap-2 rounded-xl bg-background/70 p-2"
        >
          <div
            class="flex w-full flex-col gap-1.5 rounded-lg bg-secondary/40 p-1"
          >
            <div class="lg:flex-row flex flex-col items-center gap-1.5">
              <div class="flex w-full gap-1.5">
                <Badge
                  class="flex h-10 min-w-[4.5rem] justify-center gap-0.5 rounded-lg text-sm"
                  variant="outline"
                >
                  <ScrollingValue value={filteredChapters.length} />
                  /
                  <ScrollingValue value={currentChapters.length} />
                </Badge>
                <Input
                  class="rounded-lg"
                  variant="outline"
                  placeholder="Filter chapters..."
                  bind:value={chaptersFilter}
                  autofocus
                />
              </div>
              <div class="flex w-full gap-2"></div>
            </div>
            <!-- <div class="bg-primary/80 h-1 w-full rounded-2xl"></div> -->
            <div class="flex items-center gap-1.5">
              <Tooltip
                text={mangaOpen.manga.lastFetchedChapters?.toLocaleString() ??
                  "Fetching..."}
              >
                <Button
                  class="rounded-lg"
                  variant="secondary"
                  disabled={currentMangaState.isFetchingChapters}
                  onclick={async () => {
                    if (mangaOpen.manga) {
                      const id = mangaOpen.manga.id;
                      mangaState[id] = {
                        ...mangaState[id],
                        isFetchingChapters: true,
                      };
                      $downloadManager
                        .getChaptersSource(mangaOpen.manga)
                        .then((data) => {
                          mangaState[id] = {
                            ...mangaState[id],
                            isFetchingChapters: false,
                            errorFetchingChapters: false,
                            errorMessage: "",
                          };
                          chaptersCache[id] = data.chapters;
                          if (mangaOpen.manga?.id === id) {
                            mangaOpen.silentlySetManga(data.manga);
                          }
                        })
                        .catch((e) => {
                          console.log(e);
                          mangaState[id] = {
                            ...mangaState[id],
                            isFetchingChapters: false,
                            errorFetchingChapters: true,
                            errorMessage: e,
                          };
                        });
                    }
                    // suwaManager.refreshManga()
                    // if ("s" in manga) {
                    /* suwaManager
                        .getChaptersManga(manga.s.id, true)
                        .then((data) => {
                          chaptersCache[openedManga.value] = data.nodes;
                        }); */
                    // }
                  }}
                >
                  <Icon
                    class={cn(
                      currentMangaState.isFetchingChapters && "animate-spin",
                    )}
                    icon="lucide:refresh-cw"
                  />
                  Fetched:
                  <span class="font-bold">
                    {#key timeH.minutes}
                      {mangaOpen.manga.lastFetchedChapters
                        ? timeAgo(mangaOpen.manga.lastFetchedChapters)
                        : ""}
                    {/key}
                  </span>
                </Button>
              </Tooltip>
              <!-- <Badge class="h-10" variant="outline">
                  <Label>
                  </Label>
                </Badge> -->
              <Button class="w-full rounded-lg" variant="outline">
                <Icon icon="lucide:play" />
                Chapter {nextChapter?.chapterNumber}
              </Button>
            </div>
          </div>
          <VList class="scrollbar px-1" data={filteredChapters}>
            {#snippet children(chapter, _)}
              <Button
                class="mb-0.5 h-16 w-full flex-col items-start justify-start gap-1"
                variant="outline"
                onclick={() => {
                  console.log(chapter);
                }}
              >
                <span class="text-sm font-semibold">
                  {chapter.chapterTitle}
                  <!-- .replace(`Chapter ${chapter.chapterNumber} - `, "")
                    .replace(`Chapter ${chapter.chapterNumber}`, "")} -->
                </span>
                <span class="flex text-xs">
                  {#if chapter.scanlator && chapter.scanlator !== "Unknown" && chapter.scanlator
                      .replace(/[\u200B-\u200D\uFEFF]/g, "")
                      .trim() != ""}
                    {chapter.scanlator}
                    •
                  {/if}
                  {chapter.uploadDate.toLocaleDateString()}
                </span>
              </Button>
            {/snippet}
          </VList>
        </div>
        <div class="flex h-full flex-col justify-center">
          <Button
            class="h-[3.25rem] w-10 rounded-r-none border-r-0"
            variant="outline"
            disabled={!mangaOpen.manga.inLibrary}
            onclick={() => {
              mangaOpen.tab = "images";
            }}
          >
            <Icon icon="lucide:images" />
          </Button>
        </div>
      </div>
      <div class="flex w-1/3 gap-3">
        <div class="flex h-full flex-col justify-center">
          <Button
            class="h-[3.25rem] w-10 rounded-l-none border-l-0"
            variant="outline"
            onclick={() => {
              mangaOpen.tab = "read";
            }}
          >
            <Icon icon="lucide:book-open-text" />
          </Button>
        </div>
        <div class="flex w-full flex-col gap-2"></div>
      </div>
      <!-- <div class="flex h-full w-full flex-col"></div> -->
    </div>
  {:else}
    <div class="flex h-full w-full flex-col items-center justify-center gap-2">
      <Label class="text-5xl font-bold">(×﹏×)</Label>
      <Label class="text-xl">Unable to load manga</Label>
      <div class="flex flex-wrap items-center justify-center gap-1"></div>
      <div class="flex justify-center gap-2">
        <Button class="w-[7.5rem]" onclick={() => mangaOpen.close()}>
          <Icon icon="lucide:arrow-big-left" />
          Go back
        </Button>
      </div>
    </div>
  {/if}
</div>

<style>
  .manga-desc :global(ul) {
    list-style-type: disc !important;
  }
  .manga-desc :global(ul li) {
    list-style-type: disc !important;
    display: list-item !important;
  }
  :global(.cover) {
    flex-shrink: 0;
    border-radius: 0.5rem;
    object-fit: cover;
    width: 12.5rem;
    height: 21.25rem;
  }

  @media (min-width: 980px) {
    :global(.cover) {
      width: 17.5rem;
      height: 26.25rem;
    }
  }
  @media (min-width: 1400px) {
    :global(.cover) {
      width: 22.5rem;
      height: 33.75rem;
    }
  }
</style>
