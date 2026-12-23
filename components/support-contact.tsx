import { Mail, MessageCircle, Phone } from "lucide-react";

export const RAHGO_SUPPORT_EMAIL = "syedshahriyarcer@gmail.com";
export const RAHGO_SUPPORT_PHONE = "+923418573941";
const whatsappNumber = "923418573941";

export function SupportContactPanel() {
  return (
    <section className="rahgo-support-panel" aria-labelledby="rahgo-support-title">
      <div className="rahgo-support-heading">
        <span className="rahgo-support-eyebrow">RAHGO SUPPORT</span>
        <h2 id="rahgo-support-title">How can we help?</h2>
        <p>Contact the RAHGO support team by email, phone or WhatsApp.</p>
      </div>
      <div className="rahgo-support-options">
        <a className="rahgo-support-option" href={`mailto:${RAHGO_SUPPORT_EMAIL}`}>
          <span className="rahgo-support-icon"><Mail size={19} /></span>
          <span><small>Email support</small><strong>{RAHGO_SUPPORT_EMAIL}</strong></span>
        </a>
        <a className="rahgo-support-option" href={`tel:${RAHGO_SUPPORT_PHONE}`}>
          <span className="rahgo-support-icon"><Phone size={19} /></span>
          <span><small>Call support</small><strong>{RAHGO_SUPPORT_PHONE}</strong></span>
        </a>
        <a className="rahgo-support-option" href={`https://wa.me/${whatsappNumber}?text=Hello%20RAHGO%20Support`} target="_blank" rel="noopener noreferrer">
          <span className="rahgo-support-icon"><MessageCircle size={19} /></span>
          <span><small>WhatsApp support</small><strong>Message RAHGO</strong></span>
        </a>
      </div>
    </section>
  );
}

export function SupportFooterLinks() {
  return (
    <>
      <a href={`mailto:${RAHGO_SUPPORT_EMAIL}`}>Email support</a>
      <a href={`tel:${RAHGO_SUPPORT_PHONE}`}>Call {RAHGO_SUPPORT_PHONE}</a>
      <a href={`https://wa.me/${whatsappNumber}?text=Hello%20RAHGO%20Support`} target="_blank" rel="noopener noreferrer">WhatsApp support</a>
    </>
  );
}
