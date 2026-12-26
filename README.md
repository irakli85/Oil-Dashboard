# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Live vessel map data sources

- **Vessel data — AISstream:** [AISstream](https://aisstream.io/) provides AIS messages with vessel positions and, when available, MMSI, name, IMO, and vessel type. The app filters vessels around Batumi Port and receives the feed through its [AIS proxy](https://oil-dashboard-ais.onrender.com/api/ais/health). The proxy logs connection and subscription events, provider errors, and per-minute message and processing counts. Diagnostic summaries contain no API key or individual vessel data.
- **Map tiles — OpenStreetMap:** [OpenStreetMap](https://www.openstreetmap.org/) provides the map data, delivered as tiles from `tile.openstreetmap.org`. Map data is maintained by the OpenStreetMap community.
- **Distance to Batumi Port:** calculated by the app from the vessel coordinates and the port coordinates; it is not a separate AISstream field.

## Tests

The `/tests` page contains the searchable question bank in `src/data/quizData.js`. It supports category and answer filters, keyboard search shortcuts, and printing the current results.

## Reservoir dashboard

The `/tank-farm` page and reservoir API require administrator authentication. The page shows one reservoir at a time; the search and list select the displayed reservoir. Administrators can import declarations, edit a reservoir, or subtract stock. Reservoir numbers are unique across the park. The database enforces capacity and balance limits and prevents the same declaration C number and year from being recorded twice.

Administrators can select up to 50 text-based declaration PDFs at once (each up to 10 MB and 10 pages). The browser extracts the requested declaration fields, including the reservoir number from field 18, gross mass from field 35, C number and registration date. Administrators review the fields and enter any missing or ambiguous values manually. If field 18 does not identify a single reservoir, the entire declaration mass is assigned to the manually entered reservoir. After review, the entire batch and its declaration details are saved atomically: a new reservoir is created if needed, and the mass is added to its balance. If any file cannot be read, a declaration is duplicated, or a capacity would be exceeded, none of the batch is saved. The PDFs themselves are not uploaded or stored.

The declarations tab and its API require administrator authentication. It lists the stored fields and supports general search, per-field text filters, registration-date ranges, and weight and storage-day ranges. Older imports do not contain the new declaration details.

Administrators can delete a declaration after confirmation. Its weight is subtracted from the current reservoir balance, or the balance is set to zero if it is smaller; the reservoir remains. The declaration details and identifier are removed, while the original movement and, if needed, a corrective subtraction remain in the movement history.

## Fuel quality comparison

The `/quality` page compares the selected gasoline indicators against the limits in the bundled Government Decree No. 124. It does not check the gasoline grade or octane number and is not a complete legal compliance determination. Vapor pressure is compared against 80 kPa throughout the year; the page and printout explain that this legal limit applies only from May 1 through September 30.

Diesel uses the seven requirements effective from 2023 in the bundled Decree No. 238, including a strictly greater than 55°C flash point. Cetane values marked as informational only are not evaluated; review the certificate's methods and notes. The page does not determine legal exceptions or provide a complete legal assessment.

Text PDFs and English scanned PDFs are processed in the browser. The application first extracts the PDF text and automatically runs OCR across its pages if any required measurement is missing or has an incompatible unit; accepted text results are retained. The application serves the PaddleOCR models and runtime locally; the certificate is not sent to an external OCR service or saved. The first OCR run downloads approximately 36 MB of model and runtime assets. Extraction depends on the certificate format and scan quality. Asterisks on extracted results are retained as a warning to check the laboratory's note; comparison uses the extracted numeric limit. The user must review and correct values before saving or printing. Missing, ambiguous, or incompatible measurements are shown as a dash rather than a compliance status. Only physically compatible units are converted; mass and volume percentages are not interchangeable without additional data.

The bundled PP-OCRv5 mobile detection and recognition models are distributed under Apache-2.0; their license is included in `public/ocr/LICENSE-Apache-2.0.txt`. The model archives originate from the official PaddleOCR distribution at `https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/`.

All users can create and view up to the latest 200 saved results. The configured PostgreSQL database stores the product and entered measurements, not the PDF. Diesel reports use a separate table so existing gasoline reports remain unchanged. Printing uses the browser's print dialog. Run `node --test src/services/gasolineQuality.test.js src/services/gasolineExtraction.test.js server/quality-routes.test.js` for focused checks.

For local development, run `npm run dev` to start both Vite and the API server. The API reads database settings from the development environment files; starting Vite alone does not start the API.

Capacity suggestions for some reservoir numbers are based on the supplied `bot1.pdf` drawing and must be confirmed or corrected; missing or ambiguous capacities are entered manually. The drawing labels volumes in cubic metres. **At the user's request the same numeric values are treated as tonnes**, not converted using density; these values are not a physical volume-to-mass conversion and must not be used as a safety-rated capacity. Quantities are shown and entered in tonnes; the API and database store kilograms. The 3D layout is schematic, not a physical map.

Fill indicators are green below 80%, yellow from 80% to below 95%, and red from 95%. Run the focused tests with `node --test server/reservoir-db.test.js server/reservoir-routes.test.js src/services/declarationFields.test.js`; database tests use an isolated in-memory PostgreSQL instance.

