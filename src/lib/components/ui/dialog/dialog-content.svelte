<script lang="ts">
  import {
    Dialog as DialogPrimitive,
    type WithoutChildrenOrChild,
  } from "bits-ui";
  import X from "lucide-svelte/icons/x";
  import type { Snippet } from "svelte";
  import * as Dialog from "./index.js";
  import { cn } from "$lib/utils.js";
  import {
    blackWhiteMode,
    brightness,
    contrast,
    saturation,
    sepia,
    theme,
  } from "@/store";
  import { titlebarMode } from "@/state/stored.svelte";

  let {
    ref = $bindable(null),
    class: className,
    overlay = true,
    closeButton = true,
    overlayClass,
    portalProps,
    children,
    ...restProps
  }: WithoutChildrenOrChild<DialogPrimitive.ContentProps> & {
    portalProps?: DialogPrimitive.PortalProps;
    overlay?: boolean;
    closeButton?: boolean;
    overlayClass?: string;
    children: Snippet;
  } = $props();
</script>

<Dialog.Portal {...portalProps}>
  {#if overlay}
    <Dialog.Overlay
      class={cn(
        titlebarMode.value === "custom" &&
          "mt-[2.5rem] max-h-[calc(100vh-2.5rem)]",
        $blackWhiteMode && "grayscale",
        overlayClass,
      )}
    />
  {/if}
  <DialogPrimitive.Content
    onInteractOutside={(e) => {
      let el = e?.target as HTMLElement | null;
      if (
        el?.tagName === "BUTTON" ||
        el?.hasAttribute("data-tauri-drag-region")
      )
        e.preventDefault();
    }}
    interactOutsideBehavior="close"
    bind:ref
    class={cn(
      "filter-effects",
      "border-0.5 fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 rounded-3xl border border-accent bg-secondary/60 p-6 shadow-lg outline-none ring-0 backdrop-blur-sm duration-300 focus-visible:outline-none focus-visible:ring-0 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-75 data-[state=open]:zoom-in-75 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] dark:bg-accent/70",
      $theme === "dark" && "dark",
      $blackWhiteMode && "grayscale",
      className,
    )}
    style="--contrast: {$contrast}; --brightness: {$brightness}; --saturate: {$saturation}; --sepia: {$sepia};"
    {...restProps}
  >
    {@render children?.()}
    {#if closeButton}
      <DialogPrimitive.Close
        class="absolute right-4 top-4 rounded-xl opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-ring disabled:pointer-events-none dark:text-white"
        tabindex={-1}
      >
        <X class="size-5" />
        <span class="sr-only">Close</span>
      </DialogPrimitive.Close>
    {/if}
  </DialogPrimitive.Content>
</Dialog.Portal>

<style>
  :global(.filter-effects) {
    filter: contrast(var(--contrast)) brightness(var(--brightness))
      saturate(var(--saturation)) sepia(var(--sepia));
  }
</style>
