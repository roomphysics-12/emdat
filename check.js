// Vercel Serverless Function: /api/check
// Proxy gọi API kiểm tra SIM phía server để tránh lỗi CORS và giảm cache trung gian.

export default async function handler(req, res) {
    // Cho phép gọi từ web & tắt cache ở tầng edge/trình duyệt
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    const seri = String(req.query?.seri || '').trim();
    const phone = String(req.query?.phone || '').trim();
    const key = String(req.query?.key || '').trim();
    const rawTarget = String(req.query?.targetUrl || '').trim();

    if (!seri || !phone) {
        return res.status(400).json({ status: 'error', message: 'Thiếu seri hoặc phone' });
    }

    // Chỉ cho phép URL http/https hợp lệ (chống SSRF)
    const defaultTemplate = 'https://www.tksim.online/api/open/check?seri={seri}&phone={phone}&key={key}';
    let template = defaultTemplate;

    if (rawTarget) {
        try {
            const parsed = new URL(rawTarget.replace(/\{(seri|phone|key)\}/gi, 'placeholder'));
            if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
                template = rawTarget;
            }
        } catch {
            return res.status(400).json({ status: 'error', message: 'targetUrl không hợp lệ' });
        }
    }

    const hasPlaceholders = /\{(seri|phone|key)\}/i.test(template);
    let finalUrl = template
        .replace(/\{seri\}/gi, encodeURIComponent(seri))
        .replace(/\{phone\}/gi, encodeURIComponent(phone))
        .replace(/\{key\}/gi, encodeURIComponent(key));

    if (!hasPlaceholders) {
        const sep = finalUrl.includes('?') ? '&' : '?';
        const keyPart = key ? `&key=${encodeURIComponent(key)}` : '';
        finalUrl = `${finalUrl}${sep}seri=${encodeURIComponent(seri)}&phone=${encodeURIComponent(phone)}${keyPart}`;
    }

    const cacheSep = finalUrl.includes('?') ? '&' : '?';
    finalUrl = `${finalUrl}${cacheSep}_t=${Date.now()}`;

    try {
        const upstream = await fetch(finalUrl, {
            method: 'GET',
            cache: 'no-store',
            headers: {
                'Accept': 'application/json, text/plain, */*',
                'Cache-Control': 'no-cache'
            }
        });

        const text = await upstream.text();

        try {
            const json = JSON.parse(text);
            return res.status(upstream.status).json(json);
        } catch {
            return res.status(upstream.status).json({
                status: upstream.ok ? 'success' : 'error',
                raw: text
            });
        }
    } catch (err) {
        return res.status(502).json({
            status: 'error',
            message: err?.message || 'Không kết nối được tới API gốc'
        });
    }
}
