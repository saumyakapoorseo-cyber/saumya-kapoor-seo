import Link from "next/link";

export function ContactActions({ phone }: { phone?: string }) {
  if (!phone) return null;
  const number = phone.replace(/\D/g, "");
  if (!number) return null;
  return <div className="contact-actions">
    <Link className="btn contact-call" href={`tel:+${number}`}>Call</Link>
    <Link className="btn contact-whatsapp" href={`https://wa.me/${number}`} target="_blank" rel="noopener noreferrer">WhatsApp</Link>
  </div>;
}
