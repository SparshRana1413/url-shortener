import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import * as urlsApi from "../../api/urls";
import type { Url } from "../../api/urls";
import CopyButton from "./CopyButton";
import AnalyticsModal from "./AnalyticsModal";

type UrlCardProps = {
  url: Url;
};

export default function UrlCard({ url }: UrlCardProps) {
  const queryClient = useQueryClient();
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const deleteMutation = useMutation({
    mutationFn: () => urlsApi.deleteUrl(url.shortCode),
    onSuccess: () => {
      setConfirmingDelete(false);
      queryClient.invalidateQueries({
        queryKey: ["urls"],
      });
    },
  });

  const formattedDate = new Date(url.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <>
      <article className="rounded-2xl border border-[#522B5B]/18 bg-[#FBE4D8]/70 p-5 text-left shadow-[0_10px_30px_rgba(43,18,76,0.08)] backdrop-blur-md transition-shadow hover:shadow-[0_14px_36px_rgba(43,18,76,0.13)]">
        <div className="flex flex-col gap-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                <a
                  className="break-all text-base font-semibold text-[#2B124C] underline decoration-[#854F6C]/45 underline-offset-4 transition-colors hover:text-[#854F6C]"
                  href={url.shortUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {url.shortUrl}
                </a>

                <CopyButton text={url.shortUrl} />
              </div>

              <span className="inline-flex items-center rounded-full border border-[#522B5B]/15 bg-[#DFB6B2]/35 px-2.5 py-0.5 text-xs font-semibold text-[#522B5B]">
                {url.clickCount} {url.clickCount === 1 ? "click" : "clicks"}
              </span>
            </div>

            <p
              className="mt-2 truncate text-sm text-[#522B5B]/85"
              title={url.originalUrl}
            >
              {url.originalUrl}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#522B5B]/12 pt-3 text-xs text-[#522B5B]">
            <span>Created {formattedDate}</span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="rounded-xl border border-[#522B5B]/25 bg-[#FBE4D8]/80 px-3 py-2 text-xs font-semibold text-[#2B124C] transition-all hover:bg-[#DFB6B2]/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B124C]"
                onClick={() => setShowAnalytics(true)}
              >
                Quick Analytics
              </button>

              <Link
                to={`/analytics/${url.shortCode}`}
                className="rounded-xl bg-[#2B124C] px-3 py-2 text-xs font-semibold text-[#FBE4D8] transition-all hover:bg-[#190019] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B124C]"
              >
                Expanded Analytics
              </Link>

              {confirmingDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    className="rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                    onClick={() => deleteMutation.mutate()}
                    disabled={deleteMutation.isPending}
                  >
                    {deleteMutation.isPending ? "Deleting..." : "Confirm"}
                  </button>
                  <button
                    type="button"
                    className="rounded-xl border border-[#522B5B]/20 px-2.5 py-2 text-xs font-medium text-[#522B5B] transition-colors hover:bg-[#DFB6B2]/35"
                    onClick={() => setConfirmingDelete(false)}
                    disabled={deleteMutation.isPending}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="rounded-xl border border-red-400/50 bg-red-50/50 px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100/70"
                  onClick={() => setConfirmingDelete(true)}
                >
                  Delete
                </button>
              )}
            </div>
          </div>

          {deleteMutation.isError && (
            <p
              className="rounded-xl border border-red-300/70 bg-red-50/75 px-3 py-2 text-xs text-red-800"
              role="alert"
            >
              Unable to delete this URL. Please try again.
            </p>
          )}
        </div>
      </article>

      {showAnalytics && (
        <AnalyticsModal
          shortCode={url.shortCode}
          onClose={() => setShowAnalytics(false)}
        />
      )}
    </>
  );
}
