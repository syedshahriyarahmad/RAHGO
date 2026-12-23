import { Building2, Smartphone, Mail, MessageCircle } from "lucide-react";
import Link from "next/link";

const paymentDetails = {
  accountTitle: "Syed Shahriyar Ahmad",
  walletNumber: "03189391900",
  bankName: "UBL Digital",
  bankAccount: "0033343556712",
  iban: "PK72UNIL0109000343556712",
};

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rahgo-payment-detail">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function PaymentMethodsPanel() {
  return (
    <section className="rahgo-payment-panel" aria-labelledby="rahgo-payment-title">
      <header className="rahgo-payment-heading">
        <span className="rahgo-payment-eyebrow">MANUAL PAYMENT INFORMATION</span>
        <h2 id="rahgo-payment-title">Available payment methods</h2>
        <p>Use these details only after RAHGO support confirms the service, amount and payment instructions for your order.</p>
      </header>

      <div className="rahgo-payment-grid">
        <article className="rahgo-payment-card">
          <div className="rahgo-payment-card-title"><span className="rahgo-payment-icon"><Smartphone size={19} /></span><div><h3>JazzCash / Easypaisa</h3><small>Mobile wallet transfer</small></div></div>
          <Detail label="Account title" value={paymentDetails.accountTitle} />
          <Detail label="Mobile account number" value={paymentDetails.walletNumber} />
        </article>

        <article className="rahgo-payment-card">
          <div className="rahgo-payment-card-title"><span className="rahgo-payment-icon"><Building2 size={19} /></span><div><h3>UBL Digital</h3><small>Bank transfer</small></div></div>
          <Detail label="Account title" value={paymentDetails.accountTitle} />
          <Detail label="Account number" value={paymentDetails.bankAccount} />
          <Detail label="IBAN" value={paymentDetails.iban} />
        </article>
      </div>

      <div className="rahgo-payment-notice">
        <strong>Important payment notice</strong>
        <p>This page displays manual transfer details only. RAHGO does not currently provide automatic checkout, payment confirmation or instant plan activation through JazzCash, Easypaisa or UBL. Contact support before transferring money and wait for manual confirmation.</p>
        <div className="rahgo-payment-support">
          <Link href="/contact"><Mail size={15} /> Contact support</Link>
          <a href="https://wa.me/923418573941?text=Hello%20RAHGO%20Support%2C%20please%20confirm%20payment%20instructions." target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp support</a>
        </div>
      </div>
    </section>
  );
}
