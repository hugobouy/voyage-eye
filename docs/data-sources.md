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

### Italy, open points

- **Coverage: settled.** The official file of 18 December has 774 Frecciarossa, 32 Frecciabianca
  and 15 Frecciargento entries, plus Intercity and regional trains.
- **Licence.** [One project](https://github.com/StructuralWizard/TrainRadar/pull/94) reports a Ministry reply that NAP data may be downloaded
  freely without an agreement. Second-hand: ask for our own confirmation before release. Until then the credit names the
  operator, the access point and its address, and says nothing about a licence.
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
| [Transitous archive](https://zenodo.org/records/24858425) | All four countries, varying by month | Monthly from 2026-01-19 | Those of each feed |
| [Realtime Trains API](https://www.realtimetrains.co.uk/about/developer/) | GB, observed times | Free: 14 days. £29/month: 31 days. £99/month: up to 365 | Free tier is non-commercial, so excluded (D1). £4/month tier allows ads |
| National Rail HSP | GB, observed times | Reported: nothing before June 2026 | Free account. Moving to the Rail Data Marketplace |

To take one feed from the archive without downloading everything: each Zenodo record has a
`catalog.csv` giving the shard file, `offset`, `length` and SHA-256 of every feed. Request that byte
range from `https://zenodo.org/api/records/<id>/files/<shard>/content`. Records used so far:
24853995 (5 October), 24855439 (2 November), 24858425 (5 December).

Archive limits seen in its catalogues: Trenitalia's national timetable is absent in January;
the dedicated GB rail feed appears only in December and is gb-transit, so we do not use it; the Italian GTFS in it comes from BusOne,
so its non-commercial terms apply and D1 excludes it. Some snapshots, such as 5 October, also hold
the official Trenitalia file from May, valid from 23 May to 12 December 2026, which we can use.

## Not used as a backend: Transitous

[Transitous](https://transitous.org/api/) is the closest thing to one free European API, and
it covers our countries. It allows only non-commercial, open-source, light use, asks for contact
details on each request, and promises no availability. Good for comparison, not to depend on.

## Tracks, maps, stations

| Need | Source | Licence |
|---|---|---|
| Rail network | OpenStreetMap extracts | ODbL |
| Base map | [OpenFreeMap](https://openfreemap.org/) | Free including commercial use. Data ODbL, map design CC BY 4.0 |
| Station names, positions and identifiers | [Trainline stations](https://github.com/trainline-eu/stations) | ODbL |
| Ferry ports | Our own list, `src/providers/ports/list.ts`, with positions from [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) | CC0 |

**Ferry ports** (checked 2026-12-27). About 130 ports, chosen by hand. A position is near the terminal, to a few hundred
metres, sometimes over 1 km: enough for an indicative line. No credit is required.

**Fault in the base map** (seen 2026-12-27). The version of OpenFreeMap served that day (`20261220_080001_pt`) shows the
island of Anglesey, next to Holyhead, as sea, and so does the next one (`20261227_080001_pt`). A later version may correct
it: check before exporting a video there.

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
- Some Spanish positions differ from Renfe's: 14 by more than 3 km, among them Almería (5.7 km), Villena AVE (5.2 km),
  Medina del Campo AV (3.2 km) and Villarrubia de Córdoba (19 km). One code leads to another place: Heras, in
  Cantabria, becomes Las Heras, 296 km away.
- About 240 small Italian stations have no UIC code there, but they have Trenitalia's, which is the same number. We use it
  from 8300000 to 8312999: higher ones are mostly bus stops. One is wrong: Brianco has the code of Agognate.
- Of the 1,810 railway stops of Trenitalia's file, 1,789 are found by code. The others are mostly abroad. 21 are more than
  1.5 km from the position in the list, nearly all small stations: the position of the list is used.
- Italo has codes of its own, so its stops are found by position: all 58 railway stops are.
- Some stations are marked as cities. We keep those that have no other station or are part of a city themselves, such as
  Poitiers, or have the same code at Trenitalia, such as Brescia. A few are still missing: Naucelle, Müllheim (Baden),
  Luzern.

OpenFreeMap allows small offline downloads (up to 3,000 tiles and 50 MB each), not bulk copying.

## What the licences ask of us

- **ODbL (SNCF, OpenStreetMap, Trainline).** A video is a "produced work": it needs credit
  but does not itself become ODbL. Publishing a *database* triggers share-alike:
  the ready-made rail network file (D8) must therefore be published under ODbL, contain only
  OpenStreetMap data, and credit it. Each user downloads the timetables themselves.
- **OpenStreetMap in video.** [The guideline](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)
  lets credit go in the description if the map is not the focus. Our clip *is* a map, so put
  a small credit in the picture by default.
- **Renfe.** Cite the source ("Origen de los datos: Renfe Operadora") and the update date.
  Do not suggest endorsement.

Every export should therefore include a small on-screen credit and a ready-to-paste text for
the YouTube description, built from the sources actually used.
