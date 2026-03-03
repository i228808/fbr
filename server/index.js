import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import pg from 'pg';
import https from 'https';

const app = express();
app.use(cors());
app.use(express.json());

// ─── Database Pool ─────────────────────────────────────────────
const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
});

async function query(text, params) {
    const res = await pool.query(text, params);
    return res.rows;
}

async function initDb() {
    await pool.query(`
    CREATE TABLE IF NOT EXISTS invoices (
      id SERIAL PRIMARY KEY,
      invoice_ref VARCHAR(50),
      invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
      scenario_id VARCHAR(10) NOT NULL,
      seller_ntn VARCHAR(20) NOT NULL,
      seller_name VARCHAR(200),
      seller_province VARCHAR(50),
      seller_address VARCHAR(500),
      buyer_ntn VARCHAR(20),
      buyer_name VARCHAR(200),
      buyer_province VARCHAR(50),
      buyer_address VARCHAR(500),
      buyer_reg_type VARCHAR(20) NOT NULL,
      total_value DECIMAL(15,2) DEFAULT 0,
      total_tax DECIMAL(15,2) DEFAULT 0,
      invoice_total DECIMAL(15,2) DEFAULT 0,
      fbr_status VARCHAR(20) DEFAULT 'pending',
      fbr_invoice_number VARCHAR(100),
      fbr_response TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
    await pool.query(`
    ALTER TABLE invoices ADD COLUMN IF NOT EXISTS fbr_invoice_number VARCHAR(100)
  `);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS invoice_items (
      id SERIAL PRIMARY KEY,
      invoice_id INTEGER REFERENCES invoices(id) ON DELETE CASCADE,
      hs_code VARCHAR(20) NOT NULL,
      description VARCHAR(500),
      rate VARCHAR(20),
      uom VARCHAR(100),
      quantity DECIMAL(15,2) DEFAULT 1,
      value_excl_st DECIMAL(15,2) DEFAULT 0,
      fixed_value DECIMAL(15,2) DEFAULT 0,
      sales_tax DECIMAL(15,2) DEFAULT 0,
      extra_tax VARCHAR(20) DEFAULT '',
      further_tax DECIMAL(15,2) DEFAULT 0,
      fed_payable DECIMAL(15,2) DEFAULT 0,
      discount DECIMAL(15,2) DEFAULT 0,
      total DECIMAL(15,2) DEFAULT 0,
      sale_type VARCHAR(100),
      sro_schedule VARCHAR(100) DEFAULT '',
      sro_item_serial VARCHAR(50) DEFAULT ''
    )
  `);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS buyers (
      id SERIAL PRIMARY KEY,
      ntn_cnic VARCHAR(20) UNIQUE NOT NULL,
      name VARCHAR(200) NOT NULL,
      province VARCHAR(50),
      address VARCHAR(500),
      reg_type VARCHAR(20),
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
    console.log('✅ Database tables ready');
}

// ─── FBR API Proxy Helper ──────────────────────────────────────
function fbrRequest(method, path, body = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: process.env.FBR_IP,
            port: 443,
            path,
            method,
            headers: {
                'Host': process.env.FBR_HOST,
                'Authorization': `Bearer ${process.env.FBR_TOKEN}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            },
            rejectUnauthorized: false,
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => { data += chunk; });
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, data: data ? JSON.parse(data) : null });
                } catch {
                    resolve({ status: res.statusCode, data: data || null });
                }
            });
        });

        req.on('error', reject);
        req.setTimeout(10000, () => { req.destroy(); reject(new Error('FBR timeout')); });
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

// ─── FBR Reference API Routes ──────────────────────────────────

app.get('/api/fbr/rates', async (req, res) => {
    try {
        const { transTypeId = 18, date, province = 1 } = req.query;
        const d = date || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
        const result = await fbrRequest('GET', `/pdi/v2/SaleTypeToRate?date=${d}&transTypeId=${transTypeId}&originationSupplier=${province}`);
        res.json(result.data || []);
    } catch (err) {
        res.json([]);
    }
});

app.get('/api/fbr/hs-uom', async (req, res) => {
    try {
        const { hs_code, annexure_id = 1 } = req.query;
        if (!hs_code) return res.status(400).json({ error: 'hs_code required' });
        const result = await fbrRequest('GET', `/pdi/v2/HS_UOM?hs_code=${hs_code}&annexure_id=${annexure_id}`);
        res.json(result.data || []);
    } catch (err) {
        res.json([]);
    }
});

app.get('/api/fbr/sro-schedule', async (req, res) => {
    try {
        const { rate_id, date, province = 1 } = req.query;
        if (!rate_id) return res.status(400).json({ error: 'rate_id required' });
        const d = date || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
        const result = await fbrRequest('GET', `/pdi/v1/SroSchedule?rate_id=${rate_id}&date=${d}&origination_supplier_csv=${province}`);
        res.json(result.data || []);
    } catch (err) {
        res.json([]);
    }
});

app.get('/api/fbr/sro-items', async (req, res) => {
    try {
        const { sro_id, date } = req.query;
        if (!sro_id) return res.status(400).json({ error: 'sro_id required' });
        const d = date || new Date().toISOString().split('T')[0];
        const result = await fbrRequest('GET', `/pdi/v2/SROItem?date=${d}&sro_id=${sro_id}`);
        res.json(result.data || []);
    } catch (err) {
        res.json([]);
    }
});

app.post('/api/fbr/validate', async (req, res) => {
    try {
        const result = await fbrRequest('POST', '/di_data/v1/di/validateinvoicedata', req.body);
        res.json({ success: !result.data, response: result.data });
    } catch (err) {
        res.json({ success: false, response: err.message });
    }
});

app.post('/api/fbr/submit', async (req, res) => {
    try {
        const result = await fbrRequest('POST', '/di_data/v1/di/postinvoicedata', req.body);
        res.json({ success: !result.data, response: result.data });
    } catch (err) {
        res.json({ success: false, response: err.message });
    }
});

// ─── Invoice CRUD ──────────────────────────────────────────────

// ─── Buyer Endpoints ───────────────────────────────────────────
app.get('/api/buyers', async (req, res) => {
    try {
        const buyers = await query('SELECT * FROM buyers ORDER BY name ASC');
        res.json(buyers);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/buyers', async (req, res) => {
    try {
        const { ntn_cnic, name, province, address, reg_type } = req.body;
        if (!ntn_cnic || !name) return res.status(400).json({ error: 'NTN/CNIC and Name are required' });

        const result = await query(
            `INSERT INTO buyers (ntn_cnic, name, province, address, reg_type)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (ntn_cnic) DO UPDATE SET
         name = EXCLUDED.name,
         province = EXCLUDED.province,
         address = EXCLUDED.address,
         reg_type = EXCLUDED.reg_type
       RETURNING *`,
            [ntn_cnic, name, province, address, reg_type]
        );
        res.json(result[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/buyers/:id', async (req, res) => {
    try {
        await query('DELETE FROM buyers WHERE id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/invoices', async (req, res) => {
    try {
        const rows = await query('SELECT * FROM invoices ORDER BY created_at DESC');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/invoices/:id', async (req, res) => {
    try {
        const invoices = await query('SELECT * FROM invoices WHERE id = $1', [req.params.id]);
        if (!invoices.length) return res.status(404).json({ error: 'Not found' });
        const items = await query('SELECT * FROM invoice_items WHERE invoice_id = $1', [req.params.id]);
        res.json({ ...invoices[0], items });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/invoices', async (req, res) => {
    try {
        const { invoice, items, submitToFbr = false } = req.body;

        const result = await query(
            `INSERT INTO invoices (invoice_ref, invoice_date, scenario_id, seller_ntn, seller_name, seller_province, seller_address, buyer_ntn, buyer_name, buyer_province, buyer_address, buyer_reg_type, total_value, total_tax, invoice_total, fbr_status, fbr_invoice_number)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING *`,
            [invoice.invoiceRefNo || '', invoice.invoiceDate, invoice.scenarioId, invoice.sellerNTNCNIC, invoice.sellerBusinessName, invoice.sellerProvince, invoice.sellerAddress || '', invoice.buyerNTNCNIC || '', invoice.buyerBusinessName || '', invoice.buyerProvince || '', invoice.buyerAddress || '', invoice.buyerRegistrationType, invoice.totalValue || 0, invoice.totalTax || 0, invoice.invoiceTotal || 0, 'draft', invoice.fbrInvoiceNumber || null]
        );
        const created = result[0];

        for (const item of items) {
            await query(
                `INSERT INTO invoice_items (invoice_id, hs_code, description, rate, uom, quantity, value_excl_st, fixed_value, sales_tax, extra_tax, further_tax, fed_payable, discount, total, sale_type, sro_schedule, sro_item_serial)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
                [created.id, item.hsCode, item.productDescription || '', item.rate, item.uoM, item.quantity, item.valueSalesExcludingST, item.fixedNotifiedValueOrRetailPrice || 0, item.salesTaxApplicable, item.extraTax ?? '', item.furtherTax || 0, item.fedPayable || 0, item.discount || 0, item.totalValues, item.saleType, item.sroScheduleNo || '', item.sroItemSerialNo || '']
            );
        }

        if (submitToFbr) {
            const fbrPayload = {
                invoiceType: 'Sale Invoice',
                invoiceDate: invoice.invoiceDate,
                sellerNTNCNIC: invoice.sellerNTNCNIC,
                sellerBusinessName: invoice.sellerBusinessName,
                sellerProvince: invoice.sellerProvince,
                sellerAddress: invoice.sellerAddress || 'Lahore',
                buyerNTNCNIC: invoice.buyerNTNCNIC || '',
                buyerBusinessName: invoice.buyerBusinessName || '',
                buyerProvince: invoice.buyerProvince || '',
                buyerAddress: invoice.buyerAddress || '',
                buyerRegistrationType: invoice.buyerRegistrationType,
                invoiceRefNo: invoice.invoiceRefNo || '',
                scenarioId: invoice.scenarioId,
                items: items.map(i => ({
                    hsCode: i.hsCode,
                    productDescription: i.productDescription || 'product',
                    rate: i.rate,
                    uoM: i.uoM,
                    quantity: Number(i.quantity),
                    totalValues: Number(i.totalValues),
                    valueSalesExcludingST: Number(i.valueSalesExcludingST),
                    fixedNotifiedValueOrRetailPrice: Number(i.fixedNotifiedValueOrRetailPrice || 0),
                    salesTaxApplicable: Number(i.salesTaxApplicable),
                    salesTaxWithheldAtSource: 0,
                    extraTax: i.extraTax ?? '',
                    furtherTax: Number(i.furtherTax || 0),
                    sroScheduleNo: i.sroScheduleNo || '',
                    fedPayable: Number(i.fedPayable || 0),
                    discount: Number(i.discount || 0),
                    saleType: i.saleType,
                    sroItemSerialNo: i.sroItemSerialNo || '',
                })),
            };

            console.log(`Submitting invoice ${created.id} to FBR...`);
            try {
                const fbrResult = await fbrRequest('POST', '/di_data/v1/di/postinvoicedata', fbrPayload);
                console.log(`FBR Response for ${created.id}:`, JSON.stringify(fbrResult.data));
                const fbrStatus = !fbrResult.data ? 'submitted' : 'failed';
                const fbrNum = fbrResult.data?.invoiceNumber || null;
                await query('UPDATE invoices SET fbr_status = $1, fbr_response = $2, fbr_invoice_number = $3 WHERE id = $4', [fbrStatus, JSON.stringify(fbrResult.data), fbrNum, created.id]);
                created.fbr_status = fbrStatus;
                created.fbr_response = fbrResult.data;
                created.fbr_invoice_number = fbrNum;
            } catch (fbrErr) {
                console.error(`FBR submission failed for ${created.id}:`, fbrErr.message);
                await query('UPDATE invoices SET fbr_status = $1, fbr_response = $2 WHERE id = $3', ['failed', fbrErr.message, created.id]);
                created.fbr_status = 'failed';
            }
        }

        const savedItems = await query('SELECT * FROM invoice_items WHERE invoice_id = $1', [created.id]);
        res.json({ ...created, items: savedItems });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.patch('/api/invoices/:id/fbr-number', async (req, res) => {
    console.log(`PATCH /api/invoices/${req.params.id}/fbr-number called with:`, req.body);
    try {
        const { fbr_invoice_number } = req.body;
        if (!fbr_invoice_number) return res.status(400).json({ error: 'fbr_invoice_number is required' });

        await query('UPDATE invoices SET fbr_invoice_number = $1, fbr_status = $2 WHERE id = $3', [fbr_invoice_number, 'submitted', req.params.id]);
        console.log(`Successfully updated invoice ${req.params.id} with FBR # ${fbr_invoice_number}`);
        res.json({ success: true });
    } catch (err) {
        console.error(`Failed to update FBR # for ${req.params.id}:`, err.message);
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/invoices/:id', async (req, res) => {
    try {
        await query('DELETE FROM invoices WHERE id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ─── Start Server ──────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
initDb().then(() => {
    app.listen(PORT, () => console.log(`🚀 FBR POS API running on http://localhost:${PORT}`));
}).catch(err => {
    console.error('❌ DB init failed:', err.message);
    process.exit(1);
});
