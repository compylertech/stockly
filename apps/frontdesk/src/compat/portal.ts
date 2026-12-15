// Radix draws menus, selects and popovers in a portal at the end of <body>, outside this app's root, where its scoped styles don't reach.
// They are drawn inside the root instead. The root isn't in the page yet when these components first render, so it is looked for again once it is.
import { useEffect, useState } from "react";

const find = (): HTMLElement | undefined => document.querySelector<HTMLElement>('[data-app="frontdesk"]') ?? undefined;

export function useAppRoot(): HTMLElement | undefined {
  const [root, setRoot] = useState(find);
  useEffect(() => setRoot(find()), []);
  return root;
}
