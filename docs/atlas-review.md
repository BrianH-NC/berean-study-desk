# BSD 1.40.0 — Atlas & Timeline release review

**Status:** Local review candidate; no production merge or database changes. Built on the pending 1.39.2 Study scripture/footnote capture changes. Live main was verified at v1.39.0 (`85fe099403d21b1312037e6743068b78b6627edd`) at preparation time.

## Review checklist

1. **Atlas:** open Atlas & Timeline in the sidebar or phone More menu. Select Divided Kingdom, zoom or pan, choose Jerusalem or Samaria, check Scripture and source links. Try All periods, another map extent, the uncertainty filter, and a journey under Map layers & journeys.
2. **Timeline:** select Timeline; compare Judah and Israel on parallel tracks. Select Uzziah, Manasseh, or Hezekiah. Confirm a date and source are displayed and that Show on map highlights related geography. Select a patriarchal or Exodus period to see relative chronology rather than asserted absolute dates.
3. **Reading context:** in Bible Study or a saved Study Session, select a passage such as 2 Chronicles 26 and open Biblical Maps or Timeline. Open a record in a new tab; return to the original Bible reader. Repeat with an imported Study section and Scripture popup. The existing reader stays mounted.
4. **Archaeology:** open Archaeology and select the Mesha Stele or Sennacherib's Annals. Check the catalog, institutional source link, interpretive qualifications, related Scripture, and linked geography.
5. **Research workflows:** select an atlas record, save it as a resource note, then add the same saved note to a Research Project. Confirm the project and note link back to the record. Look for related Library and Studies records and try global Search for a place, king or artifact.
6. **Review tools:** bookmark a record, save and restore a named map view, use the bookmark filter and Print / PDF. Repeat the navigation and map/record selections in tablet and phone layouts. Bookmarks and views are stored in the current user's browser, not synced across devices.

## Preservation and scope

- No new or changed database tables, migrations, Edge Functions, or existing user data.
- Existing source-note and project-link services handle explicit captures; library suggestions use owner-scoped, read-only queries.
- Bundled initial collection: 102 place/region/physical profiles, 81 timeline records, 5 schematic biblical journeys, 7 sourced archaeological objects.
- Region markers identify representative centers, not reconstructed historical borders; route lines are not exact historical roads. Chronology and disputed sites are qualified. The collection can be extended incrementally; it is not exhaustive.
- `atlas-data.md` contains attribution and editorial method.

## Validation

- Production build passed.
- 398 automated tests passed, including map/timeline selection, zoom, context dialog, note capture, existing project linking, and preserved reading DOM in a simulated DOM environment.
- New Atlas source and tests pass targeted lint.
- Browser-based visual and real signed-in account checks remain pending; no production account writes were performed. Vite reports existing bundle-size warnings and the local repository mirror omits some pre-existing decorative asset files.
