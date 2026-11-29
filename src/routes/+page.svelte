<script lang="ts">
  import { goto } from "$app/navigation";
  import { lastPage } from "@/state/stored.svelte";
  import { onMount } from "svelte";

  const routes = ["/panels", "/favorites", "/browse", "/library"];

  onMount(() => {
    if (routes.includes(lastPage.value)) {
      goto(lastPage.value);
    } else {
      goto("/browse");
    }
  });
</script>
