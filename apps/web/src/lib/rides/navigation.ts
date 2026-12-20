type Ride = { status: string; assignedToMe: boolean; pickupAddress: string; dropoffAddress: string };

/** Un lien volontaire : aucune requête ni position envoyée par Relais. */
export function rideNavigation({ status, assignedToMe, pickupAddress, dropoffAddress }: Ride): { label: string; href: string } | null {
  if (!assignedToMe) return null;
  const toDropoff = status === "on_board";
  if (!toDropoff && !["confirmed", "accepted", "en_route", "arrived"].includes(status)) return null;

  const destination = (toDropoff ? dropoffAddress : pickupAddress).trim();
  if (!destination) return null;
  const params = new URLSearchParams({ api: "1", destination, travelmode: "driving", dir_action: "navigate" });
  const href = `https://www.google.com/maps/dir/?${params}`;
  if (href.length > 2048) return null;
  return { href, label: toDropoff ? "GPS vers la destination" : "GPS vers la prise en charge" };
}
