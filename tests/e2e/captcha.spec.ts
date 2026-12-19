import { test, expect } from "@playwright/test";
import { mockSession } from "./mockSession";
test.skip(process.env.MAAYA_REUSE === "1", "Use isolated local Auth only");

for (const enabled of [false, true]) {
  for (const path of ["/sign-in", "/sign-up"]) {
    test(
      path + " email OTP with Turnstile " + (enabled ? "enabled" : "disabled"),
      async ({ page }) => {
        test.skip(
          enabled && process.env.MAAYA_BUILD_TEST !== "1",
          "Run the local production build suite for CAPTCHA",
        );
        const { server, email, proofs, wasSent } = await mockSession(false);
        try {
          // Exercise the OTP contract independently of Cloudflare availability.
          await page.route("https://challenges.cloudflare.com/**", (route) =>
            route.fulfill({
              contentType: "application/javascript",
              body: `
 window.turnstile={render(node,opts){
 for(const token of ["solved","rejected","expire"]){
 const button=document.createElement("button")
 button.type="button";button.textContent=token
 button.onclick=()=>token==="expire"?opts["expired-callback"]():opts.callback(token)
 node.append(button)
 }
 return "test"
 }, remove(){document.querySelector('[aria-label="Security check"] > div')?.replaceChildren()}}`,
            }),
          );
          await page.goto(
            (enabled ? "http://127.0.0.1:3198" : "http://127.0.0.1:3197") +
              path,
          );
          const send = page.getByRole("button", { name: "Send code" });
          const script = page.locator('script[src*="api.js?render=explicit"]');
          await page.getByLabel("Email", { exact: true }).fill(email);
          if (enabled) {
            await expect(script).toHaveCount(1);
            await expect(send).toBeDisabled();
            await page.evaluate(() =>
              window.postMessage("forged", location.origin),
            );
            await expect(send).toBeDisabled();
            const widget = page;
            await widget.getByText("solved").click();
            await expect(send).toBeEnabled();
            await widget.getByText("expire").click();
            await expect(send).toBeDisabled();
            expect(wasSent()).toBe(false);
            await page.getByRole("button", { name: /Try again|Retry/ }).click();
            await widget.getByText("rejected").click();
            await send.click();
            await expect(page.locator("main > [role=status]")).toContainText(
              "Check your email",
            );
            await expect(send).toBeDisabled();
            expect(wasSent()).toBe(false);
            await page.getByLabel("Email", { exact: true }).fill(email);
            await widget.getByText("solved").click();
          } else await expect(script).toHaveCount(0);
          await send.click();
          await expect(page.locator("[name=token]")).toBeVisible();
          expect(wasSent()).toBe(true);
          expect(proofs.otp).toBe(enabled ? "solved" : undefined);
          await expect(script).toHaveCount(0);
          await expect(page.locator("[name=captchaToken]")).toHaveCount(0);
          await page.locator("[name=token]").fill("123456");
          await page.getByRole("button", { name: "Verify code" }).click();
          await page.waitForURL("**/preferences*");
          expect(proofs.verify).toBeUndefined();
        } finally {
          server.closeAllConnections();
          server.close();
        }
      },
    );
  }
}

test.describe("direct Turnstile", () => {
  test.skip(
    process.env.MAAYA_BUILD_TEST !== "1",
    "Requires production test servers",
  );
  test("public always-pass key enables Send code", async ({ page }) => {
    await page.goto("http://127.0.0.1:3198/sign-in");
    await expect(page.getByRole("button", { name: "Send code" })).toBeEnabled({
      timeout: 15000,
    });
    expect(
      (await page.locator("[name=captchaToken]").inputValue()).length,
    ).toBeGreaterThan(0);
  });
  test("public always-fail key displays error and Retry", async ({ page }) => {
    await page.goto("http://127.0.0.1:3199/sign-in");
    await expect(page.locator("main [role=alert]")).toBeVisible({
      timeout: 15000,
    });
    await expect(
      page.getByRole("button", { name: /Try again|Retry/ }),
    ).toBeEnabled();
    await expect(
      page.getByRole("button", { name: "Send code" }),
    ).toBeDisabled();
  });
  test("guest strips fragment before loading any challenge script", async ({
    page,
  }) => {
    await page.route("https://challenges.cloudflare.com/**", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `
 document.documentElement.dataset.fragment=location.hash?"present":"absent"
 window.turnstile={render(node,opts){opts.callback("solved");return "test"},remove(){}}
 `,
      }),
    );
    await page.goto("http://127.0.0.1:3198/c#en." + "x".repeat(43));
    await expect(page.locator("html")).toHaveAttribute(
      "data-fragment",
      "absent",
    );
    await expect(page).toHaveURL("http://127.0.0.1:3198/c");
    await expect(page.getByRole("button", { name: "Continue" })).toBeEnabled();
  });
  test("failed script shows Retry and Retry loads it again", async ({
    page,
  }) => {
    let calls = 0;
    await page.route("https://challenges.cloudflare.com/**", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body:
          ++calls === 1
            ? "// missing API"
            : 'window.turnstile={render(node,opts){opts.callback("solved");return "test"},remove(){}}',
      }),
    );
    await page.goto("http://127.0.0.1:3198/sign-in");
    await page
      .getByRole("button", { name: /Try again|Retry/ })
      .click({ timeout: 16000 });
    await expect(page.getByRole("button", { name: "Send code" })).toBeEnabled();
    expect(calls).toBe(2);
  });
  test("interactive widget accepts a token after 15 seconds without an error", async ({
    page,
  }) => {
    await page.route("https://challenges.cloudflare.com/**", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `
        window.turnstile = {
          render(node, options) {
            node.textContent = "Challenge ready"
            setTimeout(() => options.callback("delayed-proof"), 15000)
            return "interactive"
          },
          remove() {}
        }
      `,
      }),
    );
    await page.goto("http://127.0.0.1:3198/sign-in");
    await expect(page.getByText("Challenge ready")).toBeVisible();
    const send = page.getByRole("button", { name: "Send code" });
    const error = page.locator("main [role=alert]");
    await expect(send).toBeDisabled();
    await expect(send.or(error)).toBeEnabled({ timeout: 20000 });
    await expect(error).toHaveCount(0);
    await expect(page.locator("[name=captchaToken]")).toHaveValue(
      "delayed-proof",
    );
    await expect(send).toBeEnabled();
  });
  test("render without a widget id shows Retry after ten seconds", async ({
    page,
  }) => {
    await page.route("https://challenges.cloudflare.com/**", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `
 let attempts=0
 window.turnstile={render(node,opts){if(++attempts===1)return;opts.callback("solved");return "test"},remove(){}}
 `,
      }),
    );
    const start = Date.now();
    await page.goto("http://127.0.0.1:3198/sign-in");
    await expect(page.locator("main [role=alert]")).toBeVisible({
      timeout: 16000,
    });
    expect(Date.now() - start).toBeGreaterThanOrEqual(9900);
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByRole("button", { name: "Send code" })).toBeEnabled();
  });
});
