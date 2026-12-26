# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Live vessel map data sources

- **Vessel data — Open Waters:** the browser connects directly and anonymously to [Open Waters AIS](https://openwaters.io/ais/) and displays only records sourced from [AISHub contributors](https://www.aishub.net), with positions no older than 30 minutes. Position reports and vessel particulars can arrive separately; the displayed time is the position observation time.
- **Map tiles — OpenStreetMap:** [OpenStreetMap](https://www.openstreetmap.org/) provides the map data, delivered as tiles from `tile.openstreetmap.org`. Map data is maintained by the OpenStreetMap community.
- **Distance to Batumi Port:** calculated by the app from the vessel coordinates and the port coordinates.

### Access, attribution and operation

**The anonymous service is for personal, non-commercial use.** Commercial use requires a paid plan or qualifying contributor access. AISHub allows credited displays and derived products but prohibits sharing raw vessel positions and AIS messages. See [pricing](https://openwaters.io/ais/pricing/) and [source licensing and attribution](https://openwaters.io/ais/faq/license/). Do not use this configuration for commercial or public redistribution without confirming the necessary permissions. Data is not intended for navigation.

The long-running API service independently listens to Open Waters to maintain the existing 2 km arrival/departure notifications, even when the map is closed. It persists source-labelled positions and vessel particulars in separate Open Waters tables and retains the old AISstream tables unchanged. It exposes derived notifications and user-created dismissal identifiers, not raw AIS records; the old vessel-position and name lookup endpoints return HTTP 410. The browser refreshes notifications and dismissed identifiers every 20 seconds. A database outage is reported rather than silently bypassing exclusions.

The API service needs a working `POSTGRES_URL` or `DATABASE_URL` and must remain running for background notifications. Deploy the updated API and frontend together; the frontend requires the new `/api/ais/dismissed` endpoint. In production, `VITE_AIS_API_URL` selects that API service (defaults to the existing Render URL). In Vite development, AIS requests use the same local API proxy as notifications, so start both Vite and the API with `npm run dev`. Neon database connections for notification transactions use WebSockets; other PostgreSQL hosts use the standard TCP driver. Anonymous connection and connection-rate limits are shared by clients behind an IP address, including a hosting provider's shared outbound IP, so availability is not guaranteed. Diagnostics are available at `/api/ais/health` and in the service logs.

Run focused checks with `node --test src/services/openWaters.test.js src/services/ais.test.js server/open-waters-event.test.js server/vessel-registry.test.js server/notification-source.test.js server/notification-pool.test.js server/notification-store.test.js server/ais-retired-routes.test.js server/ais-diagnostics.test.js`.

## Tests

The `/tests` page contains the searchable question bank in `src/data/quizData.js`. It supports category and answer filters, keyboard search shortcuts, and printing the current results.

## Reservoir dashboard

The `/tank-farm` page and reservoir API require administrator authentication. The page shows one reservoir at a time; the search and list select the displayed reservoir. Administrators can import declarations, edit a reservoir, or subtract stock. Reservoir numbers are unique across the park. The database enforces capacity and balance limits and prevents the same declaration C number and year from being recorded twice.

Administrators can select up to 50 text-based declaration PDFs at once (each up to 10 MB and 10 pages). The browser extracts the requested declaration fields, including the reservoir number from field 18, gross mass from field 35, C number and registration date. Administrators review the fields and enter any missing or ambiguous values manually. If field 18 does not identify a single reservoir, the entire declaration mass is assigned to the manually entered reservoir. After review, the entire batch and its declaration details are saved atomically: a new reservoir is created if needed, and the mass is added to its balance. If any file cannot be read, a declaration is duplicated, or a capacity would be exceeded, none of the batch is saved. The PDFs themselves are not uploaded or stored.

The declarations tab and its API require administrator authentication. It lists the stored fields and supports general search, per-field text filters, registration-date ranges, and weight and storage-day ranges. Older imports do not contain the new declaration details.

Administrators can delete a declaration after confirmation. Its weight is subtracted from the current reservoir balance, or the balance is set to zero if it is smaller; the reservoir remains. The declaration details and identifier are removed, while the original movement and, if needed, a corrective subtraction remain in the movement history.

## Updating documents

The ten legislation PDFs on `/docs` are stored in a private Neon Object Storage bucket. Signed-in users can replace each PDF (maximum 50 MiB); the server verifies the PDF before publishing it and records the update time. Temporary uploads older than an hour are removed on the next upload. The original source PDFs remain in Git for initial import but are omitted from production builds; old Git history and previous deployments can still contain them. Other PDFs in `public/docs` are unchanged.

Before deploying, configure `NEON_STORAGE_ENDPOINT`, `NEON_STORAGE_REGION`, `NEON_STORAGE_BUCKET`, `NEON_STORAGE_ACCESS_KEY_ID`, and `NEON_STORAGE_SECRET_ACCESS_KEY` in both the API environment and local development environment. The Neon credential needs `storage:read` and `storage:write`; do not commit it. Create a private bucket with a CORS policy allowing the application's origin and `POST` with the required headers. Then run `npm run seed:documents` against the intended bucket before enabling updates, to import the ten current PDFs and their existing dates. The script skips existing objects, but its existence check and write are not atomic, so do not run it concurrently with document updates. Confirm all ten imports and configure the same bucket on Vercel before deploying; otherwise the documents page and its legacy download links will not work. The free Neon plan has shared storage and transfer limits.

## Fuel quality comparison

The `/quality` page compares the selected gasoline indicators against the limits in the bundled Government Decree No. 124. It does not check the gasoline grade or octane number and is not a complete legal compliance determination. Vapor pressure is compared against 80 kPa throughout the year; the page and printout explain that this legal limit applies only from May 1 through September 30.

Diesel uses the seven requirements effective from 2023 in the bundled Decree No. 238, including a strictly greater than 55°C flash point. Cetane values marked as informational only are not evaluated; review the certificate's methods and notes. The page does not determine legal exceptions or provide a complete legal assessment.

Text PDFs and English scanned PDFs are processed in the browser. The application first extracts the PDF text and automatically runs OCR across its pages if any required measurement is missing or has an incompatible unit; accepted text results are retained. The application serves the PaddleOCR models and runtime locally; the certificate is not sent to an external OCR service or saved. The first OCR run downloads approximately 36 MB of model and runtime assets. Extraction depends on the certificate format and scan quality. Asterisks on extracted results are retained as a warning to check the laboratory's note; comparison uses the extracted numeric limit. The user must review and correct values before saving or printing. Some ambiguous readings are offered as candidates and require individual confirmation or rejection before saving or printing; they are not evaluated until confirmed. Missing, ambiguous, or incompatible measurements are shown as a dash rather than a compliance status. Only physically compatible units are converted; mass and volume percentages are not interchangeable without additional data.

The bundled PP-OCRv5 mobile detection and recognition models are distributed under Apache-2.0; their license is included in `public/ocr/LICENSE-Apache-2.0.txt`. The model archives originate from the official PaddleOCR distribution at `https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/`.

All users can create and view up to the latest 200 saved results. The configured PostgreSQL database stores the product and entered measurements, not the PDF. Diesel reports use a separate table so existing gasoline reports remain unchanged. Printing uses the browser's print dialog. Run `node --test src/services/gasolineQuality.test.js src/services/gasolineExtraction.test.js server/quality-routes.test.js` for focused checks.

For local development, run `npm run dev` to start both Vite and the API server. The API reads database settings from the development environment files; starting Vite alone does not start the API.

Capacity suggestions for some reservoir numbers are based on the supplied `bot1.pdf` drawing and must be confirmed or corrected; missing or ambiguous capacities are entered manually. The drawing labels volumes in cubic metres. **At the user's request the same numeric values are treated as tonnes**, not converted using density; these values are not a physical volume-to-mass conversion and must not be used as a safety-rated capacity. Quantities are shown and entered in tonnes; the API and database store kilograms. The 3D layout is schematic, not a physical map.

Fill indicators are green below 80%, yellow from 80% to below 95%, and red from 95%. Run the focused tests with `node --test server/reservoir-db.test.js server/reservoir-routes.test.js src/services/declarationFields.test.js`; database tests use an isolated in-memory PostgreSQL instance.

