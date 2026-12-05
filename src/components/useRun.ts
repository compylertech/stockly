import { type Result } from "../lib/actions";
import { useStore } from "../lib/store";

/** Toast an action's result and report whether it worked. */
export function useRun() {
  const { toast } = useStore();
  return (result: Result) => {
    toast(result.msg, result.ok ? "ok" : "err");
    return result.ok;
  };
}
