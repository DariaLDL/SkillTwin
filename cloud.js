import { SUPABASE_URL, SUPABASE_PUBLIC_KEY } from "./auth-config.js";
const KEYS = [
  "skilltwin:v2:local",
  "skilltwin:v1:progress",
  "skilltwin:v1:courses",
  "skilltwin:v1:companion",
  "skilltwin:v1:diagnostic",
  "skilltwin:v1:interests",
];
const CHAT = "skilltwin:v1:chat";
const get = Storage.prototype.getItem,
  set = Storage.prototype.setItem,
  remove = Storage.prototype.removeItem;
const storage = localStorage,
  read = (k) => {
    try {
      return JSON.parse(get.call(storage, k));
    } catch {
      return null;
    }
  },
  write = (k, v) => set.call(storage, k, JSON.stringify(v));
let client = null,
  user = null,
  record = null,
  busy = null,
  timer = null,
  conflict = null,
  recovery = false,
  message = "",
  enabled = false;
const cacheKey = () => `skilltwin:cloud:record:${user.id}`;
const emit = () => window.dispatchEvent(new Event("skilltwin-cloud-change"));
const status = (s) => {
  message = s;
  emit();
};
const validData = (d) =>
  Object.fromEntries(
    KEYS.filter((k) => typeof d?.[k] === "string").map((k) => [k, d[k]]),
  );
const persist = () => {
  if (user && record) write(cacheKey(), record);
};
const scoped = (k) => user && KEYS.includes(k);
Storage.prototype.getItem = function (k) {
  if (this === storage && user && String(k) === CHAT)
    return get.call(storage, CHAT + ":" + user.id);
  if (this === storage && scoped(String(k))) return record?.data?.[k] ?? null;
  return get.call(this, k);
};
function commitData(data) {
  const previous = record;
  record = { ...record, data, dirty: true };
  try {
    persist();
  } catch (error) {
    record = previous;
    throw error;
  }
  schedule();
}
Storage.prototype.setItem = function (k, v) {
  if (this === storage && user && String(k) === CHAT)
    return set.call(storage, CHAT + ":" + user.id, v);
  if (this === storage && scoped(String(k))) {
    commitData({ ...record.data, [k]: String(v) });
    return;
  }
  return set.call(this, k, v);
};
Storage.prototype.removeItem = function (k) {
  if (this === storage && user && String(k) === CHAT)
    return remove.call(storage, CHAT + ":" + user.id);
  if (this === storage && scoped(String(k))) {
    const data = { ...record.data };
    delete data[k];
    commitData(data);
    return;
  }
  return remove.call(this, k);
};
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(() => flush(), 350);
  status("Изменения на устройстве…");
}
async function fetchRemote() {
  const { data, error } = await client
    .from("skilltwin_progress")
    .select("payload,revision")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}
async function load() {
  const cached = read(cacheKey());
  record = {
    data: validData(cached?.data),
    revision: cached?.revision ?? 0,
    dirty: !!cached?.dirty,
  };
  try {
    const remote = await fetchRemote();
    if (record.dirty) {
      if ((remote?.revision ?? 0) !== record.revision) {
        conflict = remote || { payload: {}, revision: 0 };
        status(
          "Найдены изменения на другом устройстве. Выбери версию в аккаунте.",
        );
      } else await flush();
    } else {
      record = {
        data: validData(remote?.payload),
        revision: remote?.revision ?? 0,
        dirty: false,
      };
      persist();
      status("Облачный прогресс загружен");
    }
  } catch (e) {
    status("Облако недоступно. Изменения сохраняются на этом устройстве.");
  }
}
async function flush() {
  if (!user || !record?.dirty || conflict || !client)
    return !conflict && !record?.dirty;
  if (busy) return busy;
  clearTimeout(timer);
  const owner = user.id,
    revision = record.revision,
    payload = { ...record.data };
  busy = (async () => {
    try {
      const { data, error } = await client.rpc("save_skilltwin_progress", {
        p_payload: payload,
        p_expected_revision: revision,
      });
      if (error) throw error;
      if (user?.id !== owner) return false;
      if (data === null || data === undefined) {
        conflict = (await fetchRemote()) || { payload: {}, revision: 0 };
        status("Конфликт версий. Открой аккаунт и выбери, какую сохранить.");
        return false;
      }
      record.revision = Number(data);
      record.dirty = JSON.stringify(record.data) !== JSON.stringify(payload);
      persist();
      status(
        record.dirty ? "Есть новые изменения…" : "Прогресс синхронизирован",
      );
      return true;
    } catch (e) {
      status("Не удалось синхронизировать. Локальная копия сохранена.");
      return false;
    } finally {
      busy = null;
      if (
        record?.dirty &&
        !conflict &&
        user?.id === owner &&
        record.revision !== revision
      )
        schedule();
    }
  })();
  return busy;
}
// Guest routes do not require the auth SDK. Only load it for account actions
// or when a persisted session / auth callback needs to be restored.
export function needsCloud() {
  try {
    const ref = new URL(SUPABASE_URL).hostname.split(".")[0];
    return (
      localStorage.getItem("sb-" + ref + "-auth-token") !== null ||
      /access_token|refresh_token|type=recovery|error=/.test(location.hash) ||
      new URLSearchParams(location.search).has("code")
    );
  } catch {
    return false;
  }
}
function bounded(p, ms = 5000) {
  let t;
  return Promise.race([
    p,
    new Promise((_, reject) => {
      t = setTimeout(() => reject(new Error("Cloud timeout")), ms);
    }),
  ]).finally(() => clearTimeout(t));
}
export async function initCloud() {
  if (!SUPABASE_URL || !SUPABASE_PUBLIC_KEY) {
    status("Облачный аккаунт пока не настроен");
    return;
  }
  try {
    if (
      !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(SUPABASE_URL) ||
      (!SUPABASE_PUBLIC_KEY.startsWith("sb_publishable_") &&
        (() => {
          try {
            return (
              JSON.parse(
                atob(
                  SUPABASE_PUBLIC_KEY.split(".")[1]
                    .replace(/-/g, "+")
                    .replace(/_/g, "/"),
                ),
              ).role !== "anon"
            );
          } catch {
            return true;
          }
        })())
    )
      throw Error("Invalid config");
    const { createClient } = await bounded(import("./supabase-client.js"));
    client = createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      global: {
        fetch: (input, init = {}) => {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 8000);
          const abort = () => controller.abort();
          if (init.signal) {
            if (init.signal.aborted) abort();
            else init.signal.addEventListener("abort", abort, { once: true });
          }
          return fetch(input, { ...init, signal: controller.signal }).finally(
            () => {
              clearTimeout(timeout);
              init.signal?.removeEventListener("abort", abort);
            },
          );
        },
      },
    });
    enabled = true;
    client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        recovery = true;
        emit();
      }
      if (event === "SIGNED_OUT" && user) {
        location.replace("/account");
      }
      if (event === "SIGNED_IN" && user && session?.user.id !== user.id)
        location.reload();
    });
    const { data, error } = await bounded(client.auth.getSession(), 9000);
    if (error) throw error;
    const sessionUser = data.session?.user ?? null;
    if (sessionUser) {
      record = { data: {}, revision: 0, dirty: false };
      user = sessionUser;
      await load();
    } else status("Гостевой режим");
    window.addEventListener("online", () => flush());
    window.addEventListener("pagehide", () => {
      if (record?.dirty) persist();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });
  } catch (e) {
    enabled = false;
    status("Не удалось подключить облако. Попробуй обновить страницу.");
  }
}
export const cloudState = () => ({
  enabled,
  user,
  recovery,
  message,
  conflict: !!conflict,
  dirty: !!record?.dirty,
  empty: record?.revision === 0 && Object.keys(record.data).length === 0,
  guest: KEYS.some((k) => get.call(storage, k) !== null),
});
export async function accountAction(action, email, password) {
  if (!client) throw Error("Облако не настроено");
  const redirect = location.origin + "/account";
  let result;
  if (action === "signup")
    result = await client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: redirect },
    });
  else if (action === "login")
    result = await client.auth.signInWithPassword({ email, password });
  else if (action === "reset")
    result = await client.auth.resetPasswordForEmail(email, {
      redirectTo: redirect,
    });
  else if (action === "password")
    result = await client.auth.updateUser({ password });
  else if (action === "logout") {
    if (record?.dirty) {
      await flush();
      if (record.dirty && !conflict) await flush();
      if (record.dirty)
        throw Error("Сначала синхронизируй прогресс или реши конфликт версий.");
    }
    result = await client.auth.signOut();
  }
  if (result?.error) throw result.error;
  if (action === "signup" && !result.data.session)
    return "Если адрес доступен, придёт письмо с подтверждением.";
  if (action === "reset")
    return "Если аккаунт существует, на почту придёт ссылка для восстановления.";
  if (action === "password") recovery = false;
  location.replace(
    action === "logout" || action === "login" || action === "signup"
      ? "/account"
      : "/learn",
  );
  return "";
}
export async function importGuest() {
  if (
    !user ||
    !record ||
    record.revision !== 0 ||
    Object.keys(record.data).length
  )
    throw Error("Аккаунт уже содержит данные");
  commitData(
    Object.fromEntries(
      KEYS.map((k) => [k, get.call(storage, k)]).filter(([, v]) => v !== null),
    ),
  );
  await flush();
  emit();
}
export async function resolveConflict(useLocal) {
  if (!conflict) return;
  const remote = conflict,
    previous = record;
  record = useLocal
    ? { ...record, revision: remote.revision, dirty: true }
    : {
        data: validData(remote.payload),
        revision: remote.revision,
        dirty: false,
      };
  try {
    persist();
  } catch (error) {
    record = previous;
    throw error;
  }
  conflict = null;
  if (useLocal) await flush();
  else status("Загружена облачная версия");
  emit();
}
export { flush };
