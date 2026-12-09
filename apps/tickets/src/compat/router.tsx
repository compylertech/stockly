// Ticketly was written for TanStack Router; the suite routes with React Router and a hash. This keeps the ported screens as they were:
// they still say `to: "/app/ticket-management/$id", params: { id }`, and this turns it into where the suite keeps that screen.
import { createContext, useContext, type ComponentProps } from "react";
import { Link as RouterLink, Outlet, useLocation, useNavigate as useRouterNavigate, useParams as useRouterParams } from "react-router-dom";

export { Outlet };

/** Where Ticketly's screens live in the suite: /app/x in the source is #/tickets/x here. */
const PREFIX = "/tickets";

export type Params = Record<string, string | number | undefined>;

/** `/app/clients/$id` with { id } becomes `/tickets/clients/<id>`. "/" is the suite's sign-in. */
export function resolve(to: string, params?: Params): string {
  const filled = to.replace(/\$([A-Za-z]+)/g, (_, name: string) => encodeURIComponent(String(params?.[name] ?? "")));
  return filled.startsWith("/app") ? PREFIX + filled.slice(4) : filled;
}

/** The person signed in, as Ticketly's screens read them from the route (`appRoute.useRouteContext()`). */
export interface TicketsUser {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  defaultRole: string | null;
  photoUrl: string | null;
}
const UserContext = createContext<{ user: TicketsUser } | null>(null);
export const UserProvider = UserContext.Provider;

export function getRouteApi(_route: string) {
  return {
    useRouteContext: () => {
      const context = useContext(UserContext);
      if (!context) throw new Error("Ticketly's screens are used before anyone is signed in");
      return context;
    },
  };
}

type LinkProps = Omit<ComponentProps<typeof RouterLink>, "to"> & { to: string; params?: Params };

export function Link({ to, params, ...rest }: LinkProps) {
  return <RouterLink to={resolve(to, params)} {...rest} />;
}

export function useNavigate() {
  const navigate = useRouterNavigate();
  return ({ to, params, replace }: { to: string; params?: Params; replace?: boolean }) => {
    // The sign-in is the suite's own, outside this app's routes.
    if (to === "/") return void window.location.assign("/#/");
    navigate(resolve(to, params), { replace });
  };
}

export function useParams(_options?: { from?: string; strict?: boolean }): Record<string, string> {
  return useRouterParams() as Record<string, string>;
}

/** The address as Ticketly's screens know it (`/app/...`). */
export function useRouterState<T>({ select }: { select: (state: { location: { pathname: string } }) => T }): T {
  const { pathname } = useLocation();
  return select({ location: { pathname: pathname.startsWith(PREFIX) ? "/app" + pathname.slice(PREFIX.length) : pathname } });
}
