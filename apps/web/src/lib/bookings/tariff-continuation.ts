type ContinuationInput = { suite?: unknown; client?: unknown; depuis?: unknown; type?: unknown };

export type RideContinuation = { suite: "nouvelle-course"; client?: string; depuis?: string; type?: "retour" | "refaire" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseRideContinuation(values: ContinuationInput): RideContinuation | null {
  if (values.suite !== "nouvelle-course") return null;
  const result: RideContinuation = { suite: "nouvelle-course" };
  if (typeof values.client === "string" && UUID.test(values.client)) result.client = values.client;
  if (typeof values.depuis === "string" && UUID.test(values.depuis) && (values.type === "retour" || values.type === "refaire")) {
    result.depuis = values.depuis;
    result.type = values.type;
  }
  return result;
}

export function tariffsForRideHref(values: Omit<ContinuationInput, "suite">): string {
  const request = parseRideContinuation({ ...values, suite: "nouvelle-course" });
  return "/espace/tarifs?" + new URLSearchParams(Object.entries(request ?? { suite: "nouvelle-course" }));
}

export function continueRideHref({ client, depuis, type }: RideContinuation): string {
  const params = new URLSearchParams();
  if (client) params.set("client", client);
  if (depuis && type) {
    params.set("depuis", depuis);
    params.set("type", type);
  }
  return "/espace/courses/nouvelle" + (params.size ? `?${params}` : "");
}
