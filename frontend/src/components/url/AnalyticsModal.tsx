import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import * as urlsApi from "../../api/urls";

type AnalyticsRange = "1d" | "7d" | "30d" | "90d";

type AnalyticsModalProps = {
  shortCode: string;
  onClose: () => void;
};

export default function AnalyticsModal({
  shortCode,
  onClose,
}: AnalyticsModalProps) {
  const [range, setRange] = useState<AnalyticsRange>("7d");

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["analytics", shortCode, range],
    queryFn: () => urlsApi.getAnalytics(shortCode, range),
    staleTime: 5 * 60 * 1000,
    refetchOnMount: "always",
  });

  const analytics = data?.data;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#190019]/50 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="analytics-title"
    >
      <div
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-[#522B5B]/20 bg-[#FBE4D8] p-6 text-left shadow-[0_24px_64px_rgba(25,0,25,0.28)] sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold tracking-[0.12em] text-[#854F6C] uppercase">
              /{shortCode}
            </span>
            <h2
              id="analytics-title"
              className="text-2xl font-bold tracking-[-0.03em] text-[#190019]"
            >
              Analytics
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={`/analytics/${shortCode}`}
              onClick={onClose}
              className="rounded-xl bg-[#2B124C] px-3.5 py-2 text-xs font-semibold text-[#FBE4D8] transition-colors hover:bg-[#190019]"
            >
              Expanded view &rarr;
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex size-9 items-center justify-center rounded-xl border border-[#522B5B]/20 text-lg text-[#522B5B] transition-colors hover:bg-[#DFB6B2]/45 hover:text-[#190019] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B124C]"
              aria-label="Close analytics"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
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

        {isLoading && (
          <div className="space-y-4 py-6">
            <div className="h-16 w-40 animate-pulse rounded-2xl bg-[#DFB6B2]/45" />
            <div className="h-64 w-full animate-pulse rounded-2xl bg-[#DFB6B2]/45" />
          </div>
        )}

        {isError && (
          <p
            className="rounded-2xl border border-red-300/70 bg-red-50/75 py-8 text-center text-sm text-red-800"
            role="alert"
          >
            Unable to load analytics. Please try again.
          </p>
        )}

        {!isLoading && !isError && analytics && (
          <div className="space-y-8">
            <div className="inline-block rounded-2xl border border-[#522B5B]/15 bg-[#DFB6B2]/30 px-5 py-3.5">
              <p className="text-xs font-medium text-[#522B5B]">Total clicks</p>
              <p className="mt-0.5 text-3xl font-bold text-[#190019]">
                {analytics.totalClicks}
              </p>
            </div>

            <div>
              <h3 className="mb-4 text-base font-semibold text-[#190019]">
                Clicks per day
              </h3>

              <div className="h-64 w-full rounded-2xl border border-[#522B5B]/15 bg-white/60 p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.clicksByDay}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFB6B2" />
                    <XAxis dataKey="date" tick={{ fill: "#522B5B", fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fill: "#522B5B", fontSize: 12 }} />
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
            </div>

            <div>
              <h3 className="mb-4 text-base font-semibold text-[#190019]">
                Devices
              </h3>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Mobile", value: analytics.deviceBreakdown.mobile ?? 0 },
                  { label: "Desktop", value: analytics.deviceBreakdown.desktop ?? 0 },
                  { label: "Tablet", value: analytics.deviceBreakdown.tablet ?? 0 },
                  { label: "Other", value: analytics.deviceBreakdown.other ?? 0 },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-[#522B5B]/15 bg-[#DFB6B2]/30 p-4 text-center"
                  >
                    <p className="text-xs font-medium text-[#522B5B]">{item.label}</p>
                    <p className="mt-1 text-2xl font-bold text-[#190019]">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
