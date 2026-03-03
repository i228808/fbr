import { useState, useRef, useEffect } from 'react';

const SAVED_HS_CODES = [
    { hsCode: '2501.0010', description: 'KG', label: 'Common Salt', annexure_id: 1 },
    { hsCode: '2501.0090', description: 'KG', label: 'Other Salt', annexure_id: 1 },
    { hsCode: '0101.2100', description: 'Numbers, pieces, units', label: 'Live horses (purebred)', annexure_id: 1 },
];

export default function HsCodeSearch({ value, onSelect, apiUrl, annexureId = 1 }) {
    const [query, setQuery] = useState(value || '');
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [open, setOpen] = useState(false);
    const [status, setStatus] = useState(null); // 'valid', 'invalid', null
    const debounceRef = useRef(null);
    const wrapperRef = useRef(null);

    // Close dropdown on outside click
    useEffect(() => {
        function handleClick(e) {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
        }
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    useEffect(() => {
        setQuery(value || '');
    }, [value]);

    const searchHsCode = (code) => {
        if (!code || code.length < 4) {
            setResults([]);
            setStatus(null);
            return;
        }

        setLoading(true);

        // Try multiple annexure IDs to find the code
        const annexures = [annexureId, 1, 2, 3];
        const unique = [...new Set(annexures)];

        Promise.all(
            unique.map(ann =>
                fetch(`${apiUrl}/fbr/hs-uom?hs_code=${encodeURIComponent(code)}&annexure_id=${ann}`)
                    .then(r => r.json())
                    .then(data => (Array.isArray(data) && data.length > 0) ? data.map(d => ({ ...d, annexure_id: ann, hsCode: code })) : [])
                    .catch(() => [])
            )
        ).then(allResults => {
            const flat = allResults.flat();
            setResults(flat);
            setStatus(flat.length > 0 ? 'valid' : 'invalid');
            setOpen(flat.length > 0);
            setLoading(false);
        });
    };

    const handleChange = (e) => {
        const val = e.target.value;
        setQuery(val);
        setStatus(null);

        if (!val) {
            setResults(SAVED_HS_CODES);
            setOpen(true);
            return;
        }

        // Filter saved codes first
        const filtered = SAVED_HS_CODES.filter(s =>
            s.hsCode.includes(val) || s.label.toLowerCase().includes(val.toLowerCase())
        );
        if (filtered.length > 0) {
            setResults(filtered);
            setOpen(true);
        }

        clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => searchHsCode(val), 600);
    };

    const handleSelect = (result) => {
        setQuery(result.hsCode);
        setOpen(false);
        setStatus('valid');
        onSelect({
            hsCode: result.hsCode,
            uoM: result.description,
            uomId: result.uoM_ID,
            annexureId: result.annexure_id,
        });
    };

    const borderColor = status === 'valid'
        ? 'rgba(52,211,153,0.6)'
        : status === 'invalid'
            ? 'rgba(248,113,113,0.4)'
            : 'var(--border)';

    return (
        <div ref={wrapperRef} style={{ position: 'relative' }}>
            <div style={{ position: 'relative' }}>
                <input
                    type="text"
                    value={query}
                    onChange={handleChange}
                    onFocus={() => { if (results.length > 0) setOpen(true); else { setResults(SAVED_HS_CODES); setOpen(true); } }}
                    placeholder="Type HS code e.g. 0101.2100"
                    style={{ borderColor, width: '100%', paddingRight: 30 }}
                />
                <span style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', fontSize: '0.75rem' }}>
                    {loading ? '⏳' : status === 'valid' ? '✅' : status === 'invalid' ? '❌' : '🔍'}
                </span>
            </div>

            {open && results.length > 0 && (
                <div style={{
                    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
                    background: 'var(--bg-card)', border: '1px solid var(--border-focus)',
                    borderRadius: '0 0 var(--radius-sm) var(--radius-sm)',
                    boxShadow: 'var(--shadow)', maxHeight: 180, overflowY: 'auto',
                }}>
                    {results.map((r, i) => (
                        <div
                            key={i}
                            onClick={() => handleSelect(r)}
                            style={{
                                padding: '8px 12px', cursor: 'pointer', fontSize: '0.82rem',
                                borderBottom: '1px solid var(--border)',
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            }}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(99,128,255,0.1)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                        >
                            <span>
                                <strong style={{ color: 'var(--accent)' }}>{r.hsCode}</strong>
                                {r.label && <span style={{ color: 'var(--text-primary)', marginLeft: 6, fontSize: '0.78rem' }}>{r.label}</span>}
                                <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>Annexure {r.annexure_id}</span>
                            </span>
                            <span style={{ color: 'var(--success)', fontSize: '0.75rem' }}>{r.description}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
