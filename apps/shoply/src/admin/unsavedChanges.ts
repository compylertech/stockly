// global imports
import { create } from "zustand";

/**
 * Whether an editor on screen has changes that have not been saved. The sidebar asks before leaving while this is set,
 * and the editor itself warns on closing the tab. Not persisted.
 */
export const useUnsavedChanges = create<{ dirty: boolean; set: (dirty: boolean) => void }>()((set) => ({
    dirty: false,
    set: (dirty) => set({ dirty }),
}));

export const UNSAVED_PROMPT = "You have unsaved changes. Leave without saving?";

/** True when it is fine to leave: nothing unsaved, or the admin said to discard it. */
export function confirmLeave(): boolean {
    return !useUnsavedChanges.getState().dirty || window.confirm(UNSAVED_PROMPT);
}
