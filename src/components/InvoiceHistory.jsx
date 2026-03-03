import { useState, useEffect } from 'react';
import { SCENARIOS } from '../config';
import InvoiceReceipt from './InvoiceReceipt';

export default function InvoiceHistory({ apiUrl, showToast }) {
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [receiptData, setReceiptData] = useState(null);

    const fetchInvoices = async () => {
        setLoading(true);
        try {
            const resp = await fetch(`${apiUrl}/invoices`);
            const data = await resp.json();
            setInvoices(data);
        } catch {
            showToast('Failed to load invoices', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchInvoices(); }, []);

    const handleEditFbrNo = async (id, current) => {
        const num = prompt('Enter FBR Invoice Number:', current || '');
        if (num === null) return;
        try {
            const resp = await fetch(`${apiUrl}/invoices/${id}/fbr-number`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ fbr_invoice_number: num }),
            });
            if (resp.ok) {
                showToast('FBR Number updated', 'success');
                fetchInvoices();
            }
        } catch {
            showToast('Update failed', 'error');
        }
    };

    const handlePrint = async (id) => {
        try {
            const resp = await fetch(`${apiUrl}/invoices/${id}`);
            const data = await resp.json();
            // Prioritize the dedicated column, then the response JSON, then fallback to internal ID
            let fbrInvoiceNo = data.fbr_invoice_number;
            if (!fbrInvoiceNo && data.fbr_response) {
                try {
                    const parsed = typeof data.fbr_response === 'string' ? JSON.parse(data.fbr_response) : data.fbr_response;
                    if (parsed?.invoiceNumber) fbrInvoiceNo = parsed.invoiceNumber;
                } catch { }
            }
            if (!fbrInvoiceNo) fbrInvoiceNo = `INV-${data.id}`;

            setReceiptData({
                invoice: {
                    id: data.id,
                    invoiceDate: data.invoice_date,
                    scenarioId: data.scenario_id,
                    sellerNTNCNIC: data.seller_ntn,
                    sellerBusinessName: data.seller_name,
                    sellerProvince: data.seller_province,
                    sellerAddress: data.seller_address,
                    buyerNTNCNIC: data.buyer_ntn,
                    buyerBusinessName: data.buyer_name,
                    buyerProvince: data.buyer_province,
                    buyerAddress: data.buyer_address,
                    buyerRegistrationType: data.buyer_reg_type,
                    fbrInvoiceNumber: fbrInvoiceNo,
                    invoiceRefNo: data.invoice_ref,
                },
                items: (data.items || []).map(item => ({
                    hsCode: item.hs_code,
                    productDescription: item.description,
                    rate: item.rate,
                    uoM: item.uom,
                    quantity: item.quantity,
                    valueSalesExcludingST: item.value_excl_st,
                    salesTaxApplicable: item.sales_tax,
                    totalValues: item.total,
                })),
            });
        } catch {
            showToast('Failed to load invoice details', 'error');
        }
    };

    const statusBadge = (inv) => {
        const map = {
            submitted: 'badge-success',
            failed: 'badge-danger',
            draft: 'badge-warning',
            pending: 'badge-pending',
        };
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className={`badge ${map[inv.fbr_status] || 'badge-pending'}`}>{inv.fbr_status}</span>
                {inv.fbr_invoice_number ? (
                    <span style={{ fontSize: '0.68rem', color: 'var(--accent)', fontWeight: 700, cursor: 'pointer' }} onClick={() => handleEditFbrNo(inv.id, inv.fbr_invoice_number)}>
                        #{inv.fbr_invoice_number} ✎
                    </span>
                ) : (
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', cursor: 'pointer', textDecoration: 'underline' }} onClick={() => handleEditFbrNo(inv.id, '')}>
                        Add FBR # ✎
                    </span>
                )}
            </div>
        );
    };

    if (loading) {
        return (
            <div className="card">
                <div className="empty-state">
                    <div className="spinner" style={{ width: 32, height: 32, borderWidth: 3 }} />
                    <p style={{ marginTop: 16 }}>Loading invoices...</p>
                </div>
            </div>
        );
    }

    return (
        <>
            <div className="card">
                <div className="card-header">
                    <h2>📋 Invoice History</h2>
                    <button className="btn btn-ghost btn-sm" onClick={fetchInvoices}>↻ Refresh</button>
                </div>

                {invoices.length === 0 ? (
                    <div className="empty-state">
                        <div className="icon">🧾</div>
                        <p>No invoices yet. Create your first invoice!</p>
                    </div>
                ) : (
                    <table className="history-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Date</th>
                                <th>Scenario</th>
                                <th>Buyer</th>
                                <th>Total</th>
                                <th>FBR Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {invoices.map(inv => (
                                <tr key={inv.id}>
                                    <td style={{ color: 'var(--text-primary)', fontWeight: 600 }}>#{inv.id}</td>
                                    <td>{new Date(inv.invoice_date).toLocaleDateString()}</td>
                                    <td>
                                        <span style={{ color: 'var(--accent)', fontWeight: 600 }}>{inv.scenario_id}</span>
                                        <br />
                                        <span style={{ fontSize: '0.72rem' }}>{SCENARIOS[inv.scenario_id]?.label || ''}</span>
                                    </td>
                                    <td>
                                        {inv.buyer_name || '—'}
                                        <br />
                                        <span style={{ fontSize: '0.72rem' }}>{inv.buyer_reg_type}</span>
                                    </td>
                                    <td style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 500 }}>
                                        Rs. {Number(inv.invoice_total || 0).toLocaleString()}
                                    </td>
                                    <td>{statusBadge(inv)}</td>
                                    <td>
                                        <div style={{ display: 'flex', gap: 6 }}>
                                            <button className="btn btn-ghost btn-sm" onClick={() => handlePrint(inv.id)} title="Print Receipt">
                                                🖨 Print
                                            </button>
                                            <button className="btn btn-danger btn-sm" onClick={() => handleDelete(inv.id)} title="Delete">
                                                🗑
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Receipt Modal */}
            {receiptData && (
                <InvoiceReceipt
                    invoice={receiptData.invoice}
                    items={receiptData.items}
                    onClose={() => setReceiptData(null)}
                />
            )}
        </>
    );
}
