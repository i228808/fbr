import { useState, useEffect } from 'react';
import { SCENARIOS, PROVINCES, SELLER } from '../config';
import HsCodeSearch from './HsCodeSearch';
import InvoiceReceipt from './InvoiceReceipt';

export default function InvoiceForm({ apiUrl, showToast }) {
    const [scenarioId, setScenarioId] = useState('SN001');
    const [buyerNtn, setBuyerNtn] = useState('2046004');
    const [buyerName, setBuyerName] = useState('FERTILIZER MANUFAC IRS NEW');
    const [buyerProvince, setBuyerProvince] = useState('Sindh');
    const [buyerAddress, setBuyerAddress] = useState('Karachi');
    const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
    const [invoiceRef, setInvoiceRef] = useState('');
    const [invoiceType, setInvoiceType] = useState('Sale Invoice');
    const [items, setItems] = useState([createEmptyItem('SN001')]);
    const [rates, setRates] = useState([]);
    const [ratesLoading, setRatesLoading] = useState(false);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [receiptData, setReceiptData] = useState(null);
    const [savedBuyers, setSavedBuyers] = useState([]);
    const [saveBuyerChecked, setSaveBuyerChecked] = useState(false);

    const scenario = SCENARIOS[scenarioId];

    function createEmptyItem(scId) {
        const sc = SCENARIOS[scId];
        return {
            hsCode: '',
            productDescription: '',
            rate: sc.defaultRate,
            uoM: '',
            quantity: 1,
            unitPrice: 0,
            valueSalesExcludingST: 0,
            fixedNotifiedValueOrRetailPrice: 0,
            salesTaxApplicable: 0,
            salesTaxWithheldAtSource: 0,
            extraTax: '',
            furtherTax: 0,
            sroScheduleNo: '',
            fedPayable: 0,
            discount: 0,
            totalValues: 0,
            saleType: sc.saleType,
            sroItemSerialNo: '',
        };
    }

    function parseRate(rateStr) {
        if (!rateStr || rateStr === 'Exempt') return 0;
        const match = String(rateStr).match(/([\d.]+)/);
        return match ? parseFloat(match[1]) : 0;
    }

    function recalcItem(item) {
        const qty = Number(item.quantity) || 0;
        const unitPrice = Number(item.unitPrice) || 0;
        const discount = Number(item.discount) || 0;
        const furtherTax = Number(item.furtherTax) || 0;
        const fedPayable = Number(item.fedPayable) || 0;
        const extraTaxVal = item.extraTax ? (Number(item.extraTax) || 0) : 0;
        const stwh = Number(item.salesTaxWithheldAtSource) || 0;
        const ratePercent = parseRate(item.rate);

        const valueExclST = Math.max(0, (qty * unitPrice) - discount);
        const salesTax = Math.round((valueExclST * ratePercent) / 100 * 100) / 100;
        const total = valueExclST + salesTax + furtherTax + fedPayable + extraTaxVal - stwh;

        return {
            ...item,
            valueSalesExcludingST: valueExclST,
            salesTaxApplicable: salesTax,
            totalValues: Math.max(0, total),
        };
    }

    // ─── Fetch saved buyers ──────────────────────────────────
    const fetchBuyers = async () => {
        try {
            const resp = await fetch(`${apiUrl}/api/buyers`);
            const data = await resp.json();
            if (Array.isArray(data)) setSavedBuyers(data);
        } catch { }
    };

    useEffect(() => {
        fetchRates();
        fetchBuyers();
    }, [apiUrl]);

    function fetchRates() {
        setRatesLoading(true);
        fetch(`${apiUrl}/fbr/rates?transTypeId=18&province=1`)
            .then(r => r.json())
            .then(data => {
                if (Array.isArray(data) && data.length > 0) setRates(data);
            })
            .catch(() => { })
            .finally(() => setRatesLoading(false));
    }

    // ─── Lookup HS Code UOM from FBR API ────────────────────────
    function lookupHsUom(index, hsCode) {
        if (!hsCode || hsCode.length < 4) return;
        const annexureId = scenario.needs3rdSchedule ? 3 : 1;
        fetch(`${apiUrl}/fbr/hs-uom?hs_code=${hsCode}&annexure_id=${annexureId}`)
            .then(r => r.json())
            .then(data => {
                if (Array.isArray(data) && data.length > 0) {
                    updateItem(index, 'uoM', data[0].description);
                }
            })
            .catch(() => { });
    }

    // ─── Scenario change handler ────────────────────────────────
    useEffect(() => {
        setItems(prev => prev.map(item => {
            const updated = {
                ...item,
                saleType: scenario.saleType,
                rate: scenario.defaultRate,
            };
            return recalcItem(updated);
        }));

        if (scenario.buyerReg === 'Unregistered') {
            setBuyerNtn('');
            setBuyerName('End Consumer');
        } else {
            if (!buyerNtn) {
                setBuyerNtn('2046004');
                setBuyerName('FERTILIZER MANUFAC IRS NEW');
            }
        }
    }, [scenarioId]);

    const updateItem = (index, field, value) => {
        setItems(prev => {
            const updated = [...prev];
            const item = { ...updated[index], [field]: value };
            updated[index] = recalcItem(item);
            return updated;
        });
    };

    const addItem = () => setItems(prev => [...prev, createEmptyItem(scenarioId)]);
    const removeItem = (index) => {
        if (items.length <= 1) return;
        setItems(prev => prev.filter((_, i) => i !== index));
    };

    const totals = items.reduce((acc, item) => ({
        value: acc.value + Number(item.valueSalesExcludingST || 0),
        tax: acc.tax + Number(item.salesTaxApplicable || 0),
        furtherTax: acc.furtherTax + Number(item.furtherTax || 0),
        fed: acc.fed + Number(item.fedPayable || 0),
        discount: acc.discount + Number(item.discount || 0),
        stwh: acc.stwh + Number(item.salesTaxWithheldAtSource || 0),
        total: acc.total + Number(item.totalValues || 0),
    }), { value: 0, tax: 0, furtherTax: 0, fed: 0, discount: 0, stwh: 0, total: 0 });

    function buildFbrPayload() {
        return {
            invoiceType,
            invoiceDate,
            sellerNTNCNIC: SELLER.cnic,
            sellerBusinessName: SELLER.name,
            sellerProvince: SELLER.province,
            sellerAddress: SELLER.address,
            buyerNTNCNIC: buyerNtn,
            buyerBusinessName: buyerName,
            buyerProvince,
            buyerAddress,
            buyerRegistrationType: scenario.buyerReg,
            invoiceRefNo: invoiceRef,
            scenarioId,
            items: items.map(i => ({
                hsCode: i.hsCode,
                productDescription: i.productDescription || 'product',
                rate: i.rate,
                uoM: i.uoM,
                quantity: Number(i.quantity),
                valueSalesExcludingST: Number(i.valueSalesExcludingST),
                fixedNotifiedValueOrRetailPrice: Number(i.fixedNotifiedValueOrRetailPrice || 0),
                salesTaxApplicable: Number(i.salesTaxApplicable),
                salesTaxWithheldAtSource: Number(i.salesTaxWithheldAtSource || 0),
                extraTax: i.extraTax === '' ? '' : String(i.extraTax),
                furtherTax: Number(i.furtherTax || 0),
                sroScheduleNo: i.sroScheduleNo || '',
                fedPayable: Number(i.fedPayable || 0),
                discount: Number(i.discount || 0),
                totalValues: Number(i.totalValues),
                saleType: i.saleType,
                sroItemSerialNo: i.sroItemSerialNo || '',
            })),
        };
    }

    const handleValidate = async () => {
        setLoading(true);
        try {
            const resp = await fetch(`${apiUrl}/fbr/validate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(buildFbrPayload()),
            });
            const result = await resp.json();
            if (result.success) showToast('FBR Validation passed!', 'success');
            else showToast('Validation failed: ' + JSON.stringify(result.response), 'error');
        } catch (err) {
            showToast('Validation error: ' + err.message, 'error');
        } finally { setLoading(false); }
    };

    const handleSubmit = async (submitToFbr = false) => {
        setSubmitting(true);
        try {
            const invoiceData = {
                invoiceDate, scenarioId,
                sellerNTNCNIC: SELLER.cnic, sellerBusinessName: SELLER.name,
                sellerProvince: SELLER.province, sellerAddress: SELLER.address,
                buyerNTNCNIC: buyerNtn, buyerBusinessName: buyerName,
                buyerProvince, buyerAddress,
                buyerRegistrationType: scenario.buyerReg,
                invoiceRefNo: invoiceRef,
                totalValue: totals.value, totalTax: totals.tax, invoiceTotal: totals.total,
            };

            // Save buyer if requested
            if (saveBuyerChecked) {
                await fetch(`${apiUrl}/api/buyers`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        ntn_cnic: buyerNtn,
                        name: buyerName,
                        province: buyerProvince,
                        address: buyerAddress,
                        reg_type: scenario.buyerReg,
                    }),
                });
                fetchBuyers(); // Refresh list
            }

            const resp = await fetch(`${apiUrl}/invoices`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ invoice: invoiceData, items, submitToFbr }),
            });
            const result = await resp.json();
            if (result.fbr_status === 'submitted') {
                showToast('Invoice submitted to FBR!', 'success');
                // Show receipt with QR code
                setReceiptData({
                    invoice: {
                        ...invoiceData,
                        fbrInvoiceNumber: result.fbr_invoice_number || result.fbr_response?.invoiceNumber || `SB-${result.id}`,
                    },
                    items: [...items],
                });
            } else if (result.fbr_status === 'failed') {
                showToast('FBR submission failed. Check history.', 'error');
            } else {
                showToast('Invoice saved as draft', 'success');
            }
            setItems([createEmptyItem(scenarioId)]);
        } catch (err) {
            showToast('Error: ' + err.message, 'error');
        } finally { setSubmitting(false); }
    };

    const rateOptions = (() => {
        const opts = rates.length > 0
            ? rates.map(r => ({ value: r.ratE_DESC, label: `${r.ratE_DESC} (ID:${r.ratE_ID})` }))
            : [
                { value: '17%', label: '17%' },
                { value: '18.5%', label: '18.5%' },
                { value: '10%', label: '10%' },
                { value: '5%', label: '5%' },
                { value: '1%', label: '1%' },
                { value: '0%', label: '0%' },
                { value: 'Exempt', label: 'Exempt' },
            ];
        // Always ensure 18% is available (works for sandbox even if live API doesn't list it)
        if (!opts.some(o => o.value === '18%')) {
            opts.unshift({ value: '18%', label: '18% (Standard)' });
        }
        return opts;
    })();

    return (
        <div>
            {/* ─── Header Fields ─────────────────── */}
            <div className="card" style={{ marginBottom: 20 }}>
                <div className="card-header">
                    <h2>📋 Invoice Header</h2>
                    <span className="badge badge-pending">{scenarioId}</span>
                </div>
                <div className="form-grid">
                    <div className="form-group">
                        <label>Invoice Type</label>
                        <select value={invoiceType} onChange={e => setInvoiceType(e.target.value)}>
                            <option value="Sale Invoice">Sale Invoice</option>
                            <option value="Debit Note">Debit Note</option>
                        </select>
                    </div>
                    <div className="form-group">
                        <label>Scenario</label>
                        <select value={scenarioId} onChange={e => setScenarioId(e.target.value)}>
                            {Object.entries(SCENARIOS).map(([id, s]) => (
                                <option key={id} value={id}>{id} — {s.label}</option>
                            ))}
                        </select>
                    </div>
                    <div className="form-group">
                        <label>Invoice Date (Required)</label>
                        <input type="date" value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} />
                    </div>
                    <div className="form-group">
                        <label>Invoice Ref No {invoiceType === 'Debit Note' ? '(Required)' : '(Optional)'}</label>
                        <input type="text" value={invoiceRef} onChange={e => setInvoiceRef(e.target.value)} placeholder="Reference number" />
                    </div>
                    <div className="form-group">
                        <label>Seller NTN/CNIC (Required)</label>
                        <input type="text" value={SELLER.ntn} disabled style={{ opacity: 0.6 }} />
                    </div>
                    <div className="form-group">
                        <label>Seller Business Name (Required)</label>
                        <input type="text" value={SELLER.name} disabled style={{ opacity: 0.6 }} />
                    </div>
                    <div className="form-group">
                        <label>Seller Province (Required)</label>
                        <input type="text" value={SELLER.province} disabled style={{ opacity: 0.6 }} />
                    </div>
                    <div className="form-group">
                        <label>Seller Address (Required)</label>
                        <input type="text" value={SELLER.address} disabled style={{ opacity: 0.6 }} />
                    </div>
                </div>
            </div>

            {/* ─── Buyer Fields ──────────────────── */}
            <div className="card" style={{ marginBottom: 20 }}>
                <div className="card-header">
                    <h2>👤 Buyer Details</h2>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <select
                            style={{ padding: '4px 8px', borderRadius: 4, border: '1px solid var(--border)', fontSize: '0.85rem' }}
                            onChange={e => {
                                const b = savedBuyers.find(x => x.id === parseInt(e.target.value));
                                if (b) {
                                    setBuyerNtn(b.ntn_cnic);
                                    setBuyerName(b.name);
                                    setBuyerProvince(b.province || 'Punjab');
                                    setBuyerAddress(b.address || '');
                                }
                            }}
                            defaultValue=""
                        >
                            <option value="" disabled>📁 Use Saved Buyer...</option>
                            {savedBuyers.map(b => (
                                <option key={b.id} value={b.id}>{b.name} ({b.ntn_cnic})</option>
                            ))}
                        </select>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem', cursor: 'pointer', fontWeight: 600, color: 'var(--accent)' }}>
                            <input type="checkbox" checked={saveBuyerChecked} onChange={e => setSaveBuyerChecked(e.target.checked)} />
                            💾 Save/Update Buyer
                        </label>
                    </div>
                </div>
                <div className="form-grid">
                    <div className="form-group">
                        <label>Buyer Registration Type (Required)</label>
                        <input type="text" value={scenario.buyerReg} disabled style={{ opacity: 0.6, background: scenario.buyerReg === 'Registered' ? 'rgba(52,211,153,0.1)' : 'rgba(251,191,36,0.1)' }} />
                    </div>
                    <div className="form-group">
                        <label>Buyer NTN/CNIC {scenario.buyerReg === 'Registered' ? '(Required)' : '(Optional)'}</label>
                        <input type="text" value={buyerNtn} onChange={e => setBuyerNtn(e.target.value)} placeholder={scenario.buyerReg === 'Registered' ? '7-digit NTN or 13-digit CNIC' : 'Optional for unregistered'} />
                    </div>
                    <div className="form-group">
                        <label>Buyer Business Name (Required)</label>
                        <input type="text" value={buyerName} onChange={e => setBuyerName(e.target.value)} />
                    </div>
                    <div className="form-group">
                        <label>Buyer Province (Required)</label>
                        <select value={buyerProvince} onChange={e => setBuyerProvince(e.target.value)}>
                            {PROVINCES.map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                    </div>
                    <div className="form-group">
                        <label>Buyer Address (Required)</label>
                        <input type="text" value={buyerAddress} onChange={e => setBuyerAddress(e.target.value)} />
                    </div>
                </div>
            </div>

            {/* ─── Line Items (ALL 16 FIELDS) ───── */}
            <div className="card">
                <div className="card-header">
                    <h2>📦 Invoice Items — All FBR Fields</h2>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn btn-ghost btn-sm" onClick={fetchRates} disabled={ratesLoading}>
                            {ratesLoading ? '⏳' : '🔄'} Reload Rates
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={addItem}>+ Add Item</button>
                    </div>
                </div>

                {items.map((item, i) => (
                    <div key={i} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 16, marginBottom: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <span style={{ fontSize: '0.75rem', color: 'var(--accent)', fontWeight: 700 }}>ITEM {i + 1}</span>
                            <button className="btn btn-danger btn-sm" onClick={() => removeItem(i)} disabled={items.length <= 1}>✕ Remove</button>
                        </div>

                        <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
                            {/* 1. HS Code (Required) — live API search */}
                            <div className="form-group">
                                <label>HS Code (Required) — 🔍 Live Search</label>
                                <HsCodeSearch
                                    value={item.hsCode}
                                    apiUrl={apiUrl}
                                    annexureId={scenario.needs3rdSchedule ? 3 : 1}
                                    onSelect={({ hsCode, uoM }) => {
                                        setItems(prev => {
                                            const updated = [...prev];
                                            updated[i] = recalcItem({ ...updated[i], hsCode, uoM });
                                            return updated;
                                        });
                                    }}
                                />
                            </div>

                            {/* 2. Product Description (Required) */}
                            <div className="form-group">
                                <label>Product Description (Required)</label>
                                <input type="text" value={item.productDescription} placeholder="Product detail"
                                    onChange={e => updateItem(i, 'productDescription', e.target.value)} />
                            </div>

                            {/* 3. Rate (Required) — from SaleTypeToRate API */}
                            <div className="form-group">
                                <label>Rate (Required) — {rates.length > 0 ? '🟢 Live API' : '🟡 Fallback'}</label>
                                <select value={item.rate} onChange={e => updateItem(i, 'rate', e.target.value)}>
                                    {rateOptions.map((r, ri) => <option key={ri} value={r.value}>{r.label}</option>)}
                                </select>
                            </div>

                            {/* 4. UoM (Required) — auto-filled from HS_UOM API */}
                            <div className="form-group">
                                <label>UoM (Required) — {item.uoM ? '🟢 Set' : '🔴 Enter HS Code'}</label>
                                <input type="text" value={item.uoM} placeholder="Auto-fills from HS Code"
                                    onChange={e => updateItem(i, 'uoM', e.target.value)} />
                            </div>

                            {/* 5. Quantity (Required) */}
                            <div className="form-group">
                                <label>Quantity (Required)</label>
                                <input type="number" min="1" value={item.quantity}
                                    onChange={e => updateItem(i, 'quantity', e.target.value)} />
                            </div>

                            {/* Unit Price — user input, used to calc valueSalesExcludingST */}
                            <div className="form-group">
                                <label>Unit Price</label>
                                <input type="number" min="0" value={item.unitPrice}
                                    onChange={e => updateItem(i, 'unitPrice', e.target.value)} />
                            </div>

                            {/* 11. Discount (Optional) */}
                            <div className="form-group">
                                <label>Discount (Optional)</label>
                                <input type="number" min="0" value={item.discount}
                                    onChange={e => updateItem(i, 'discount', e.target.value)} />
                            </div>

                            {/* 7. valueSalesExcludingST (Required) — calculated: qty × unitPrice - discount */}
                            <div className="form-group">
                                <label>Value Excl. ST (Calculated)</label>
                                <input type="number" value={item.valueSalesExcludingST} readOnly
                                    style={{ background: 'rgba(99,128,255,0.08)', fontWeight: 600 }} />
                            </div>

                            {/* 8. fixedNotifiedValueOrRetailPrice (Required) */}
                            <div className="form-group">
                                <label>Fixed/Notified Value or Retail Price</label>
                                <input type="number" min="0" value={item.fixedNotifiedValueOrRetailPrice}
                                    onChange={e => updateItem(i, 'fixedNotifiedValueOrRetailPrice', e.target.value)} />
                            </div>

                            {/* 9. salesTaxApplicable (Required) — calculated: value × rate% */}
                            <div className="form-group">
                                <label>Sales Tax Applicable (Calculated)</label>
                                <input type="number" value={item.salesTaxApplicable} readOnly
                                    style={{ background: 'rgba(251,191,36,0.08)', fontWeight: 600, color: 'var(--warning)' }} />
                            </div>

                            {/* 10. salesTaxWithheldAtSource (Required) */}
                            <div className="form-group">
                                <label>Sales Tax Withheld at Source</label>
                                <input type="number" min="0" value={item.salesTaxWithheldAtSource}
                                    onChange={e => updateItem(i, 'salesTaxWithheldAtSource', e.target.value)} />
                            </div>

                            {/* 11. extraTax (Optional) — must be "" or a number */}
                            <div className="form-group">
                                <label>Extra Tax (Optional)</label>
                                <input type="text" value={item.extraTax} placeholder='Leave blank for ""'
                                    onChange={e => updateItem(i, 'extraTax', e.target.value)} />
                            </div>

                            {/* 12. furtherTax (Optional) */}
                            <div className="form-group">
                                <label>Further Tax (Optional)</label>
                                <input type="number" min="0" value={item.furtherTax}
                                    onChange={e => updateItem(i, 'furtherTax', e.target.value)} />
                            </div>

                            {/* 13. sroScheduleNo (Optional) */}
                            <div className="form-group">
                                <label>SRO Schedule No (Optional)</label>
                                <input type="text" value={item.sroScheduleNo} placeholder="e.g. SRO123"
                                    onChange={e => updateItem(i, 'sroScheduleNo', e.target.value)} />
                            </div>

                            {/* 14. fedPayable (Optional) */}
                            <div className="form-group">
                                <label>FED Payable (Optional)</label>
                                <input type="number" min="0" value={item.fedPayable}
                                    onChange={e => updateItem(i, 'fedPayable', e.target.value)} />
                            </div>

                            {/* 15. saleType (Required) — auto-set from scenario */}
                            <div className="form-group">
                                <label>Sale Type (Required) — Auto</label>
                                <input type="text" value={item.saleType} readOnly
                                    style={{ opacity: 0.7, background: 'rgba(99,128,255,0.05)' }} />
                            </div>

                            {/* 16. sroItemSerialNo (Optional) */}
                            <div className="form-group">
                                <label>SRO Item Serial No (Optional)</label>
                                <input type="text" value={item.sroItemSerialNo}
                                    onChange={e => updateItem(i, 'sroItemSerialNo', e.target.value)} />
                            </div>

                            {/* 6. totalValues (Required) — calculated */}
                            <div className="form-group">
                                <label>Total Value incl. Tax (Calculated)</label>
                                <input type="number" value={item.totalValues} readOnly
                                    style={{ background: 'rgba(99,128,255,0.12)', fontWeight: 700, color: 'var(--accent)', fontSize: '1rem' }} />
                            </div>
                        </div>
                    </div>
                ))}

                {/* ─── Grand Totals ────────────────── */}
                <div className="totals-section">
                    <div className="totals-card">
                        <div className="totals-row">
                            <span className="label">Value (excl. ST)</span>
                            <span className="value">Rs. {totals.value.toLocaleString()}</span>
                        </div>
                        {totals.discount > 0 && <div className="totals-row"><span className="label">Discount</span><span className="value" style={{ color: 'var(--danger)' }}>−Rs. {totals.discount.toLocaleString()}</span></div>}
                        <div className="totals-row">
                            <span className="label">Sales Tax</span>
                            <span className="value" style={{ color: 'var(--warning)' }}>Rs. {totals.tax.toLocaleString()}</span>
                        </div>
                        {totals.furtherTax > 0 && <div className="totals-row"><span className="label">Further Tax</span><span className="value">Rs. {totals.furtherTax.toLocaleString()}</span></div>}
                        {totals.fed > 0 && <div className="totals-row"><span className="label">FED Payable</span><span className="value">Rs. {totals.fed.toLocaleString()}</span></div>}
                        {totals.stwh > 0 && <div className="totals-row"><span className="label">ST Withheld at Source</span><span className="value" style={{ color: 'var(--danger)' }}>−Rs. {totals.stwh.toLocaleString()}</span></div>}
                        <div className="totals-row total">
                            <span className="label">Invoice Total</span>
                            <span className="value">Rs. {totals.total.toLocaleString()}</span>
                        </div>
                    </div>
                </div>

                {/* ─── Rate Source Info ─────────────── */}
                <div style={{ marginTop: 12, fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', gap: 16 }}>
                    <span>{rates.length > 0 ? `🟢 ${rates.length} rates from live FBR API (SaleTypeToRate v2, transTypeId=18)` : '🟡 Using fallback rates — click Reload Rates'}</span>
                    <span>📐 UoM auto-fills when you enter a valid HS Code (via HS_UOM API)</span>
                </div>

                {/* ─── Actions ─────────────────────── */}
                <div className="action-bar">
                    <button className="btn btn-ghost" onClick={() => setReceiptData({
                        invoice: {
                            invoiceDate, scenarioId,
                            sellerNTNCNIC: SELLER.cnic, sellerBusinessName: SELLER.name,
                            sellerProvince: SELLER.province, sellerAddress: SELLER.address,
                            buyerNTNCNIC: buyerNtn, buyerBusinessName: buyerName,
                            buyerProvince, buyerAddress,
                            buyerRegistrationType: scenario.buyerReg,
                            fbrInvoiceNumber: 'PREVIEW',
                        },
                        items: [...items],
                    })}>
                        🧾 Preview Receipt
                    </button>
                    <button className="btn btn-ghost" onClick={handleValidate} disabled={loading}>
                        {loading ? <span className="spinner" /> : '🔍'} Validate with FBR
                    </button>
                    <button className="btn btn-primary" onClick={() => handleSubmit(false)} disabled={submitting}>
                        💾 Save Draft
                    </button>
                    <button className="btn btn-success" onClick={() => handleSubmit(true)} disabled={submitting}>
                        {submitting ? <span className="spinner" /> : '🚀'} Submit to FBR
                    </button>
                </div>
            </div>

            {/* Receipt Modal */}
            {receiptData && (
                <InvoiceReceipt
                    invoice={receiptData.invoice}
                    items={receiptData.items}
                    onClose={() => setReceiptData(null)}
                />
            )}
        </div>
    );
}
