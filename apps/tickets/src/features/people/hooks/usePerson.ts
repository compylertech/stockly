import { findEmployee } from "../api";
export function usePerson(id: string) {
  return findEmployee(id);
}
