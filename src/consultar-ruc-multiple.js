import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { chromium } from "playwright";

const SUNAT_MULTI_RUC_URL =
  "https://e-consultaruc.sunat.gob.pe/cl-ti-itmrconsruc/FrameCriterioBusquedaWeb.jsp";
const HEADLESS = process.env.HEADLESS === "true";

function normalizeRuc(args) {
  const [value] = args.map((item) => item.trim()).filter(Boolean);

  if (!value) {
    throw new Error(
      "Debes indicar un RUC. Ejemplo: npm run consultar:ruc -- 20100070970",
    );
  }

  if (!/^\d{11}$/.test(value)) {
    throw new Error(`RUC invalido: ${value}`);
  }

  return value;
}

async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

async function findVisibleLocator(candidates) {
  for (const locator of candidates) {
    const count = await locator.count();
    for (let index = 0; index < count; index += 1) {
      const item = locator.nth(index);
      if (await item.isVisible().catch(() => false)) {
        return item;
      }
    }
  }

  throw new Error("No se encontro un campo de entrada visible para el RUC.");
}

async function run() {
  const ruc = normalizeRuc(process.argv.slice(2));
  const timestamp = new Date().toISOString().replaceAll(":", "-");
  const outputDir = path.resolve("output");
  let page;

  await ensureDir(outputDir);

  const browser = await chromium.launch({
    headless: HEADLESS,
  });

  const context = await browser.newContext({
    acceptDownloads: true,
  });

  page = await context.newPage();

  try {
    await page.goto(SUNAT_MULTI_RUC_URL, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });

    await page.waitForLoadState("networkidle", { timeout: 60000 }).catch(() => {});

    const rucOption = await findVisibleLocator([
      page.locator("#btnPorRuc"),
      page.getByRole("button", { name: /^por ruc$/i }),
      page.locator('button:has-text("Por RUC")'),
    ]);
    await rucOption.click();

    const input = await findVisibleLocator([
      page.locator("#txtRuc"),
      page.getByLabel(/^ruc$/i),
      page.getByPlaceholder(/ingrese\s*ruc/i),
      page.locator('input[name*="ruc" i]'),
      page.locator('input[name="search1"]'),
      page.locator('input[id*="ruc" i]'),
      page.locator('input[type="tel"]'),
      page.locator('input[placeholder*="RUC" i]'),
      page.locator('input[maxlength="11"]'),
      page.locator('input[type="text"]'),
      page.locator("input"),
    ]);

    const submitButton = await findVisibleLocator([
      page.locator("#btnAceptar"),
      page.getByRole("button", { name: /buscar/i }),
      page.getByRole("button", { name: /^enviar$/i }),
      page.locator('input[type="submit"][value*="Buscar" i]'),
      page.locator('input[type="button"][value*="Buscar" i]'),
      page.locator('input[type="button"][value="Enviar"]'),
      page.locator('button:has-text("Buscar")'),
      page.locator('button:has-text("Enviar")'),
    ]);

    await input.fill(ruc);
    await input.press("Tab").catch(() => {});

    await submitButton.click();
    await page.waitForLoadState("domcontentloaded", { timeout: 60000 }).catch(() => {});

    const htmlPath = path.join(outputDir, `${timestamp}-${ruc}.html`);
    const pngPath = path.join(outputDir, `${timestamp}-${ruc}.png`);

    await fs.writeFile(htmlPath, await page.content(), "utf8");
    await page.screenshot({ path: pngPath, fullPage: true });

    console.log(JSON.stringify({ ok: true, ruc, html: htmlPath, screenshot: pngPath }, null, 2));
  } catch (error) {
    const screenshotPath = path.join(outputDir, `${timestamp}-error.png`);

    await page.screenshot({ path: screenshotPath, fullPage: true }).catch(() => {});

    error.message = `${error.message}\nScreenshot: ${screenshotPath}`;
    throw error;
  } finally {
    await context.close();
    await browser.close();
  }
}

run().catch((error) => {
  console.error(
    JSON.stringify(
      {
        ok: false,
        error: error.message,
      },
      null,
      2,
    ),
  );
  process.exitCode = 1;
});
