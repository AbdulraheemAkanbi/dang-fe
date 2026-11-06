import type { Metadata } from "next";
import { TicketDetailScreen } from "@/features/communications/components/ticket-detail";

export async function generateMetadata({ params }: { params: Promise<{ ticketId: string }> }): Promise<Metadata> {
  const { ticketId } = await params;
  return { title: `${ticketId} · Support` };
}

export default async function TicketPage({ params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = await params;
  return <TicketDetailScreen id={ticketId} />;
}
