const crypto = require('node:crypto');

function sign(method, path, body, timestamp, nonce) {
    const bodyHash = crypto.createHash('sha256').update(body).digest('hex');
    return crypto.createHmac('sha256', process.env.INTEGRATION_SHARED_SECRET)
        .update(`${timestamp}\n${nonce}\n${method.toUpperCase()}\n${path}\n${bodyHash}`)
        .digest('hex');
}

async function websiteRequest(method, path, payload) {
    const body = payload === undefined ? Buffer.alloc(0) : Buffer.from(JSON.stringify(payload));
    for (let attempt = 0; attempt < 2; attempt++) {
        const timestamp = String(Date.now());
        const nonce = crypto.randomBytes(24).toString('base64url');
        try {
            const response = await fetch(new URL(path, process.env.WEBSITE_API_URL), {
                method,
                headers: {
                    'content-type': 'application/json',
                    'x-valhalla-timestamp': timestamp,
                    'x-valhalla-nonce': nonce,
                    'x-valhalla-signature': sign(method, path, body, timestamp, nonce)
                },
                body: method === 'POST' ? body : undefined,
                signal: AbortSignal.timeout(5000)
            });
            const data = await response.json().catch(() => ({}));
            if (response.ok) return data;
            if (attempt === 0 && (response.status === 429 || response.status >= 500)) {
                await new Promise((resolve) => setTimeout(resolve, 250));
                continue;
            }
            throw new Error(`Website request failed (${response.status}): ${data.error || 'request_failed'}`);
        } catch (error) {
            if (attempt === 0 && !(error?.message || '').startsWith('Website request failed (')) {
                await new Promise((resolve) => setTimeout(resolve, 250));
                continue;
            }
            throw error;
        }
    }
    throw new Error('Website request failed.');
}

module.exports = {
    getCatalog: (query = '') => websiteRequest('GET', `/api/integration/catalog?q=${encodeURIComponent(query)}`),
    getDashboardBackup: async () => {
        const path = '/api/integration/backup';
        const body = Buffer.alloc(0);
        for (let attempt = 0; attempt < 2; attempt++) {
            const timestamp = String(Date.now());
            const nonce = crypto.randomBytes(24).toString('base64url');
            try {
                const response = await fetch(new URL(path, process.env.WEBSITE_API_URL), {
                    method: 'GET',
                    headers: {
                        'x-valhalla-timestamp': timestamp,
                        'x-valhalla-nonce': nonce,
                        'x-valhalla-signature': sign('GET', path, body, timestamp, nonce)
                    },
                    signal: AbortSignal.timeout(120_000)
                });
                if (!response.ok) {
                    if (attempt === 0 && (response.status === 429 || response.status >= 500)) {
                        await new Promise((resolve) => setTimeout(resolve, 500));
                        continue;
                    }
                    throw new Error(`Dashboard backup request failed (${response.status}).`);
                }
                const backup = Buffer.from(await response.arrayBuffer());
                if (backup.length < 2 || backup[0] !== 0x1f || backup[1] !== 0x8b) throw new Error('Dashboard returned an invalid backup file.');
                return backup;
            } catch (error) {
                if (attempt === 0 && !String(error?.message || '').startsWith('Dashboard backup request failed (') && error?.message !== 'Dashboard returned an invalid backup file.') {
                    await new Promise((resolve) => setTimeout(resolve, 500));
                    continue;
                }
                throw error;
            }
        }
        throw new Error('Dashboard backup request failed.');
    },
    createOrder: (payload) => websiteRequest('POST', '/api/integration/orders', payload),
    logFinanceAction: (payload) => websiteRequest('POST', '/internal/v1/finance-log', payload),
    getOrderStatus: (orderNo, payload) => websiteRequest('POST', `/api/integration/orders/${encodeURIComponent(orderNo)}/status`, payload),
    confirmPaid: (orderNo, payload) => websiteRequest('POST', `/api/integration/orders/${encodeURIComponent(orderNo)}/paid`, payload),
    releaseKeys: (orderNo, payload) => websiteRequest('POST', `/api/integration/orders/${encodeURIComponent(orderNo)}/release-keys`, payload)
};
