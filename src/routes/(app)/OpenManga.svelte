<script lang="ts">
  import { Dialog } from "@/lib/components";
  import { cn } from "@/lib/utils";
</script>

<Dialog.Root
  open={false}
  onOpenChange={(v) => {
    if (v) {
      /* loaded = "";
      onOpened();
      if (isUltraFavorite) loadFavoriteChapters(favorite);
      refreshFavorites();
      refreshLibrary();
      stopDiscordPresence(); */
    }
  }}
>
  <Dialog.Content
    class={cn(
      "data-[state=open]:!zoom-in-100 data-[state=closed]:!zoom-out-100 data-[state=open]:slide-in-from-right-full data-[state=closed]:slide-out-to-right-full data-[state=open]:duration-500 data-[state=closed]:duration-500",
      "h-[100vh] max-h-[67rem] max-w-[65rem] py-4 px-6 duration-400",
      /* $sidebarBehavior === "expand"
        ? $sidebarSide === "left"
          ? "w-[calc(100vw-11rem)] lg:w-[calc(80vw-11rem)] ml-[3.2rem] !mr-[2rem]"
          : "w-[calc(100vw-11rem)] lg:w-[calc(80vw-11rem)] mr-[6rem] !ml-[0rem]"
        : $sidebarSide === "left"
          ? "w-[calc(100vw-6rem)] lg:w-[calc(80vw-6rem)] ml-[1rem] !mr-[2rem]"
          : "w-[calc(100vw-6rem)] lg:w-[calc(80vw-6rem)] mr-[4rem] !ml-[0rem]",
      $customTitlebar && "h-[calc(100vh-3.5rem)] mt-[1.2rem]",
      isMobile && "flex flex-col items-center h-[90vh]", */
    )}
    closeButton={false}
    overlayClass="bg-black/50 !transition-colors duration-400"
  >
    <p>gay</p>
  </Dialog.Content>
</Dialog.Root>
