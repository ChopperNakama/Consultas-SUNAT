# Automatizar consultas a SUNAT

Base minima en Node.js + Playwright para consultar un RUC en el portal publico de SUNAT.

## Que hace hoy

El script abre esta pagina:

- <https://e-consultaruc.sunat.gob.pe/cl-ti-itmrconsruc/FrameCriterioBusquedaWeb.jsp>

Luego ejecuta este flujo:

1. Hace clic en `Por RUC`
2. Escribe un solo RUC en el campo `#txtRuc`
3. Ejecuta la busqueda
4. Guarda evidencia en la carpeta `output/`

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

El script acepta un solo RUC por ejecucion.

```bash
npm run consultar:ruc -- 20100070970
```

## Resultado esperado

Si la consulta sale bien, veras una salida como esta:

```json
{
  "ok": true,
  "ruc": "20100070970",
  "html": "/ruta/completa/output/2026-02-28T06-00-00.000Z-20100070970.html",
  "screenshot": "/ruta/completa/output/2026-02-28T06-00-00.000Z-20100070970.png"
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

- Solo consulta un RUC por ejecucion
- No inicia sesion con Clave SOL
- No parsea todavia el resultado a CSV o JSON estructurado
- SUNAT puede cambiar selectores o flujo sin aviso

## Siguientes mejoras posibles

- leer varios RUC desde Excel o CSV
- extraer datos limpios del resultado
- guardar resultados en una base de datos
- programar ejecuciones automaticas
