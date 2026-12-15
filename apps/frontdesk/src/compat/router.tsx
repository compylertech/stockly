// The prototype was written for a router at "/"; the suite routes by hash and keeps Frontdesk under /frontdesk.
// The screens still say navigate("/booking/EH-1") or <Link to="/guests">; this turns that into where the suite keeps the screen.
import type { ComponentProps } from "react";
import { Link as RouterLink, Outlet, useLocation as useRouterLocation, useNavigate as useRouterNavigate, useOutletContext, useParams } from "react-router-dom";

export { Outlet, useOutletContext, useParams };

const PREFIX = "/frontdesk";

/** "/booking/EH-1" becomes "/frontdesk/booking/EH-1"; "/" is the dashboard. */
export function resolve(to: string): string {
  if (!to.startsWith("/") || to === PREFIX || to.startsWith(PREFIX + "/")) return to;
  return to === "/" ? PREFIX : PREFIX + to;
}

export function Link({ to, ...rest }: Omit<ComponentProps<typeof RouterLink>, "to"> & { to: string }) {
  return <RouterLink to={resolve(to)} {...rest} />;
}

export function useNavigate() {
  const navigate = useRouterNavigate();
  return (to: string | number) => (typeof to === "number" ? navigate(to) : navigate(resolve(to)));
}

/** The address as the prototype knows it: without /frontdesk. */
export function useLocation() {
  const location = useRouterLocation();
  const path = location.pathname.startsWith(PREFIX) ? location.pathname.slice(PREFIX.length) || "/" : location.pathname;
  return { ...location, pathname: path };
}
