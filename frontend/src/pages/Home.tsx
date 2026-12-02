import ShortenForm from "../components/url/ShortenForm";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-[calc(100svh-5.75rem)] w-full max-w-4xl flex-col items-center justify-center px-4 py-12 text-center sm:px-6">
      <span className="inline-flex rounded-full border border-[#854F6C]/25 bg-[#DFB6B2]/35 px-3.5 py-1 text-xs font-semibold tracking-[0.12em] text-[#522B5B] uppercase">
        Fast &amp; trackable links
      </span>
      <h1 className="mt-4 text-4xl font-bold tracking-[-0.04em] text-[#190019] sm:text-5xl">
        Shorten and manage your links
      </h1>
      <p className="mt-4 max-w-xl text-sm text-[#522B5B] sm:text-base">
        Create concise, custom links and track clicks, devices, and locations from one dashboard.
      </p>
      <ShortenForm />
    </main>
  );
}
