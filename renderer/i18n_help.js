'use strict';
// ───────────────────────── Help text (English)
const HELP_EN = {
  dash: ['Dashboard', [
    ['What this screen shows', 'Read-outs due today, overdue checks, anything due within seven days, and the progress of every strain by project.'],
    ['+ Add experiment', 'Pick a project, one or more strains, an experiment and a start date. Read-out dates are filled in from the defaults for that item and can be edited — e.g. 7, 14 and 21 days for anaerobic growth.'],
    ['Upload strain-info PPT', 'Choose a .pptx that contains a Checklist table. New strains and changed values are shown first; only what you tick is applied.'],
    ['Read lab-notebook photo', 'Needs an API key. The AI reads strain numbers, items, dates and results from the photo and proposes them in a table. Handwriting can be misread, so check every row against the notebook.'],
    ['Schedule check boxes', 'Tick a read-out once you have done it and it leaves the list. Click a strain name to open its checklist.'],
    ['Progress cards', 'The large number is the percentage of checklist items finished. The small chips below are the items themselves: green done, amber in progress, grey not started, dashed not applicable. Hover a chip for its name and status. Use the arrow in the project bar, or Collapse all, to fold the cards away.'],
    ['Reclassification', 'Tick this for a strain whose paper also proposes a reclassification and write what it is (e.g. Genus A → Genus B comb. nov.). It is passed to the AI review and the journal suggestion.'],
  ]],
  projects: ['Projects & strains', [
    ['What a project is', 'The set of novel candidates and reference type strains that will appear in one paper. Click a card to open it.'],
    ['Creating one', 'Use + Project for an empty one, or Upload strain-info PPT to build projects and strains from a Checklist table.'],
    ['Deleting', 'Delete on the card, or Delete project inside the project. Its strains and schedule go with it; attachments stay in the data folder, and yesterday\u2019s state is still in the backups folder.'],
  ]],
  'project:matrix': ['Checklist matrix', [
    ['Reading it', 'Rows are checklist items, columns are the novel candidate strains — the same layout as the Checklist table in your PPT.'],
    ['Changing a status', 'Each click on the dot moves it through not started → in progress → done → not applicable. Items marked not applicable are left out of the percentage.'],
    ['Editing values', 'The text in each cell comes from the strain\u2019s Data tab. Click the strain name to go there.'],
  ]],
  'project:info': ['Project & strains', [
    ['Project', 'Entering a target genus (e.g. Vibrio) registers it automatically in the Taxonomy & new papers tab. The target journal is used for drafts and journal suggestions.'],
    ['Adding strains', '+ Novel candidate is a strain you are describing; + Reference strain is a type strain for comparison. Strain number e.g. AB12-3, species name e.g. Vibrio exemplum.'],
    ['Excluding from sharing', 'Untick "include in lab sharing" to keep this project out of the shared folder.'],
  ]],
  'project:geno': ['Genomics (PhycoInteract)', [
    ['Linking results', 'Run PhycoInteract on Linux, then load its output folder (phycointeract_out). Every genome in that run is mapped onto the strains of this project at once; names that look alike are matched for you. Running the whole genus — novel candidates and reference strains together — works best.'],
    ['Run command', 'Show run command builds the command for this project; copy it or keep it in your command notes.'],
    ['What you see', 'The first table compares how many interaction genes each strain has per category. Choose a strain below it for that strain\u2019s function completeness (core genes detected / total), gene list with status and locus tags, and complete KEGG modules.'],
    ['Using it in the paper', 'Write a Results paragraph (AI) drafts the section in the order vitamins → nitrogen metabolism → growth regulators → iron → polysaccharide degradation → colonization → pathogenicity, and stores it under Journal & drafts. Comparison table builds a table of function completeness you can paste into Word.'],
    ['Caveat', 'Every call is a candidate homologue found by sequence similarity, not a verified function. Write "encodes genes for" or "has the genetic potential to", not "produces".'],
  ]],
  'project:watch': ['Taxonomy & new papers (project)', [
    ['Automatic', 'The project\u2019s target genus is registered and looked up in LPSN and PubMed. Add neighbouring genera or the family in the box above.'],
    ['Introduction draft', 'Draft Introduction (AI) writes the section from the LPSN record, the PubMed list and any reference PDFs you added under Journal & drafts. It is saved there.'],
    ['Baseline date', 'Set a date and the current LPSN list is compared with the record from that date. If the set of validly published, correct names has changed, a red box lists what was added or removed and the rows are marked.'],
    ['LPSN', 'The number in the green box is how many child taxa are both validly published and the correct name. Bold names were validly published within the last year.'],
    ['PubMed', 'Only papers in the candidate journals from Settings are searched. NEW marks papers that appeared since the last check; Mark all seen clears them. Refreshed daily at 09:00.'],
  ]],
  'project:compare': ['Comparative data', [
    ['Entering results', 'Each click moves a cell through na (no data) → + → w (weak) → –. Characteristics that differ between strains are marked Diff.'],
    ['Fatty acids', 'Add a row, type the name (e.g. C16:0, Summed feature 3) and the percentage for each strain. Use "-" for not detected and "tr" for a trace. Anything above the Major threshold (5% by default) is shown in bold.'],
    ['Caveat', 'A cell you never touched stays na and appears as na in the table. Reference values can be filled from the original paper in the Publication table tab.'],
  ]],
  'project:pub': ['Publication table', [
    ['What it builds', 'A table in the form "Table 2. Differential phenotypic characteristics between strains A and B and their closely related type strains of the genus C", with its footnotes. Characteristics with the same result are merged into one row and anything shared by every strain moves into the footnote sentence.'],
    ['Strains and sources', 'Values for the novel strains come from the Data and Comparative data tabs. For reference strains use Extract from paper PDF (AI): the proposed values are shown with the sentence and page they came from, and only what you tick is applied. The "empty" count is how many cells would stay na.'],
    ['Citations', 'Type the reference number used in your manuscript (e.g. [3]) for each reference strain; it is appended in the Taxa footnote.'],
    ['The asterisk footnote', 'Tick "tested under the same conditions" only if you ran the tests on the reference strains yourself. The app warns you when literature values are mixed in.'],
    ['Into Word', 'Copy the table and paste it into Word. Check every value against the raw data before submitting.'],
  ]],
  'project:ms': ['Manuscript & review', [
    ['Loading the text', 'Load a .docx or paste the text. The original file is never modified.'],
    ['Rule check', 'Works without AI: compares strain numbers, accessions, deposit numbers, growth ranges and G+C against the manuscript, and looks for style slips and missing Fig./Table/reference numbers.'],
    ['AI review', 'Looks for mismatches between the data and the text, weak reasoning and omissions. Needs an API key.'],
    ['Working through findings', 'Mark a finding Resolved once handled. Both checks can miss things and can be wrong, so verify each one.'],
  ]],
  'project:chat': ['AI discussion', [
    ['How it works', 'The project\u2019s data (and the manuscript, if ticked) go with every question. For example: "what would a reviewer attack in the differential characteristics paragraph?"'],
    ['Options', 'Turning off "include manuscript" sends the data only and costs fewer tokens. "Use web search" lets the model look up recent literature and cite its sources.'],
  ]],
  'project:draft': ['Journal & drafts', [
    ['Journal fit', 'Assesses the draft and the data and suggests one of the candidate journals from Settings. Select sets it as the target journal.'],
    ['Reference PDFs', 'Add papers published in the target journal and the draft follows their structure and notation (up to five).'],
    ['Section drafts', 'Choose a section and press the button. Values missing from the data are marked [데이터 필요] and places that need a citation are marked [REF]. All drafts can be saved as a Word file.'],
  ]],
  'strain:data': ['Strain — data', [
    ['Format', 'The grey text in each box is an example. For a range write the range and the optimum in brackets, e.g. 10–30 (25).'],
    ['Where it is used', 'In the checklist matrix, the publication table, the rule check and every AI draft. Hydrolysis, API 20NE and fatty acids are entered in the project\u2019s Comparative data tab.'],
  ]],
  'strain:check': ['Strain — checklist & schedule', [
    ['Starting an experiment', '▶ Start today starts it today and adds the read-out dates. Use + Add experiment for another date, or Plan several items to set up many at once.'],
    ['Read-outs', 'The chips carry a tick box to mark one done, × to delete it and + to add one. Overdue read-outs are red.'],
    ['Finishing', 'Write the result in the right-hand box and set the status to done; the percentage follows. The default incubation time (N) is what the read-out dates are counted from.'],
  ]],
  'strain:att': ['Strain — photos & files', [
    ['Adding', 'Drag files in, paste a screenshot with Ctrl+V, or use Choose file. Files are copied into the attachments folder of your data folder.'],
    ['Organising', 'Give each file a category (colony, TEM, API 20NE …), a checklist item, a date and a caption. Click a category above to filter.'],
    ['Deleting', 'Deleted files are moved to the _trash folder, not erased.'],
  ]],
  cal: ['Schedule', [
    ['The calendar', 'Grey is a start, blue a read-out, red an overdue read-out.'],
    ['Editing', 'Click an entry to mark it done, move it or delete it.'],
    ['Adding', 'Use + Add experiment to pick strain, item and start date.'],
  ]],
  watch: ['Taxonomy & new papers (all)', [
    ['What it is', 'Every taxon registered in any project on one screen. Click a project name to open its own tab.'],
    ['LPSN and PubMed', 'Same as the tab inside a project. Refreshed every day at 09:00.'],
    ['AI summary', 'Searches the web for recent novel species and reclassifications in that taxon. Needs an API key; check the sources yourself.'],
  ]],
  lab: ['Lab sharing', [
    ['Papers', 'Add a paper for each manuscript in preparation, submitted, under review, accepted or published. Changing the status updates the counts above, and members who have agreed to share see each other\u2019s lists.'],
    ['Getting started', 'Enter your name, choose a folder your lab shares (OneDrive, NAS) and turn sharing on. Everyone has to point at the same folder.'],
    ['What is shared', 'Your name, strain numbers, checklist statuses and progress, read-outs due within 14 days and — if you leave it on — your paper list. Results, photos and manuscripts are never shared.'],
    ['Stopping', 'Turning sharing off deletes your file from the shared folder.'],
  ]],
  cmds: ['Command notes', [
    ['Adding', 'New command, then title, type (bash, R, python), tags and the command itself. Several lines are kept as they are.'],
    ['Finding and using', 'Search by title, tag or content, or filter by type. Copy puts the command on the clipboard.'],
    ['Folding', 'Click the title or ▾ to fold a command away; Collapse all and Expand all do the lot. The folded state is saved.'],
    ['Where it lives', 'In db.json in your data folder, so it follows you to another PC. It is not part of lab sharing.'],
  ]],
  links: ['Links', [
    ['Journals', 'Impact factor, percentile, rank, ISSN and homepage for the taxonomy journals. Every cell is editable, and Look up current IF searches the web for the latest JCR values. Impact factors are Clarivate JCR data, they are licensed and they change every year, so confirm them in JCR before you submit.'],
    ['Using the links', 'Click a name to open it in your browser.'],
    ['Editing', 'Add your own under Add link and remove any row with Delete. Restore the default list brings back the original set.'],
  ]],
  settings: ['Settings', [
    ['Data folder', 'Everything is stored here as files, with an automatic backup once a day.'],
    ['AI', 'Choose Gemini, Claude or GPT, save the API key and press Test connection. List available models fills in the model ID.'],
    ['Automatic refresh', 'Turns the daily 09:00 LPSN and PubMed refresh on or off and sets how many years of PubMed to search.'],
    ['Colours', 'Pick the menu, accent, card and progress-bar colours, or start from one of the presets.'],
    ['Reminder e-mail', 'Enter the address and your own SMTP server, account and app password, then press Send a test now. The daily 09:00 mail only goes out while the program is running.'],
    ['Strain-info PPT', 'Download the Checklist template, fill in the table and upload it to create strains.'],
    ['Password lock', 'Asks for a password when the program opens. You can change or remove it if you know the current one. It locks the screen; it does not encrypt the files.'],
    ['Reset settings', 'Puts the settings back to their defaults. Strains, schedules and manuscripts are untouched.'],
    ['Erase all data', 'Deletes every project, strain, schedule, manuscript and command note. It asks twice; the previous state is left in the backups folder and attachments in _trash.'],
  ]],
};
