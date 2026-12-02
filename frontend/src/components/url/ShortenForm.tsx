import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import * as urlsApi from "../../api/urls";
import CopyButton from "./CopyButton";

function getErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string; error?: string }
      | undefined;

    return (
      data?.message ??
      data?.error ??
      "Unable to shorten this URL. Please try again."
    );
  }

  return "Unable to shorten this URL. Please try again.";
}

export default function ShortenForm() {
  const [url, setUrl] = useState("");
  const [customAlias, setCustomAlias] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [showOptions, setShowOptions] = useState(false);

  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: urlsApi.shorten,
    onSuccess: () => {
      setUrl("");
      setCustomAlias("");
      setExpiresAt("");
      queryClient.invalidateQueries({ queryKey: ["urls"] });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedAlias = customAlias.trim();

    mutation.mutate({
      url: url.trim(),
      ...(trimmedAlias && { customAlias: trimmedAlias }),
      ...(expiresAt && {
        expiresAt: new Date(expiresAt).toISOString(),
      }),
    });
  }

  const shortUrl = mutation.data?.data.shortUrl;

  // Prevent selecting a date/time in the past.
  const now = new Date();
  const localNow = new Date(
    now.getTime() - now.getTimezoneOffset() * 60000,
  )
    .toISOString()
    .slice(0, 16);

  return (
    <section className="mt-8 w-full max-w-2xl rounded-3xl border border-[#522B5B]/18 bg-[#FBE4D8]/70 p-6 text-left shadow-[0_20px_60px_rgba(43,18,76,0.13)] backdrop-blur-md sm:p-8">
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="sr-only" htmlFor="long-url">
            Long URL
          </label>

          <input
            className="min-w-0 flex-1 rounded-xl border border-[#522B5B]/20 bg-[#FBE4D8]/80 px-4 py-3 text-sm text-[#190019] shadow-sm outline-none transition placeholder:text-[#854F6C]/65 focus:border-[#2B124C] focus:ring-3 focus:ring-[#2B124C]/12"
            id="long-url"
            type="text"
            placeholder="https://example.com/your-long-url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            required
          />

          <button
            className="rounded-xl bg-[#2B124C] px-6 py-3 text-sm font-semibold text-[#FBE4D8] shadow-[0_7px_18px_rgba(43,18,76,0.23)] transition-all hover:-translate-y-px hover:bg-[#190019] hover:shadow-[0_10px_22px_rgba(43,18,76,0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B124C] disabled:cursor-not-allowed disabled:opacity-60"
            type="submit"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Shortening..." : "Shorten"}
          </button>
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowOptions((prev) => !prev)}
            className="text-xs font-semibold text-[#522B5B] underline decoration-[#854F6C]/45 underline-offset-4 transition-colors hover:text-[#190019]"
          >
            {showOptions ? "Hide advanced options" : "+ Custom alias & expiration"}
          </button>
        </div>

        {showOptions && (
          <div className="grid grid-cols-1 gap-3 border-t border-[#522B5B]/12 pt-4 sm:grid-cols-2">
            <div>
              <label
                className="mb-1.5 block text-xs font-medium text-[#522B5B]"
                htmlFor="custom-alias"
              >
                Custom alias <span className="text-[#854F6C]/70">(optional)</span>
              </label>
              <input
                className="w-full rounded-xl border border-[#522B5B]/20 bg-[#FBE4D8]/80 px-3.5 py-2.5 text-sm text-[#190019] shadow-sm outline-none transition placeholder:text-[#854F6C]/60 focus:border-[#2B124C] focus:ring-3 focus:ring-[#2B124C]/12"
                id="custom-alias"
                type="text"
                placeholder="my-link"
                value={customAlias}
                onChange={(event) => setCustomAlias(event.target.value)}
              />
            </div>

            <div>
              <label
                className="mb-1.5 block text-xs font-medium text-[#522B5B]"
                htmlFor="expiration-date"
              >
                Expiration date <span className="text-[#854F6C]/70">(optional)</span>
              </label>
              <input
                className="w-full rounded-xl border border-[#522B5B]/20 bg-[#FBE4D8]/80 px-3.5 py-2.5 text-sm text-[#190019] shadow-sm outline-none transition focus:border-[#2B124C] focus:ring-3 focus:ring-[#2B124C]/12"
                id="expiration-date"
                type="datetime-local"
                min={localNow}
                value={expiresAt}
                onChange={(event) => setExpiresAt(event.target.value)}
              />
            </div>
          </div>
        )}
      </form>

      {mutation.isError && (
        <p
          className="mt-4 rounded-xl border border-red-300/70 bg-red-50/75 px-3.5 py-2.5 text-sm text-red-800"
          role="alert"
        >
          {getErrorMessage(mutation.error)}
        </p>
      )}

      {shortUrl && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#522B5B]/18 bg-[#DFB6B2]/30 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#522B5B]">Your shortened link</p>
            <a
              className="mt-0.5 block break-all text-sm font-semibold text-[#2B124C] underline decoration-[#854F6C]/45 underline-offset-4 hover:text-[#190019]"
              href={shortUrl}
              target="_blank"
              rel="noreferrer"
            >
              {shortUrl}
            </a>
          </div>

          <CopyButton text={shortUrl} />
        </div>
      )}
    </section>
  );
}
