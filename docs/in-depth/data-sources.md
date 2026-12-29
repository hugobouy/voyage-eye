# Data sources

Checked 2026-12-27. This is a reading of published terms, not legal advice.

## Is there a European standard?

Yes for the format, no for the API. EU rules require each member state to run a **National
Access Point** (NAP) where transport data is published. **NeTEx** is the European timetable
format and **SIRI** the real-time one. In practice most operators also, or only, publish
**GTFS**, which is simpler. Great Britain is outside this system.

To add a country: find its NAP, take GTFS if it exists, otherwise NeTEx.

## Timetables

| Country | Source | Format | Licence | Notes |
|---|---|---|---|---|
| France | [SNCF: TGV, Intercités, TER](https://transport.data.gouv.fr/datasets/horaires-sncf) | GTFS, NeTEx | ODbL | About 5 months ahead. No shapes. Real time covers the next 60 minutes only |
| France | [Trenitalia France](https://transport.data.gouv.fr/datasets/horaires-des-trains-trenitalia-france) | GTFS | Licence Ouverte 2.0 | No shapes |
| France, Spain | [Renfe international AVE](https://transport.data.gouv.fr/datasets/horaires-ave-espagne-france) | GTFS | Licence Ouverte 2.0 | About 1 month ahead. On 27 December 2026, all its trains were also in the feed below |
| Cross-border | [Eurostar](https://transport.data.gouv.fr/datasets/eurostar-gtfs-plan-de-transport-et-temps-reel) | GTFS | Licence Ouverte 2.0 | Shapes on some trips |
| Spain | [Renfe AVE, long and medium distance](https://data.renfe.com/dataset/horarios-de-alta-velocidad-larga-distancia-y-media-distancia) | GTFS | CC BY 4.0 | Updated daily, about 1 month ahead. Commercial use allowed. No shapes |
| Spain | Ouigo España, on the [Spanish NAP](https://nap.transportes.gob.es/licencia-datos) | GTFS | Ministry open data licence | Commercial use allowed. NAP downloads appear to need a free API key |
| Spain | Iryo | None found | – | Manual entry |
| Italy | [Trenitalia, on the Italian NAP](https://www.cciss.it/nap/mmtis/public/en/catalog/Dataset/1077621) | NeTEx | Marked "No licence – No contract" | Read by the app. See below |
| Italy | [Italo, on the Italian NAP](https://www.cciss.it/nap/mmtis/public/en/catalog/Asset/1814124) | NeTEx | Marked "No licence – No contract" | Read by the app. See below |
| Italy | [Trenord](https://www.dati.lombardia.it/) | GTFS | CC BY 4.0 | Regional trains in Lombardy |
| Great Britain | [Network Rail open data](https://www.networkrail.co.uk/who-we-are/transparency-and-ethics/transparency/open-data-feeds/network-rail-infrastructure-limited-data-feeds-licence/) | CIF or JSON schedule | Open Government Licence | Commercial use allowed. Get it from the Rail Data Marketplace, see below. Not opened yet |

**Countries of each timetable** (checked 2026-12-28, by reading the copies for 11 February, 10 June, 16 September and 29 December 2026).
Shown by the app in "What is covered".

| Timetable | Trains inside | International trains also stop in |
|---|---|---|
| SNCF | France | Belgium, Germany, Italy, Luxembourg, Spain, Switzerland |
| Trenitalia France | France | Italy |
| Eurostar | – | Belgium, France, Germany, Great Britain, Netherlands |
| Renfe | Spain | France, Portugal |
| Renfe international | Spain (two AVE, Madrid – Barcelona) | France |
| Trenitalia | Italy, and France between Paris, Lyon and Marseille | Austria, Germany, Switzerland |
| Italo | Italy | – |

A few trains stay inside a country of the last column, and the app leaves them out of this list, but not of the search: SNCF Kehl – Offenburg
and Luxembourg – Rodange, Trenitalia Lugano – Zürich and Brig – Basel, Trenitalia France Oulx – Milan.

### Italy, open points

- **Coverage: settled.** The official file of 18 December has 774 Frecciarossa, 32 Frecciabianca
  and 15 Frecciargento entries, plus Intercity and regional trains.
- **Licence, checked 2026-12-29.** The access point marks both files "No licence – No contract" and shows no other terms. All we
  found says that they may be reused:
  - The [European catalogue](https://www.its-platform.eu/wp-content/uploads/ITS-Platform/AchievementsDocuments/NAP/EU%20EIP_Coord.%20Metadata%20Catalogue_v2.0_191115.pdf)
    that defines this label (2.2.7.1) uses it for data without a contract or a licence to agree on. It is also the value
    selected by default, so an operator may not have chosen it.
  - The office of the Ministry that runs the access point (DGSSA, Div. 4) answered [zugx](https://github.com/simon04/zugx/blob/bb52c0bf9e79343c1a70676b0189634e560f004e/docs/licence-requests/it-trenitalia-cciss.md)
    on 7 December 2026: the data can be downloaded and used free of charge, without a licence agreement, and the source must be named. The
    project publishes the whole reply. [TrainRadar](https://github.com/StructuralWizard/TrainRadar/pull/94) reports the same answer, of 24 November.
  - [Regulation (EU) 2017/1926](https://eur-lex.europa.eu/eli/reg_del/2017/1926/oj), article 8, requires that such data can be reused.
  - **Open point, to know** (accepted by the owner on 2026-12-29, without asking the Ministry ourselves): the reply does not mention commercial use, though it sets no limit, and Trenitalia itself has not answered zugx. An association
    has asked the Ministry [which licence applies](https://github.com/dataciviclab/data-advocacy/issues/57). On 29 December 2026 the Ministry sent the
    request back for its form only (no signature, no identity document), without an answer on the licence. It will be sent again, so an answer
    can come later than 17 January 2027: look at it then. If the answer is no, Italian trains go back to manual entry.
  - The credit names the operator, the access point and its address, and says nothing about a licence.
- **Trenitalia file, read 2026-12-27.** Published 18 December, valid from 19 December to 12 June 2027. About 6,200 trains
  on a weekday and 3,600 on a Sunday: high-speed, Intercity, night, regional and suburban trains, and the whole route of the
  trains to France, Switzerland, Germany and Austria. It names one operator only, Trenitalia. Trenord's trains are not in it:
  no direct train from Milan to Bergamo, for example.
- **Excluded (D1):** the ready-made BusOne Trenitalia GTFS. It is
  [non-commercial only](https://proxy.busone.app/#data-terms). (Its Italo feed is
  listed as free for commercial use too.)
- **Avoid:** the unofficial ViaggiaTreno endpoints. No published terms found, and they
  refused our request.

- **Italo file, read 2026-12-27.** Published 26 December, valid to 12 June 2027. 66 stops, all with coordinates. 122 train
  numbers and 20 coach numbers, 80 to 120 trains a day. It has about twice as many entries, because many describe a
  journey with a change (see below).
- **Traps** of both files are listed in [reference journeys](reference-journeys.md).

### Great Britain: where to get the schedule

Checked 2026-12-27. Network Rail's own site is limited to 1,000 users and refuses new accounts. The same
organisation publishes [NWR Schedule](https://raildata.org.uk/dataProduct/P-dbd92416-2f09-4f72-ad42-d53bbfec50f3/overview)
on the Rail Data Marketplace: a file updated nightly, under the Open Government Licence v3. Individuals can
register; requests are reviewed in 1 to 2 working days. The file format has not been checked.

### Great Britain: not using gb-transit

[gb-transit](https://planarnetwork.github.io/gb-transit/) is convenient, but its data comes from the Rail
Delivery Group, whose licence template describes a non-transferable licence with a fee. We have not
read it in full. Network Rail's feed is openly licensed, so it is the better base.

## Past journeys

| Source | Covers | History | Terms |
|---|---|---|---|
| Our own snapshots | All countries | From the day we start | Those of each feed |
| [Transitous archive](https://zenodo.org/records/24858425) | All four countries, varying by month | Monthly from 2026-01-19. See below | Those of each feed |
| [Realtime Trains API](https://www.realtimetrains.co.uk/about/developer/) | GB, observed times | Free: 14 days. £29/month: 31 days. £99/month: up to 365 | Free tier is non-commercial, so excluded (D1). £4/month tier allows ads |
| National Rail HSP | GB, observed times | Reported: nothing before June 2026 | Free account. Moving to the Rail Data Marketplace |

### What we take from the archive

Checked 2026-12-27. `node scripts/archive.mjs` puts the usable copies in `data/archive`: 59 files, 56 MB (2026-12-29). It reads the
`catalog.csv` of each record, downloads only the part of the large files that holds our feed, and checks its SHA-256.
Running it again adds what is new and never changes what is there.

The archive is [two series](https://doi.org/10.5281/zenodo.24837569) of monthly records: feeds cleaned by Transitous, from
19 January 2026, and [feeds as published](https://doi.org/10.5281/zenodo.24841930), from 12 October. We take the second
when both have the same day. There is no cleaned record for November.

**A copy is used only if the catalogue says it came from an address listed in `scripts/sources.json`.** The name is not
enough. New addresses must be checked and added by hand.

| Feed | Where the archive got it | Copies |
|---|---|---|
| SNCF | data.gouv.fr, two addresses. The first, used until February, no longer exists; the catalogue names SNCF and ODbL | 6, from 29 December 2025 to 2 August 2026 |
| Trenitalia France, Eurostar, Renfe international | data.gouv.fr, which leads to the operators' files | 13 each, 19 January to 4 December |
| Renfe | Spanish national access point, file 1098, in every month | 13, 19 January to 4 December |
| Trenitalia | The Italian access point's file, [only repacked as a ZIP](https://github.com/public-transport/transitous-trenitalia-preprocessor) | 1, of 27 May (in the September and October records) |
| Italo | Not in the archive | None |

Not used:

- **BusOne's Trenitalia GTFS** (records of October 12, November and December): non-commercial (D1).
- **SNCF NeTEx** (from September): changed by a third party, and we do not read that format.
- **SNCF, 1 March:** the file has a quarter of the trains, 2,600 a day instead of 11,000. It would hide those of the copy
  before it, which covers these dates.
- **Rows without an address** (SNCF and Trenitalia in October 12 and November): the same files are in earlier records, or
  one day apart.
- **gb-transit**, the only dedicated rail feed for Great Britain, in December only.

**Licence of the Spanish copies.** Renfe's CC BY 4.0, and also that of the
[access point](https://nap.transportes.gob.es/licencia-datos): commercial use allowed, with the words "Powered by MITRAMS"
and a link. The credit of Renfe says so.

The folder has the date Transitous got the file (`source_last_modified`), and the date of the record if there is none.
So far all copies have one.

### Dates covered

With the archive and the first daily copies, checked 2026-12-27 by reading every copy (every third day for Trenitalia). The lowest numbers are weekends and
holidays.

| Feed | Dates with trains | Trains a day | Holes since 1 January 2026 |
|---|---|---|---|
| SNCF | 29 December 2025 to 12 December 2026, then from 26 December | 5,400 to 11,400 | 13 to 25 December |
| Trenitalia France | From 18 January | 12 to 29 (4 on 1 May) | 1 to 17 January |
| Eurostar | From 19 January | 87 to 144 (45 on 25 December) | 1 to 18 January |
| Renfe | From 18 January | 870 to 1,740 | 1 to 17 January |
| Renfe international | From 18 January | 2 to 10 | 1 to 17 January |
| Trenitalia | 23 May to 12 December, then from 19 December | 3,500 to 6,500 | 1 January to 22 May, 13 to 18 December |
| Italo | From 26 December | 80 to 120 | 1 January to 25 December |

A date between two copies uses the older one, up to five weeks old, so late changes are missing. SNCF is further from
the truth: January to 4 April comes from the copy of 29 December, and August to 12 December from the one of 3 August.
(That one was saved by hand. A new installation gets the one of 2 August, nearly the same.)

## Not used as a backend: Transitous

[Transitous](https://transitous.org/api/) is the closest thing to one free European API, and
it covers our countries. It allows only non-commercial, open-source, light use, asks for contact
details on each request, and promises no availability. Good for comparison, not to depend on.

## Tracks, maps, stations

| Need | Source | Licence |
|---|---|---|
| Rail network | OpenStreetMap extracts from [Geofabrik](https://download.geofabrik.de/europe.html) | ODbL |
| Base map | [OpenFreeMap](https://openfreemap.org/) | Free including commercial use. Data ODbL, map design CC BY 4.0 |
| Station names, positions and identifiers | [Trainline stations](https://github.com/trainline-eu/stations) | ODbL |
| Ferry ports | Our own list, `src/providers/ports/list.ts`, with positions from [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) | CC0 |

**Small maps of the looks** (`src/web/map-looks`). Five pictures of the coast from Marseille to Toulon, made on 2026-12-28 from OpenFreeMap by our own
rendering, with `scripts/map-looks.mjs`. Like a video, each is a "produced work" under the ODbL. Data © OpenStreetMap contributors
(ODbL), © OpenMapTiles, map design CC BY 4.0 with our colours. The credit is shown below them on the route
map. On the tab Video it is in the preview beside them, which has the same sources and always shows it.

**Ferry ports** (checked 2026-12-27). About 130 ports, chosen by hand. A position is near the terminal, to a few hundred
metres, sometimes over 1 km: enough for an indicative line. No credit is required.

**Version of the base map** (checked 2026-12-29). The app always uses the version that OpenFreeMap serves, now `20261227_080001_pt`, so a
fault on their side reaches it, and so does the correction. The version before it showed the island of Anglesey as sea
([their issue](https://github.com/hyperknot/openfreemap/issues/165)); a frame of Holyhead – Dublin shows the island again. Asking for a version
that is not there yet, or no longer, gives the current one without an error.

**Rail network** (checked 2026-12-27). Data of 26 December 2026 for France, Great Britain, Italy, Belgium, the Netherlands,
North Rhine-Westphalia and Spain. `scripts/rail-network.sh` lists the regions, downloads the latest copy of each and
checks its MD5. The four added last are 4.6 GB to download and 13 MB once reduced to their railways.

- Geofabrik keeps daily copies for about a week only, so an exact date cannot be downloaded again later.
- Neighbouring regions both contain the tracks that cross their border, with the same ids. The script keeps the newest
  version of each.
- Spain: nearly every track has its gauge (116 km do not, yards aside, out of about 23,000 km).

**Ready-made rail network.** `npm run setup` downloads one fixed file from a GitHub release of its own, and checks its SHA-256.
`scripts/rail-network.json` describes it: address, date, size, checksum. It is a derived database under the ODbL, so its notice is always next to it.
To publish a newer one:

1. `scripts/rail-network.sh`, after deleting the old regions in `data/routing/osm`, then `npm run check:routes`.
2. `node scripts/pack-rail-network.mjs <date of the data>`. It writes the file and its notice to `data/rail/release`, and updates the description.
3. `gh release create rail-network-<date> data/rail/release/rail-network-<date>* --latest=false --title "Rail network, <date>"`, with the text of the notice as description.
4. Try it: `VOYAGE_EYE_DATA=<empty folder> npm run setup`. Then commit `scripts/rail-network.json`.

Never replace the file of a release, because copies of the app expect its checksum. Before the release exists, or without internet:
`node scripts/setup.mjs --rail-file <path of the file>`.

**Trainline stations** (checked 2026-12-27). The server downloads one fixed version (commit `d379d236`, 16 MB) and checks
its SHA-256, so a change on their side cannot reach users unseen. To update it, change both in `src/providers/trainline`.

- About 21,600 stations are kept, from thirteen countries, each with a position and a time zone.
- 40 names are shared by several stations, mostly in different countries (Lens in France and Belgium). Show the country.
- Its UIC codes link it to the timetables of SNCF and Eurostar. About 35 SNCF stops are not in it, mostly small Swiss
  stations and the trams of Mulhouse.
- A Spanish UIC code is 71 followed by the 5 digits of the national code, which Renfe uses: true for 1,404 of the 1,405
  Spanish stations with both codes. We make it for the 15 that have only the Renfe code, such as Gijón and Badalona.
- Of the 1,006 stops of Renfe, 887 are found by code, 17 by position (France, Portugal, tourist trains) and 102 are not in
  the list, nearly all on the narrow-gauge lines of the north coast.
- **Corrected positions.** Where the list and a timetable were over 1 km apart, or only one of them was near a track, we
  looked up the station in OpenStreetMap. The list was wrong for 68 stations, among them Almería (5.7 km), Villena AVE
  (5.3 km), Villarrubia de Córdoba (19 km), Huelva and Susa. `src/providers/trainline/corrections.ts` gives their positions in
  OpenStreetMap. In the other cases the timetable was wrong, and we use the list anyway.
- **Main stations.** The list marks about 700, and the search puts them first in their city. We added Edinburgh Waverley. For Paris it is the Gare du Nord, for London St Pancras.
- One entry has the code of Heras, in Cantabria, but the name and position of a village 296 km away, "Las Heras". It is
  corrected too. We do not refuse a code because the position is far: elsewhere it was the position that was wrong, by
  4,000 km for Napoli Afragola.
- Not checked: stations that no timetable gives a code for, such as those of Great Britain.
- About 240 small Italian stations have no UIC code there, but they have Trenitalia's, which is the same number. We use it
  from 8300000 to 8312999: higher ones are mostly bus stops. One is wrong: Brianco has the code of Agognate.
- Of the 1,810 railway stops of Trenitalia's file, 1,789 are found by code. The others are mostly abroad.
- Italo has codes of its own, so its stops are found by position: all 58 railway stops are.
- Some stations are marked as cities. We keep those that have no other station or are part of a city themselves, such as
  Poitiers, or have the same code at Trenitalia, such as Brescia. A few are still missing: Naucelle, Müllheim (Baden),
  Luzern.

OpenFreeMap ([terms](https://openfreemap.org/tos/) of 19 December 2026, read 2026-12-29) is free, also for commercial use, without any guarantee. It allows small
offline downloads (up to 3,000 tiles and 50 MB each, 4 requests at a time), not automatic collection. The app only loads the map that the user looks at or exports.

## What the licences ask of us

- **ODbL (SNCF, OpenStreetMap, Trainline).** A video is a "produced work": it needs credit
  but does not itself become ODbL. Publishing a *database* triggers share-alike:
  the ready-made rail network file (D8) must therefore be published under ODbL, contain only
  OpenStreetMap data, and credit it. Each user downloads the timetables themselves. A video made from a derived database must also
  offer that database or how to make it (4.6): the [credits](../credits.md) link to the file, the script and the corrected positions.
- **SNCF.** [Its own questions and answers](https://ressources.data.sncf.com/pages/licence/) on the ODbL (checked 2026-12-29) accept the credit on a page of
  sources with links, and ask nothing about its date. Sharing alike is asked only for a changed timetable, which nobody publishes here.
- **Licence Ouverte 2.0 (Trenitalia France, Eurostar, Renfe international).** [Its text](https://github.com/etalab/licence-ouverte/blob/master/LO.md) asks for the name of the source and the date of
  the last update, and accepts the address of the data (checked 2026-12-29). We write the name, the address and the day we saved the file.
- **Corrected station positions.** 68 positions from OpenStreetMap, taken once, are below the 100 that
  [its guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Substantial_-_Guideline) calls not substantial (checked 2026-12-29). But they correct Trainline's list, whose licence
  asks to publish changes. So `corrections.ts` says that its data is under the ODbL, and not under our MIT licence.
- **OpenStreetMap in video.** [The guideline](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)
  asks for a credit in a corner of the map, and also in the description or the end credits, when the map is a major part of the video. The
  description must have the address of openstreetmap.org/copyright (checked 2026-12-29). So the credit in the picture cannot be hidden, and the user must
  also paste the text. The words in the picture are those that [OpenFreeMap](https://openfreemap.org/) asks for in videos.
- **Renfe.** Cite the source ("Origen de los datos: Renfe Operadora") and the update date.
  Do not suggest endorsement.

- **OpenMapTiles.** [Its licence](https://github.com/openmaptiles/openmaptiles/blob/master/LICENSE.md) asks for a visible
  "OpenMapTiles.org", or "OpenMapTiles" with a link to it (checked 2026-12-28). Both texts have the name and the address.
- **Spanish access point.** "Powered by MITRAMS" with a link to the ministry (https://www.transportes.gob.es), and whether the
  data is raw or processed (checked 2026-12-28). Ours is processed.

Every export therefore comes with a small credit in the picture and a text for the description of the video, built from the
sources actually used. There are two texts, a full one and a short one that links to [the credits](../credits.md), a page for viewers. Each timetable
provider writes its own words for both. It gives no short ones when all of the full ones must stay, as for the Italian files.
A new source must be added to that page: a test compares them.

Videos already published link to [the credits](../credits.md) on the branch `main`. **Never move that page, and never remove a source from it.** Creative Commons
and SNCF accept such a page, as long as it stays there.

Credits are saved with each journey, so a wording corrected later does not reach journeys saved before. Until 2026-12-29 all Renfe trains got the
credit of the Spanish access point, also those from our own copies. The saved text names one source too many and leaves none out, so it can stay. To
correct it, search the train again.

## Final licence review

Made on 2026-12-29, before version 1.0.0, from the published terms. It is a careful reading, not legal advice. Nothing found stops the release.

- **Libraries.** All those needed to run the app, with what they need themselves, have a licence approved by the OSI: MIT, ISC, BSD, 0BSD, Apache 2.0, MPL 2.0
  (Mediabunny) or OFL 1.1 (IBM Plex). The tools for development add nothing unusual. npm brings each licence with its library. We do not
  publish the built page (`dist`). Whoever does must add these licences and notices, and say where the source of Mediabunny is.
- **Letters and icons.** IBM Plex Sans is used as published, and the OFL allows it in videos and drawings. The interface has Carbon icons (Apache 2.0). The logo and
  the icons in the videos are our own drawings.
- **Names of companies and trains** are written as words, to say which train it was. No logo of a company is used.

Risks that stay, the largest first:

1. **Italy:** no licence is stated, see above.
2. **Size of the credit in the picture:** 24 pixels in a video of 1080 lines, too small on a phone held upright. OpenStreetMap asks for text that is easy to read. The
   text in the description has it too, but only if the user pastes it.
3. **Spanish access point:** its licence also asks to keep the information shown up to date, which is written for live services. We show old timetables with the day
   they were saved, and do not present them as current.
4. **Date of the timetables:** we give the day a file was saved, not the day the company updated it. They are nearly the same for daily files.
