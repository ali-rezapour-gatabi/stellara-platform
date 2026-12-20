import { useSyncExternalStore } from "react";
import { nav } from "./nav";

/** انتخاب یک مقدار ساده (boolean/string/number) از وضعیت ناوبری */
export function useNavSelector<T>(sel: (n: typeof nav) => T): T {
  return useSyncExternalStore(
    nav.subscribe,
    () => sel(nav),
    () => sel(nav),
  );
}
