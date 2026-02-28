import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import readline from "node:readline/promises";
import { chromium } from "playwright";
import xlsx from "xlsx";

const SUNAT_MULTI_RUC_URL =
  "https://e-consultaruc.sunat.gob.pe/cl-ti-itmrconsruc/FrameCriterioBusquedaWeb.jsp";
const HEADLESS = process.env.HEADLESS === "true";
const DATA_DIR = path.resolve("data");
const DATA_FILE = path.join(DATA_DIR, "rucs.xlsx");
const RESULT_FIELDS = [
  "ruc",
  "razon_social",
  "tipo_contribuyente",
  "nombre_comercial",
  "fecha_inscripcion",
  "fecha_inicio_actividades",
  "estado_contribuyente",
  "condicion_contribuyente",
  "domicilio_fiscal",
  "sistema_emision_comprobante",
  "actividad_comercio_exterior",
  "sistema_contabilidad",
  "actividades_economicas",
  "comprobantes_pago",
  "sistema_emision_electronica",
  "emisor_electronico_desde",
  "comprobantes_electronicos",
  "afiliado_ple_desde",
  "padrones",
  "fecha_consulta",
  "html",
  "screenshot",
];

function getRunPaths(now = new Date()) {
  const iso = now.toISOString();
  const day = iso.slice(0, 10);
  const timestamp = iso.replaceAll(":", "-");
  const outputDir = path.resolve("output", day);
  const excelPath = path.join(outputDir, `${timestamp}-resultado-rucs.xlsx`);

  return { day, timestamp, outputDir, excelPath };
}

async function loadRucsFromSpreadsheet(filePath = DATA_FILE) {
  await fs.access(filePath);

  const workbook = xlsx.readFile(filePath, { raw: false });
  const [firstSheetName] = workbook.SheetNames;

  if (!firstSheetName) {
    throw new Error("El archivo Excel no tiene hojas para leer.");
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = xlsx.utils.sheet_to_json(sheet, {
    header: 1,
    blankrows: false,
    defval: "",
  });

  const rucs = rows
    .flat()
    .map((value) => String(value).trim())
    .filter((value) => /^\d{11}$/.test(value));

  if (rucs.length === 0) {
    throw new Error("No se encontraron RUC validos en data/rucs.xlsx.");
  }

  return rucs;
}

async function promptForRucs() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    console.log("Consultar RUC");
    console.log("1. Un RUC");
    console.log("2. Varios RUC");
    console.log("3. Leer rucs desde data/rucs.xlsx");

    const option = (await rl.question("Escoge una opcion (1, 2 o 3): ")).trim();

    if (option === "1") {
      const ruc = (await rl.question("Ingresa el RUC: ")).trim();
      return [ruc];
    }

    if (option === "2") {
      const values = await rl.question(
        "Ingresa los RUC separados por coma o espacio: ",
      );
      return values
        .split(/[,\s]+/)
        .map((item) => item.trim())
        .filter(Boolean);
    }

    if (option === "3") {
      return await loadRucsFromSpreadsheet();
    }

    throw new Error("Opcion invalida. Debes escoger 1, 2 o 3.");
  } finally {
    rl.close();
  }
}

function normalizeRucs(args) {
  const values = args
    .flatMap((item) => item.split(","))
    .map((item) => item.trim())
    .filter(Boolean);

  if (values.length === 0) {
    throw new Error(
      "Debes indicar al menos un RUC. Ejemplo: npm run consultar:ruc -- 20100070970 20600055501",
    );
  }

  for (const value of values) {
    if (!/^\d{11}$/.test(value)) {
      throw new Error(`RUC invalido: ${value}`);
    }
  }

  return [...new Set(values)];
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

async function prepareSearchPage(page) {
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

  return { input, submitButton };
}

async function saveResult(page, outputDir, timestamp, ruc) {
  const htmlPath = path.join(outputDir, `${timestamp}-${ruc}.html`);
  const pngPath = path.join(outputDir, `${timestamp}-${ruc}.png`);
  const html = await page.content();

  await fs.writeFile(htmlPath, html, "utf8");
  await page.screenshot({ path: pngPath, fullPage: true });

  return { html, htmlPath, screenshot: pngPath };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeText(value) {
  return value
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractFieldBlock(html, label) {
  const pattern = new RegExp(
    `<h4 class="list-group-item-heading">${escapeRegex(label)}:?<\\/h4>[\\s\\S]*?<div class="col-sm-\\d+">([\\s\\S]*?)<\\/div>`,
    "i",
  );
  const match = html.match(pattern);

  return match ? match[1] : "";
}

function extractValue(html, label) {
  const block = extractFieldBlock(html, label);

  if (!block) {
    return "";
  }

  const rows = [...block.matchAll(/<tr><td>([\s\S]*?)<\/td><\/tr>/gi)]
    .map((match) => normalizeText(match[1]))
    .filter(Boolean);

  if (rows.length > 0) {
    return rows.join(" | ");
  }

  const paragraph = block.match(
    /<(?:p|h4)[^>]*class="[^"]*list-group-item-(?:text|heading)[^"]*"[^>]*>([\s\S]*?)<\/(?:p|h4)>/i,
  );

  if (paragraph) {
    return normalizeText(paragraph[1]);
  }

  return normalizeText(block);
}

function parseSunatResult(html, htmlPath, screenshotPath) {
  const numeroRuc = extractValue(html, "Número de RUC");
  const [ruc = "", ...razonSocialParts] = numeroRuc.split(" - ");
  const fechaConsultaMatch = html.match(
    /<small>\s*Fecha consulta:\s*([\s\S]*?)<\/small>/i,
  );

  return {
    ruc: ruc.trim(),
    razon_social: razonSocialParts.join(" - ").trim(),
    tipo_contribuyente: extractValue(html, "Tipo Contribuyente"),
    nombre_comercial: extractValue(html, "Nombre Comercial"),
    fecha_inscripcion: extractValue(html, "Fecha de Inscripción"),
    fecha_inicio_actividades: extractValue(html, "Fecha de Inicio de Actividades"),
    estado_contribuyente: extractValue(html, "Estado del Contribuyente"),
    condicion_contribuyente: extractValue(html, "Condición del Contribuyente"),
    domicilio_fiscal: extractValue(html, "Domicilio Fiscal"),
    sistema_emision_comprobante: extractValue(html, "Sistema Emisión de Comprobante"),
    actividad_comercio_exterior: extractValue(html, "Actividad Comercio Exterior"),
    sistema_contabilidad: extractValue(html, "Sistema Contabilidad"),
    actividades_economicas: extractValue(html, "Actividad(es) Económica(s)"),
    comprobantes_pago: extractValue(
      html,
      "Comprobantes de Pago c/aut. de impresión (F. 806 u 816)",
    ),
    sistema_emision_electronica: extractValue(
      html,
      "Sistema de Emisión Electrónica",
    ),
    emisor_electronico_desde: extractValue(html, "Emisor electrónico desde"),
    comprobantes_electronicos: extractValue(html, "Comprobantes Electrónicos"),
    afiliado_ple_desde: extractValue(html, "Afiliado al PLE desde"),
    padrones: extractValue(html, "Padrones"),
    fecha_consulta: fechaConsultaMatch ? normalizeText(fechaConsultaMatch[1]) : "",
    html: htmlPath,
    screenshot: screenshotPath,
  };
}

function saveExcelSummary(excelPath, results) {
  const rows = results.map((result) => {
    const row = {};

    for (const field of RESULT_FIELDS) {
      row[field] = result[field] ?? "";
    }

    return row;
  });

  const workbook = xlsx.utils.book_new();
  const worksheet = xlsx.utils.json_to_sheet(rows);

  xlsx.utils.book_append_sheet(workbook, worksheet, "Consultas");
  xlsx.writeFile(workbook, excelPath);
}

async function run() {
  const cliArgs = process.argv.slice(2);
  const rucs = normalizeRucs(
    cliArgs.length > 0 ? cliArgs : await promptForRucs(),
  );
  const { day, timestamp, outputDir, excelPath } = getRunPaths();
  const results = [];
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
    for (const ruc of rucs) {
      const { input, submitButton } = await prepareSearchPage(page);

      await input.fill(ruc);
      await input.press("Tab").catch(() => {});
      await submitButton.click();
      await page.waitForLoadState("domcontentloaded", { timeout: 60000 }).catch(() => {});

      const saved = await saveResult(page, outputDir, timestamp, ruc);
      results.push(parseSunatResult(saved.html, saved.htmlPath, saved.screenshot));
    }

    saveExcelSummary(excelPath, results);

    console.log(
      JSON.stringify(
        {
          ok: true,
          fecha: day,
          carpeta: outputDir,
          excel: excelPath,
          total: results.length,
          resultados: results,
        },
        null,
        2,
      ),
    );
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
