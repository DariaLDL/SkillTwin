export const avatars = [
  { id: "initials", name: "Мой инициал" },
  { id: "polar", name: "Полярный медведь" },
  { id: "orbit", name: "Орбита открытий" },
  { id: "leaf", name: "Зелёный рост" },
  { id: "mountain", name: "Новые вершины" },
];
const escape = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function avatarMarkup(id, name = "") {
  const initial = escape(
    Array.from(String(name ?? "").trim())[0]?.toLocaleUpperCase("ru") || "S",
  );
  const art = {
    initials: `<rect width="64" height="64" rx="22" fill="#ece5fa"/><text x="32" y="42" text-anchor="middle" font-size="30" font-weight="750" font-family="Manrope,system-ui" fill="#7960ba">${initial}</text>`,
    polar:
      '<rect width="64" height="64" rx="22" fill="#dcd4f1"/><g fill="#fffaf5"><circle cx="20" cy="19" r="9"/><circle cx="44" cy="19" r="9"/><ellipse cx="32" cy="35" rx="23" ry="22"/></g><g fill="#e8c4d0"><circle cx="20" cy="19" r="4"/><circle cx="44" cy="19" r="4"/></g><g fill="#45334f"><ellipse cx="24" cy="32" rx="3" ry="4"/><ellipse cx="40" cy="32" rx="3" ry="4"/><ellipse cx="32" cy="40" rx="5" ry="3.5"/></g><path d="M26 46q6 5 12 0" fill="none" stroke="#45334f" stroke-width="2" stroke-linecap="round"/>',
    orbit:
      '<rect width="64" height="64" rx="22" fill="#e6e7fb"/><circle cx="32" cy="32" r="13" fill="#a897e3"/><ellipse cx="32" cy="32" rx="26" ry="9" transform="rotate(-30 32 32)" fill="none" stroke="#fcfbff" stroke-width="4"/><circle cx="50" cy="13" r="3" fill="#c8baec"/>',
    leaf: '<rect width="64" height="64" rx="22" fill="#e2f0e9"/><path d="M46 15C21 15 13 24 17 38c4 14 32 19 29-23Z" fill="#8db9a3"/><path d="m21 49 16-24" stroke="#f7fff9" stroke-width="3" stroke-linecap="round"/>',
    mountain:
      '<rect width="64" height="64" rx="22" fill="#f7ead8"/><circle cx="46" cy="19" r="7" fill="#e8bd7e"/><path d="m5 51 21-31 19 31Z" fill="#b7a7ce"/><path d="m24 51 17-23 19 23Z" fill="#8e7bad"/><path d="m18 32 8-12 8 13-8-4z" fill="#fffaf5"/>',
  };
  return `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${art[id] || art.initials}</svg>`;
}
