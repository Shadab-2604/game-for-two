import assert from "node:assert/strict";
import { chromium } from "playwright";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const tap = (name) => page.getByRole("button", { name, exact: true }).tap();
  page.setDefaultTimeout(12000);
  await page.goto(process.env.BASE_URL || "http://localhost:3100");
  await tap("Explore a sample island");
  await page.waitForSelector("canvas");
  await tap("Rotate to landscape");
  for (const turn of [1, -1]) {
    await page.waitForSelector('main[data-turn="' + turn + '"]');
    await page.waitForFunction(
      () => document.querySelector("canvas").clientWidth > 800,
    );
    const box = await page.locator(".joystick").boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    await touch("touchStart", [{ x, y }]);
    await touch("touchMove", [{ x: x + 32 * turn, y }]);
    await page.waitForTimeout(350);
    assert.ok(
      await page
        .locator(".joystick i")
        .evaluate(
          (el) => new DOMMatrix(getComputedStyle(el).transform).m42 < -20,
        ),
    );
    await touch("touchEnd", []);
    await cdp.detach();
    await page.touchscreen.tap(125, 420);
    await tap("Settings");
    await tap(turn === 1 ? "Left" : "Auto");
  }
  await page.waitForSelector('main[data-turn="0"]');
  await tap("Rotate to landscape");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForSelector('main[data-turn="0"]');
  await page.setViewportSize({ width: 390, height: 844 });
  await tap("Return to portrait");
  await page.waitForFunction(
    () => document.querySelector("canvas").clientWidth === 390,
  );
  await page.keyboard.press("m");
  await tap("Gallery");
  await tap("Exit gallery");
  await page.locator(".location", { hasText: "Gallery steps" }).waitFor();
  await page.setViewportSize({ width: 960, height: 540 });
  await page.keyboard.down("d");
  await page.locator(".location", { hasText: "Open Theater" }).waitFor();
  await page.keyboard.up("d");
  await page.keyboard.press("e");
  await page.waitForSelector(".poster");
  await page.keyboard.press("e");
  await page.waitForSelector(".poster", { state: "hidden" });
  assert.deepEqual(errors, []);
  console.log(
    "Both turns, touch input, automatic landscape and portrait restore passed",
  );
} finally {
  await b.close();
}
