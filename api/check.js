export default async function handler(req, res) {
    // Cho phép web gọi nội bộ
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    const { seri, phone, key, targetUrl } = req.query;

    if (!seri || !phone) {
        return res.status(400).json({ status: 'error', message: 'Thiếu seri hoặc phone' });
    }

    // URL API gốc (mặc định là tksim.online nếu không truyền targetUrl)
    const template = targetUrl || 'https://www.tksim.online/api/open/check?seri={seri}&phone={phone}&key={key}';
    const finalUrl = template
        .replace('{seri}', encodeURIComponent(seri))
        .replace('{phone}', encodeURIComponent(phone))
        .replace('{key}', encodeURIComponent(key || ''));

    try {
        const upstream = await fetch(finalUrl, { method: 'GET' });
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
            message: err.message || 'Không kết nối được tới API gốc'
        });
    }
}
