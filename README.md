# Taxonomy Manager

A desktop application for the day-to-day work of describing novel prokaryotic
species: planning the polyphasic experiments, tracking the checklist, keeping
the taxonomic record up to date, and turning the results into manuscript
tables and drafts.

Built for the Environmental Microbial Biotechnology Laboratory (EMBL),
Chung-Ang University, and released here for other taxonomy groups to use.

**v1.0.0** · Electron · Windows (macOS and Linux run from source) · Korean & English UI

![Dashboard](docs/screenshots/01_dashboard.png)

---

## What it does

| | |
|---|---|
| **Experiment schedule** | Start dates and read-out dates for each of 22 checklist items in 5 groups, on a calendar, with overdue and due-today lists and optional e-mail reminders. |
| **Checklist matrix** | Progress per strain and per project, shown as a strain × item matrix; a click cycles an item through not started → in progress → done → not applicable. |
| **Taxonomic record** | LPSN status for a genus or family (validly published · correct name, child taxa, names published within the last year) with a user-set baseline date, so any change since that date is flagged in red. |
| **New papers** | PubMed queries restricted to the taxonomy journals listed in Settings, refreshed daily at 09:00. |
| **Strain data** | Phenotype and culture data, photos, tables and files per strain, with a comparative table across the strains of a project. |
| **Publication table** | Builds a *Table 2. Differential phenotypic characteristics…* in the usual journal layout: rows with identical results merged, shared characteristics moved into the footnote, `na` for missing data. Values for reference strains can be extracted from their papers (PDF) by an AI model, each with the sentence and page it came from. |
| **Manuscript review** | A rule-based check that compares the manuscript with the entered data (strain numbers, accessions, deposit numbers, growth ranges, G+C) and finds notation slips and missing Fig./Table/reference numbers, plus an optional AI review of data–text mismatches. |
| **Drafting** | Introduction and other sections drafted from the taxonomic record and the attached reference papers, section by section, with `[REF]` left wherever a citation is still needed. |
| **PhycoInteract** | Imports the results of [PhycoInteract](#phycointeract) at genus level: genes detected per category compared across the strains of a project, function completeness and the gene list per strain. |
| **Lab sharing** | Checklist progress and paper status written to a shared folder (OneDrive, NAS) for everyone who opts in. Results, photos, manuscripts and AI conversations are never shared. |
| **Command notes** | The Linux and R commands used for taxonomy, kept beside the data. |
| **Journals & links** | Impact factor, percentile, rank and ISSN of the taxonomy journals, and the databases and tools used most. |

<p align="center">
  <img src="docs/screenshots/02_checklist_matrix.png" width="49%">
  <img src="docs/screenshots/06_publication_table.png" width="49%">
</p>

## Install (Windows)

Download the latest pack from the
[Releases page](https://github.com/jmkim2/taxonomy-manager/releases).

1. Extract **the whole archive** and run `install.bat`.
   The program is copied to `%LOCALAPPDATA%\Programs\TaxonomyManager` and a
   shortcut is created; administrator rights are not needed. The program is not
   code-signed, so SmartScreen asks for *More info → Run anyway*.
2. On first start, choose a data folder. Everything is stored there as files:
   `db.json`, `attachments/`, `refs/` and a daily backup in `backups/`.
   A folder inside OneDrive lets you open the same data on another PC — but do
   not edit it from two PCs at once.

## Run from source

```bash
git clone https://github.com/jmkim2/taxonomy-manager.git
cd taxonomy-manager
npm install
npm start            # Windows, macOS, Linux
npm run pack:win     # builds dist/TaxonomyManager-win32-x64
```

Node.js 18 or newer. Electron 33 is pulled in by `npm install`.

## AI models (optional)

Everything except the AI features works without a key. Gemini, Claude and
OpenAI models are supported; the key is entered in Settings and stored
**encrypted on that PC only** (Windows DPAPI via Electron `safeStorage`), never
in the data folder and never in the shared folder. Anything a model writes or
extracts is shown with the warning that it has to be checked against the
original data.

## PhycoInteract

The genome-analysis tab reads the output folder of **PhycoInteract**, a
command-line tool for finding algae–bacteria interaction genes. It expects the
TSV files that tool writes (`pathway_summary`, `category_summary`,
`gene_matrix`, `gene_copies`, `kegg_module_summary`, `hits`). Point the tab at
the result folder of each strain and the summary is built from the files
themselves — nothing is recomputed.

## Data, privacy and security

* All research data stays on your own machine, in the folder you choose.
* The lab-sharing folder receives only names, strain numbers, item status,
  progress, read-outs due within 14 days, and — if ticked — the paper list.
* API keys and the SMTP password are encrypted per PC; they are not part of
  the data folder, the shared folder or this repository.
* A screen lock (PBKDF2) can be set. It locks the window; it does not encrypt
  the files, so protect the folder itself as well.
* The public source ships with a small demo dataset (`renderer/seed.js`) and
  no built-in admin code: the first code entered in the admin dialog becomes
  the code for that PC.

## Language

The interface is Korean by default and switches to English with the KR/EN
toggle beside the help button; the per-screen help is translated as well.
Data you type is never translated.

<p align="center"><img src="docs/screenshots/10_dashboard_en.png" width="80%"></p>

## Credits

Taxonomy Manager — Jeong Min Kim, Environmental Microbial Biotechnology
Laboratory (Prof. Che Ok Jeon), Chung-Ang University.
MIT licensed; see [LICENSE](LICENSE). The bundled Pretendard font is under the
SIL Open Font License 1.1 (see `renderer/fonts/NOTICE.txt`).

LPSN, PubMed, and the journal data accessed by this program belong to their
respective providers and are subject to their own terms of use.

---

[한국어 안내 →](README.ko.md)
