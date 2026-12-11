<script lang="ts">
  import "@/app.css";
  import { Sidebar as SidebarProv, Toaster } from "@/lib/components";
  import { Sidebar } from "@/components";
  import { onMount, onDestroy } from "svelte";
  import {
    AddCustom,
    Downloads,
    EditTags,
    PatchNotes,
    Search,
    Settings,
    TitleBar,
    Update,
  } from "@/components";
  import {
    autoSearchUpdates,
    blackWhiteMode,
    blockKeyboard,
    brightness,
    closeTray,
    contrast,
    filter,
    filterReader,
    isFullscreen,
    isMaximized,
    openSearch,
    saturation,
    sepia,
    theme,
    undoTasks,
    updateInfo,
    useFilter,
    windowEffects,
    sidebarBehavior,
    sidebarSide,
  } from "@/store";
  import { lastPage, titlebarMode } from "@/state/stored.svelte";
  import {
    checkForAppUpdates,
    initDatabase,
    migrateDatabase,
    loadSettings,
    toggleFullscreen,
    createTray,
    setFullscreen,
    logNewUser,
    loadAppIcons,
    reloadApp,
    refreshLibrary,
    refreshFavorites,
    loadFavoritesChapters,
    saveScreenState,
    refreshPanels,
    updateBadge,
    destroyEverything,
    showPatchNotes,
  } from "@/functions";
  import { getCurrentWindow, ProgressBarStatus } from "@tauri-apps/api/window";
  import { twMerge } from "tailwind-merge";
  import { get } from "svelte/store";
  import { cn } from "@/lib/utils";
  import { IS_MOBILE } from "@/constants";
  import { toast } from "svelte-sonner";
  import { page } from "$app/state";
  import { exit } from "@tauri-apps/plugin-process";
  import { addCollection } from "@iconify/svelte";
  import lucide from "@iconify-json/lucide/icons.json";
  import OpenManga from "./(app)/OpenManga.svelte";
  import { radiusLevel } from "@/state/stored.svelte";
  import { openedManga } from "@/state/system.svelte";
  import { fly } from "svelte/transition";

  addCollection(lucide);

  let { children } = $props();
  const window = getCurrentWindow();
  const interval = setInterval(
    async () => {
      try {
        loadFavoritesChapters();
        if (!IS_MOBILE && $autoSearchUpdates && !$updateInfo.updateAvailable) {
          checkForAppUpdates();
        }
      } catch (e) {
        console.log(e);
      }
    },
    1000 * 60 * 10,
  );

  const isInput = () => {
    return document.activeElement?.tagName === "INPUT";
  };

  const radii = [0, 0.125, 0.25, 0.375, 0.5, 0.75, 1, 1.5];
  const fullRadii = [0, 0.25, 0.5, 1];

  const close = "</sty" + "le>";

  let radiusCss = $derived.by(() => {
    const level = radiusLevel.value;
    const square = level === 0 ? "*{border-radius:0 !important}" : "";
    const full =
      level < 4
        ? `.rounded-full{border-radius:${fullRadii[level]}rem !important}`
        : "";
    return `${"<sty" + "le>"}:root{--radius:${radii[level]}rem}${square}${full}${"</sty" + "le>"}`;
  });

  function handleKeydown(e: KeyboardEvent) {
    const isCtrl = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();
    if (key === "f11" || (key === "f" && !isInput())) {
      e.preventDefault();
      toggleFullscreen();
    }

    if (key === "escape") {
      setFullscreen(false);
    }

    if (key === "z" && isCtrl && !isInput()) {
      const task = $undoTasks.pop();
      if (task === undefined) return;
      task.do();
      toast.info(task.message);
    }
    if (key === "k" && isCtrl && !isInput()) {
      const input = document.querySelector(
        `input[id="central-search"]`,
      ) as HTMLInputElement;
      input?.focus();
    }
    if (key === "p" && isCtrl && !isInput()) {
      openSearch.set(!$openSearch);
    }

    if (key === "r" && isCtrl && !isInput()) {
      reloadApp();
    }
  }

  window.onCloseRequested((e) => {
    if (get(closeTray)) {
      e.preventDefault();
      window.hide();
    } else {
      exit();
    }
  });

  async function loadDatabase() {
    await initDatabase();
    await migrateDatabase();
  }

  async function loadScreenState() {
    isMaximized.set(await window.isMaximized());
    isFullscreen.set(await window.isFullscreen());
  }

  onMount(async () => {
    loadDatabase();
    logNewUser();
    showPatchNotes();
    createTray();
    loadSettings();
    loadAppIcons();
    refreshLibrary();
    refreshPanels();
    loadScreenState();
    refreshFavorites();
    // loadFavoritesChapters();
    if (!IS_MOBILE && $autoSearchUpdates) {
      checkForAppUpdates();
    }
  });
  function screenJob() {
    loadScreenState();
    // saveScreenState();
  }
  window.onResized(screenJob);
  window.onFocusChanged((v) => {
    if (v.payload) {
      updateBadge();
    }
  });
  onDestroy(() => {
    clearInterval(interval);
  });

  type PageId = "home" | "favorites" | "library" | "browse" | "panels";

  let runBoth = $state(0);

  const pageDirection: Record<PageId, number> = {
    home: 0,
    favorites: 1,
    library: 2,
    browse: 3,
    panels: 4,
  };

  function getPageId(path: string | null): PageId {
    if (!path) return "favorites";
    return path as PageId;
  }

  function getTransitionY(
    currentId: PageId,
    lastId: PageId,
    isEntering: boolean,
  ): number {
    const currentPos = pageDirection[currentId];
    const lastPos = pageDirection[lastId];
    runBoth++;
    if (
      runBoth === 2 &&
      !(currentId.includes("reader") && currentId.includes("player"))
    ) {
      lastPage.set(currentId + "/");
      runBoth = 0;
    }
    if (currentPos > lastPos) {
      return isEntering ? 200 : -200;
    } else {
      return isEntering ? -200 : 200;
    }
  }

  $effect(() => {
    if (!page.route?.id?.startsWith("/reader"))
      window.setProgressBar({
        status: ProgressBarStatus.None,
      });
  });
</script>

<svelte:window onkeydown={handleKeydown} />
<link href="https://fonts.cdnfonts.com/css/minecraftia" rel="stylesheet" />
<div
  class={cn(
    "border-background text-black dark:text-white",
    $theme === "dark" && "dark",
  )}
>
  <Toaster
    theme={$theme}
    toastOptions={{ classes: { toast: "rounded-xl" } }}
    richColors
    duration={2700}
  />
  <Search />
  <Settings />
  <AddCustom />
  <Downloads />
  <Update />
  <EditTags />
  <PatchNotes />
  <OpenManga />
  <div
    class={cn(
      "pointer-events-none fixed z-[999] h-screen w-screen transition-colors duration-300",
      $useFilter &&
        (!$filterReader || page.route.id?.startsWith("/reader")) &&
        $filter,
    )}
  ></div>
  <div
    class={cn(
      "flex flex-col overflow-hidden transition-colors duration-300",
      !$windowEffects && "bg-background",
      page.route.id?.startsWith("/reader") && "dark:bg-black",
    )}
  >
    <div
      class={cn(
        "filter-effects h-screen w-screen",
        $blackWhiteMode && "!grayscale",
      )}
      style="--contrast: {$contrast}; --brightness: {$brightness}; --saturation: {$saturation}; --sepia: {$sepia};"
    >
      {#if titlebarMode.value === "custom"}
        <TitleBar />
      {/if}
      <div
        class={$isFullscreen || titlebarMode.value !== "custom"
          ? "max-h-screen overflow-hidden"
          : "max-h-[calc(100vh-2.5rem)] overflow-hidden"}
      >
        <div class="relative flex w-full select-none overflow-hidden">
          <SidebarProv.Provider
            class={cn("h-full", page.url.pathname === "/" && "m-0")}
            open={$sidebarBehavior === "expand"}
          >
            <Sidebar variant="inset" />
            <SidebarProv.Inset class={cn("p-2")}>
              <div
                class={cn(
                  "z-5 absolute h-full w-full pb-4 pr-4 transition-all duration-500 ease-in-out",
                  openedManga.active
                    ? "translate-x-0 opacity-100"
                    : "**:pointer-events-none pointer-events-none translate-x-80 opacity-0",
                )}
              >
                <!-- <MangaView /> -->
              </div>
              {#key page.route.id}
                <div
                  class={cn(
                    "absolute w-full pb-5",
                    titlebarMode.value === "custom"
                      ? "h-[calc(100vh-2.8rem)]"
                      : "h-[99vh]",
                  )}
                  in:fly={{
                    y: getTransitionY(
                      getPageId(page.route.id?.replace("/(app)/", "") ?? ""),
                      getPageId(lastPage.value.replace("/", "")),
                      true,
                    ),
                    duration: 300,
                  }}
                  out:fly={{
                    y: getTransitionY(
                      getPageId(page.route.id?.replace("/(app)/", "") ?? ""),
                      getPageId(lastPage.value.replace("/", "")),
                      false,
                    ),
                    duration: 300,
                  }}
                >
                  {@render children?.()}
                </div>
              {/key}
            </SidebarProv.Inset>
          </SidebarProv.Provider>
        </div>
      </div>
    </div>
  </div>
</div>

{@html radiusCss}

<style>
  .filter-effects {
    filter: contrast(var(--contrast)) brightness(var(--brightness))
      saturate(var(--saturation)) sepia(var(--sepia));
  }
</style>
