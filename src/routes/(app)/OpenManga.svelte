<script lang="ts">
  import { Image } from "@/components";
  import { MANGASOURCES } from "@/constants";
  import { Badge, Button, Dialog, Input, Label } from "@/lib/components";
  import { cn } from "@/lib/utils";
  import { mangaOpen } from "@/state/system.svelte";
  import { delay } from "@/utils";
  import Icon from "@iconify/svelte";
  import { openUrl } from "@tauri-apps/plugin-opener";

  const sourceIcon = Object.fromEntries(
    MANGASOURCES.map((m) => [m.id, m.iconPath]),
  );

  const sourceName = Object.fromEntries(
    MANGASOURCES.map((m) => [m.id, m.name]),
  );
</script>

<Dialog.Root
  bind:open={mangaOpen.active}
  onOpenChange={(open) => {
    if (!open) {
      delay(500).then(() => {
        mangaOpen.value = undefined;
      });
    }
  }}
>
  <Dialog.Content
    class={cn(
      "max-w-[37rem] p-3 data-[state=closed]:duration-500 data-[state=open]:duration-500 data-[state=closed]:!zoom-out-100 data-[state=open]:!zoom-in-100 data-[state=closed]:slide-out-to-right-full data-[state=open]:slide-in-from-right-full",
      // "h-[100vh] max-h-[67rem] max-w-[65rem] px-6 py-4 ",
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
    {#if mangaOpen.value}
      <div class="flex justify-between">
        <div class="flex flex-col gap-0.5 pl-1">
          <Label class="text-2xl">{mangaOpen.value.name}</Label>
          <Label class="text-sm !text-gray-400">
            {mangaOpen.value.author}
          </Label>
        </div>
        <Button
          class="px-3"
          variant="outline"
          onclick={() => {
            mangaOpen.active = false;
            delay(500).then(() => {
              mangaOpen.value = undefined;
            });
          }}
        >
          <Icon icon="lucide:x" />
        </Button>
      </div>
      <div class="flex justify-center gap-2 px-3">
        <div class="flex flex-col gap-2">
          <Image
            class="h-[23.75rem] w-64 rounded-lg object-cover"
            src={mangaOpen.value.currentCover}
          />
          <Button
            class="text-md justify-between pl-2 pr-3"
            variant="outline"
            onclick={() => openUrl(mangaOpen.value?.link ?? "")}
          >
            <div class="flex items-center gap-2 font-semibold">
              <img
                class="size-8"
                src={sourceIcon[mangaOpen.value.source]}
                alt="source icon"
              />
              {sourceName[mangaOpen.value.source]}
            </div>
            <Icon icon="lucide:external-link" />
          </Button>
        </div>
        <div class="flex flex-col">
          <div class="flex gap-1">
            <Badge class="min-w-9" variant="outline"></Badge>
            <Input variant="outline" placeholder="Filter.." value="" />
          </div>
        </div>
      </div>
    {/if}
  </Dialog.Content>
</Dialog.Root>
