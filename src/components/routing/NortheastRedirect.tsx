import { Navigate, useLocation } from "react-router-dom";

/**
 * /northeast was split up in P3.1. Old section links (#ilp-gates etc.) go
 * to the section's new home; everything else goes to Explore.
 */
const SECTION_HOMES: Record<string, string> = {
  "#cultural-map": "/cultures#cultural-map",
  "#pit-stops": "/road#pit-stops",
  "#checkpoints": "/permits#checkpoints",
  "#ilp-gates": "/permits#ilp-gates",
  "#destinations": "/explore",
};

const NortheastRedirect = () => {
  const { search, hash } = useLocation();
  const target = SECTION_HOMES[hash] ?? `/explore${search}`;
  return <Navigate to={target} replace />;
};

export default NortheastRedirect;
