# Automatizar consultas a SUNAT

Base minima en Node.js + Playwright para consultar RUC en SUNAT y generar un Excel por ejecucion.

## Que hace hoy

El script abre esta pagina:

- <https://e-consultaruc.sunat.gob.pe/cl-ti-itmrconsruc/FrameCriterioBusquedaWeb.jsp>

Luego ejecuta este flujo:

1. Hace clic en `Por RUC`
2. Escribe un RUC en el campo `#txtRuc`
3. Ejecuta la busqueda
4. Guarda el HTML y la captura de cada consulta
5. Genera un Excel resumen dentro de una carpeta por dia

Archivos generados por ejecucion:

- un HTML con la pagina resultante
- una captura de pantalla `.png`
- un Excel `.xlsx` con una fila por RUC consultado

La salida se guarda asi:

```text
output/
  2026-02-28/
    2026-02-28T18-00-00.000Z-20100070970.html
    2026-02-28T18-00-00.000Z-20100070970.png
    2026-02-28T18-00-00.000Z-resultado-rucs.xlsx
```

La carpeta de entrada para la opcion 3 es:

```text
data/rucs.xlsx
```

## Requisitos

- Node.js 20 o superior
- Dependencias instaladas con:

```bash
npm install
```

- Chromium instalado para Playwright:

```bash
npx playwright install chromium
```

## Uso

Tienes dos formas de usarlo.

Modo interactivo en consola:

```bash
npm run consultar:ruc
```

La consola mostrara:

```text
Consultar RUC
1. Un RUC
2. Varios RUC
3. Leer rucs desde data/rucs.xlsx
```

Comportamiento por opcion:

- `1. Un RUC`: crea un Excel con una sola fila
- `2. Varios RUC`: crea un Excel con una fila por cada RUC ingresado
- `3. Leer rucs desde data/rucs.xlsx`: crea un Excel con una fila por cada RUC del archivo

Ejemplo para `Varios RUC`:

```text
20100070970,20600055501,20512345678
```

Modo directo por argumentos:

```bash
npm run consultar:ruc -- 20100070970
```

Tambien puedes pasar varios:

```bash
npm run consultar:ruc -- 20100070970 20600055501
```

O separados por coma:

```bash
npm run consultar:ruc -- 20100070970,20600055501
```

Ejemplo con 10 RUC:

```bash
npm run consultar:ruc -- 20100070970,20600055501,20512345678,20498765432,20601234567,20123456789,20567890123,20456789012,20634567890,20187654321
```

## Resultado esperado

Si la consulta sale bien, veras una salida como esta:

```json
{
  "ok": true,
  "fecha": "2026-02-28",
  "carpeta": "/ruta/completa/output/2026-02-28",
  "excel": "/ruta/completa/output/2026-02-28/2026-02-28T18-00-00.000Z-resultado-rucs.xlsx",
  "total": 2,
  "resultados": [
    {
      "ruc": "20100070970",
      "razon_social": "SUPERMERCADOS PERUANOS SOCIEDAD ANONIMA 'O ' S.P.S.A.",
      "estado_contribuyente": "ACTIVO",
      "html": "/ruta/completa/output/2026-02-28/2026-02-28T18-00-00.000Z-20100070970.html",
      "screenshot": "/ruta/completa/output/2026-02-28/2026-02-28T18-00-00.000Z-20100070970.png"
    },
    {
      "ruc": "20600055501",
      "razon_social": "EMPRESA DE EJEMPLO S.A.C.",
      "estado_contribuyente": "ACTIVO",
      "html": "/ruta/completa/output/2026-02-28/2026-02-28T18-00-00.000Z-20600055501.html",
      "screenshot": "/ruta/completa/output/2026-02-28/2026-02-28T18-00-00.000Z-20600055501.png"
    }
  ]
}
```

Si falla, veras un JSON con `ok: false` y el detalle del error.

Columnas principales del Excel:

- `ruc`
- `razon_social`
- `tipo_contribuyente`
- `nombre_comercial`
- `fecha_inscripcion`
- `fecha_inicio_actividades`
- `estado_contribuyente`
- `condicion_contribuyente`
- `domicilio_fiscal`
- `actividades_economicas`
- `comprobantes_pago`
- `padrones`

## Modo visible u oculto

Por defecto el navegador abre visible.

Si quieres ejecutarlo en segundo plano:

```bash
HEADLESS=true npm run consultar:ruc -- 20100070970
```

## Limitaciones actuales

- No inicia sesion con Clave SOL
- La extraccion depende de la estructura HTML actual de SUNAT
- SUNAT puede cambiar selectores o flujo sin aviso

## Siguientes mejoras posibles

- leer varios RUC desde Excel o CSV
- extraer datos limpios del resultado
- guardar resultados en una base de datos
- programar ejecuciones automaticas
