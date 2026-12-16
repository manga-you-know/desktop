import { getCurrentWindow } from "@tauri-apps/api/window";
import { type } from "@tauri-apps/plugin-os";
import { load, Store } from "@tauri-apps/plugin-store";
import type { RouteId } from "$app/types";

let settingsStore: Store | null = null;
let serverStore: Store | null = null;
let navigationStore: Store | null = null;
let cacheStore: Store | null = null;
let fetchedStore: Store | null = null;
let defaultData: Record<string, any> = null!;
let loadingPromise: Promise<Record<string, any>> | null = null;
const window = getCurrentWindow();

type StoreKey = "settings" | "navigation" | "server" | "cache" | "fetched";

const stores: Record<StoreKey, Store | null> = {
  settings: settingsStore,
  server: serverStore,
  navigation: navigationStore,
  cache: cacheStore,
  fetched: fetchedStore,
};

const getBefore = async (
  key: string,
  defaultValue: any,
  store: keyof typeof stores,
) => {
  if (stores[store] === null) {
    stores[store] = await load(store + ".json");
    /* stores[store].onChange((key, value) => {
  
}) */
  }
  if (defaultData === null && store === "settings") {
    if (loadingPromise === null) {
      loadingPromise = stores[store].entries().then((entries) => {
        defaultData = Object.fromEntries(entries);
        return defaultData;
      });
    }
    await loadingPromise;
    return defaultData[key] ?? defaultValue;
  } else {
    return (await stores[store].get(key)) ?? defaultValue;
  }
};

const writeValue = async (
  key: string,
  value: any,
  store: keyof typeof stores,
) => {
  if (stores[store] === null) stores[store] = await load(store + ".json");
  await stores[store].set(key, value);
};

class StoredState<T> {
  #value: T;
  #key: string;
  #defaultValue: T;
  #alternatives: T[];
  onchange: (_: T) => void;
  store: keyof typeof stores;

  constructor(config: {
    key: string;
    defaultValue: T;
    alternatives?: T[];
    onchange?: (_: T) => void;
    store?: keyof typeof stores;
  }) {
    this.#value = $state(config.defaultValue);
    this.#key = config.key;
    this.#defaultValue = config.defaultValue;
    this.#alternatives = config.alternatives ?? [];
    this.onchange = config.onchange ?? (() => { });
    this.store = config.store ?? "settings";
    getBefore(this.#key, this.#defaultValue, this.store).then((value: T) => {
      this.#value = value;
    });
  }

  get value() {
    return this.#value;
  }

  set value(v) {
    this.#value = v;
    writeValue(this.#key, this.#value, this.store);
    this.onchange(this.#value);
  }

  set = (v: T) => {
    this.value = v;
  };

  save = () => {
    writeValue(this.#key, this.#value, this.store);
    this.onchange(this.#value);
  };

  reset = () => {
    this.value = this.#defaultValue;
  };

  toggle = () => {
    if (this.#alternatives.length === 2) {
      this.value =
        this.#value === this.#alternatives[0]
          ? this.#alternatives[1]
          : this.#alternatives[0];
    } else throw new Error("More or less than 2 options were passed");
  };

  cycle = () => {
    if (this.#alternatives.length > 1) {
      const currentIndex = this.#alternatives.indexOf(this.#value);
      const next = (currentIndex + 1) % this.#alternatives.length;
      this.value = this.#alternatives[next];
    } else throw new Error("Less than 2 options were passed");
  };
}

// Navigation

export const showInLibrary = new StoredState<boolean>({
  key: "show_in_library",
  defaultValue: true,
  store: "navigation",
  alternatives: [true, false],
});

export const searchNsfw = new StoredState<boolean>({
  key: "search_nsfw",
  defaultValue: false,
  store: "navigation",
  alternatives: [true, false],
});

export const lastPage = new StoredState<RouteId>({
  key: "last_page",
  defaultValue: "/browse",
  store: "navigation",
});

// Appearance

export const sidebarSide = new StoredState<"left" | "right">({
  key: "sidebar_side",
  defaultValue: "left",
  store: "settings",
});

export const radiusLevel = new StoredState<number>({
  key: "radius_level",
  defaultValue: 4,
  store: "settings",
});

export const titlebarMode = new StoredState<"custom" | "native" | "none">({
  key: "titlebar_mode",
  defaultValue: "custom",
  store: "settings",
  onchange: async (mode) => {
    const isDecorated = await window.isDecorated();
    if (mode === "native") {
      if (!isDecorated) {
        window.setDecorations(true);
      }
    } else {
      if (mode === "custom" || mode === "none") {
        if (isDecorated) window.setDecorations(false);
      }
    }
  },
});
