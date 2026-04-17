# Google Maps Leads Pipeline

Proyecto en Node.js para buscar negocios usando Google Places API, exportarlos a CSV e importarlos en una base de datos MySQL.

Ideal para generación de leads, automatización comercial y análisis de negocios locales.

## Qué hace

Este proyecto tiene dos scripts principales:

* `maptocsv.js`: busca negocios por texto usando Google Places API y genera un archivo CSV
* `importscraper.js`: lee ese CSV, normaliza los datos e importa los leads a MySQL

## Datos extraídos

Los resultados incluyen campos como:

* business_name
* category
* city
* address
* email
* phone_raw
* instagram
* website
* source

## Requisitos

* Node.js
* MySQL
* API key de Google Places

## Instalación

```bash
npm install
```

## Configuración

Crear un archivo `.env` con las variables necesarias:

```env
PLACES_API=your_google_places_api_key
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=your_database
DB_PORT=3306
```

## Uso

### 1. Generar CSV desde Google Places

```bash
node maptocsv.js "barberias en Rosario Santa Fe Argentina" 100
```

### 2. Importar leads a MySQL

```bash
node importscraper.js ./distribuidoras.csv
```

## Notas

* El proyecto usa Google Places API, no scraping directo de HTML
* La generación de links de WhatsApp está pensada principalmente para números de Argentina
* Los datos se importan con lógica de upsert usando claves únicas en MySQL

## Uso recomendado

Este proyecto puede servir como base para:

* generación de leads
* automatización comercial
* enriquecimiento de bases de datos
* integración con CRM o bots de WhatsApp

## Disclaimer

Este proyecto es solo con fines educativos y de automatización legítima. Asegurate de respetar los términos de uso de las APIs y las regulaciones aplicables.
