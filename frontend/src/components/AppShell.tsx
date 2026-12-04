import { NavLink, Outlet } from "react-router";

import { useBusiness } from "../auth/session";

const NAV = [
  { to: "/", label: "Home", end: true },
  { to: "/clients", label: "Clients", end: false },
];

/** Logged-in layout: a slim header and a bottom tab bar within thumb reach. */
export default function AppShell() {
  const { data: business } = useBusiness();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-5 py-3">
        <p className="truncate text-sm font-semibold text-slate-900">{business?.name}</p>
      </header>
      <main className="mx-auto w-full max-w-md flex-1 px-5 pt-5 pb-24">
        <Outlet />
      </main>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto flex max-w-md">
          {NAV.map((item) => (
            <li key={item.to} className="flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `block py-3 text-center text-sm font-semibold ${
                    isActive ? "text-sky-700" : "text-slate-500"
                  }`
                }
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
