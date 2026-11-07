import { Navigate, useLocation, useParams } from "react-router-dom";

/**
 * Redirects an old route to its new home, keeping the query string and hash.
 * `to` may use :params from the old route, e.g. "/explore/:id".
 */
const Redirect = ({ to }: { to: string }) => {
  const params = useParams();
  const { search, hash } = useLocation();
  const path = to.replace(/:([A-Za-z_]+)/g, (_, name: string) => encodeURIComponent(params[name] ?? ""));
  return <Navigate to={`${path}${search}${hash}`} replace />;
};

export default Redirect;
