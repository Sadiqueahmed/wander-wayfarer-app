import { Navigate, useSearchParams } from "react-router-dom";

/**
 * The old mock /ai-planner page is gone; its links now land on /plan.
 * A `?destination=` link becomes `?to=`, the param /plan's prefill reads.
 */
const AIPlannerRedirect = () => {
  const [params] = useSearchParams();
  const destination = params.get("destination");
  const target = destination ? `/plan?to=${encodeURIComponent(destination)}` : "/plan";
  return <Navigate to={target} replace />;
};

export default AIPlannerRedirect;
