import { useState } from 'react';
import { useAuth } from '../auth.jsx';

const SECTIONS = [
  ['1. Acceptance of Terms', 'By creating a billboard owner account on Media Space ("the Platform"), operated by MindsEYE Cr8tive Limited ("Media Space", "we", "us"), you agree to be bound by these Terms & Conditions and the Owner Commission Agreement below. If you do not agree, do not register or use the Platform.'],
  ['2. Eligibility & Account Accuracy', 'You must provide accurate company, contact, and payout information. You are responsible for all activity under your account and for keeping your credentials confidential.'],
  ['3. Listing Accuracy & Content Responsibility', 'You warrant that you own or are authorized to advertise the billboard spaces you list, that all descriptions, sizes, photos, prices, and availability details are truthful, and that advertised content will comply with Ghanaian law and the Platform\u2019s acceptable-use policy. You are solely responsible for the content displayed on your boards and for any disputes with advertisers.'],
  ['4. Listing Fee', 'Publishing a board listing requires a non-refundable listing fee (currently GH₵50, subject to change) payable via Paystack before the listing becomes active.'],
  ['5. Owner Commission Agreement', 'When an advertiser books your board through the Platform and completes payment, Media Space deducts a platform commission (currently 15% of the booking value, subject to change) before settling the remainder to your linked payout account via Paystack subaccount settlement. Commission rates applicable at the time of payment are those configured on the Platform.'],
  ['6. Booking & Payment Flow', 'Bookings are confirmed only after the advertiser\u2019s payment succeeds. You may approve or reject booking requests at your discretion. Paid bookings are final except in cases of fraud, duplicate payment, or Platform error.'],
  ['7. Payouts', 'You must link a valid Ghanaian bank account through the Platform\u2019s payout setup before your boards can receive paid bookings. Settlement timing follows Paystack\u2019s standard schedule. You are responsible for accurate bank details and any taxes due on your earnings.'],
  ['8. Suspension & Termination', 'We may suspend or terminate accounts that violate these terms, list inaccurate inventory, fail to honour paid bookings, or engage in fraudulent activity, with or without notice.'],
  ['9. Limitation of Liability', 'Media Space acts as a marketplace connecting advertisers and billboard owners. We are not a party to the advertising contract between you and the advertiser. To the maximum extent permitted by law, our liability is limited to the fees you have paid to the Platform.'],
  ['10. Governing Law', 'These terms are governed by the laws of the Republic of Ghana. Disputes shall be resolved in the courts of Ghana.'],
];

function TermsModal() {
  const { acceptTerms } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const agree = async () => {
    setBusy(true); setError('');
    try { await acceptTerms(); }
    catch (e) { setError(e.message); setBusy(false); }
  };

  return (
    <div className="terms-gate">
      <div className="terms-card" role="dialog" aria-modal="true" aria-label="Terms and conditions">
        <h2>Terms &amp; Conditions — Billboard Owner Agreement</h2>
        <p className="terms-sub">Please read and accept before continuing. Operated by MindsEYE Cr8tive Limited.</p>
        <div className="terms-body">
          {SECTIONS.map(([title, text]) => (
            <div key={title} className="terms-section">
              <h4>{title}</h4>
              <p>{text}</p>
            </div>
          ))}
        </div>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-primary btn-block btn-lg" onClick={agree} disabled={busy}>
          {busy ? 'Recording acceptance…' : 'I Agree — Continue to Media Space'}
        </button>
        <p className="terms-note">You must accept to list boards, manage bookings, and receive payouts.</p>
      </div>
    </div>
  );
}

export default TermsModal;
