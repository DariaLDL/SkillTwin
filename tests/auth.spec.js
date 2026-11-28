import { test, expect } from "@playwright/test";
// An explicit browser-only Supabase contract double. It never creates live users,
// sends email, changes RLS, or writes to the production database.
const fakeSDK = `
let session=null,listener=()=>{};
const token='sb-ouiafhlpmuabwqpxyxvb-auth-token';
export function createClient(){return {
 auth:{onAuthStateChange(cb){listener=cb;return {data:{subscription:{unsubscribe(){}}}}},
 async getSession(){session=JSON.parse(localStorage.getItem(token)||'null');return {data:{session},error:null}},
 async signInWithPassword({email,password}){if(password==='wrongpass')return {error:Error('Invalid login credentials')};session={user:{id:email.startsWith('two')?'test-two':'test-one',email}};localStorage.setItem(token,JSON.stringify(session));return {data:{session},error:null}},
 async signUp(){return {data:{session:null},error:null}},async resetPasswordForEmail(){return {data:{},error:null}},async updateUser(){return {data:{},error:null}},
 async signOut(){session=null;localStorage.removeItem(token);listener('SIGNED_OUT',null);return {error:null}}},
 from(){return {select(){return this},eq(){return this},async maybeSingle(){return {data:JSON.parse(localStorage.getItem('test:remote:'+session.user.id)||'null'),error:null}}}},
 async rpc(name,{p_payload,p_expected_revision}){const key='test:remote:'+session.user.id,old=JSON.parse(localStorage.getItem(key)||'null');if((old?.revision||0)!==p_expected_revision)return {data:null,error:null};const next={payload:p_payload,revision:p_expected_revision+1};localStorage.setItem(key,JSON.stringify(next));return {data:next.revision,error:null}}
}}`;
const mock = (page) =>
  page.route(
    "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm",
    (r) => r.fulfill({ contentType: "text/javascript", body: fakeSDK }),
  );
async function login(
  page,
  email = "one@example.test",
  password = "correctpass",
) {
  await page.goto("/account");
  await expect(page.locator("#account-form")).toBeVisible();
  await page.locator("[name=email]").fill(email);
  await page.locator("[name=password]").fill(password);
  await page.locator("#account-form button").click();
}

test("auth contract: validation, login, guest import, sync, logout and account isolation", async ({
  page,
}) => {
  await mock(page);
  await page.goto("/profile");
  await page.locator("[name=name]").fill("Гостевой ученик");
  await page.locator("#st-profile-form button").click();
  await login(page, "one@example.test", "wrongpass");
  await expect(page.locator("#auth-message")).toContainText(
    "Invalid login credentials",
  );
  await page.locator("[name=password]").fill("correctpass");
  await page.locator("#account-form button").click();
  await expect(page.locator("[data-action=import]")).toBeVisible();
  await page.locator("[data-action=import]").click();
  await expect(page.locator("#cloud-status")).toContainText("синхронизирован");
  await page.locator(".st-auth-back").click();
  await page.locator('.st-sidebar nav a[href="/profile"]').click();
  await expect(page.locator("[name=name]")).toHaveValue("Гостевой ученик");
  await page.locator("[name=name]").fill("Аккаунт один");
  await page.locator("#st-profile-form button").click();
  await page.goto("/account");
  await page.locator("[data-action=sync]").click();
  await expect(page.locator("#cloud-status")).toContainText("синхронизирован");
  await page.locator("[data-action=logout]").click();
  await expect(page.locator("#account-form")).toBeVisible();
  await login(page, "two@example.test");
  await expect(page.locator("[data-action=sync]")).toBeVisible();
  await page.locator(".st-auth-back").click();
  await page.locator('.st-sidebar nav a[href="/profile"]').click();
  await expect(page.locator("[name=name]")).toHaveValue("");
  await page.goto("/account");
  await page.locator("[data-action=logout]").click();
  await login(page);
  await page.locator(".st-auth-back").click();
  await page.locator('.st-sidebar nav a[href="/profile"]').click();
  await expect(page.locator("[name=name]")).toHaveValue("Аккаунт один");
});

test("auth contract: signup confirmation and reset messages do not expose account existence", async ({
  page,
}) => {
  await mock(page);
  await page.goto("/account");
  await page.locator("[data-mode=signup]").click();
  await page.locator("[name=email]").fill("learner@example.test");
  await page.locator("[name=password]").fill("testpassword");
  await page.locator(".st-consent input").check();
  await page.locator("#account-form button").click();
  await expect(page.locator("#auth-message")).toContainText(
    "письмо с подтверждением",
  );
  await page.locator("[data-mode=login]").click();
  await page.locator("[data-mode=reset]").click();
  await page.locator("[name=email]").fill("learner@example.test");
  await page.locator("#account-form button").click();
  await expect(page.locator("#auth-message")).toContainText(
    "Если аккаунт существует",
  );
});

test("auth unavailable keeps the guest route usable", async ({ page }) => {
  await page.route("https://cdn.jsdelivr.net/**", (r) =>
    r.abort("internetdisconnected"),
  );
  await page.goto("/account");
  await expect(page.locator(".st-auth-note")).toContainText("гостевой режим");
  await page.locator(".st-auth-back").click();
  await expect(page.locator(".st-app")).toBeVisible();
  await expect(page.locator(".st-welcome")).toBeVisible();
});

test("auth contract: revision conflict can keep remote progress without deleting the guest copy", async ({
  page,
}) => {
  await mock(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "true");
    localStorage.setItem(
      "sb-ouiafhlpmuabwqpxyxvb-auth-token",
      JSON.stringify({ user: { id: "test-one", email: "one@example.test" } }),
    );
    localStorage.setItem(
      "skilltwin:v2:local",
      JSON.stringify({ name: "Guest untouched" }),
    );
    localStorage.setItem(
      "skilltwin:cloud:record:test-one",
      JSON.stringify({
        data: {
          "skilltwin:v2:local": JSON.stringify({ name: "Local changes" }),
        },
        revision: 1,
        dirty: true,
      }),
    );
    localStorage.setItem(
      "test:remote:test-one",
      JSON.stringify({
        payload: {
          "skilltwin:v2:local": JSON.stringify({ name: "Remote changes" }),
        },
        revision: 2,
      }),
    );
  });
  await page.goto("/account");
  await expect(page.locator("[data-action=remote]")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.locator("[data-action=remote]").click();
  await expect(page.locator("#cloud-status")).toContainText("облачная версия");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("skilltwin:v2:local")).name,
    ),
  ).toBe("Remote changes");
  await page.locator("[data-action=logout]").click();
  await expect(page.locator("#account-form")).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("skilltwin:v2:local")).name,
    ),
  ).toBe("Guest untouched");
});
