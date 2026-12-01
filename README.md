# Pathogen Atlas

Pathogen Atlas is an interactive web app for exploring foodborne bacteria collected across the United States. It combines genome-sequenced isolates of *Salmonella*, *Campylobacter*, *Listeria* and *E. coli*/*Shigella* from **NCBI Pathogen Detection** with each state's farm output from **USDA ERS Farm Income and Wealth Statistics** (annual cash receipts by commodity).

It has three linked pages:

- **State surveillance:** compare states on how many isolates they report relative to the size of their agriculture, how common an antimicrobial resistance (AMR) gene is among those isolates, and where the two disagree.
- **Isolate sources:** see which sources (clinical, food, animal, environment) carry an AMR gene over time, and how the mix of sources differs between states.
- **SNP clusters:** find the largest groups of closely related isolates (likely outbreaks or shared contamination sources) and the clusters whose case counts rise and fall together.

The stack is FastAPI with DuckDB on the backend and React, TypeScript, D3 and us-atlas on the frontend.

**Contents:** [Install and run](#install-and-run) · [Data](#data) · [Architecture](#architecture) · [Questions → views](#questions--views) · [Releases](#releases) · [AI use statement](#ai-use-statement) · [Third-party libraries and licenses](#third-party-libraries-and-licenses)

## Install and run

These steps start from a clean clone on macOS or Linux. On Windows, use Docker (Option B) or WSL.

### Prerequisites

| Tool | Version | Check with |
|---|---|---|
| Git | any recent | `git --version` |
| Python | **3.12 or newer** | `python3 --version` |
| Node.js (with npm) | **22.12 or newer** | `node --version` |
| curl and unzip | any (only needed to re-download the raw data) | `curl --version` |

The required versions are also recorded in `.python-version` and `.nvmrc`.

### Dependency pinning

- **Python:** `backend/requirements.txt` pins every package to an exact version, including indirect dependencies.
- **JavaScript:** `frontend/package-lock.json` is the lockfile, and `npm ci` installs exactly those versions.

### Option A: one command

1. Clone the repository and enter it:

   ```bash
   git clone https://github.com/andrewbigelow/pathogen-atlas.git
   cd pathogen-atlas
   ```

2. Run the launcher:

   ```bash
   ./run.sh
   ```

   The first run takes a few minutes. Later runs start in seconds.

3. Open http://localhost:8000.

On the first run, `run.sh` does the following:

1. Checks for Python 3.12+, creates a virtual environment in `.venv`, and installs `backend/requirements.txt` into it.
2. Uses the processed data in `data/processed/`, which is included in the repository. If those files are missing, it downloads the raw data and rebuilds them (see [Data](#data)).
3. Installs the frontend packages with `npm ci` and builds the app into `frontend/dist`.
4. Starts the server, which serves both the API and the app on port 8000.

Set `PORT=9000 ./run.sh` to use another port. Set `REBUILD=1 ./run.sh` to rebuild the frontend after changing its code. Stop the server with Ctrl-C.

### Option A, step by step (same result, no script)

Use this if you'd rather run each step yourself.

1. Create the Python environment and install the backend:

   ```bash
   python3 -m venv .venv
   .venv/bin/pip install -r backend/requirements.txt
   ```

2. Build the frontend:

   ```bash
   cd frontend
   npm ci
   npm run build
   cd ..
   ```

3. Start the server, then open http://localhost:8000:

   ```bash
   .venv/bin/uvicorn backend.main:app --port 8000
   ```

### Option B: Docker

This option needs only Docker.

```bash
docker compose up --build
```

Then open http://localhost:8000. The image uses the processed data included in `data/processed/`.

### Frontend development with hot reload

Run the API and the Vite dev server in two terminals, then open http://localhost:5173. The dev server forwards `/api` requests to port 8000.

Terminal 1:

```bash
.venv/bin/uvicorn backend.main:app --port 8000 --reload
```

Terminal 2:

```bash
cd frontend && npm ci && npm run dev
```

## Data

### Sources

| Source | What we use | Terms |
|---|---|---|
| [NCBI Pathogen Detection](https://www.ncbi.nlm.nih.gov/pathogens/) | Isolate metadata with AMRFinderPlus gene calls, and SNP cluster membership, for *Salmonella*, *Campylobacter*, *Listeria* and *E. coli*/*Shigella* | Public NCBI data. Please acknowledge NCBI and the submitting agencies. |
| [USDA ERS Farm Income and Wealth Statistics](https://www.ers.usda.gov/data-products/farm-income-and-wealth-statistics/) | Annual cash receipts by state and commodity | U.S. government work, public domain |
| [us-atlas](https://github.com/topojson/us-atlas) (npm package) | State boundaries for the map | Derived from U.S. Census Bureau cartographic boundaries (public domain); package is ISC |

Neither data source restricts redistribution. The repository therefore includes the small processed files (`data/processed/*.parquet`, about 24 MB) so the app runs right after cloning. The raw downloads (about 1.8 GB) are not committed; `data/raw/` is git-ignored.

### Rebuilding the data from the sources

You only need this to refresh the data or to check how it was prepared.

1. Download the latest NCBI snapshot and the latest USDA release into `data/raw/` (about 1.8 GB):

   ```bash
   ./pipeline/download.sh
   ```

   To limit the download to some organisms, set for example `ATLAS_ORGANISMS="Salmonella Listeria"`.

2. Build the processed files into `data/processed/`:

   ```bash
   .venv/bin/python pipeline/build_data.py
   ```

3. Restart the server.

The included files come from the NCBI snapshot of 13–15 Nov 2026 and the USDA release of 3 Sep 2026. A new download will pick up newer releases, so counts will differ slightly.

### What is in the data

| Organism | US isolates | With state | In a SNP cluster |
|---|---|---|---|
| Salmonella | 573,428 | 134,638 | 523,966 |
| E. coli / Shigella | 204,726 | 66,677 | 136,785 |
| Campylobacter | 102,031 | 63,288 | 88,527 |
| Listeria | 38,470 | 24,266 | 32,539 |

The data also includes 3.4M isolate × AMR gene calls (3,543 distinct genes) and USDA cash receipts for 50 states, 1990–2026, across 11 commodity groups.

### Derived fields (`pipeline/build_data.py`)

- **state**: taken from `food_origin` (for example `USA:CA`) when it is present, otherwise from `geo_loc_name`.
- **year**: the first four digits of `collection_date`.
- **source**:
  - Human clinical, Food, Animal or Environment, from `epi_type`, `source_type` and `IFSAC_category`.
  - Records with none of those (mostly FSIS meat and cecal samples) are classified from free-text `isolation_source` and `host` keywords.
  - About 11k records stay Unknown.
- **subsource**: the IFSAC food category, the animal species, or the environment type. Labels are standardized and the long tail is folded into "other".
- **AMR gene**: `AMR_genotypes` split on commas, with `=PARTIAL`/`=COMPLETE` suffixes removed.

## Architecture

```mermaid
flowchart LR
  subgraph Sources
    N[NCBI Pathogen Detection<br/>metadata + AMR + clusters]
    U[USDA ERS<br/>cash receipts]
  end
  subgraph Pipeline["pipeline/ (offline)"]
    D[download.sh] --> R[(data/raw/*.tsv, *.csv)]
    R --> B[build_data.py]
  end
  N --> D
  U --> D
  B --> P[(data/processed/<br/>isolates · genes · receipts .parquet)]
  subgraph Backend["backend/main.py (FastAPI)"]
    P --> DB[(DuckDB<br/>in memory)]
    DB --> API["/api/* JSON endpoints"]
  end
  subgraph Frontend["frontend/src (React + D3)"]
    API --> H[useApi hook]
    H --> S1[State surveillance]
    H --> S2[Isolate sources]
    H --> S3[SNP clusters]
    ST[Store: filters per page<br/>+ selected states / clusters] <--> S1
    ST <--> S2
    ST <--> S3
  end
```

### Components

| Component | Files | Role |
|---|---|---|
| Download script | `pipeline/download.sh` | Finds the latest NCBI snapshot for each organism and the latest USDA release, and downloads them into `data/raw/`. |
| Data build | `pipeline/build_data.py` | Joins NCBI metadata and cluster lists, derives state, year, source and subsource, splits AMR genes, aggregates USDA receipts, and writes three parquet files. |
| API server | `backend/main.py` | Loads the parquet files into an in-memory DuckDB database at startup. Each endpoint turns the request's filters into a SQL query and returns JSON. It also serves the built frontend. |
| App shell | `frontend/src/App.tsx`, `main.tsx` | Page tabs (State surveillance, Isolate sources, SNP clusters, About), the data-coverage widget and drawer, and the light/dark theme. |
| Shared state | `frontend/src/store.tsx` | One filter set and one selected-states list **per page**, plus the selected clusters. |
| Data access and helpers | `frontend/src/lib.ts` | `useApi` fetches an endpoint whenever its parameters change and keeps the previous result on screen while loading. Also number formats, color scales and sizing hooks. |
| Pages | `frontend/src/pages/States.tsx`, `Sources.tsx`, `Clusters.tsx` | Each page lays out its filter panel and its linked charts. |
| Reusable pieces | `frontend/src/components/` | US map (`USMap`), axes and legends (`Chart`), filter controls (`Controls`), tooltips, help popovers and the "How to use this page" strip (`Help`), and the coverage drawer. |

### How data flows from the source files to the views

1. **Offline:** `download.sh` fetches the raw files, and `build_data.py` cleans and joins them into `isolates.parquet` (one row per US isolate), `genes.parquet` (one row per isolate × AMR gene) and `receipts.parquet` (state × year × commodity).
2. **Server start:** `backend/main.py` loads the three files into DuckDB and adds a host-species column and an index on genes.
3. **On every filter change:** a page builds its parameters from the store (pathogen, sources, host, product, genes, years, how to combine years, normalization) and calls an endpoint through `useApi`. The server runs one aggregate SQL query and returns compact JSON. Cluster rankings are also cached in memory.
4. **Drawing:** D3 computes scales and layouts in each chart component, and React renders the SVG.

The main endpoints are:

| Endpoint | Used by |
|---|---|
| `/api/meta`, `/api/genes`, `/api/completeness` | Filter options, the gene search, and the coverage widget and drawer |
| `/api/state_rates` | Detection rate by state and year |
| `/api/gene_prevalence` | AMR gene prevalence with confidence intervals |
| `/api/gene_sources`, `/api/state_sources` | Source shares over time and sub-source treemaps |
| `/api/clusters/top`, `/api/clusters/network`, `/api/clusters/series`, `/api/clusters/{id}` | Cluster ranking, similarity network, discovery curves and correlation matrix, and cluster details |

### How the views are linked

- **Filters are per page.** Each page has its own filter panel at the top. Its settings apply to every chart on that page, and changing one page never changes another.
- **State surveillance:**
  - The map, ranked bars, discrepancy scatter and summary table share one set of **selected states**. Clicking a state in any of them selects it everywhere, and the yearly line charts below draw the selected states.
  - The three **view tabs** (Detection rate / AMR gene prevalence / Discrepancy) show one section at a time and set the map's coloring.
  - The detection threshold is shared by the ranked bars and the yearly lines. Dragging it in either updates both and the summary table.
- **Isolate sources:** states picked on the map decide which sub-source treemaps are drawn side by side.
- **SNP clusters:** the ranked bars, the similarity network and the comparison panels share one set of **selected clusters**. Clicking a cluster in either chart adds its discovery curve to the comparison panels and shows its details.
- **Selection rule everywhere:** a plain click selects one item, and Ctrl/⌘-click adds or removes items.
- **Coverage:** the header widget always summarizes the data for the current page's filters, and its drawer breaks that down further.

## Questions → views

| Question | Page | View |
|---|---|---|
| Which states report more isolates than a threshold, relative to their farm output? | State surveillance | Shared map (color by detection rate) + linear ranked bars with a draggable threshold line/handle |
| In which years was a state above that threshold? | State surveillance | Line chart per selected state, draggable horizontal threshold (synced with the ranked bars), years above listed in the summary table |
| How common is an AMR gene in each state? | State surveillance | Map (color by prevalence) + ranked prevalence with 95% Wilson CI + selected states vs national trend |
| Where do resistance prevalence and detection rate disagree? | State surveillance | Log scatter colored red/blue/gray by discrepancy threshold, flagged table, map coloring |
| Which SNP clusters gained the most isolates in the selected years? | SNP clusters | Ranked bars stacked by source, top-k stepper, draggable threshold |
| Which clusters rise and fall together over time? | SNP clusters | Correlation network (Spearman by default, Pearson optional) + detail panel + small multiples (peak marker) + correlation matrix |
| Which sources carry an AMR gene, and how has that changed? | Isolate sources | One line per chosen source (share among chosen / of all / count / carriage %) + sub-source treemap |
| How does the mix of sources differ between states? | Isolate sources | Map to pick states + one sub-source treemap per state, side by side |
| How much of the data has a usable date and state? | Header widget + Data coverage drawer | Summary for the current page's filters; drawer breaks it down by source, year, state provenance and date precision |

The filters on each page are grouped as Isolates / AMR / Time / Measure:

- **Normalize by**: economic output (receipts of a chosen commodity), species (each host species divided by its own commodity), or none.
- **Pathogen species**, **Host species** and **Food product**: checkbox dropdowns. Check several to combine them; nothing checked means all.
- **AMR gene(s)**: searchable checkboxes. Several genes means isolates carrying any of them; none means any AMR gene.
- **Isolate sources**: Food and Environment on the state page (clinical isolates rarely report a state); all sources on Sources and SNP clusters.
- **Collection years** and **Combine years by**: the year-range slider, and how yearly values are combined (sum, mean, median, min or max).

## Releases

| Tag | What it is |
|---|---|
| `v0.1.0` | First public demo |
| `v0.1.1` | Design and legibility fixes |
| `v0.2.0` | **Prototype used in the user study** |
| `v1.0.0` | **Final version**, with the changes made after the user study |

The changes from `v0.2.0` to `v1.0.0` respond to the user study: shorter chart titles with ⓘ explanations, hints showing where to click and drag, axis titles on every chart, view tabs on the State page, a single year filter in the filter panel, and Spearman correlation (with an optional Pearson toggle) for cluster similarity.

## AI use statement

We used **Claude Code** (Anthropic's coding agent, running Claude models) as an implementation assistant throughout the project. We used it to:

- write and debug code for the data pipeline, the FastAPI backend and the React/D3 frontend, following our own designs;
- revise the interface after the user study, based on the changes we chose from the study feedback;
- draft documentation, including this README, and set up the repository and releases.

The team made the design decisions: which tasks to support, which visual encodings to use, and which user-study findings to act on. We reviewed and tested all AI-generated code in the running application. No coding-agent instruction files (such as `CLAUDE.md` or `AGENTS.md`) were used during development, so none are committed.

## Third-party libraries and licenses

All libraries are open source. Versions are those pinned in `backend/requirements.txt` and `frontend/package-lock.json`.

### Python (backend and data pipeline)

| Library | Version | License |
|---|---|---|
| [FastAPI](https://github.com/fastapi/fastapi) | 0.163.1 | MIT |
| [Uvicorn](https://github.com/encode/uvicorn) | 0.54.0 | BSD-3-Clause |
| [DuckDB](https://github.com/duckdb/duckdb) | 2.0.0 | MIT |
| [NumPy](https://github.com/numpy/numpy) | 2.5.4 | BSD-3-Clause |
| [pandas](https://github.com/pandas-dev/pandas) | 3.1.1 | BSD-3-Clause |
| [PyArrow](https://github.com/apache/arrow) | 26.0.1 | Apache-2.0 |

Indirect Python dependencies: Starlette, click, idna, python-dateutil, python-dotenv and websockets are BSD-3-Clause; pydantic, pydantic-core, anyio, h11, httptools, uvloop, watchfiles, PyYAML, annotated-types, annotated-doc and typing-inspection are MIT; tzdata and opentelemetry-api are Apache-2.0; typing-extensions is PSF-2.0.

### JavaScript (frontend)

| Library | Version | License | Used for |
|---|---|---|---|
| [React](https://github.com/facebook/react) and React DOM | 19.3.1 | MIT | UI components |
| [D3](https://github.com/d3/d3) | 7.9.2 | ISC | Scales, axes, shapes, force layout, treemaps |
| [topojson-client](https://github.com/topojson/topojson-client) | 3.1.0 | ISC | Converting map topology to shapes |
| [us-atlas](https://github.com/topojson/us-atlas) | 3.0.1 | ISC | US state boundaries |

Build and development tools (not shipped in the app): [Vite](https://github.com/vitejs/vite) 8.3.8 (MIT), [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react) 6.3.0 (MIT), [TypeScript](https://github.com/microsoft/TypeScript) 7.0.2 (Apache-2.0), [oxlint](https://github.com/oxc-project/oxc) 1.93.0 (MIT), and the `@types/*` type definitions (MIT).

The indirect npm dependencies in the lockfile are all under MIT, ISC, Apache-2.0, BSD-3-Clause, MPL-2.0, 0BSD or the Unlicense, all of which are open-source licenses.

## Credits

Data comes from NCBI Pathogen Detection (please acknowledge NCBI and the submitting agencies) and USDA ERS Farm Income and Wealth Statistics (public domain).
