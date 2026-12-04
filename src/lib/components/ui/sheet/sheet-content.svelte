<script lang="ts" module>
  import { tv, type VariantProps } from "tailwind-variants";

  export const sheetVariants = tv({
    base: "bg-secondary/20 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out fixed z-50 gap-4 p-6 shadow-lg transition ease-in-out data-[state=closed]:duration-300 data-[state=open]:duration-500 outline-none ring-0 focus-visible:outline-none focus-visible:ring-0",
    variants: {
      side: {
        top: "data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top inset-x-0 top-0 border-b",
        bottom:
          "data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom inset-x-0 bottom-0 border-t",
        left: "data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left inset-y-0 left-0 h-full w-3/4 border-r sm:max-w-sm",
        right:
          "data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right inset-y-0 right-0 h-full w-3/4 sm:max-w-sm",
      },
    },
    defaultVariants: {
      side: "right",
    },
  });

  export type Side = VariantProps<typeof sheetVariants>["side"];
</script>

<script lang="ts">
  import {
    Dialog as SheetPrimitive,
    type WithoutChildrenOrChild,
  } from "bits-ui";
  import X from "lucide-svelte/icons/x";
  import type { Snippet } from "svelte";
  import SheetOverlay from "./sheet-overlay.svelte";
  import { cn } from "$lib/utils.js";
  import { theme } from "@/store";
  import { titlebarMode } from "@/state/stored.svelte";

  let {
    ref = $bindable(null),
    class: className,
    portalProps,
    side = "right",
    overlayClass,
    closeButton = true,
    children,
    ...restProps
  }: WithoutChildrenOrChild<SheetPrimitive.ContentProps> & {
    portalProps?: SheetPrimitive.PortalProps;
    side?: Side;
    overlayClass?: string;
    closeButton?: boolean;
    children: Snippet;
  } = $props();
</script>

<SheetPrimitive.Portal {...portalProps}>
  <SheetOverlay
    class={cn(
      titlebarMode.value === "custom" && "mt-10 h-[calc(100vh-2.5rem)]",
      overlayClass,
    )}
  />
  <SheetPrimitive.Content
    onInteractOutside={(e) => {
      let el = e?.target as HTMLElement | null;
      if (
        el?.tagName === "BUTTON" ||
        el?.tagName === "INPUT" ||
        el?.hasAttribute("data-tauri-drag-region")
      )
        e.preventDefault();
    }}
    bind:ref
    class={cn(
      sheetVariants({ side }),
      $theme === "dark" && "dark",
      titlebarMode.value === "custom" && "mt-10 h-[calc(100vh-2.5rem)]",
      className,
    )}
    {...restProps}
  >
    {@render children?.()}
    {#if closeButton}
      <SheetPrimitive.Close
        class="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-secondary"
      >
        <X class="size-4" />
        <span class="sr-only">Close</span>
      </SheetPrimitive.Close>
    {/if}
  </SheetPrimitive.Content>
</SheetPrimitive.Portal>
