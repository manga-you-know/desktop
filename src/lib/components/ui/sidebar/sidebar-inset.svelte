<script lang="ts">
  import { cn } from "$lib/utils.js";
  import { windowEffects } from "@/store";
  import type { WithElementRef } from "bits-ui";
  import type { HTMLAttributes } from "svelte/elements";
  import { titlebarMode } from "@/state/stored.svelte";

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: WithElementRef<HTMLAttributes<HTMLElement>> = $props();
</script>

<main
  bind:this={ref}
  class={cn(
    "scrollbar relative flex flex-1 flex-col",
    "ssm:peer-data-[variant=inset]:m-2 ssm:peer-data-[state=collapsed]:peer-data-[variant=inset]:ml-2 ssm:peer-data-[variant=inset]:rounded-xl",
    titlebarMode.value === "custom"
      ? "ssm:peer-data-[state=collapsed]:peer-data-[variant=inset]:mt-[1px] ssm:peer-data-[variant=inset]:ml-0 ssm:peer-data-[variant=inset]:mt-[1px]"
      : " peer-data-[variant=inset]:min-h-[calc(100svh-theme(spacing.4))] ssm:peer-data-[variant=inset]:ml-2",
    $windowEffects ? "bg-transparent" : "bg-background",
    className,
  )}
  {...restProps}
>
  {@render children?.()}
</main>
