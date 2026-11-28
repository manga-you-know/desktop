<script lang="ts">
  import { goto } from "$app/navigation";
  import { lastPage } from "@/store";
  import { onMount } from "svelte";

  const routes = ["panels/", "favorites/", "browse/", "library/"];

  onMount(() => {
    if (routes.includes($lastPage)) {
      goto($lastPage);
    } else {
      goto("browse/");
    }
  });
</script>
