import { Split } from "./features/split/Page";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { useState, lazy, Suspense } from "react";
import { BrowserRouter, Link, Navigate, useLocation } from "react-router-dom";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { useForm } from "react-hook-form";
import {
  LoaderCircle,
  Wallet,
  Menu,
  Moon,
  Settings,
  Eye,
  LayoutDashboard,
  CalendarDays,
  ArrowLeftRight,
  Tags,
  ChartPie,
  Repeat,
  Users,
  Target,
  UserCircle,
} from "lucide-react";
import { Toaster } from "sonner";
import { api, cache, usePendingWrites } from "./services/api";
import { Button } from "./components/ui/button";
import "@fontsource-variable/inter";
import "./style.css";

const SettingsPage = lazy(() =>
  import("./features/settings/Page").then((x) => ({ default: x.SettingsPage })),
);
const Personal = lazy(() =>
  import("./features/personal/Page").then((x) => ({ default: x.Personal })),
);
const useShell = create<{ open: boolean }>(() => ({ open: false }));
const brand = (
  <strong>
    <Wallet /> paisa-paisa💵🗓️
  </strong>
);
function WriteStatus() {
  const pending = usePendingWrites();
  if (!pending) return null;
  // Native modal dialogs sit above the document and make it inert.
  return createPortal(
    <div className="write-status" role="status">
      <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />
      Working…
    </div>,
    document.querySelector("dialog[open]") ?? document.body,
  );
}
function Loading() {
  return (
    <div role="status" className="animate-pulse p-8 grid gap-4">
      <span className="sr-only">Opening workspace</span>
      <div className="h-10 w-48 rounded-xl bg-emerald-600/10" />
      <div className="grid grid-cols-2 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-32 rounded-xl bg-emerald-600/10" />
        ))}
      </div>
    </div>
  );
}
function Login() {
  const [show, toggle] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm();
  return (
    <main className="login">
      <form
        className="card"
        onSubmit={handleSubmit(async (v) => {
          const session = await api("/auth/login", "POST", v);
          cache.setQueryData(["session"], session);
          const pref = await api("/settings");
          if (pref.theme) {
            localStorage.theme = pref.theme;
            document.documentElement.className = pref.theme;
          }
        })}
      >
        {brand}
        <h1>Welcome back</h1>
        <label>
          Email
          <input
            required
            type="email"
            defaultValue="modiperin@nitc.ac.in"
            {...register("email")}
          />
        </label>
        <label>
          Password
          <input
            required
            type={show ? "text" : "password"}
            {...register("password")}
          />
        </label>
        <button type="button" onClick={() => toggle(!show)}>
          <Eye />
          {show ? "Hide" : "Show"} password
        </button>
        <Button disabled={isSubmitting}>Sign in</Button>
      </form>
    </main>
  );
}
const personal = [
  "Dashboard",
  "Transactions",
  "Calendar",
  "Accounts",
  "Categories",
  "Budgets",
  "Statistics",
  "Recurring",
];
const icons = [
  LayoutDashboard,
  ArrowLeftRight,
  CalendarDays,
  Wallet,
  Tags,
  Target,
  ChartPie,
  Repeat,
];
function Shell() {
  const { pathname } = useLocation(),
    { open } = useShell();
  const [, section, page, id, tab] = pathname.split("/");
  const session = useQuery({
    queryKey: ["session"],
    queryFn: () => {
      if (section === "personal")
        void import("./features/personal/Page").catch(() => {});
      return api("/auth/me");
    },
  });
  if (["personal", "split"].includes(section)) localStorage.module = section;
  const mod = localStorage.module === "split" ? "split" : "personal";
  if (session.isPending) return <Loading />;
  if (!session.data)
    return section === "login" ? <Login /> : <Navigate to="/login" replace />;
  if (!section || section === "login")
    return <Navigate to={"/" + mod + "/dashboard"} replace />;
  return (
    <div className={open ? "shell toggle" : "shell"}>
      <header>
        <button
          aria-label="Navigation"
          onClick={() => useShell.setState({ open: !open })}
        >
          <Menu />
        </button>
        {brand}
        <nav>
          {["personal", "split"].map((m, i) => (
            <Link
              key={m}
              className={mod === m ? "active" : ""}
              to={"/" + m + "/dashboard"}
            >
              {i ? "Split Bills" : "Money Manager"}
            </Link>
          ))}
        </nav>
        <button
          aria-label="Theme"
          onClick={() => {
            const theme = document.documentElement.classList.toggle("dark")
              ? "dark"
              : "light";
            localStorage.theme = theme;
            api("/settings", "PATCH", { theme });
          }}
        >
          <Moon />
        </button>
        <Link aria-label="Settings" to="/settings">
          <Settings />
        </Link>
        <details>
          <summary aria-label="Profile">
            <UserCircle />
          </summary>
          <div className="card">
            {session.data.email}
            <button
              onClick={async () => {
                await api("/auth/logout", "POST");
                cache.clear();
                location.assign("/login");
              }}
            >
              Log out
            </button>
          </div>
        </details>
      </header>
      <aside>
        {(mod === "personal" ? personal : ["Dashboard", "Groups"]).map(
          (s, i) => {
            const Icon = i && mod === "split" ? Users : icons[i];
            return (
              <Link
                onClick={() => {
                  if (innerWidth < 800) useShell.setState({ open: false });
                }}
                key={s}
                className={page === s.toLowerCase() ? "active" : ""}
                to={"/" + mod + "/" + s.toLowerCase()}
              >
                <Icon />
                {s}
              </Link>
            );
          },
        )}
      </aside>
      <main>
        <small>
          <Link to={"/" + mod + "/dashboard"}>
            {mod === "split" ? "Split Bills" : "Money Manager"}
          </Link>{" "}
          / {page || section} {tab && " / " + tab}
        </small>
        <section key={pathname}>
          <Suspense fallback={<Loading />}>
            {section === "personal" ? (
              <Personal page={page} id={id} />
            ) : section === "split" ? (
              <Split id={id} tab={tab} />
            ) : (
              <SettingsPage page={page} />
            )}
          </Suspense>
        </section>
      </main>
    </div>
  );
}
document.documentElement.className = localStorage.theme || "";
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={cache}>
    <BrowserRouter>
      <Shell />
      <WriteStatus />
      <Toaster richColors />
    </BrowserRouter>
  </QueryClientProvider>,
);
