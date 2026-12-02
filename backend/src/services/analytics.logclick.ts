import { isIP } from 'node:net';
import type { Request } from 'express';
import { UAParser } from 'ua-parser-js';
import geoip from 'geoip-lite';
import pool from '../config/db.js';

const BOT_OR_CLI_UA_REGEX =
    /bot|crawl|spider|slurp|curl|wget|postman|insomnia|httpie|python-requests|axios|node-fetch|undici|go-http-client/i;

function getFirstString(header: string | string[] | undefined): string | undefined {
    const raw = Array.isArray(header) ? header[0] : header;
    return raw?.trim() || undefined;
}

function getHeaderValue(header: string | string[] | undefined): string | undefined {
    return getFirstString(header)?.split(',')[0]?.trim() || undefined;
}

function resolveDeviceType(
    userAgent: string,
    chMobile: string | undefined,
    uaResult: ReturnType<UAParser['getResult']>
): 'mobile' | 'tablet' | 'desktop' | 'other' {
    const parsedType = uaResult.device.type?.toLowerCase();

    if (parsedType === 'mobile' || parsedType === 'tablet') {
        return parsedType;
    }

    if (chMobile === '?1') {
        return 'mobile';
    }

    if (parsedType) {
        return 'other';
    }

    if (
        !userAgent ||
        BOT_OR_CLI_UA_REGEX.test(userAgent) ||
        (!uaResult.os.name && !uaResult.browser.name)
    ) {
        return 'other';
    }

    return 'desktop';
}

function normalizeIp(rawIp: string | undefined): string | null {
    if (!rawIp) {
        return null;
    }

    let ip = rawIp.trim();

    // Strip IPv4-mapped IPv6 prefix (e.g., "::ffff:127.0.0.1")
    if (ip.toLowerCase().startsWith('::ffff:')) {
        ip = ip.slice(7);
    }

    // Strip port if a proxy included one on an IPv4 address (e.g., "203.0.113.1:54321")
    if (ip.includes('.') && ip.includes(':')) {
        ip = ip.split(':')[0] ?? ip;
    }

    if (isIP(ip) === 0) {
        return null;
    }

    if (
        ip === '::1' ||
        ip === '127.0.0.1' ||
        ip.startsWith('10.') ||
        ip.startsWith('192.168.') ||
        ip.startsWith('169.254.') ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
    ) {
        return null;
    }

    return ip;
}

export default async function logclick(
    headers: Request['headers'],
    urlId: number,
    fallbackIp?: string
): Promise<void> {
    try {
        // 1. Get and normalize client IP address (proxy headers first, then Express req.ip/socket)
        const rawIp =
            getHeaderValue(headers['x-forwarded-for']) ??
            getHeaderValue(headers['x-real-ip']) ??
            fallbackIp;

        const clientIp = normalizeIp(rawIp);

        const geo = clientIp
            ? geoip.lookup(clientIp)
            : null;

        const formattedGeo = geo
            ? [geo.country, geo.region, geo.city]
                .filter(Boolean)
                .join(', ')
                .slice(0, 100)
            : '';

        const geoLocation: string | null = formattedGeo || null;

        // 3. Parse User-Agent and Client Hints
        const userAgentHeader = getFirstString(headers['user-agent']) || '';
        const chMobile = getFirstString(headers['sec-ch-ua-mobile']);

        const parser = new UAParser(userAgentHeader);
        const uaResult = parser.getResult();

        const deviceType = resolveDeviceType(
            userAgentHeader,
            chMobile,
            uaResult
        );

        const os: string | null =
            uaResult.os.name?.slice(0, 50) || null;

        const browser: string | null =
            uaResult.browser.name?.slice(0, 50) || null;

        // 4. Insert click into PostgreSQL
        const query = `
            INSERT INTO clicks (
                url_id,
                geo_location,
                device_type,
                os,
                browser
            )
            VALUES ($1, $2, $3, $4, $5);
        `;

        const values = [
            urlId,
            geoLocation,
            deviceType,
            os,
            browser,
        ];

        await pool.query(query, values);

    } catch (error) {
        // Analytics failure should never break the redirect
        console.error('Error logging click:', error);
    }
}