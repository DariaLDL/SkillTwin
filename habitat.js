export function habitatView({
  icon,
  bear,
  name,
  level,
  xp,
  streak,
  course,
  completed,
  total,
  next,
  chest,
  giftReady,
  space,
  tasks,
  goal,
  minutes,
}) {
  const growth =
    level >= 10 ? "Наставник" : level >= 5 ? "Следопыт" : "Исследователь";
  return `<div class="habitat-home"><header class="habitat-title"><div><span>SKILLTWIN / BASE CAMP</span><h1>Твоя точка роста</h1></div><a href="/profile" class="habitat-level">${icon("star", 18)} LVL ${level}</a></header><section class="habitat-scene" data-space="${space}" data-growth="${level >= 10 ? 3 : level >= 5 ? 2 : 1}" aria-label="Интерактивное пространство Твина"><div class="habitat-hud"><a href="/progress">${icon("flame", 20)}<b>${streak}</b> дней вместе</a><a href="/settings"><b data-daily-minutes>${minutes} / ${goal}</b> мин сегодня</a></div><div class="habitat-architecture" aria-hidden="true"><i></i><i></i><i></i><div class="habitat-moon"></div><div class="habitat-floor"></div><div class="habitat-beacon"></div></div><div class="habitat-id"><span>${growth}</span><h2>${name}</h2><p id="pet-bubble">Я рядом. Откроем что-нибудь новое?</p></div>${bear("idle", "habitat-bear")}<a class="habitat-chest ${chest ? "ready" : ""}" href="${chest || next}" aria-label="${chest ? "Открыть заработанный сундук" : "Заработать сундук в обучении"}"><svg viewBox="0 0 100 90" fill="none" aria-hidden="true"><path d="M15 38 29 27h51l9 12v35L73 85H21L15 74Z" fill="#202c3b" stroke="#90a6c3"/><path d="M15 39h60v45H21l-6-10Z" fill="#151d29" stroke="#647994"/><path d="M15 38V28c0-15 60-15 60 0v11" fill="#40516a" stroke="#b4c5d9"/><path d="M31 19v65m29-64v64" stroke="#24a5ff" stroke-width="6"/><path d="m43 36 14 0v19H43Z" fill="#d5e5f6"/><path d="m47 45 3-4 3 4-3 5Z" fill="#168eff"/></svg><span>${chest ? "Награда ждёт" : "Сундук знаний"}</span>${icon("chevron", 15)}</a><div class="habitat-xp"><span>Уровень ${level}</span><b>${xp % 100} / 100 XP</b><div><i style="width:${xp % 100}%"></i></div></div><div class="habitat-emotions" aria-label="Общение с Твином"><button data-habitat-pose="wave" aria-label="Поздороваться">${icon("hand", 21)}</button><button data-habitat-pose="cheer" aria-label="Порадовать Твина">${icon("heart", 21)}</button><button data-habitat-pose="sleep" aria-label="Отдохнуть">${icon("moon", 21)}</button><a href="/companion" aria-label="Все действия Твина">${icon("sparkles", 21)}</a></div></section><div class="habitat-space-picker"><span>Твоё пространство</span>${[
    ["arctic", "Полярная база"],
    ["orbit", "Обсерватория"],
    ["studio", "Студия"],
  ]
    .map(
      ([id, title]) =>
        `<button data-space-choice="${id}" aria-pressed="${space === id}">${title}</button>`,
    )
    .join(
      "",
    )}</div><section class="habitat-flight st-continue"><div class="habitat-flight-index">${icon("play", 22)}</div><div class="st-continue-info"><span>ПРОДОЛЖИТЬ ЭКСПЕДИЦИЮ</span><h3>${course.title}</h3><div class="st-continue-progress"><small>${completed} / ${total}</small><div class="st-meter"><i style="width:${(completed / total) * 100}%"></i></div></div></div><a href="${next}" class="st-button">Продолжить ${icon("arrow", 18)}</a></section><div class="habitat-lower"><section class="habitat-missions">${tasks}</section><aside class="habitat-reward"><span>ЕЖЕДНЕВНЫЙ ЗАПАС</span><h2>Каждый шаг<br>имеет значение.</h2><p>Забери подарок и отправляйся за новыми знаниями. За перерывы нет штрафов.</p><button id="st-daily-gift" class="st-outline" ${giftReady ? "" : "disabled"}>${giftReady ? "+10 монет" : "Подарок получен"}</button><a href="/skills" class="lg-journey-link">Карта твоих навыков ${icon("arrow", 18)}</a></aside></div></div>`;
}
