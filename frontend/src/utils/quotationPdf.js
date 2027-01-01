const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const quantityFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatMoney = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? money.format(amount) : '—';
};

const formatDate = (value) => {
  if (!value) return '—';
  const dateText = value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
  const parts = dateText.split('-').map(Number);
  if (parts.length !== 3 || parts.some((part) => !part)) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12)));
};

const shortReference = (documentData, documentType) => {
  if (documentType === 'Invoice') return `INV-${documentData.invoice_id || documentData.id || '—'}`;
  if (/^QT-\d+$/i.test(String(documentData.reference || ''))) return documentData.reference;
  const bookingNumber = String(documentData.booking_reference || '').match(/(\d+)$/);
  return `QT-${bookingNumber?.[1] || documentData.id || '—'}`;
};

function buildItems(items, fallbackAmount) {
  const rows = Array.isArray(items) ? [...items] : [];
  if (!rows.length && Number.isFinite(Number(fallbackAmount))) {
    rows.push({ service_name: 'Event services', quantity: 1, unit_price: Number(fallbackAmount), line_total: Number(fallbackAmount) });
  }
  return rows.map((item) => {
    const serviceName = String(item.service_name || 'Event service').trim();
    const description = String(item.description || '').trim();
    const duplicateDescription = description.replace(/\s+/g, ' ').toLocaleLowerCase() ===
      serviceName.replace(/\s+/g, ' ').toLocaleLowerCase();
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unit_price);
    const lineTotal = item.line_total === undefined || item.line_total === null
      ? quantity * unitPrice
      : Number(item.line_total);
    return {
      serviceName,
      description: duplicateDescription ? '' : description,
      quantity,
      unitPrice,
      lineTotal,
      html: `<tr>
        <td><strong class="service-title">${escapeHtml(serviceName)}</strong>${!duplicateDescription && description ? `<div class="service-description">${escapeHtml(description)}</div>` : ''}</td>
        <td class="number">${quantityFormat.format(quantity)}</td>
        <td class="number">${formatMoney(unitPrice)} ETB</td>
        <td class="number">${formatMoney(lineTotal)} ETB</td>
      </tr>`,
    };
  });
}

export function writeFinancialPrintDocument(printWindow, documentData, documentType = 'Quotation') {
  const data = documentData || {};
  const items = buildItems(data.items, data.amount);
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const discount = Number(data.discount) || 0;
  const additionalCosts = Number(data.additional_costs) || 0;
  const calculatedTotal = Math.max(0, subtotal - discount + additionalCosts);
  const total = Number.isFinite(Number(data.total_amount)) ? Number(data.total_amount) : calculatedTotal;
  const deposit = Number(data.deposit_required) || 0;
  const balance = Math.max(0, total - deposit);
  const reference = shortReference(data, documentType);
  const issueDate = formatDate(data.issue_date || data.created_at || new Date());
  const validUntil = formatDate(data.expiry_date || data.due_date);
  const eventDate = formatDate(data.event_date);
  const eventLocation = data.event_venue || data.venue_address || data.venue || data.location || '';
  const customerName = data.customer_name || data.full_name || 'Customer';
  const customerPhone = data.customer_phone || data.phone || '';
  const customerEmail = data.customer_email || data.email || '';
  const companyName = data.business_name || 'Rohab Decor & Event';
  const address = data.business_address || 'Addis Ababa, Ethiopia';
  const phone = data.business_phone || '+251 91 104 7243';
  const logo = new URL('/assets/Logo.png', window.location.origin).href;
  const itemRows = items.map((item) => item.html).join('');
  const terms = data.payment_terms || '';
  const notes = data.notes || '';
  const status = data.status ? `<div class="document-status">Status: ${escapeHtml(data.status)}</div>` : '';

  printWindow.document.open();
  printWindow.document.write(`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>${escapeHtml(documentType)} ${escapeHtml(reference)}</title>
        <style>
          @page { size: A4; margin: 15mm; }
          * { box-sizing: border-box; }
          html, body { margin: 0; padding: 0; background: #fff; }
          body {
            color: #2b2526;
            font: 12px/1.48 Arial, Helvetica, sans-serif;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .document { width: 100%; max-width: 180mm; margin: 0 auto; }
          .document-header { display: grid; grid-template-columns: 1fr auto; gap: 24px; align-items: start; padding: 0 0 17px; border-bottom: 2px solid #D4AF73; }
          .brand-block { display: grid; grid-template-columns: 82px minmax(0, 1fr); align-items: center; gap: 13px; }
          .brand-logo { width: 82px; height: 58px; object-fit: contain; }
          .brand-name { margin: 0; color: #5C1A2B; font: 700 21px/1.15 Georgia, 'Times New Roman', serif; letter-spacing: .15px; }
          .brand-address { margin: 4px 0 7px; color: #71666a; font-size: 11px; }
          .brand-contact { display: grid; gap: 2px; color: #4a4143; font-size: 10px; }
          .brand-contact strong { color: #75676a; font-weight: 600; }
          .document-meta { min-width: 185px; text-align: right; }
          .document-type { margin: 0; color: #5C1A2B; font: 700 26px/1.05 Georgia, 'Times New Roman', serif; letter-spacing: .08em; }
          .document-accent { width: 50px; height: 3px; margin: 9px 0 10px auto; background: #D4AF73; }
          .document-reference { color: #5C1A2B; font-size: 15px; font-weight: 700; letter-spacing: .04em; }
          .document-dates { display: grid; gap: 3px; margin-top: 6px; color: #62595a; font-size: 10px; }
          .document-dates strong { color: #352c2e; }
          .document-status { margin-top: 7px; color: #75676a; font-size: 10px; }
          .summary-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 17px 0 18px; break-inside: avoid; page-break-inside: avoid; }
          .summary-card { min-height: 100px; padding: 13px 15px; border: 1px solid #e8e1da; border-radius: 9px; background: #FAF8F5; break-inside: avoid; page-break-inside: avoid; }
          .summary-card h2, .payment-box h2 { margin: 0 0 9px; color: #5C1A2B; font: 700 11px/1.2 Arial, Helvetica, sans-serif; letter-spacing: .09em; text-transform: uppercase; }
          .client-name, .event-location { text-transform: capitalize; }
          .client-name { color: #30282a; font-size: 14px; font-weight: 700; }
          .summary-line { margin-top: 4px; color: #5e5557; font-size: 10px; }
          .summary-line strong { color: #42383a; font-weight: 600; }
          .items-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
          .items-table thead { display: table-header-group; }
          .items-table th { padding: 10px 9px; background: #5C1A2B; color: #fff; font-size: 10px; font-weight: 700; letter-spacing: .035em; text-align: left; }
          .items-table th:first-child { border-radius: 7px 0 0 0; }
          .items-table th:last-child { border-radius: 0 7px 0 0; }
          .items-table th:nth-child(1) { width: 46%; }
          .items-table th:nth-child(2) { width: 12%; }
          .items-table th:nth-child(3) { width: 21%; }
          .items-table th:nth-child(4) { width: 21%; }
          .items-table td { padding: 10px 9px; border-bottom: 1px solid #e9e3dd; color: #302a2b; vertical-align: top; }
          .items-table tbody tr { break-inside: avoid; page-break-inside: avoid; }
          .service-title { color: #352b2e; font-size: 11px; }
          .service-description { margin-top: 3px; color: #83797a; font-size: 9px; line-height: 1.4; white-space: pre-wrap; }
          .number { text-align: right !important; white-space: nowrap; font-variant-numeric: tabular-nums; }
          .number, .summary-value { font-feature-settings: 'tnum'; }
          .financial-lower { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; align-items: start; margin-top: 17px; break-inside: avoid; page-break-inside: avoid; }
          .payment-box { padding: 13px 14px; border: 1px solid #e8e1da; border-radius: 9px; background: #FAF8F5; break-inside: avoid; page-break-inside: avoid; }
          .bank-list { display: grid; gap: 6px; }
          .bank-row { display: flex; justify-content: space-between; gap: 12px; padding-bottom: 5px; border-bottom: 1px solid #e8e1da; color: #706668; font-size: 10px; }
          .bank-row strong { color: #473c3e; font-weight: 600; text-align: right; }
          .deposit-note { margin: 10px 0 0; color: #756a69; font-size: 9px; line-height: 1.5; }
          .terms-box { margin-top: 11px; color: #5b5153; font-size: 10px; }
          .terms-box strong { display: block; margin-bottom: 3px; color: #5C1A2B; font-size: 9px; letter-spacing: .06em; text-transform: uppercase; }
          .terms-copy { white-space: pre-wrap; }
          .summary-table { width: 100%; border-collapse: collapse; font-size: 11px; }
          .summary-table td { padding: 5px 2px; color: #63595b; }
          .summary-table td:last-child { color: #3a3133; text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
          .summary-table .total-row td { padding-top: 9px; border-top: 1px solid #dfcfb9; color: #5C1A2B; font-size: 14px; font-weight: 700; }
          .summary-table .balance-row td { padding-top: 8px; border-top: 1px solid #eee8e2; color: #3d3335; font-weight: 700; }
          .document-footer { display: grid; grid-template-columns: 1fr 1fr; gap: 25px; align-items: end; margin-top: 24px; padding-top: 12px; border-top: 1px solid #e6ddd2; break-inside: avoid; page-break-inside: avoid; }
          .closing-note { color: #6d5f60; font: italic 12px/1.5 Georgia, 'Times New Roman', serif; }
          .signature { justify-self: end; width: min(230px, 100%); text-align: center; }
          .signature-line { height: 32px; border-bottom: 1px solid #7d6a64; }
          .signature-label { margin-top: 6px; color: #65595a; font-size: 9px; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; }
          @media screen {
            body { padding: 18px; background: #eee9e4; }
            .document { max-width: 820px; padding: 30px; background: #fff; box-shadow: 0 10px 36px rgba(40, 27, 31, .12); }
          }
          @media print {
            html, body { width: auto; min-height: 0; margin: 0 !important; padding: 0 !important; background: #fff !important; }
            body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            .document { width: 100%; max-width: none; margin: 0; padding: 0; box-shadow: none; }
            .summary-card, .payment-box, .items-table th { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          }
        </style>
      </head>
      <body>
        <main class="document">
          <header class="document-header">
            <div class="brand-block">
              <img class="brand-logo" src="${escapeHtml(logo)}" alt="Rohab Decor &amp; Event logo">
              <div>
                <h1 class="brand-name">${escapeHtml(companyName)}</h1>
                <p class="brand-address">${escapeHtml(address)}</p>
                <div class="brand-contact">
                  <span><strong>Phone:</strong> ${escapeHtml(phone)}</span>
                  <span><strong>Email:</strong> ____________________</span>
                  <span><strong>TIN / Registration:</strong> ____________________</span>
                </div>
              </div>
            </div>
            <div class="document-meta">
              <h2 class="document-type">${escapeHtml(documentType.toUpperCase())}</h2>
              <div class="document-accent"></div>
              <div class="document-reference">${escapeHtml(reference)}</div>
              <div class="document-dates">
                <span>Issue Date: <strong>${escapeHtml(issueDate)}</strong></span>
                <span>${documentType === 'Invoice' ? 'Due Date' : 'Valid Until'}: <strong>${escapeHtml(validUntil)}</strong></span>
              </div>
              ${status}
            </div>
          </header>

          <section class="summary-cards">
            <article class="summary-card">
              <h2>Prepared For</h2>
              <div class="client-name">${escapeHtml(customerName)}</div>
              ${customerPhone ? `<div class="summary-line"><strong>Phone:</strong> ${escapeHtml(customerPhone)}</div>` : ''}
              ${customerEmail ? `<div class="summary-line"><strong>Email:</strong> ${escapeHtml(customerEmail)}</div>` : ''}
            </article>
            <article class="summary-card">
              <h2>Event Details</h2>
              ${data.booking_reference ? `<div class="summary-line"><strong>Booking:</strong> ${escapeHtml(data.booking_reference)}</div>` : ''}
              ${data.event_type ? `<div class="summary-line"><strong>Occasion:</strong> ${escapeHtml(data.event_type)}</div>` : ''}
              ${data.event_date ? `<div class="summary-line"><strong>Date:</strong> ${escapeHtml(eventDate)}</div>` : ''}
              ${eventLocation ? `<div class="summary-line event-location"><strong>Location:</strong> ${escapeHtml(eventLocation)}</div>` : ''}
              ${!data.booking_reference && !data.event_type && !data.event_date && !eventLocation ? '<div class="summary-line">Event details to be confirmed</div>' : ''}
            </article>
          </section>

          <table class="items-table">
            <thead>
              <tr><th>Service / Description</th><th class="number">Qty</th><th class="number">Unit Price (ETB)</th><th class="number">Line Total (ETB)</th></tr>
            </thead>
            <tbody>${itemRows || '<tr><td colspan="4">No line items provided.</td></tr>'}</tbody>
          </table>

          <section class="financial-lower">
            <article class="payment-box">
              <h2>Payment Instructions &amp; Terms</h2>
              <div class="bank-list">
                <div class="bank-row"><span>Bank Name</span><strong>__________________</strong></div>
                <div class="bank-row"><span>Account Name</span><strong>__________________</strong></div>
                <div class="bank-row"><span>Account Number</span><strong>__________________</strong></div>
              </div>
              <p class="deposit-note">Deposit and remaining balance are shown in the summary. Please contact our team to confirm payment arrangements.</p>
              ${terms ? `<div class="terms-box"><strong>Agreed Payment Terms</strong><div class="terms-copy">${escapeHtml(terms)}</div></div>` : ''}
              ${notes ? `<div class="terms-box"><strong>Notes</strong><div class="terms-copy">${escapeHtml(notes)}</div></div>` : ''}
            </article>
            <table class="summary-table">
              <tbody>
                <tr><td>Subtotal</td><td class="summary-value">${formatMoney(subtotal)} ETB</td></tr>
                <tr><td>Discount</td><td class="summary-value">− ${formatMoney(discount)} ETB</td></tr>
                <tr><td>Additional Costs</td><td class="summary-value">+ ${formatMoney(additionalCosts)} ETB</td></tr>
                <tr class="total-row"><td>Total</td><td class="summary-value">${formatMoney(total)} ETB</td></tr>
                <tr><td>Deposit Required</td><td class="summary-value">${formatMoney(deposit)} ETB</td></tr>
                <tr class="balance-row"><td>Remaining Balance</td><td class="summary-value">${formatMoney(balance)} ETB</td></tr>
              </tbody>
            </table>
          </section>

          <footer class="document-footer">
            <div class="closing-note">Thank you for trusting ${escapeHtml(companyName)} to make your occasion memorable.</div>
            <div class="signature">
              <div class="signature-line"></div>
              <div class="signature-label">Authorized Signature &amp; Stamp</div>
            </div>
          </footer>
        </main>
      </body>
    </html>`);
  printWindow.document.close();
  printWindow.focus();
  const printWhenReady = () => printWindow.setTimeout(() => printWindow.print(), 150);
  const logoImage = printWindow.document.querySelector('.brand-logo');
  if (logoImage && !logoImage.complete) {
    logoImage.addEventListener('load', printWhenReady, { once: true });
    logoImage.addEventListener('error', printWhenReady, { once: true });
  } else {
    printWhenReady();
  }
}

export function writeQuotationPrintDocument(printWindow, quotation) {
  writeFinancialPrintDocument(printWindow, quotation, 'Quotation');
}
