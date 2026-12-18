## product server [INTRODUCED]
WHAT: The page and /api live in server.ts. The agent channel calls the same bot/lib.
WHY: Hosting answers channel routes with 202 before the handler finishes, so the page cannot wait on that response.

## github optional [INTRODUCED]
WHAT: URL scans store law.lock locally. Repo scans, issues and PRs need a GitHub App installation.
WHY: Customers can scan a site without connecting GitHub. A fixed githubChannel watch list cannot see customer repos.

## changes feed [INTRODUCED]
WHAT: Delta calls GET /changes?since=&limit=&coll=Bundesnormen. Replay of BGBl. I Nr. 59/2026 uses GET /norm when the feed has no row.
WHY: The live feed is the nightly log (log_from), not every historical ikra. The log starts with the next RISmax update. An empty log must not invent rows.

## judgment [INTRODUCED]
WHAT: The starter catalog (§ 8 FAGG, § 13a FAGG, Art. 13 DSGVO) is judged in code from the fetched norm and the extracted facts. New feed rows are judged against the stored summary. The agent instructions cover the same questions when a model turn runs.
WHY: The page has to return a report without a model credential. Relevance of a new norm still starts from the summary, not from a fresh legal essay.

## crawl [INTRODUCED]
WHAT: The website crawl follows same-origin links from every page, depth 2, cap 24. Legal and checkout URLs go first, in a stable order. A failed subpage does not abort the scan. The order button is the best checkout candidate, not the first button. Datenschutz, Impressum and AGB are read and compared with the forms and with each other.
WHY: Reading only the first page made repeat scans miss subpages and pick a different button. The policy has to match the offer.

## angaben [INTRODUCED]
WHAT: Answers sit on the finding. Angaben lists pages, facts and answers. Rejected facts stay rejected and the catalog is judged again from them. A website project can keep a linked repo. Replay sits on the delta page.
WHY: The scan is the project's memory. The user has to correct it without a second project.

## pr gate [INTRODUCED]
WHAT: A PR needs one code location, a judgment that the norm states the wording, and a green test run. No check that the new wording is a substring of the norm. Never merge.
WHY: The substring check was rejected as overfitting. Missing tests stay an issue.
