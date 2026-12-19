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
          "Run the two-server production build suite for CAPTCHA",
        );
        const { server, email, proofs, wasSent } = await mockSession(false);
        try {
          // Run the real isolated frame with a local stand-in for the challenge script.
          await page.route("https://challenges.cloudflare.com/**", (route) =>
            route.fulfill({
              contentType: "application/javascript",
              body: `
 const check=document.querySelector(".cf-turnstile")
 for(const token of ["solved","rejected",""]){
 const b=document.createElement("button")
 b.textContent=token||"expire"
 b.onclick=()=>window[check.dataset.callback](token)
 check.append(b)
 }`,
            }),
          );
          await page.goto(
            (enabled ? "http://127.0.0.1:3198" : "http://127.0.0.1:3197") +
              path,
          );
          const send = page.getByRole("button", { name: "Send code" });
          const iframe = page.locator('iframe[src="/care-check"]');
          await page.getByLabel("Email", { exact: true }).fill(email);
          if (enabled) {
            await expect(iframe).toHaveAttribute("sandbox", "allow-scripts");
            await expect(send).toBeDisabled();
            await page.evaluate(() =>
              window.postMessage("forged", location.origin),
            );
            await expect(send).toBeDisabled();
            const widget = iframe.contentFrame();
            await widget.getByText("solved").click();
            await expect(send).toBeEnabled();
            await widget.getByText("expire").click();
            await expect(send).toBeDisabled();
            expect(wasSent()).toBe(false);
            await widget.getByText("rejected").click();
            await send.click();
            await expect(page.locator("main > [role=status]")).toContainText(
              "Check your email",
            );
            await expect(send).toBeDisabled();
            expect(wasSent()).toBe(false);
            await page.getByLabel("Email", { exact: true }).fill(email);
            await widget.getByText("solved").click();
          } else await expect(iframe).toHaveCount(0);
          await send.click();
          await expect(page.locator("[name=token]")).toBeVisible();
          expect(wasSent()).toBe(true);
          expect(proofs.otp).toBe(enabled ? "solved" : undefined);
          await expect(iframe).toHaveCount(0);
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
