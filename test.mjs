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
async function waitWorld(page, check, label) {
  const until = Date.now() + 15000;
  do {
    const { world } = await read(page);
    if (check(world)) return world;
    await page.waitForTimeout(300);
  } while (Date.now() < until);
  throw Error("No confirmation for " + label);
}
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
  const message =
    process.env.TEST_WISH ||
    "My favorite part of every year is you. Here’s to another year of holding your hand.";
  await host.locator("textarea").fill(process.env.TEST_WISH || "");
  await host.locator("input[type=file]").setInputFiles("public/isle.webp");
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
  const photo = await host.request.get(base + s.world.photos[0]);
  assert.equal(photo.headers()["content-type"], "image/webp");
  assert.equal((await photo.body()).toString("ascii", 8, 12), "WEBP");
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
  for (const op of ["speed", "holdAsk", "leaveAsk", "finale", "dance"])
    assert.equal((await post(guest, { op, n: 1 })).status(), 400);
  await guest.keyboard.down("ArrowRight");
  await guest.waitForTimeout(1150);
  await guest.keyboard.up("ArrowRight");
  await guest.waitForTimeout(900);
  assert.ok((await read(guest)).world.position[0] > 0.8);
  assert.equal((await read(host)).world.position[0], -0.5);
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
  for (const name of [
    "Gallery",
    "Open Theater",
    "Dance Area",
    "Moonrise Castle",
    "Heart Plaza",
    "Hot Air Balloon",
    "Aasmani Jhula",
  ]) {
    await click(host, "Map");
    await click(host, name);
    await host.locator(".location", { hasText: name }).waitFor();
    assert.notEqual(
      (await read(guest)).world.place,
      (await read(host)).world.place,
    );
    await click(guest, "Map");
    await click(guest, name);
    await guest.locator(".location", { hasText: name }).waitFor();
    if (name === "Gallery") {
      await shot("gallery");
      const pad = await host.locator(".joystick").boundingBox();
      const x = pad.x + pad.width / 2,
        y = pad.y + pad.height / 2;
      await host.mouse.move(x, y);
      await host.mouse.down();
      await host.mouse.move(x, y - 40);
      await host.waitForTimeout(1800);
      await host.mouse.up();
      await host.waitForTimeout(1200);
      const pos = (await read(host)).world.position;
      assert.ok(pos[1] < -2, "Joystick moves the creator");
      const gPad = await guest.locator(".joystick").boundingBox();
      const gx = gPad.x + gPad.width / 2,
        gy = gPad.y + gPad.height / 2;
      const cdp = await guest.context().newCDPSession(guest);
      const touch = (type, points) =>
        cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
      await touch("touchStart", [{ x: gx, y: gy }]);
      await touch("touchMove", [{ x: gx + 35, y: gy - 26 }]);
      await guest.waitForTimeout(1550);
      await touch("touchEnd", []);
      await cdp.detach();
      await guest.waitForTimeout(900);
      const gState = (await read(host)).world;
      assert.ok(
        gState.positions[1][1] < -0.5,
        "Guest joystick moves partner independently",
      );
      await click(host, "Hold hands");
      await guest.getByText(/asks to hold hands/).waitFor();
      await click(guest, "Decline");
      await click(host, "Hold hands");
      await click(guest, "Approve");
      await host.getByText("Leave hands").waitFor();
      await host.mouse.move(x, y);
      await host.mouse.down();
      await host.mouse.move(x, y - 40);
      await host.waitForTimeout(1000);
      await host.mouse.up();
      await host.waitForTimeout(900);
      const held = (await read(guest)).world;
      assert.deepEqual(
        held.positions[1],
        held.positions[0],
        "Partner follows creator while holding hands",
      );
      assert.equal((await post(guest, { op: "place", n: 3 })).status(), 400);
      await click(host, "Leave hands");
      await guest.getByText(/asks to leave hands/).waitFor();
      await click(guest, "Stay holding");
      await click(host, "Leave hands");
      await click(guest, "Approve");
      await host.getByText("Hold hands").waitFor();
      await shot("walking");
      await click(host, "Inspect photo");
      await guest.locator(".location").waitFor();
      await shot("closeup");
      await click(guest, "1 / 1");
      await guest.waitForSelector(".zoom");
      await guest.locator(".overlay").click();
      await click(guest, "Exit gallery");
      await guest.locator(".location", { hasText: "Gallery steps" }).waitFor();
      await guest.setViewportSize({ width: 960, height: 540 });
      await guest.keyboard.down("d");
      await guest.locator(".location", { hasText: "Open Theater" }).waitFor();
      await guest.keyboard.up("d");
      await guest.waitForTimeout(900);
      assert.equal((await read(host)).world.place, 1);
      await guest.screenshot({ path: "test-results/bridge.png" });
      await click(guest, "Map");
      await click(guest, "Entrance");
      await guest.locator(".location", { hasText: "Entrance" }).waitFor();
      await guest.setViewportSize({ width: 390, height: 844 });
    }
    if (name === "Open Theater") {
      await click(guest, "Song");
      await guest
        .locator("input[type=url]")
        .fill("https://youtu.be/abcdefghijk");
      await click(guest, "Update for both");
      await guest.getByText(/Video ready/).waitFor();
      await click(guest, "Close");
      await host.keyboard.press("e");
      await click(guest, "Take a seat");
      await guest.locator(".poster").waitFor();
      await host.locator(".poster").waitFor();
      await shot("open-theater");
      assert.deepEqual((await read(host)).world.seats, [true, true]);
      await host.route("https://www.youtube-nocookie.com/**", (r) =>
        r.fulfill({ contentType: "text/html", body: "<p>Test player</p>" }),
      );
      await guest.route("https://www.youtube-nocookie.com/**", (r) =>
        r.fulfill({ contentType: "text/html", body: "<p>Test player</p>" }),
      );
      await host.locator(".poster").click();
      assert.match(
        await host.locator(".screen iframe").getAttribute("src"),
        /embed\/abcdefghijk/,
      );
      await guest.locator(".screen iframe").waitFor();
      assert.match(
        await guest.locator(".screen iframe").getAttribute("src"),
        /embed\/abcdefghijk/,
      );
      await waitWorld(guest, (w) => w.playback?.playing === true, "playback play");
      await click(host, "Forward 10 seconds");
      await waitWorld(guest, (w) => w.playback?.seconds >= 9, "playback seek");
      await click(host, "Pause");
      await waitWorld(guest, (w) => w.playback?.playing === false, "playback pause");
      await click(guest, "Play");
      await waitWorld(host, (w) => w.playback?.playing === true, "guest resume");
      await click(host, "Stop video");
      await click(host, "Stand up");
      await host.locator(".poster").waitFor({ state: "hidden" });
      assert.deepEqual((await read(host)).world.seats, [false, true]);
      assert.match((await read(host)).world.song, /abcdefghijk/);
    }
    if (name === "Dance Area") {
      await click(host, "Twirl");
      await waitWorld(host, (w) => w.dance === 1, "twirl");
      await shot("dance");
      await click(guest, "Together");
      await click(guest, "Godi");
      await waitWorld(host, (w) => w.action?.n === 2, "godi");
      await host.waitForTimeout(700);
      await host.screenshot({ path: "test-results/godi.png" });
      await click(guest, "Emotes");
      await click(guest, "💖");
      await host.waitForSelector(".emoji");
    }
    if (name === "Moonrise Castle") {
      await shot("castle");
      assert.equal((await post(guest, { op: "flight" })).status(), 400);
    }
    if (name === "Heart Plaza") {
      assert.equal((await post(guest, { op: "hearts" })).status(), 400);
      await click(host, "Heart fireworks");
      await shot("plaza");
      assert.equal((await read(guest)).world.hearts.zone, 6);
    }
    if (name === "Hot Air Balloon") {
      await click(host, "Board balloon");
      await click(guest, "Join flight");
      await guest.getByText("Land balloon").waitFor();
      const start = (await read(guest)).world.flightAt;
      assert.deepEqual((await read(host)).world.airborne, [true, true]);
      await shot("rising");
      await host.keyboard.press("v");
      await click(host, "Wide view");
      await shot("wide");
      await host.keyboard.press("f");
      await host.waitForSelector('[data-view="island"]');
      await shot("skyhearts");
      assert.equal((await read(guest)).world.hearts.flightAt, start);
      await click(guest, "Land balloon");
      await guest.getByText("Join flight").waitFor();
      assert.deepEqual((await read(host)).world.airborne, [true, false]);
      await host.keyboard.press("e");
      await host.getByText("Board balloon").waitFor();
      await shot("land");
    }
    if (name === "Aasmani Jhula") {
      await shot("wheel");
      await click(host, "Board wheel");
      await click(guest, "Board wheel");
      await host
        .getByRole("button", { name: "Get off", exact: true })
        .waitFor();
      await host.keyboard.press("e");
      await click(host, "Board wheel");
      await click(host, "Sky high");
      await shot("swing");
      assert.deepEqual((await read(host)).world.riders, [true, true]);
      await click(host, "Launch fireworks");
      await guest.getByText(message).waitFor();
      await host.getByText(message).waitFor();
      await host.screenshot({ path: "test-results/fireworks.png" });
    }
    console.log(name, "passed");
  }
  await click(host, "Settings");
  await click(host, "Background music: On");
  await host.getByRole("button", { name: "Background music: Off", exact: true }).waitFor();
  await click(host, "Background music: Off");
  await click(host, "Sound effects: On");
  await host.getByRole("button", { name: "Sound effects: Off", exact: true }).waitFor();
  await click(host, "Sound effects: Off");
  await click(host, "Close");
  assert.deepEqual(errors, []);
  console.log("Two-player test passed");
} catch (error) {
  for (const [key, player] of [
    ["creator", host],
    ["partner", guest],
  ]) {
    await player
      .screenshot({ path: "test-results/" + key + "-failure.png" })
      .catch(() => {});
    console.log(key, (await read(player).catch(() => null))?.world?.zones);
  }
  throw error;
} finally {
  console.log(errors.slice(0, 3));
  await post(host, { op: "close" }).catch(() => {});
  await b.close();
}
