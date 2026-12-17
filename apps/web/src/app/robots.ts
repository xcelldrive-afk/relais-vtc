import { currentSeoPolicy, seoRobots } from "@/lib/seo-policy";

export default function robots() {
  return seoRobots(currentSeoPolicy());
}
