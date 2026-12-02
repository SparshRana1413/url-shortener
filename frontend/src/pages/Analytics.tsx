import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import * as urlsApi from "../api/urls";
import type { BreakdownItem } from "../api/urls";

type AnalyticsRange = "1d" | "7d" | "30d" | "90d";
type BreakdownTab = "device" | "country" | "browser";

function toDeviceBreakdownRows(
  deviceBreakdown: {
    mobile: number;
    desktop: number;
    tablet: number;
    other: number;
  },
  totalClicks: number
): BreakdownItem[] {
  const toItem = (label: string, count: number): BreakdownItem => ({
    label,
    count,
    percentage:
      totalClicks > 0 ? Number(((count / totalClicks) * 100).toFixed(1)) : 0,
  });

  const primary = [
    toItem("Mobile", deviceBreakdown.mobile),
    toItem("Desktop", deviceBreakdown.desktop),
    toItem("Tablet", deviceBreakdown.tablet),
  ]
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  if (deviceBreakdown.other > 0) {
    primary.push(toItem("Other", deviceBreakdown.other));
  }

  return primary;
}

export default function Analytics() {
  const { shortcode = "" } = useParams<{ shortcode: string }>();
  const [range, setRange] = useState<AnalyticsRange>("7d");
  const [activeTab, setActiveTab] = useState<BreakdownTab>("country");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["analytics", shortcode, range],
    queryFn: () => urlsApi.getAnalytics(shortcode, range),
    enabled: Boolean(shortcode),
    staleTime: 5 * 60 * 1000,
    refetchOnMount: "always",
  });

  const analytics = data?.data;

  const deviceRows = useMemo(() => {
    if (!analytics) return [];
    return toDeviceBreakdownRows(
      analytics.deviceBreakdown,
      analytics.totalClicks
    );
  }, [analytics]);

  const topCountry = useMemo(() => {
    if (!analytics || analytics.countryBreakdown.length === 0) return null;
    return (
      analytics.countryBreakdown.find((item) => item.label !== "Other") ??
      analytics.countryBreakdown[0]
    );
  }, [analytics]);

  const topDevice = useMemo(() => {
    if (deviceRows.length === 0) return null;
    return (
      deviceRows.find((item) => item.label !== "Other") ?? deviceRows[0]
    );
  }, [deviceRows]);

  const tableRows: BreakdownItem[] = useMemo(() => {
    if (!analytics) return [];
    if (activeTab === "device") return deviceRows;
    if (activeTab === "country") return analytics.countryBreakdown;
    return analytics.browserBreakdown;
  }, [analytics, activeTab, deviceRows]);

  const tableColumnLabel =
    activeTab === "device"
      ? "Device Type"
      : activeTab === "country"
        ? "Country"
        : "Browser";

  const formattedExpiration = analytics?.expiresAt
    ? new Date(analytics.expiresAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Never";

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 text-left sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#522B5B] underline decoration-[#854F6C]/45 underline-offset-4 transition-colors hover:text-[#190019]"
          >
            &larr; Back to Dashboard
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold tracking-[-0.03em] text-[#190019] sm:text-4xl">
              /{shortcode}
            </h1>
            <span className="inline-flex rounded-full border border-[#854F6C]/25 bg-[#DFB6B2]/35 px-3 py-1 text-xs font-semibold tracking-[0.1em] text-[#522B5B] uppercase">
              Expanded Analytics
            </span>
          </div>
          {analytics?.originalUrl && (
            <p
              className="mt-1.5 max-w-2xl truncate text-sm text-[#522B5B]"
              title={analytics.originalUrl}
            >
              {analytics.originalUrl}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {(["1d", "7d", "30d", "90d"] as AnalyticsRange[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setRange(option)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                range === option
                  ? "bg-[#2B124C] text-[#FBE4D8] shadow-[0_4px_12px_rgba(43,18,76,0.2)]"
                  : "border border-[#522B5B]/20 bg-[#FBE4D8]/80 text-[#522B5B] hover:bg-[#DFB6B2]/45 hover:text-[#190019]"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {isLoading && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="h-24 animate-pulse rounded-2xl border border-[#522B5B]/15 bg-[#FBE4D8]/55"
              />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-3xl border border-[#522B5B]/15 bg-[#FBE4D8]/55" />
          <div className="h-64 animate-pulse rounded-3xl border border-[#522B5B]/15 bg-[#FBE4D8]/55" />
        </div>
      )}

      {isError && (
        <div
          className="rounded-2xl border border-red-300/70 bg-red-50/75 p-6 text-center text-sm text-red-800"
          role="alert"
        >
          Unable to load analytics for this link. Make sure you own it and try
          again.
        </div>
      )}

      {!isLoading && !isError && analytics && (
        <div className="space-y-8">
          {/* At-a-glance summary cards */}
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <div className="rounded-2xl border border-[#522B5B]/18 bg-[#FBE4D8]/70 p-4 shadow-[0_10px_24px_rgba(43,18,76,0.07)] backdrop-blur-md">
              <p className="text-xs font-medium text-[#522B5B]">Total clicks</p>
              <p className="mt-1 text-2xl font-bold text-[#190019]">
                {analytics.totalClicks}
              </p>
            </div>

            <div className="rounded-2xl border border-[#522B5B]/18 bg-[#FBE4D8]/70 p-4 shadow-[0_10px_24px_rgba(43,18,76,0.07)] backdrop-blur-md">
              <p className="text-xs font-medium text-[#522B5B]">Avg / day</p>
              <p className="mt-1 text-2xl font-bold text-[#190019]">
                {analytics.averageClicksPerDay}
              </p>
            </div>

            <div className="rounded-2xl border border-[#522B5B]/18 bg-[#FBE4D8]/70 p-4 shadow-[0_10px_24px_rgba(43,18,76,0.07)] backdrop-blur-md">
              <p className="text-xs font-medium text-[#522B5B]">Top country</p>
              <p className="mt-1 text-2xl font-bold text-[#190019]">
                {topCountry ? topCountry.label : "—"}
              </p>
              {topCountry && (
                <p className="mt-0.5 text-xs text-[#854F6C]">
                  {topCountry.percentage}% of traffic
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[#522B5B]/18 bg-[#FBE4D8]/70 p-4 shadow-[0_10px_24px_rgba(43,18,76,0.07)] backdrop-blur-md">
              <p className="text-xs font-medium text-[#522B5B]">Top device</p>
              <p className="mt-1 text-2xl font-bold text-[#190019]">
                {topDevice ? topDevice.label : "—"}
              </p>
              {topDevice && (
                <p className="mt-0.5 text-xs text-[#854F6C]">
                  {topDevice.percentage}% of traffic
                </p>
              )}
            </div>

            <div className="col-span-2 rounded-2xl border border-[#522B5B]/18 bg-[#FBE4D8]/70 p-4 shadow-[0_10px_24px_rgba(43,18,76,0.07)] backdrop-blur-md lg:col-span-1">
              <p className="text-xs font-medium text-[#522B5B]">Expires</p>
              <p className="mt-1 text-lg font-bold text-[#190019]">
                {formattedExpiration}
              </p>
            </div>
          </section>

          {/* Clicks over time chart */}
          <section className="rounded-3xl border border-[#522B5B]/18 bg-[#FBE4D8]/70 p-6 shadow-[0_16px_40px_rgba(43,18,76,0.09)] backdrop-blur-md">
            <h2 className="mb-4 text-lg font-semibold text-[#190019]">
              Clicks per day
            </h2>

            <div className="h-64 w-full rounded-2xl border border-[#522B5B]/15 bg-white/60 p-3">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.clicksByDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DFB6B2" />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: "#522B5B", fontSize: 12 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: "#522B5B", fontSize: 12 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FBE4D8",
                      borderColor: "#854F6C",
                      borderRadius: "12px",
                      color: "#190019",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="#2B124C"
                    strokeWidth={2.5}
                    dot={{ fill: "#2B124C", r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Detailed breakdown table */}
          <section className="rounded-3xl border border-[#522B5B]/18 bg-[#FBE4D8]/70 p-6 shadow-[0_16px_40px_rgba(43,18,76,0.09)] backdrop-blur-md">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[#190019]">
                Traffic Breakdown
              </h2>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "device", label: "Device Type" },
                    { id: "country", label: "Country" },
                    { id: "browser", label: "Browser" },
                  ] as { id: BreakdownTab; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                      activeTab === tab.id
                        ? "bg-[#2B124C] text-[#FBE4D8] shadow-[0_4px_12px_rgba(43,18,76,0.2)]"
                        : "border border-[#522B5B]/20 bg-[#FBE4D8]/80 text-[#522B5B] hover:bg-[#DFB6B2]/45 hover:text-[#190019]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {tableRows.length === 0 ? (
              <p className="rounded-2xl border border-[#522B5B]/12 bg-[#DFB6B2]/20 py-10 text-center text-sm text-[#522B5B]">
                No click data recorded in this time range yet.
              </p>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[#522B5B]/15 bg-white/55">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#522B5B]/15 bg-[#DFB6B2]/30 text-xs font-semibold tracking-wide text-[#522B5B] uppercase">
                      <th className="px-4 py-3">{tableColumnLabel}</th>
                      <th className="px-4 py-3 text-right">Clicks</th>
                      <th className="px-4 py-3 text-right">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#522B5B]/10">
                    {tableRows.map((row) => (
                      <tr
                        key={row.label}
                        className="transition-colors hover:bg-[#DFB6B2]/20"
                      >
                        <td className="px-4 py-3 font-medium text-[#190019]">
                          {row.label}
                        </td>
                        <td className="px-4 py-3 text-right text-[#522B5B]">
                          {row.count}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-3">
                            <div className="hidden h-2 w-24 overflow-hidden rounded-full bg-[#DFB6B2]/45 sm:block">
                              <div
                                className="h-full rounded-full bg-[#2B124C]"
                                style={{
                                  width: `${Math.min(100, row.percentage)}%`,
                                }}
                              />
                            </div>
                            <span className="min-w-12 font-semibold text-[#190019]">
                              {row.percentage}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
