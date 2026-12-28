import { AIRPORT_TRANSFERS } from "./airport-transfers";
import type { Faq } from "./local-content";

export const TRANSFER_LANGUAGE_PATHS = { fr: AIRPORT_TRANSFERS, en: `${AIRPORT_TRANSFERS}/en`, es: `${AIRPORT_TRANSFERS}/es` } as const;
export type TransferLanguage = "en" | "es";
export const TRANSFER_ALTERNATES = { ...TRANSFER_LANGUAGE_PATHS, "x-default": TRANSFER_LANGUAGE_PATHS.fr };
type Content = { title: string; description: string; heading: string; lead: string; nantes: string; nantesText: string; airport: string; station: string; hotel: string; book: string; return: string; notice: string; checklist: string; points: string[]; faqTitle: string; faq: Faq[]; sourcesTitle: string; find: string };
export const INTERNATIONAL_TRANSFERS: Record<TransferLanguage, Content> = {
  en: {
    title: "Airport transfers in France | Private drivers & hotel transfers",
    description: "Compare pre-booked airport and train station transfers in France, including Nantes Atlantique Airport to hotels. Check availability and the fare before requesting.",
    heading: "Airport transfers in France",
    lead: "From the terminal or train station to your hotel, home or meeting. Plan your private transfer and check availability before you travel.",
    nantes: "Nantes airport and train station transfers",
    nantesText: "For Nantes Atlantique Airport (NTE), have your flight number and the exact hotel address ready. Nantes railway station has north and south exits: agree on the meeting point with your driver. Travelling to La Baule, Saint-Nazaire or the Loire Valley? Enter the full destination, not just the town.",
    airport: "From Nantes Atlantique Airport", station: "From Nantes railway station", hotel: "To Nantes Atlantique Airport", book: "Check my transfer", return: "Check the return transfer",
    notice: "Relais VTC compares independent, pre-booked private drivers; it is not a taxi dispatcher or a hotel booking company. Drivers and prices depend on your route and date. The booking form is currently in French; a request is not a confirmed ride until confirmation.",
    checklist: "Before you request a ride",
    points: ["Enter the full pickup and destination addresses, terminal or station exit.", "Add your date, local pickup time, flight or train number, passengers and luggage.", "Ask about child seats, large bags and your preferred language. Confirm these with the driver.", "Check the final price and keep the booking confirmation and contact details."],
    faqTitle: "Airport taxi or private transfer: your questions",
    faq: [
      {question: "How do I get from Nantes Airport to my hotel?", answer: "Check your hotel shuttle and public transport options first. For a private ride, enter the hotel address and arrival details, then check available drivers and the displayed fare."},
      {question: "Airport taxi or private transfer: what is the difference?", answer: "A licensed taxi can wait at a taxi rank. A VTC (private hire driver) must be booked in advance, with a price set by the operator. Relais VTC offers the latter."},
      {question: "Can I book a transfer after booking my hotel on Booking.com?", answer: "Yes, you can request a separate transfer using the hotel address. Relais VTC is independent and cannot change or manage your Booking.com reservation."},
      {question: "What happens if my flight or train is delayed?", answer: "Contact your assigned driver through your booking details, report your new arrival time and check the agreed waiting conditions."}
    ],
    sourcesTitle: "Official travel information", find: "Check a different airport or station"
  },
  es: {
    title: "Traslados al aeropuerto en Francia | Chófer privado y hotel",
    description: "Compara traslados privados de aeropuerto y estación en Francia, incluido Nantes Atlantique a tu hotel. Consulta disponibilidad y precio antes de solicitar.",
    heading: "Traslados al aeropuerto en Francia",
    lead: "Desde la terminal o estación hasta tu hotel, domicilio o reunión. Organiza el traslado privado y comprueba la disponibilidad antes de viajar.",
    nantes: "Traslados en Nantes: aeropuerto y estación",
    nantesText: "Si llegas al aeropuerto Nantes Atlantique (NTE), prepara el número de vuelo y la dirección completa del hotel. La estación de Nantes tiene accesos norte y sur: acuerda con el chófer el lugar de encuentro. Para La Baule, Saint-Nazaire o el valle del Loira, introduce la dirección exacta de destino.",
    airport: "Desde el aeropuerto de Nantes Atlantique", station: "Desde la estación de Nantes", hotel: "Hacia el aeropuerto de Nantes Atlantique", book: "Consultar mi traslado", return: "Consultar el traslado de vuelta",
    notice: "Relais VTC compara chóferes privados independientes con reserva previa; no es una central de taxis ni una plataforma hotelera. El precio y la disponibilidad dependen del trayecto y la fecha. El formulario de reserva está actualmente en francés; espera la confirmación antes de dar el viaje por reservado.",
    checklist: "Antes de solicitar el traslado",
    points: ["Indica las direcciones completas de recogida y destino, la terminal o salida de la estación.", "Añade la fecha, hora local, número de vuelo o tren, pasajeros y equipaje.", "Consulta si necesitas silla infantil, equipaje especial o atención en español; confírmalo con el chófer.", "Comprueba el precio final y guarda la confirmación y los datos de contacto."],
    faqTitle: "Taxi al aeropuerto o traslado privado: preguntas frecuentes",
    faq: [
      {question: "¿Cómo llegar desde el aeropuerto de Nantes a mi hotel?", answer: "Comprueba la lanzadera del hotel y el transporte público. Si quieres un traslado privado, introduce la dirección del hotel y los datos de llegada; consulta los chóferes disponibles y el precio."},
      {question: "¿Qué diferencia hay entre un taxi y un VTC en Francia?", answer: "Un taxi autorizado puede esperar en una parada de taxis. Un VTC se reserva previamente y el precio lo establece el operador. Relais VTC ofrece este segundo tipo de servicio."},
      {question: "¿Puedo reservar un traslado si mi hotel está en Booking.com?", answer: "Puedes solicitar un traslado independiente con la dirección de tu alojamiento. Relais VTC no está afiliado a Booking.com y no modifica sus reservas."},
      {question: "¿Qué hago si mi vuelo o tren llega con retraso?", answer: "Contacta con el chófer asignado mediante los datos de la reserva, comunica la nueva hora de llegada y consulta las condiciones de espera."}
    ],
    sourcesTitle: "Información oficial para viajeros", find: "Consultar otro aeropuerto o estación"
  }
};
