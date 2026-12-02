import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/");
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-xl px-3 py-2 text-sm font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B124C] ${
      isActive
        ? "bg-[#522B5B]/12 text-[#190019]"
        : "text-[#522B5B] hover:bg-[#DFB6B2]/40 hover:text-[#190019]"
    }`;

  return (
    <header className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
      <nav className="flex min-h-15 items-center justify-between rounded-2xl border border-[#522B5B]/18 bg-[#FBE4D8]/65 px-4 py-3 shadow-[0_10px_30px_rgba(25,0,25,0.07)] backdrop-blur-md sm:px-6">
        <Link
          aria-label="URL Shortener home"
          className="flex items-center gap-2 text-base font-bold tracking-[-0.03em] text-[#190019] transition-colors hover:text-[#854F6C] sm:text-lg"
          to="/"
        >
          <span className="inline-flex size-7 items-center justify-center rounded-lg bg-[#2B124C] text-xs font-bold text-[#FBE4D8]">
            /
          </span>
          URL Shortener
        </Link>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {user ? (
            <>
              <span className="hidden max-w-48 truncate rounded-full border border-[#522B5B]/15 bg-[#DFB6B2]/25 px-3 py-1 text-xs font-medium text-[#522B5B] md:inline-block">
                {user.email}
              </span>
              <NavLink className={navLinkClass} to="/dashboard">
                Dashboard
              </NavLink>
              <button
                className="rounded-xl px-3 py-2 text-sm font-medium text-[#522B5B] transition-all hover:bg-[#DFB6B2]/40 hover:text-[#190019] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B124C]"
                type="button"
                onClick={handleLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <NavLink className={navLinkClass} to="/login">
                Login
              </NavLink>
              <Link
                className="rounded-xl bg-[#2B124C] px-3.5 py-2 text-sm font-semibold text-[#FBE4D8] shadow-[0_5px_16px_rgba(43,18,76,0.2)] transition-all hover:-translate-y-px hover:bg-[#190019] hover:shadow-[0_8px_20px_rgba(43,18,76,0.26)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B124C]"
                to="/register"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
