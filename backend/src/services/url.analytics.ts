import pool from "../config/db.js";

type AnalyticsRange = "1d" | "7d" | "30d" | "90d";

export interface BreakdownItem {
    label: string;
    count: number;
    percentage: number;
}

function buildSortedBreakdown(
    rows: { label: string; count: number }[],
    totalClicks: number
): BreakdownItem[] {
    const merged = new Map<string, number>();

    for (const row of rows) {
        const label = row.label?.trim() || "Other";
        merged.set(label, (merged.get(label) ?? 0) + row.count);
    }

    const otherCount = merged.get("Other") ?? 0;
    merged.delete("Other");

    const toItem = (label: string, count: number): BreakdownItem => ({
        label,
        count,
        percentage:
            totalClicks > 0
                ? Number(((count / totalClicks) * 100).toFixed(1))
                : 0,
    });

    const items = Array.from(merged.entries())
        .map(([label, count]) => toItem(label, count))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

    if (otherCount > 0) {
        items.push(toItem("Other", otherCount));
    }

    return items;
}

export async function GetUrlAnalytics(
    shortCode: string,
    userId: number,
    range: AnalyticsRange = "7d"
) {
    // 1. Verify ownership and fetch URL metadata
    const urlResult = await pool.query<{
        id: number;
        short_code: string;
        long_url: string;
        expires_at: string | null;
        created_at: string;
    }>(
        `
        SELECT id, short_code, long_url, expires_at, created_at
        FROM urls
        WHERE short_code = $1 AND user_id = $2
        `,
        [shortCode, userId]
    );

    const urlRow = urlResult.rows[0];

    if (!urlRow) {
        const error = new Error("You do not own this URL");
        (error as { statusCode?: number }).statusCode = 403;
        throw error;
    }

    // 2. Calculate number of days
    const days = {
        "1d": 1,
        "7d": 7,
        "30d": 30,
        "90d": 90,
    }[range];

    // 3. Query clicks by day, device, country, and browser in parallel
    const [clicksByDayResult, deviceResult, countryResult, browserResult] =
        await Promise.all([
            pool.query<{ date: string; count: number }>(
                `
                SELECT
                    DATE(clicked_at) AS date,
                    COUNT(*)::int AS count
                FROM clicks
                WHERE url_id = $1
                  AND clicked_at >= CURRENT_DATE - ($2::int - 1)
                GROUP BY DATE(clicked_at)
                ORDER BY DATE(clicked_at)
                `,
                [urlRow.id, days]
            ),
            pool.query<{ device: string | null; count: number }>(
                `
                SELECT
                    LOWER(device_type) AS device,
                    COUNT(*)::int AS count
                FROM clicks
                WHERE url_id = $1
                  AND clicked_at >= CURRENT_DATE - ($2::int - 1)
                GROUP BY LOWER(device_type)
                `,
                [urlRow.id, days]
            ),
            pool.query<{ label: string; count: number }>(
                `
                SELECT
                    COALESCE(NULLIF(TRIM(SPLIT_PART(geo_location, ',', 1)), ''), 'Other') AS label,
                    COUNT(*)::int AS count
                FROM clicks
                WHERE url_id = $1
                  AND clicked_at >= CURRENT_DATE - ($2::int - 1)
                GROUP BY label
                `,
                [urlRow.id, days]
            ),
            pool.query<{ label: string; count: number }>(
                `
                SELECT
                    COALESCE(NULLIF(TRIM(browser), ''), 'Other') AS label,
                    COUNT(*)::int AS count
                FROM clicks
                WHERE url_id = $1
                  AND clicked_at >= CURRENT_DATE - ($2::int - 1)
                GROUP BY label
                `,
                [urlRow.id, days]
            ),
        ]);

    // 4. Create every date in the requested range
    const clicksMap = new Map<string, number>();

    for (const row of clicksByDayResult.rows) {
        const date = new Date(row.date).toISOString().split("T")[0]!;
        clicksMap.set(date, row.count);
    }

    const clicksByDay: { date: string; count: number }[] = [];

    for (let i = days - 1; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateString = date.toISOString().split("T")[0]!;

        clicksByDay.push({
            date: dateString,
            count: clicksMap.get(dateString) ?? 0,
        });
    }

    // 5. Build device breakdown
    const deviceBreakdown = {
        mobile: 0,
        desktop: 0,
        tablet: 0,
        other: 0,
    };

    for (const row of deviceResult.rows) {
        if (
            row.device === "mobile" ||
            row.device === "desktop" ||
            row.device === "tablet"
        ) {
            deviceBreakdown[row.device] = row.count;
        } else {
            deviceBreakdown.other += row.count;
        }
    }

    // 6. Total clicks & average per day for the range
    const totalClicks = clicksByDay.reduce(
        (total, day) => total + day.count,
        0
    );
    const averageClicksPerDay = Number((totalClicks / days).toFixed(1));

    // 7. Build sorted breakdowns with "Other" pinned at the bottom
    const countryBreakdown = buildSortedBreakdown(
        countryResult.rows,
        totalClicks
    );
    const browserBreakdown = buildSortedBreakdown(
        browserResult.rows,
        totalClicks
    );

    return {
        shortCode,
        originalUrl: urlRow.long_url,
        createdAt: urlRow.created_at,
        expiresAt: urlRow.expires_at,
        totalClicks,
        averageClicksPerDay,
        clicksByDay,
        deviceBreakdown,
        countryBreakdown,
        browserBreakdown,
    };
}
