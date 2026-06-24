"use client";

import Link from "next/link";

export function EmptyState({
  title,
  desc,
  actions = [],
}: {
  title: string;
  desc?: string;
  actions?: { label: string; href: string; primary?: boolean }[];
}) {
  return (
    <div className="empty-state">
      <svg viewBox="0 0 80 80" className="empty-illus" aria-hidden>
        <circle cx="40" cy="40" r="26" fill="none" stroke="#d8d0bf" strokeWidth="2" strokeDasharray="4 5" />
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
          return (
            <circle
              key={i}
              cx={40 + 26 * Math.cos(a)}
              cy={40 + 26 * Math.sin(a)}
              r={i % 3 === 0 ? 5 : 4}
              fill={i % 3 === 0 ? "#cdbf9a" : "#e3dccb"}
            />
          );
        })}
      </svg>
      <div className="empty-title">{title}</div>
      {desc && <div className="empty-desc">{desc}</div>}
      {actions.length > 0 && (
        <div className="empty-actions">
          {actions.map((a) => (
            <Link
              key={a.href}
              href={a.href}
              className={`btn ${a.primary ? "primary" : "ghost"} sm`}
            >
              {a.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
