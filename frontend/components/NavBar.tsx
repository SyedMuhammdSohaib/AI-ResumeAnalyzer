"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { isAdmin } from "@/lib/admin";
import { TOOLS } from "@/lib/tools";
import { displayName, useAuth } from "./AuthContext";

const SECTIONS = [
  {
    title: null,
    links: [
      { href: "/", label: "Home" },
      { href: "/history", label: "History" },
      { href: "/download", label: "Android App" },
    ],
  },
  { title: "Tools", links: TOOLS },
  {
    title: "More",
    links: [
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
      { href: "/feedback", label: "Rate the app" },
      { href: "/privacy", label: "Privacy" },
    ],
  },
];

export default function NavBar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Collapsible groups start closed, except the one holding the current page.
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  // Close the mobile drawer after navigating, and keep the current page's group open.
  useEffect(() => {
    setOpen(false);
    const current = SECTIONS.find((s) => s.title && s.links.some((l) => l.href === pathname));
    if (current?.title) setExpanded((prev) => ({ ...prev, [current.title as string]: true }));
  }, [pathname]);

  function toggle(title: string) {
    setExpanded((prev) => ({ ...prev, [title]: !prev[title] }));
  }

  return (
    <>
      <header className="topbar">
        <button
          type="button"
          className="menu-button"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="sidebar"
          onClick={() => setOpen(true)}
        >
          ☰
        </button>
        <Link href="/" className="brand">
          AI Resume Analyzer
        </Link>
      </header>

      {open && <div className="sidebar-backdrop" onClick={() => setOpen(false)} />}

      <nav id="sidebar" className={`sidebar${open ? " open" : ""}`}>
        <div className="sidebar-head">
          <Link href="/" className="brand">
            AI Resume Analyzer
          </Link>
          <button
            type="button"
            className="menu-button close-button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          >
            ✕
          </button>
        </div>
        {SECTIONS.map((section) => {
          const isOpen = !section.title || !!expanded[section.title];
          const listId = `nav-${(section.title ?? "main").toLowerCase()}`;
          return (
            <div className="sidebar-section" key={section.title ?? "main"}>
              {section.title && (
                <button
                  type="button"
                  className={`sidebar-toggle${isOpen ? " open" : ""}`}
                  aria-expanded={isOpen}
                  aria-controls={listId}
                  onClick={() => toggle(section.title as string)}
                >
                  {section.title}
                  <svg
                    className="chevron"
                    viewBox="0 0 16 16"
                    width="14"
                    height="14"
                    aria-hidden="true"
                  >
                    <path
                      d="M6 4l4 4-4 4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              )}
              {isOpen && (
                <div id={listId} className={section.title ? "sidebar-group" : "sidebar-list"}>
                  {section.links.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className={`nav-link${pathname === link.href ? " active" : ""}`}
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        <AccountBox />
      </nav>
    </>
  );
}

function AccountBox() {
  const { enabled, loading, user, accessToken, signOut } = useAuth();
  const pathname = usePathname();
  const [admin, setAdmin] = useState(false);
  const userId = user?.id ?? null;

  // Ask the backend once per login whether to show the Admin link.
  useEffect(() => {
    setAdmin(false);
    if (userId && accessToken) void isAdmin(accessToken).then(setAdmin);
    // Keyed on the user id: the token changes on every refresh, the user doesn't.
  }, [userId]);

  if (!enabled || loading) return null;

  if (!user) {
    return (
      <div className="account-box">
        <Link href="/signup" className="primary account-button">
          Sign up
        </Link>
        <Link href="/login" className="secondary account-button">
          Log in
        </Link>
      </div>
    );
  }

  const name = displayName(user);
  return (
    <div className="account-box">
      <div className="account-user">
        <span className="avatar" aria-hidden="true">
          {name.charAt(0).toUpperCase()}
        </span>
        <div className="account-text">
          <strong>{name}</strong>
          {user.email && user.email !== name && <span className="muted">{user.email}</span>}
        </div>
      </div>
      {admin && (
        <Link href="/admin" className={`nav-link${pathname === "/admin" ? " active" : ""}`}>
          Admin dashboard
        </Link>
      )}
      <button type="button" className="ghost account-logout" onClick={signOut}>
        Log out
      </button>
    </div>
  );
}
