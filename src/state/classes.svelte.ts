export class ValueState<T> {
  #value: T = $state()!;
  onChange: (value: T) => void;
  constructor(config: { value: T; onchange?: (_value: T) => void }) {
    this.#value = config.value;
    this.onChange = config.onchange ?? (() => { });
  }

  get value() {
    return this.#value;
  }

  set value(v: T) {
    this.#value = v;
    this.onChange?.(v);
  }
}

export class TextState extends ValueState<string> {
  constructor(config: { value: string; onchange?: (_value: string) => void }) {
    super(config);
  }

  clear = () => {
    this.value = "";
  };
}

export class RefreshState<T> extends ValueState<T> {
  refresh: (value: T) => void;
  constructor(config: {
    value: T;
    refresh: (_value: T) => void;
    onchange?: (_value: T) => void;
  }) {
    super(config);
    this.refresh = config.refresh;
  }
}

export class RefreshListState<T> extends RefreshState<T[]> {
  constructor(config: {
    value: T[];
    refresh: (_value: T[]) => void;
    onchange?: (_value: T[]) => void;
  }) {
    super(config);
  }

  add = (item: T) => {
    this.value = [...this.value, item];
  };
}

export class OpenState {
  #active = $state(false);
  onChange: (value: boolean) => void;

  constructor(config?: {
    value?: boolean;
    onchange?: (_open: boolean) => void;
  }) {
    this.onChange = config?.onchange ?? (() => { });
    this.#active = config?.value ?? false;
  }

  get active() {
    return this.#active;
  }

  set active(open) {
    this.#active = open;
    this.onChange(open);
  }

  open = (): boolean => {
    const wasOpen = this.#active;
    this.#active = true;
    this.onChange(true);
    return wasOpen;
  };

  close = (): boolean => {
    const wasOpen = this.#active;
    this.#active = false;
    this.onChange(false);
    return wasOpen;
  };
}

export class OpenedObject<T> {
  #value: T = $state()!;
  #active: boolean = $state(false);
  onValueChange: (_: T) => void;
  onOpenChange: (_: boolean) => void;

  constructor(config: {
    value: T;
    onValueChange?: (_: T) => void;
    onOpenChange?: (_: boolean) => void;
  }) {
    this.#value = config.value;
    this.onValueChange = config?.onValueChange ?? (() => { });
    this.onOpenChange = config?.onOpenChange ?? (() => { });
  }

  get value(): T {
    return this.#value;
  }

  set value(v: T) {
    this.#value = v;
    this.onValueChange?.(v);
  }

  get active(): boolean {
    return this.#active;
  }

  set active(v: boolean) {
    this.#active = v;
    this.onOpenChange?.(v);
  }

  set(v: T) {
    this.#value = v;
    this.onValueChange?.(v);
  }

  open = (v: T): boolean => {
    const wasOpen = this.#active;
    this.#value = v;
    this.#active = true;
    this.onOpenChange?.(true);
    this.onValueChange?.(this.#value);
    return wasOpen;
  };

  close = (): boolean => {
    const wasOpen = this.#active;
    this.#active = false;
    this.onOpenChange?.(false);
    this.onValueChange?.(this.#value);
    return wasOpen;
  };
}
