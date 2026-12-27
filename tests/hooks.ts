/**
 * Runs one hook or component without a browser. A test file puts these in the place of React's own:
 * `vi.mock("react", async (original) => ({ ...(await original()), ...(await import("./hooks")).hooks }))`.
 */
type Slot = { value?: unknown; needs?: unknown[]; undo?: (() => void) | void };

let slots: Slot[] = [];
let at = 0;
let again: () => void = () => undefined;
let after: (() => void)[] = [];
/** What went wrong with nobody there to catch it. */
export const broke: unknown[] = [];

const slot = () => (slots[at++] ??= {});
const same = (a?: unknown[], b?: unknown[]) => a !== undefined && b !== undefined && a.length === b.length && a.every((item, i) => Object.is(item, b[i]));

export const hooks = {
  useState(first: unknown) {
    const mine = slot();
    if (!("value" in mine)) mine.value = typeof first === "function" ? (first as () => unknown)() : first;
    const redraw = () => again();
    const set = (next: unknown) => {
      const value = typeof next === "function" ? (next as (old: unknown) => unknown)(mine.value) : next;
      if (Object.is(value, mine.value)) return;
      mine.value = value;
      redraw();
    };
    return [mine.value, set];
  },
  useRef(first: unknown) {
    const mine = slot();
    return (mine.value ??= { current: first });
  },
  useMemo(make: () => unknown, needs?: unknown[]) {
    const mine = slot();
    if (!same(mine.needs, needs)) Object.assign(mine, { value: make(), needs });
    return mine.value;
  },
  /** Something that breaks in here takes the whole page away in React. So it is told here too. */
  useTransition() {
    const mine = slot();
    mine.value ??= (work: () => unknown) => void Promise.resolve(work()).catch((error: unknown) => broke.push(error));
    return [false, mine.value];
  },
  useCallback: (work: unknown, needs?: unknown[]) => hooks.useMemo(() => work, needs),
  useEffect(work: () => (() => void) | void, needs?: unknown[]) {
    const mine = slot();
    if (same(mine.needs, needs)) return;
    mine.needs = needs;
    after.push(() => {
      mine.undo?.();
      mine.undo = work();
    });
  },
};

/** `now()` is what it gave back last. `leave()` is what happens when the page goes away. */
export function run<T>(hook: () => T) {
  const mine: Slot[] = [];
  let result: T;
  let gone = false;
  const draw = () => {
    if (gone) return;
    [slots, at, again, after] = [mine, 0, draw, []];
    result = hook();
    const effects = after;
    effects.forEach((effect) => effect());
  };
  draw();
  return {
    now: () => result,
    leave: () => {
      gone = true;
      mine.forEach((one) => one.undo?.());
    },
  };
}

type Element = { type?: unknown; props?: Record<string, unknown> };

/** The first thing on the page that has a property of this name. */
export function find(tree: unknown, name: string): Record<string, unknown> | undefined {
  if (Array.isArray(tree)) return tree.map((one) => find(one, name)).find(Boolean);
  const { props } = (tree ?? {}) as Element;
  if (!props) return undefined;
  return name in props ? props : find(props.children, name);
}
