type Eagerness = "immediate" | "eager" | "moderate" | "conservative";

type Rule = {
  source?: "list" | "document";
  urls?: string[];
  where?: Record<string, unknown>; // ex: { href_matches: "/produtos/*" }
  eagerness?: Eagerness;
  requires?: "anonymous-client-ip-when-cross-origin"[];
  referrer_policy?: string;
  expects_no_vary_search?: string;
  target_hint?: "_blank" | "_self"; // só para prerender
};

export type Speculationrules = {
  prefetch?: Rule[];
  prerender?: Rule[];
};

const createSpeculationrules = (data: Speculationrules) => {
  const script = document.createElement("script");
  script.type = "speculationrules";
  script.textContent = JSON.stringify(data);
  document.head.appendChild(script);

  return () => script.remove(); 
};

export default createSpeculationrules;