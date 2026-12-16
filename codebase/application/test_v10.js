// Automated Enterprise Security & Scalability Validation Suite (Version 10)
const assert = require('assert');
const http = require('http');
const { app, encryptField, decryptField, sanitizePII } = require('./server');

function request(port, method, path, headers = {}, body = null) {
    return new Promise((resolve, reject) => {
        const req = http.request({ hostname: '127.0.0.1', port, method, path, headers }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
        });
        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

(async () => {
    const server = app.listen(0);
    const port = server.address().port;
    console.log(`Running V10 automated validation against http://127.0.0.1:${port} ...`);

    try {
        // 1. Encryption-at-Rest (AES-256-GCM) unit check
        const secret = 'Client-VIP-416-555-9999';
        const enc = encryptField(secret);
        assert.notStrictEqual(enc, secret, 'Encrypted text must differ from plaintext');
        assert.strictEqual(decryptField(enc), secret, 'Decrypted text must match original');
        console.log('[PASS] AES-256-GCM encryption & decryption round-trip');

        // 2. PII Redaction check
        const clean = sanitizePII('Call 416-555-0199 or email test@example.com');
        assert.ok(clean.includes('[REDACTED-PHONE]') && clean.includes('[REDACTED-EMAIL]'));
        console.log('[PASS] Regex PII redaction');

        // 3. Unauthenticated request must return 401
        const unauth = await request(port, 'GET', '/api/projects');
        assert.strictEqual(unauth.status, 401);
        console.log('[PASS] Unauthenticated access blocked (HTTP 401)');

        // 4. SSO Login as Technician (low-privilege) & RBAC enforcement (403 on DELETE)
        const techLogin = await request(port, 'POST', '/api/auth/sso-login', { 'Content-Type': 'application/json' }, {
            role: 'technician', tenantId: 'toronto-commercial'
        });
        const techToken = JSON.parse(techLogin.body).token;
        const delAttempt = await request(port, 'DELETE', '/api/projects/101', { Authorization: `Bearer ${techToken}` });
        assert.strictEqual(delAttempt.status, 403);
        console.log('[PASS] RBAC blocks Technician from DELETE (HTTP 403)');

        // 5. Tenant Isolation & TTL Cache HIT check
        const firstGet = await request(port, 'GET', '/api/projects', { Authorization: `Bearer ${techToken}` });
        assert.strictEqual(firstGet.headers['x-cache'], 'MISS');
        const rows = JSON.parse(firstGet.body).data;
        assert.ok(rows.every(r => r.tenantId === 'toronto-commercial'), 'Cross-tenant leak detected');

        const secondGet = await request(port, 'GET', '/api/projects', { Authorization: `Bearer ${techToken}` });
        assert.strictEqual(secondGet.headers['x-cache'], 'HIT');
        console.log('[PASS] Multi-tenant isolation & TTL Response Cache (MISS -> HIT)');

        // 6. Health & Prometheus Metrics Probes
        const health = await request(port, 'GET', '/health');
        assert.strictEqual(health.status, 200);
        const metrics = await request(port, 'GET', '/metrics');
        assert.ok(metrics.body.includes('dispatch_http_requests_total'));
        console.log('[PASS] Load-balancer /health probe & Prometheus /metrics endpoint');

        console.log('ALL V10 ENTERPRISE CHECKS PASSED.');
    } finally {
        server.close();
    }
})().catch(err => {
    console.error('TEST FAILED:', err);
    process.exit(1);
});
