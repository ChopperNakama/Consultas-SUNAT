# Automatizar consultas a SUNAT

Base minima en Node.js + Playwright para consultar uno o varios RUC en el portal publico de SUNAT.

## Que hace hoy

El script abre esta pagina:

- <https://e-consultaruc.sunat.gob.pe/cl-ti-itmrconsruc/FrameCriterioBusquedaWeb.jsp>

Luego ejecuta este flujo:

1. Hace clic en `Por RUC`
2. Escribe un RUC en el campo `#txtRuc`
3. Ejecuta la busqueda
4. Repite el proceso si le pasaste mas de un RUC
5. Guarda evidencia en la carpeta `output/`

Archivos generados:

- un HTML con la pagina resultante
- una captura de pantalla `.png`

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
Consultar uno o varios RUC
1. Un RUC
2. Varios RUC
```

Luego podras escoger la opcion e ingresar los RUC.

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
  "total": 2,
  "resultados": [
    {
      "ruc": "20100070970",
      "html": "/ruta/completa/output/2026-02-28T06-00-00.000Z-20100070970.html",
      "screenshot": "/ruta/completa/output/2026-02-28T06-00-00.000Z-20100070970.png"
    },
    {
      "ruc": "20600055501",
      "html": "/ruta/completa/output/2026-02-28T06-00-00.000Z-20600055501.html",
      "screenshot": "/ruta/completa/output/2026-02-28T06-00-00.000Z-20600055501.png"
    }
  ]
}
```

Si falla, veras un JSON con `ok: false` y el detalle del error.

## Modo visible u oculto

Por defecto el navegador abre visible.

Si quieres ejecutarlo en segundo plano:

```bash
HEADLESS=true npm run consultar:ruc -- 20100070970
```

## Limitaciones actuales

- No inicia sesion con Clave SOL
- No parsea todavia el resultado a CSV o JSON estructurado
- SUNAT puede cambiar selectores o flujo sin aviso

## Siguientes mejoras posibles

- leer varios RUC desde Excel o CSV
- extraer datos limpios del resultado
- guardar resultados en una base de datos
- programar ejecuciones automaticas
