import type { MetadataRoute } from "next";
import { publicOrigin, robotsRules } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return robotsRules(publicOrigin());
}
