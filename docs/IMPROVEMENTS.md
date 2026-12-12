# Improvement areas

Findings from a review on 2026-12-12, in priority order.

## Status

| Area | Status |
| --- | --- |
| 1. Licensing | **Open** |
| 2. Startup time and memory | Solved in the new search dock. Unchanged in the original dock |
| 3. Bible data quality | Partly handled when the new search reads the files. The files are unchanged |
| 4. Repository size | **Open** |
| 5. Scripts and server | **Open**. Windows and Ubuntu installers added, untested on those systems |
| 6. Tests and automation | Search and Ubuntu server tests added. No CI |

Still to verify: the new search dock inside OBS, and both new installers on real Windows and Ubuntu computers.

## 1. Licensing (check first)

- The repository is public and contains full texts of translations that are normally copyrighted (for example NVI, NTV, RVR1960, LBLA, DHH).
- It also contains the compiled Firstfruits Studio dock, whose version string reads `1.5.3 (Coffee Version)`, the paid tier. There is no license file.
- The builder replaces attribution with "Converted from supplied OpenLP XMM file."

**Do:** confirm redistribution rights. Without them, make the repository private or keep only public-domain Bibles and let users add their own. Deleting files does not remove them from git history.

## 2. Startup time and memory

The dock loads all 21 Bibles (158 MB of JavaScript) every time it opens.

![Original dock: load time and memory](images/load-cost.svg)

Median of 3 runs, headless Chrome on an Apple M4 Pro, with the other Bible files blocked for the "KJV only" case. OBS and slower Macs will differ.

**Do:** let the installer choose which Bibles to install (small change: copy selected files and regenerate `index.html`). Loading on demand needs the dock sources.

## 3. Bible data quality

| Issue | Detail |
| --- | --- |
| Same text under three names | BLH, NBLH and NBDLH come from byte-identical `.xmm` files |
| Partial Bibles not labelled | BISV and BLS have an empty Old Testament; BLS also has 306 empty New Testament verses |
| Other empty verses | ERV 1084, BLA95 234, BJ 182 (some may be merged verses) |
| Inline markers | `[1]`-style markers begin some verses in NBJ, DHH and ERV. The dock has a "Strip Footnote References" setting |
| Confusing abbreviations | NTNVN, NVNI, RV1, TNELA instead of NTV, NVI, RVR1960, TLA |
| Unused inputs | 7 of the `.sqlite` files contain zero verses |
| Different book numbering | KJV and TLA list 78 books. KJV places `Esdras` between Ezra and Nehemiah |
| Duplicate verse numbers | NTV has 94 extra entries and NVI has 13 |

The new search dock drops `[1]` markers and empty verses, merges duplicate verse numbers and maps every Bible to the same 66 books, so it shows no apocryphal books.

**Do:** add a validation step to `build_bibles.rb` that fails on duplicate or mostly empty Bibles, and delete the empty inputs.

## 4. Repository size

![Disk use in MB](images/disk-use.svg)

**Do:** stop committing generated files that can be rebuilt, or publish them as release downloads. The six Bibles without sources must stay until they have one.

## 5. Scripts and server

- `build_bibles.rb` hard-codes the hashed bundle names, the webpack bootstrap and `index.html`. Use a template file.
- `.command` scripts use whatever `ruby` is on `PATH`, while the launch agent uses `/usr/bin/ruby`. Use `/usr/bin/ruby` everywhere, or add a `Gemfile` with `webrick`.
- `Open Bible Dock.command` and `Start OBS Bible Server.command` are nearly identical. Share one script.
- The installer opens the dock in the default browser, where it cannot control the OBS overlay. Print the URLs instead, or say so in the output.
- Server logs are never rotated.
- Three servers (Ruby, PowerShell, Python) must be kept in step. One cross-platform server would be simpler, but Windows would then need an extra install.

## 6. Tests and automation

Tests cover the macOS and Ubuntu servers and the search engine. The Windows server and the dock interfaces have no tests, and there is no CI.

**Do:** run the tests in GitHub Actions on macOS, Windows and Ubuntu, add builder tests with a small sample Bible, and add a `.gitignore` (`.idea/` is currently untracked).
