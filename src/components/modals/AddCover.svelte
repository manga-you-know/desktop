<script lang="ts">
  import { Button, Dialog, Input } from "@/lib/components";
  import { dbHelper, mangaOpen } from "@/state/system.svelte";
  // import { suwaManager } from "@/lib/helpers";
  // import { suwayomi } from "@/states";
  import { delay } from "@/utils";
  import Icon from "@iconify/svelte";
  import { readText } from "@tauri-apps/plugin-clipboard-manager";

  let { open = $bindable(false) } = $props();

  let inputCover = $state("");
  let status: "idle" | "loading" | "success" | "error" = $state("idle");

  const statusIcon: Record<string, string> = {
    idle: "lucide:plus",
    loading: "line-md:loading-alt-loop",
    success: "lucide:check",
    error: "lucide:plus",
  };

  const addCover = async () => {
    if (mangaOpen.manga) {
      mangaOpen.manga.covers.push(inputCover);
      dbHelper.updateManga(mangaOpen.manga).then((m) => {
        mangaOpen.silentlySetManga(m);
      });
      open = false;
    }
  };

  // const regexStore =
  //   /https:\/\/(?:www|raw)?(?:github|githubusercontent)\.com\/([^/]+)\/([^/]+)(?:\/(?:tree|blob)\/(.*))?\/?/;
  // const regexStore =
  // /https:\/\/(?:(?:www|raw)\.)?(?:github|githubusercontent)\.com\/([^/]+)\/([^/]+)(?:\/(?:tree|blob)\/(.*))?\/?/;
</script>

<Dialog.Root bind:open>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Add manga cover</Dialog.Title>
      <Dialog.Description>
        Having problems finding a repo? Just search "Mihon extensions" :)
      </Dialog.Description>
    </Dialog.Header>
    <div class="flex gap-1">
      <Input
        class="w-full rounded-r-none"
        divClass="w-full"
        variant="outline"
        placeholder="https://example.com/index.min.json"
        disabled={status === "loading" || status === "success"}
        oninput={() => (status = "idle")}
        bind:value={inputCover}
      />
      <Button
        class="h-10 rounded-none"
        variant="secondary"
        onclick={async () => {
          const text = await readText();
          if (text) {
            inputCover = text;
            addCover();
          }
        }}
      >
        <Icon icon="lucide:clipboard-paste" />
      </Button>
      <Button
        class="h-10 rounded-l-none rounded-r-xl"
        effect="ringHover"
        //disabled={input.trim() === "" ||
        //suwayomi.extensionRepos.includes(input.trim()) ||
        // !regexStore.test(input)}
        onclick={addCover}
      >
        <Icon icon={statusIcon[status]} />
      </Button>
    </div>
  </Dialog.Content>
</Dialog.Root>
