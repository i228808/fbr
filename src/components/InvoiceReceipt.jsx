import { QRCodeSVG } from 'qrcode.react';
import { SCENARIOS, SELLER } from '../config';
import companyLogo from '../assets/company_logo.png';
import fbrLogoImg from '../assets/fbr_logo.png';

export default function InvoiceReceipt({ invoice, items, onClose }) {
    const scenario = SCENARIOS[invoice.scenarioId] || {};
    const fbrInvoiceNo = invoice.fbrInvoiceNumber || 'PENDING SUBMISSION';
    const fbrVerifyUrl = `https://tp.tax.gov.pk/tax/invoice?invNo=${fbrInvoiceNo}`;

    const totals = (items || []).reduce((acc, item) => {
        const exclVal = Number(item.valueSalesExcludingST || 0);
        const sTax = Number(item.salesTaxApplicable || 0);
        const fTax = Number(item.furtherTax || 0);
        const total = Number(item.totalValues || 0);
        return {
            value: acc.value + exclVal,
            tax: acc.tax + sTax,
            furtherTax: acc.furtherTax + fTax,
            total: acc.total + total,
        };
    }, { value: 0, tax: 0, furtherTax: 0, total: 0 });

    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        try {
            const d = new Date(dateStr);
            return d.toLocaleDateString('en-GB').replace(/\//g, '-');
        } catch { return dateStr; }
    };

    const handlePrint = () => {
        const printContent = document.getElementById('receipt-print-area');
        const win = window.open('', '', 'width=850,height=1100');
        win.document.write(`
      <html>
        <head>
          <title>FBR Invoice - ${fbrInvoiceNo}</title>
          <style>
            @media print {
              @page { margin: 1cm; size: A4; }
              body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            }
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333; line-height: 1.4; padding: 20px; }
            .receipt-container { max-width: 800px; margin: 0 auto; border: 1px solid #ccc; padding: 30px; }
            
            .brand-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 30px; border-bottom: 2px solid #1a3a5f; padding-bottom: 15px; }
            .brand-logo { height: 80px; margin-right: 20px; }
            .brand-info { flex: 1; }
            .brand-name { font-size: 32px; font-weight: 800; color: #1a3a5f; text-transform: uppercase; letter-spacing: 1px; line-height: 1; }
            .brand-tagline { font-size: 14px; font-weight: 600; color: #444; margin-top: 5px; }
            .seller-details { text-align: right; font-size: 12px; color: #555; }
            .seller-details strong { color: #1a3a5f; }

            .invoice-title-area { text-align: center; margin: 25px 0 35px 0; border-bottom: 1.5px solid #eee; padding-bottom: 15px; }
            .invoice-title { font-size: 24px; font-weight: 800; color: #000; letter-spacing: 2px; }
            .invoice-meta { margin-top: 10px; display: flex; justify-content: center; gap: 40px; font-size: 14px; }

            .details-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
            .box { border: 1.5px solid #1a3a5f; border-radius: 4px; padding: 12px; }
            .box-title { background: #1a3a5f; color: #fff; padding: 4px 10px; font-size: 12px; font-weight: 700; margin: -12px -12px 10px -12px; border-radius: 2px 2px 0 0; display: inline-block; }
            .detail-row { display: flex; font-size: 12px; margin-bottom: 4px; }
            .detail-label { width: 100px; font-weight: 700; color: #555; }
            .detail-value { flex: 1; color: #000; }

            .items-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 12px; }
            .items-table th { background: #f0f4f8; border: 1px solid #1a3a5f; padding: 8px; text-align: center; font-weight: 800; color: #1a3a5f; }
            .items-table td { border: 1px solid #ccc; padding: 8px; vertical-align: middle; }
            .text-center { text-align: center; }
            .text-right { text-align: right; }

            .summary-section { display: flex; justify-content: space-between; align-items: flex-start; }
            .fbr-status-box { flex: 1; display: flex; align-items: center; gap: 20px; padding: 15px; border: 1px dashed #1a3a5f; border-radius: 4px; }
            .fbr-logo-small { height: 50px; }
            .qr-code { width: 100px; height: 100px; }
            .fbr-info { font-size: 11px; }

            .totals-box { width: 280px; }
            .total-row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; }
            .total-row.grand { border-top: 1.5px solid #1a3a5f; border-bottom: 1.5px solid #1a3a5f; margin-top: 8px; padding: 8px 0; font-weight: 800; font-size: 16px; color: #1a3a5f; }

            .footer { text-align: center; margin-top: 40px; font-size: 10px; color: #888; border-top: 1px solid #eee; padding-top: 15px; }
            .signatures { display: flex; justify-content: space-between; margin-top: 50px; }
            .sig-box { width: 200px; border-top: 1px solid #000; text-align: center; font-size: 12px; padding-top: 5px; font-weight: 700; }
          </style>
        </head>
        <body>
          <div class="receipt-container">
            ${printContent.innerHTML}
          </div>
        </body>
      </html>
    `);
        win.document.close();
        win.focus();
        setTimeout(() => {
            win.print();
            win.close();
        }, 500);
    };

    return (
        <div style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 200,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            backdropFilter: 'blur(10px)', padding: 20
        }}>
            <div style={{
                background: '#fff', borderRadius: 8, width: '100%', maxWidth: 900,
                maxHeight: '95vh', overflow: 'hidden', display: 'flex', flexDirection: 'column'
            }}>
                {/* Modal Toolbar */}
                <div style={{
                    padding: '12px 24px', background: '#1a3a5f', color: '#fff',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <img src={fbrLogoImg} height="24" alt="FBR" />
                        <h2 style={{ fontSize: '1.1rem', fontWeight: 600, margin: 0 }}>PROFESSIONAL FBR INVOICE</h2>
                    </div>
                    <div style={{ display: 'flex', gap: 10 }}>
                        <button className="btn btn-sm" style={{ background: '#fff', color: '#1a3a5f' }} onClick={handlePrint}>🖨 Print Invoice</button>
                        <button className="btn btn-sm btn-ghost" style={{ color: '#fff' }} onClick={onClose}>✕ Close</button>
                    </div>
                </div>

                {/* Modal Body */}
                <div style={{ flex: 1, overflow: 'auto', background: '#f0f2f5', padding: '40px 0' }}>
                    <div id="receipt-print-area" style={{
                        background: '#fff', width: '210mm', minHeight: '297mm', margin: '0 auto',
                        padding: '60px', color: '#111', boxShadow: '0 10px 30px rgba(0,0,0,0.15)',
                        border: '1px solid #ddd'
                    }}>

                        {/* 1. BRAND HEADER */}
                        <div className="brand-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 50, borderBottom: '3px solid #1a3a5f', paddingBottom: 25 }}>
                            <div style={{ display: 'flex', alignItems: 'center' }}>
                                <img src={companyLogo} style={{ height: 100, marginRight: 25 }} alt="Logo" onError={(e) => e.target.style.display = 'none'} />
                                <div className="brand-info">
                                    <div className="brand-name" style={{ fontSize: 42, fontWeight: 950, color: '#1a3a5f', letterSpacing: '1px', lineHeight: 0.9 }}>{SELLER.name}</div>
                                    <div className="brand-tagline" style={{ fontSize: 18, fontWeight: 600, color: '#333', marginTop: 8, letterSpacing: '0.5px' }}>{SELLER.tagline}</div>
                                </div>
                            </div>
                            <div className="seller-details" style={{ textAlign: 'right', fontSize: 13.5, lineHeight: 1.7, color: '#333' }}>
                                <div><strong style={{ color: '#1a3a5f' }}>Proprietor:</strong> {SELLER.owner}</div>
                                <div><strong style={{ color: '#1a3a5f' }}>NTN No:</strong> {SELLER.ntn}</div>
                                <div><strong style={{ color: '#1a3a5f' }}>STRN No:</strong> {SELLER.strn}</div>
                                <div><strong style={{ color: '#1a3a5f' }}>Phone:</strong> {SELLER.phone}</div>
                                <div style={{ maxWidth: 240, marginLeft: 'auto', fontSize: 12.5, color: '#666', marginTop: 8, fontStyle: 'italic', lineHeight: 1.4 }}>{SELLER.address}</div>
                            </div>
                        </div>

                        {/* 2. TITLE AREA */}
                        <div className="invoice-title-area" style={{ textAlign: 'center', marginBottom: 50 }}>
                            <h1 className="invoice-title" style={{ fontSize: 32, fontWeight: 900, color: '#000', letterSpacing: 5, textTransform: 'uppercase', marginBottom: 15 }}>SALES TAX INVOICE</h1>
                            <div className="invoice-meta" style={{ display: 'flex', justifyContent: 'center', gap: 60, fontSize: 15, borderTop: '1px solid #eee', borderBottom: '1px solid #eee', padding: '12px 0', width: 'fit-content', margin: '0 auto' }}>
                                <div><strong style={{ color: '#555' }}>Invoice No:</strong> <span style={{ fontWeight: 800 }}>{invoice.invoiceRefNo || 'PRE-' + invoice.id}</span></div>
                                <div><strong style={{ color: '#555' }}>Date:</strong> <span style={{ fontWeight: 800 }}>{formatDate(invoice.invoiceDate)}</span></div>
                            </div>
                        </div>

                        {/* 3. DETAILS GRID */}
                        <div className="details-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 35, marginBottom: 50 }}>
                            <div className="box" style={{ border: '2px solid #1a3a5f', padding: 20, borderRadius: 6, position: 'relative' }}>
                                <div className="box-title" style={{ background: '#1a3a5f', color: '#fff', padding: '5px 15px', fontSize: 13, fontWeight: 800, borderRadius: '4px', position: 'absolute', top: -14, left: 15 }}>BUYER'S DETAILS</div>
                                <div className="detail-row" style={{ display: 'flex', marginBottom: 10, marginTop: 10 }}>
                                    <div className="detail-label" style={{ width: 110, fontWeight: 700, color: '#555', fontSize: 13 }}>Name:</div>
                                    <div className="detail-value" style={{ flex: 1, fontWeight: 800, fontSize: 14 }}>{invoice.buyerBusinessName || 'End Consumer'}</div>
                                </div>
                                <div className="detail-row" style={{ display: 'flex', marginBottom: 10 }}>
                                    <div className="detail-label" style={{ width: 110, fontWeight: 700, color: '#555', fontSize: 13 }}>NTN/STRN:</div>
                                    <div className="detail-value" style={{ flex: 1, fontSize: 13.5 }}>{invoice.buyerNTNCNIC || '—'}</div>
                                </div>
                                <div className="detail-row" style={{ display: 'flex', marginBottom: 10 }}>
                                    <div className="detail-label" style={{ width: 110, fontWeight: 700, color: '#555', fontSize: 13 }}>Address:</div>
                                    <div className="detail-value" style={{ flex: 1, fontSize: 13, lineHeight: 1.3 }}>{invoice.buyerAddress || '—'}</div>
                                </div>
                                <div className="detail-row" style={{ display: 'flex' }}>
                                    <div className="detail-label" style={{ width: 110, fontWeight: 700, color: '#555', fontSize: 13 }}>Reg. Type:</div>
                                    <div className="detail-value" style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>{invoice.buyerRegistrationType}</div>
                                </div>
                            </div>
                            <div className="box" style={{ border: '2px solid #1a3a5f', padding: 20, borderRadius: 6, position: 'relative' }}>
                                <div className="box-title" style={{ background: '#1a3a5f', color: '#fff', padding: '5px 15px', fontSize: 13, fontWeight: 800, borderRadius: '4px', position: 'absolute', top: -14, left: 15 }}>INVOICE DETAILS</div>
                                <div className="detail-row" style={{ display: 'flex', marginBottom: 10, marginTop: 10 }}>
                                    <div className="detail-label" style={{ width: 130, fontWeight: 700, color: '#555', fontSize: 13 }}>Scenario ID:</div>
                                    <div className="detail-value" style={{ flex: 1, fontWeight: 800, fontSize: 13 }}>{invoice.scenarioId}</div>
                                </div>
                                <div className="detail-row" style={{ display: 'flex', marginBottom: 10 }}>
                                    <div className="detail-label" style={{ width: 130, fontWeight: 700, color: '#555', fontSize: 13 }}>FBR Inv. No:</div>
                                    <div className="detail-value" style={{ flex: 1, color: '#d32f2f', fontWeight: 900, fontSize: 13.5, letterSpacing: '0.5px' }}>{fbrInvoiceNo}</div>
                                </div>
                                <div className="detail-row" style={{ display: 'flex' }}>
                                    <div className="detail-label" style={{ width: 130, fontWeight: 700, color: '#555', fontSize: 13 }}>Payment Terms:</div>
                                    <div className="detail-value" style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>Standard - 15 Days</div>
                                </div>
                            </div>
                        </div>

                        {/* 4. ITEMS TABLE */}
                        <table className="items-table" style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 50, tableLayout: 'fixed', border: '1.5px solid #1a3a5f' }}>
                            <thead>
                                <tr>
                                    <th style={{ border: '1.5px solid #1a3a5f', background: '#f5f7fa', padding: '12px 6px', fontSize: 11, width: 35, fontWeight: 900, textTransform: 'uppercase' }}>Sr#</th>
                                    <th style={{ border: '1.5px solid #1a3a5f', background: '#f5f7fa', padding: '12px 6px', fontSize: 11, textAlign: 'left', width: 160, fontWeight: 900, textTransform: 'uppercase' }}>Description</th>
                                    <th style={{ border: '1.5px solid #1a3a5f', background: '#f5f7fa', padding: '12px 6px', fontSize: 11, width: 85, fontWeight: 900, textTransform: 'uppercase' }}>HS Code</th>
                                    <th style={{ border: '1.5px solid #1a3a5f', background: '#f5f7fa', padding: '12px 6px', fontSize: 11, width: 50, fontWeight: 900, textTransform: 'uppercase' }}>UoM</th>
                                    <th style={{ border: '1.5px solid #1a3a5f', background: '#f5f7fa', padding: '12px 6px', fontSize: 11, width: 45, fontWeight: 900, textTransform: 'uppercase' }}>Qty</th>
                                    <th style={{ border: '1.5px solid #1a3a5f', background: '#f5f7fa', padding: '12px 6px', fontSize: 11, width: 85, fontWeight: 900, textTransform: 'uppercase' }}>Price/Unit</th>
                                    <th style={{ border: '1.5px solid #1a3a5f', background: '#f5f7fa', padding: '12px 6px', fontSize: 11, width: 60, fontWeight: 900, textTransform: 'uppercase' }}>Tax %</th>
                                    <th style={{ border: '1.5px solid #1a3a5f', background: '#f5f7fa', padding: '12px 6px', fontSize: 11, width: 95, fontWeight: 900, textTransform: 'uppercase' }}>Excl. Val</th>
                                    <th style={{ border: '1.5px solid #1a3a5f', background: '#f5f7fa', padding: '12px 6px', fontSize: 11, width: 90, fontWeight: 900, textTransform: 'uppercase' }}>Sales Tax</th>
                                    <th style={{ border: '1.5px solid #1a3a5f', background: '#f5f7fa', padding: '12px 6px', fontSize: 11, width: 100, fontWeight: 900, textTransform: 'uppercase' }}>Incl. Val</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(items || []).map((item, i) => {
                                    const qty = Number(item.quantity || 1);
                                    const exclVal = Number(item.valueSalesExcludingST || 0);
                                    const unitPrice = qty > 0 ? (exclVal / qty) : exclVal;
                                    const stax = Number(item.salesTaxApplicable || 0);
                                    const total = Number(item.totalValues || 0);

                                    return (
                                        <tr key={i}>
                                            <td style={{ border: '1px solid #ccc', padding: '10px 6px', textAlign: 'center', fontSize: 11 }}>{i + 1}</td>
                                            <td style={{ border: '1px solid #ccc', padding: '10px 6px', fontWeight: 600, fontSize: 11, color: '#000' }}>{item.productDescription}</td>
                                            <td style={{ border: '1px solid #ccc', padding: '10px 6px', textAlign: 'center', fontSize: 11 }}>{item.hsCode}</td>
                                            <td style={{ border: '1px solid #ccc', padding: '10px 6px', textAlign: 'center', fontSize: 11 }}>{item.uoM}</td>
                                            <td style={{ border: '1px solid #ccc', padding: '10px 6px', textAlign: 'center', fontSize: 11 }}>{item.quantity}</td>
                                            <td style={{ border: '1px solid #ccc', padding: '10px 6px', textAlign: 'right', fontSize: 11 }}>{unitPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                            <td style={{ border: '1px solid #ccc', padding: '10px 6px', textAlign: 'center', fontSize: 11 }}>{item.rate}</td>
                                            <td style={{ border: '1px solid #ccc', padding: '10px 6px', textAlign: 'right', fontSize: 11 }}>{exclVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                            <td style={{ border: '1px solid #ccc', padding: '10px 6px', textAlign: 'right', fontSize: 11 }}>{stax.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                            <td style={{ border: '1px solid #ccc', padding: '10px 6px', textAlign: 'right', fontWeight: 700, fontSize: 11, color: '#1a3a5f' }}>{total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>

                        {/* 5. SUMMARY SECTION */}
                        <div className="summary-section" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 40 }}>
                            <div className="fbr-status-box" style={{ flex: 1.2, display: 'flex', alignItems: 'center', gap: 25, padding: 18, border: '2px dashed #1a3a5f', borderRadius: 8, background: '#fdfdfd' }}>
                                <div style={{ textAlign: 'center' }}>
                                    <img src={fbrLogoImg} style={{ height: 65, display: 'block', margin: '0 auto 10px' }} alt="FBR Digital" />
                                    <div style={{ background: '#1a3a5f', color: '#fff', fontSize: 10, padding: '3px 8px', fontWeight: 900, borderRadius: 2 }}>FBR DIGITAL</div>
                                </div>
                                <div style={{ border: '1px solid #eee', padding: 8, background: '#fff', boxShadow: '0 2px 5px rgba(0,0,0,0.05)' }}>
                                    <QRCodeSVG value={fbrVerifyUrl} size={115} level="H" includeMargin={false} />
                                </div>
                                <div className="fbr-info" style={{ fontSize: 11.5, lineHeight: 1.5 }}>
                                    <div style={{ fontWeight: 900, color: '#1a3a5f', fontSize: 13, marginBottom: 5 }}>OFFICIAL FBR VERIFICATION</div>
                                    <div style={{ wordBreak: 'break-all', color: '#666', marginBottom: 8, fontStyle: 'italic', fontSize: 10 }}>{fbrVerifyUrl}</div>
                                    <div style={{ fontWeight: 700, color: '#333' }}>Scan QR to verify on FBR TaxRay Portal</div>
                                    <div style={{ fontSize: 10, color: '#777', marginTop: 10, fontWeight: 600 }}>* This invoice is integrated with FBR POS System</div>
                                </div>
                            </div>

                            <div className="totals-box" style={{ flex: 1, minWidth: 320, padding: '10px 0 10px 20px' }}>
                                <div className="total-row" style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1.5px solid #eee' }}>
                                    <span style={{ fontWeight: 700, color: '#444', fontSize: 14 }}>Total Value (Excl. Tax):</span>
                                    <span style={{ fontWeight: 800, fontSize: 15 }}>Rs. {totals.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </div>
                                <div className="total-row" style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1.5px solid #eee' }}>
                                    <span style={{ fontWeight: 700, color: '#444', fontSize: 14 }}>Total Sales Tax:</span>
                                    <span style={{ fontWeight: 800, fontSize: 15 }}>Rs. {totals.tax.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </div>
                                {totals.furtherTax > 0 && (
                                    <div className="total-row" style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1.5px solid #eee' }}>
                                        <span style={{ fontWeight: 700, color: '#444', fontSize: 14 }}>Total Further Tax:</span>
                                        <span style={{ fontWeight: 800, fontSize: 15 }}>Rs. {totals.furtherTax.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                    </div>
                                )}
                                <div className="total-row grand" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 25, padding: '18px 0', borderTop: '3px solid #1a3a5f', borderBottom: '3px solid #1a3a5f' }}>
                                    <span style={{ fontWeight: 950, fontSize: 20, color: '#1a3a5f', textTransform: 'uppercase', letterSpacing: '0.5px' }}>GRAND TOTAL:</span>
                                    <span style={{ fontWeight: 950, fontSize: 24, color: '#1a3a5f' }}>Rs. {totals.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </div>
                            </div>
                        </div>

                        <div className="signatures" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 100 }}>
                            <div className="sig-box" style={{ width: 240, borderTop: '1.5px solid #333', textAlign: 'center', fontSize: 14, padding: 12, color: '#444', fontWeight: 600 }}>
                                Customer's Signature
                            </div>
                            <div className="sig-box" style={{ width: 240, borderTop: '2.5px solid #1a3a5f', textAlign: 'center', fontSize: 15, padding: 12, color: '#1a3a5f', fontWeight: 900, textTransform: 'uppercase' }}>
                                For {SELLER.name}
                            </div>
                        </div>

                        <div className="footer" style={{ textAlign: 'center', marginTop: 70, fontSize: 11, color: '#777', borderTop: '1.5px solid #eee', padding: '30px 20px' }}>
                            <p style={{ marginBottom: 5, fontWeight: 600 }}>This is a computer generated invoice and does not require a physical signature.</p>
                            <p>Printed on: {new Date().toLocaleString()} | Powered by FBR POS Application</p>
                        </div>

                    </div>
                </div>
            </div>
        </div>
    );
}
