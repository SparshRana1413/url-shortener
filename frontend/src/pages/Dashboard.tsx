import { useState } from "react";
import { Link } from "react-router-dom";
import UrlCard from "../components/url/UrlCard";
import { useAuth } from "../context/AuthContext";
import { useUrls } from "../hooks/useUrls";

export default function Dashboard() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const { data, isLoading, isError } = useUrls(page);

  const urls = data?.data.urls ?? [];
  const totalPages = data?.data.totalPages ?? 1;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 text-left sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex rounded-full border border-[#854F6C]/25 bg-[#DFB6B2]/35 px-3 py-1 text-xs font-semibold tracking-[0.12em] text-[#522B5B] uppercase">
            Your links
          </span>
          <h1 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-[#190019] sm:text-4xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#522B5B]">
            Welcome back, {user?.email}.
          </p>
        </div>

        <Link
          to="/"
          className="rounded-xl bg-[#2B124C] px-4 py-2.5 text-sm font-semibold text-[#FBE4D8] shadow-[0_5px_16px_rgba(43,18,76,0.2)] transition-all hover:-translate-y-px hover:bg-[#190019] hover:shadow-[0_8px_20px_rgba(43,18,76,0.26)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B124C]"
        >
          + Shorten new URL
        </Link>
      </div>

      <section className="mt-8">
        {isLoading && (
          <div className="space-y-4">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-32 animate-pulse rounded-2xl border border-[#522B5B]/15 bg-[#FBE4D8]/50"
              />
            ))}
          </div>
        )}

        {isError && (
          <p
            className="rounded-2xl border border-red-300/70 bg-red-50/75 p-4 text-sm text-red-800"
            role="alert"
          >
            Unable to load your URLs. Please try again.
          </p>
        )}

        {!isLoading && !isError && urls.length === 0 && (
          <div className="rounded-3xl border border-[#522B5B]/18 bg-[#FBE4D8]/65 p-10 text-center shadow-[0_14px_40px_rgba(43,18,76,0.08)] backdrop-blur-md">
            <h2 className="text-lg font-semibold text-[#190019]">
              No shortened links yet
            </h2>
            <p className="mt-1.5 text-sm text-[#522B5B]">
              Create your first short link to start tracking clicks and devices.
            </p>
            <Link
              to="/"
              className="mt-5 inline-block rounded-xl bg-[#2B124C] px-5 py-2.5 text-sm font-semibold text-[#FBE4D8] shadow-[0_5px_16px_rgba(43,18,76,0.2)] transition-all hover:-translate-y-px hover:bg-[#190019]"
            >
              Shorten a URL
            </Link>
          </div>
        )}

        {!isLoading && !isError && urls.length > 0 && (
          <>
            <div className="space-y-4">
              {urls.map((url) => (
                <UrlCard key={url.id} url={url} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-between rounded-2xl border border-[#522B5B]/15 bg-[#FBE4D8]/60 px-4 py-3 text-sm text-[#522B5B]">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="rounded-xl border border-[#522B5B]/20 px-3.5 py-1.5 font-medium text-[#2B124C] transition hover:bg-[#DFB6B2]/40 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Previous
                </button>
                <span className="font-medium">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="rounded-xl border border-[#522B5B]/20 px-3.5 py-1.5 font-medium text-[#2B124C] transition hover:bg-[#DFB6B2]/40 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
