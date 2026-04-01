const { Resend } = require('resend');

const resend = new Resend(process.env.RESEND_API_KEY);
const PADDLE_API_KEY = process.env.PADDLE_API_KEY;

const AGENCY_PRICE_IDS = [
  'pri_01kmzpkdmkn7691zy95dj2p0g3',
  'pri_01kmzpn3801ps8radg41jfvfyw',
];

const TRIGGER_EVENTS = [
  'subscription.activated',
  'subscription.trialing',
  'subscription.created',
  'transaction.completed',
];

const HTML_FREELANCE = `<!DOCTYPE html><html><body style="font-family:sans-serif;background:#0e0e0e;color:#fff;margin:0;padding:40px 20px;"><div style="max-width:560px;margin:0 auto;"><div style="border-bottom:1px solid #1a1a1a;padding-bottom:20px;margin-bottom:32px;"><span style="font-size:13px;font-weight:900;color:#CCFF00;letter-spacing:2px;">DECLIO.</span></div><p style="font-size:15px;line-height:1.7;margin:0 0 20px;">Bienvenue dans le club.</p><p style="font-size:15px;line-height:1.7;margin:0 0 28px;">La logique est simple : une journée de déclinaisons automatisée, c'est une journée que tu factures à ton client. Et on sait tous les deux que ton TJM est largement au-dessus de 19€. 😏</p><a href="https://declio.app/download" style="display:inline-block;background:#CCFF00;color:#000;text-decoration:none;font-weight:700;font-size:13px;padding:12px 24px;border-radius:7px;margin-bottom:28px;">Télécharger Declio →</a><p style="font-size:13px;margin:0 0 6px;">Version web : <a href="https://declio.app/app" style="color:#CCFF00;text-decoration:none;">declio.app/app</a></p><p style="font-size:13px;margin:0 0 28px;">Au premier lancement, entre l'adresse email de cet achat pour activer l'app.</p><div style="background:#1a1a1a;border:1px solid #2a2a2a;border-radius:8px;padding:18px 20px;margin-bottom:32px;"><p style="font-size:13px;line-height:1.6;margin:0;">Tu as 14 jours gratuits — et si tu laisses un avis sur ton expérience, on t'en offre 14 de plus. <a href="https://tally.so/r/b5rZa6" style="color:#CCFF00;text-decoration:none;">Laisser un avis →</a></p></div><p style="font-size:13px;border-top:1px solid #1a1a1a;padding-top:20px;margin:0;">Benjamin, fondateur de Declio</p></div></body></html>`;

const HTML_AGENCY = `<!DOCTYPE html><html><body style="font-family:sans-serif;background:#0e0e0e;color:#fff;margin:0;padding:40px 20px;"><div style="max-width:560px;margin:0 auto;"><div style="border-bottom:1px solid #1a1a1a;padding-bottom:20px;margin-bottom:32px;"><span style="font-size:13px;font-weight:900;color:#CCFF00;letter-spacing:2px;">DECLIO.</span></div><p style="font-size:15px;line-height:1.7;margin:0 0 20px;">Vos DAs passaient des journées sur les déclinaisons.</p><p style="font-size:15px;line-height:1.7;margin:0 0 28px;">Maintenant ils passent 10 minutes. La différence, vous la facturez quand même. 😏</p><a href="https://declio.app/download" style="display:inline-block;background:#CCFF00;color:#000;text-decoration:none;font-weight:700;font-size:13px;padding:12px 24px;border-radius:7px;margin-bottom:28px;">Télécharger Declio →</a><p style="font-size:13px;margin:0 0 6px;">Version web : <a href="https://declio.app/app" style="color:#CCFF00;text-decoration:none;">declio.app/app</a></p><p style="font-size:13px;margin:0 0 28px;">Au premier lancement, entrez l'adresse email de cet achat pour activer l'app.</p><div style="background:#1a1a1a;border:1px solid #2a2a2a;border-radius:8px;padding:18px 20px;margin-bottom:32px;"><p style="font-size:13px;line-height:1.6;margin:0;">Vous bénéficiez de 14 jours gratuits — et si vous laissez un avis sur votre expérience, on vous en offre 14 de plus. <a href="https://tally.so/r/b5rZa6" style="color:#CCFF00;text-decoration:none;">Laisser un avis →</a></p></div><p style="font-size:13px;border-top:1px solid #1a1a1a;padding-top:20px;margin:0;">Benjamin, fondateur de Declio</p></div></body></html>`;

async function getCustomerEmail(customerId) {
  try {
    const res = await fetch(`https://api.paddle.com/customers/${customerId}`, {
      headers: { 'Authorization': `Bearer ${PADDLE_API_KEY}` }
    });
    const json = await res.json();
    return json?.data?.email || null;
  } catch (e) {
    console.error('Failed to fetch customer:', e.message);
    return null;
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const event = req.body;
    const eventType = event.event_type;
    console.log('Event:', eventType);

    if (!TRIGGER_EVENTS.includes(eventType)) {
      return res.status(200).json({ received: true, ignored: true });
    }

    const data = event.data || {};
    const customerId = data?.customer_id;
    const priceId = data?.items?.[0]?.price?.id;
    const isAgency = AGENCY_PRICE_IDS.includes(priceId);

    let customerEmail = data?.customer?.email || null;
    if (!customerEmail && customerId) {
      customerEmail = await getCustomerEmail(customerId);
    }

    console.log('Email:', customerEmail, 'Agency:', isAgency);

    if (!customerEmail) {
      console.error('No email found');
      return res.status(200).json({ received: true, error: 'no email' });
    }

    await resend.emails.send({
      from: 'Declio <hello@declio.app>',
      to: customerEmail,
      subject: isAgency ? 'Bienvenue sur Declio — Plan Agency' : 'Bienvenue sur Declio — Plan Freelance',
      html: isAgency ? HTML_AGENCY : HTML_FREELANCE,
    });

    console.log('Email sent to:', customerEmail);
    return res.status(200).json({ received: true, email_sent: true });

  } catch (error) {
    console.error('Error:', error.message);
    return res.status(500).json({ error: error.message });
  }
};
