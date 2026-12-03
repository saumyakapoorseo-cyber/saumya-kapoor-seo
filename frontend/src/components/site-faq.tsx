export const faqs = [
  { question: "What kind of professionals are listed?", answer: "This directory is for lawful, non-sexual professional and event listings. Every public profile is subject to eligibility, consent, and moderation checks." },
  { question: "How do I browse by Bengaluru locality?", answer: "Open the locations directory and choose an active area to see the profiles listed there." },
  { question: "How do I find a specific service?", answer: "Browse the categories directory and select a service category to see matching reviewed profiles." },
  { question: "How are profile photos reviewed?", answer: "Photos are normalized, kept private while pending, and shown publicly only after an administrator approves them." },
  { question: "How can I report a profile?", answer: "Use the report form on the profile to tell the moderation team about a concern." },
  { question: "How do I request removal of a profile?", answer: "Use the report or takedown form on the profile, or submit an erasure request through the privacy request page." },
  { question: "Can I request access to or correction of information?", answer: "Yes. Submit an access or correction request through the privacy request page. The team will verify your authority before acting." },
  { question: "How are profiles approved?", answer: "Profiles are reviewed for eligibility, consent, and compliance with the directory's listing standards before publication." },
  { question: "Why can’t I find a profile I saw before?", answer: "A profile may be temporarily unavailable while it is reviewed, updated, or removed." },
  { question: "How do I contact a listed professional?", answer: "Use the contact details or links shown on the approved profile. The directory does not arrange services on a professional's behalf." },
  { question: "Are listings paid or guaranteed endorsements?", answer: "A listing is directory information, not an endorsement or guarantee of a professional's services." },
  { question: "How can a professional ask to be listed?", answer: "Use the directory's listing submission process. New submissions require eligibility and consent checks before they can be published." },
];

export function SiteFaq() {
  const left = faqs.slice(0, 6);
  const right = faqs.slice(6);
  return <section className="section shell faq-section" aria-labelledby="faq-heading">
    <div className="section-head"><div><p className="eyebrow">Helpful information</p><h2 id="faq-heading">Frequently asked questions</h2></div></div>
    <div className="faq-columns">
      {[{ label: "left", questions: left }, { label: "right", questions: right }].map(({ label, questions }) => <div className="faq-grid" key={label}>
        {questions.map(faq => <details className="faq-item" key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}
      </div>)}
    </div>
  </section>;
}
