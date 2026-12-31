import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.env.BASE_URL || "http://localhost:3100";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
const page = async () => {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  p.setDefaultTimeout(24000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (e) => {
    if (e.type() === "error") errors.push([e.text(), e.location().url]);
  });
  return p;
};
const host = await page(),
  guest = await page(),
  email = process.env.TEST_EMAIL || "demo" + Date.now() + "@example.test";
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const post = (p, d) =>
  p.request.post(base + "/api/game", { headers: { "x-isle": "1" }, data: d });
const read = async (p) => (await p.request.get(base + "/api/game")).json();
const shot = async (n) => {
  await host.waitForTimeout(2800);
  await host.screenshot({ path: "test-results/" + n + ".png" });
};
try {
  await host.goto(base);
  await host.getByPlaceholder("Your nickname").fill("Luna");
  await host.getByPlaceholder("Their nickname").fill("Sol");
  await host.getByText("Female").click();
  await click(host, "Continue");
  await host.locator("textarea").fill("A thousand more nights with you.");
  await host.locator("input[type=file]").setInputFiles("public/isle.png");
  await click(host, "Continue");
  await host.locator("input[type=email]").fill(email);
  await host.locator("input[type=password]").fill("local-check-123");
  await click(host, "Create island");
  await host.waitForSelector("canvas");
  await host.getByText(/Live/).waitFor();
  await click(host, "Invite");
  const url = await host.locator(".panel input").inputValue();
  await click(host, "Close");
  const s = await read(host);
  assert.equal(s.world.photos.length, 1);
  assert.equal(
    (await guest.request.get(base + s.world.photos[0])).status(),
    400,
  );
  assert.equal((await post(host, { op: "create" })).status(), 400);
  await guest.goto(url);
  await click(guest, "Join the island");
  await guest.waitForSelector("canvas");
  await guest.getByText(/Live/).waitFor();
  assert.equal((await read(guest)).world.message, "");
  assert.equal((await post(guest, { op: "place", n: 4 })).status(), 400);
  assert.equal(
    (await guest.request.get(base + s.world.photos[0])).status(),
    200,
  );
  const outsider = await page();
  assert.equal(
    (await post(outsider, { op: "join", invite: s.invite })).status(),
    400,
  );
  await outsider.close();
  await shot("entrance");
  console.log("Accounts, photos, invite, permissions and sockets passed");
  for (const name of ["Gallery", "Sangeet", "Dance Area", "Aasmani Jhula"]) {
    await click(host, "Map");
    await click(host, name);
    await guest.locator(".location", { hasText: name }).waitFor();
    if (name === "Gallery") {
      await shot("gallery");
      await click(host, "Inspect photo");
      await guest.locator(".location").waitFor();
      await shot("closeup");
      await click(guest, "1 / 1");
      await guest.waitForSelector(".zoom");
      await guest.locator(".overlay").click();
    }
    if (name === "Sangeet") {
      await click(guest, "Song");
      await guest
        .locator("input[type=url]")
        .fill("https://youtu.be/abcdefghijk");
      await click(guest, "Update for both");
      await guest.locator(".panel a").waitFor();
      await click(guest, "Close");
      await shot("sangeet");
      assert.match((await read(host)).world.song, /abcdefghijk/);
    }
    if (name === "Dance Area") {
      await click(host, "Twirl");
      await shot("dance");
      await click(guest, "Together");
      await click(guest, "Godi");
      await host.waitForTimeout(1100);
      assert.equal((await read(host)).world.action.n, 2);
      await host.screenshot({ path: "test-results/godi.png" });
      await click(guest, "Emotes");
      await click(guest, "💖");
      await host.waitForSelector(".emoji");
    }
    if (name === "Aasmani Jhula") {
      await click(host, "Sky high");
      await shot("swing");
      await click(host, "Launch fireworks");
      await guest.getByText("A thousand more nights with you.").waitFor();
      await host.getByText("A thousand more nights with you.").waitFor();
      await host.screenshot({ path: "test-results/fireworks.png" });
    }
    console.log(name, "passed");
  }
  assert.deepEqual(errors, []);
  console.log("Two-player test passed");
} finally {
  console.log(errors.slice(0, 3));
  await post(host, { op: "close" }).catch(() => {});
  await b.close();
}
