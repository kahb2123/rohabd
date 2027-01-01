import React, { useEffect, useState, useCallback } from 'react';
import api from '../../services/api';
import { useToast } from '../../components/common/Toast';
import Loading from '../../components/common/Loading';
import Modal from '../../components/common/Modal';
import { writeFinancialPrintDocument, writeQuotationPrintDocument } from '../../utils/quotationPdf';

export default function Payments() {
  const [rows, setRows] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [tab, setTab] = useState('payments');
  const [form, setForm] = useState({ customer_id: '', quotation_id: '', amount: '', payment_method: 'Cash', payment_date: '' });
  const [loading, setLoading] = useState(true);
  const { push } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b, c, d] = await Promise.all([
        api.get('/payments'), api.get('/payments/invoices'),
        api.get('/customers', { params: { limit: 100 } }),
        api.get('/quotations'),
      ]);
      setRows(a.data.data); setInvoices(b.data.data); setCustomers(c.data.data); setQuotations(d.data.data);
    } catch { push('Failed', 'error'); }
    finally { setLoading(false); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    try { await api.post('/payments', { ...form, event_id: null, booking_id: null }); push('Payment recorded'); setForm({ customer_id: '', quotation_id: '', amount: '', payment_method: 'Cash', payment_date: '' }); load(); }
    catch (err) { push(err.response?.data?.message || 'Failed', 'error'); }
  };

  const print = async (kind, data) => {
    if (kind === 'quotation' || kind === 'invoice') {
      const w = window.open('', '_blank');
      if (!w) {
        push('Allow pop-ups for this site to print or save the document as PDF.', 'error');
        return;
      }
      w.document.write('<p style="font:16px Arial;padding:24px">Preparing document...</p>');
      try {
        if (kind === 'quotation') {
          const payload = data.id && !data.items ? (await api.get(`/quotations/${data.id}`)).data.data : data;
          writeQuotationPrintDocument(w, payload);
        } else {
          let quotation = null;
          if (data.quotation_id) quotation = (await api.get(`/quotations/${data.quotation_id}`)).data.data;
          const customer = !quotation && data.customer_id
            ? (await api.get(`/customers/${data.customer_id}`)).data.data
            : {};
          const payload = quotation
            ? {
              ...quotation,
              invoice_id: data.id,
              invoice_number: data.invoice_number,
              issue_date: data.issue_date,
              due_date: data.due_date,
              status: data.status,
              notes: data.notes || quotation.notes,
            }
            : {
              ...data,
              ...customer,
              items: [{
                service_name: 'Invoice Amount',
                description: data.notes || '',
                quantity: 1,
                unit_price: Number(data.amount) || 0,
                line_total: Number(data.amount) || 0,
              }],
              total_amount: Number(data.amount) || 0,
              discount: 0,
              additional_costs: 0,
              deposit_required: 0,
            };
          writeFinancialPrintDocument(w, payload, 'Invoice');
        }
      } catch (e) {
        w.close();
        push(e.response?.data?.message || `Failed to prepare ${kind} PDF.`, 'error');
      }
      return;
    }
    let payload = data;
    const w = window.open('', '_blank');
    if (!w) {
      push('Allow pop-ups for this site to print.', 'error');
      return;
    }
    const logo = '/assets/Logo.png';
    const rowsHtml = `<tr><td>${payload.amount} ETB</td><td>${payload.payment_method || ''}</td><td>${payload.payment_date || ''}</td></tr>`;
    w.document.write(`<html><head><title>${kind}</title><style>body{font-family:Arial;padding:30px;color:#242124}h1{color:#641E35}table{width:100%;border-collapse:collapse;margin-top:20px}td,th{border:1px solid #ddd;padding:8px;text-align:left}.total{text-align:right;font-weight:bold;margin-top:16px}</style></head><body>
      <img src="${logo}" style="height:60px"/><h1>Receipt ${payload.invoice_number || payload.id}</h1>
      <p>Customer: ${payload.customer_name || ''}</p>
      <table><thead><tr><th>Description</th><th>Qty</th><th>Unit</th><th>Total</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      <p style="margin-top:40px;color:#888">Rohab Decor & Event · Addis Ababa, Ethiopia</p>
      </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 400);
  };

  if (loading && !rows.length) return <Loading />;
  return (
    <div>
      <h2 className="serif" style={{ color: 'var(--burgundy)' }}>Payments &amp; Invoices</h2>
      <div style={{ display: 'flex', gap: 8, margin: '14px 0' }}>
        <button className={`btn btn-sm ${tab === 'payments' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('payments')}>Payments</button>
        <button className={`btn btn-sm ${tab === 'invoices' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('invoices')}>Invoices</button>
        <button className={`btn btn-sm ${tab === 'quotations' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('quotations')}>Quotations</button>
      </div>

      {tab === 'payments' && (
        <>
          <form className="card" style={{ padding: 18, marginBottom: 18 }} onSubmit={submit}>
            <div className="form-row">
              <div className="form-group"><label>Customer</label><select className="form-control" value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })} required><option value="">Select</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select></div>
              <div className="form-group"><label>Quotation (optional)</label><select className="form-control" value={form.quotation_id} onChange={(e) => setForm({ ...form, quotation_id: e.target.value })}><option value="">None</option>{quotations.map((q) => <option key={q.id} value={q.id}>{q.reference} — {q.total_amount} ETB</option>)}</select></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>Amount (ETB)</label><input className="form-control" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required /></div>
              <div className="form-group"><label>Method</label><select className="form-control" value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>{['Cash', 'Bank Transfer', 'Mobile Money', 'Other'].map((m) => <option key={m}>{m}</option>)}</select></div>
            </div>
            <button className="btn btn-primary">Record Payment</button>
          </form>
          <div className="card table-wrap">
            <table className="data-table">
              <thead><tr><th>Customer</th><th>Amount</th><th>Method</th><th>Date</th><th></th></tr></thead>
              <tbody>
                {rows.map((p) => <tr key={p.id}><td>{p.customer_name}</td><td>{p.amount} ETB</td><td>{p.payment_method}</td><td>{p.payment_date}</td><td><button className="btn btn-outline btn-sm" onClick={() => print('receipt', p)}>Receipt</button></td></tr>)}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'invoices' && (
        <div className="card table-wrap">
          <table className="data-table">
            <thead><tr><th>Invoice</th><th>Customer</th><th>Amount</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {invoices.map((i) => <tr key={i.id}><td>{i.invoice_number}</td><td>{i.customer_name}</td><td>{i.amount} ETB</td><td>{i.status}</td><td><button className="btn btn-outline btn-sm" onClick={() => print('invoice', i)}>Print / PDF</button></td></tr>)}
              {!invoices.length && <tr><td colSpan="5" style={{ textAlign: 'center' }}>No invoices</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'quotations' && (
        <div className="card table-wrap">
          <table className="data-table">
            <thead><tr><th>Reference</th><th>Customer</th><th>Total</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {quotations.map((q) => <tr key={q.id}><td>{q.reference}</td><td>{q.customer_name}</td><td>{q.total_amount} ETB</td><td>{q.status}</td><td><button className="btn btn-outline btn-sm" onClick={() => print('quotation', q)}>Print / PDF</button></td></tr>)}
              {!quotations.length && <tr><td colSpan="5" style={{ textAlign: 'center' }}>No quotations</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}