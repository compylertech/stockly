// Who is signed in, as the prototype's screens need it: the name, role and initials its sidebar and header showed for one made-up person.
import { createContext, useContext, type ReactNode } from "react";
import { signOut, type Me } from "../auth/api";

export interface Identity {
  name: string;
  firstName: string;
  role: string;
  initials: string;
  organisation: string;
  signOut: () => void;
}

const IdentityContext = createContext<Identity | null>(null);

const words = (text: string) => text.split(/\s+/).filter(Boolean);

export function IdentityProvider({ me, children }: { me: Me; children: ReactNode }) {
  const name = me.name?.trim() || me.email;
  const role = me.roles?.[0]?.replace(/[_-]+/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) || "Staff";
  const value: Identity = {
    name,
    firstName: words(name)[0] ?? name,
    role,
    initials: words(name).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?",
    organisation: me.organisation || "Frontdesk",
    signOut: () => void signOut(),
  };
  return <IdentityContext.Provider value={value}>{children}</IdentityContext.Provider>;
}

export function useIdentity(): Identity {
  const identity = useContext(IdentityContext);
  if (!identity) throw new Error("Frontdesk's screens are used before anyone is signed in");
  return identity;
}
