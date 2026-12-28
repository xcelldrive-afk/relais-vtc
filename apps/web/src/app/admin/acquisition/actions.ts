"use server";

import { adminIdOrNotFound } from "@/lib/admin-guard";
import { getDirectory } from "@/lib/directory";
import type { FormState } from "@/lib/form-state";
import { submitIndexNow } from "@/lib/indexnow";
import { isIndexable, publicOrigin, sitemapEntries } from "@/lib/seo";

export async function indexNowAction(_prev: FormState): Promise<FormState> {
  await adminIdOrNotFound();
  if (!isIndexable(process.env)) return { error: "Cette version n’est pas ouverte aux moteurs : rien n’a été envoyé." };
  const origin = publicOrigin(), r = await submitIndexNow(origin, sitemapEntries(origin, await getDirectory()).map((e) => e.url));
  return r.ok ? { info: r.message } : { error: r.message };
}
