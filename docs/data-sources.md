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
| France, Spain | [Renfe international AVE](https://transport.data.gouv.fr/datasets/horaires-ave-espagne-france) | GTFS | Licence Ouverte 2.0 | About 1 month ahead |
| Cross-border | [Eurostar](https://transport.data.gouv.fr/datasets/eurostar-gtfs-plan-de-transport-et-temps-reel) | GTFS | Licence Ouverte 2.0 | Shapes on some trips |
| Spain | [Renfe AVE, long and medium distance](https://data.renfe.com/dataset/horarios-de-alta-velocidad-larga-distancia-y-media-distancia) | GTFS | CC BY 4.0 | Updated daily. Commercial use allowed |
| Spain | Ouigo España, on the [Spanish NAP](https://nap.transportes.gob.es/licencia-datos) | GTFS | Ministry open data licence | Commercial use allowed. NAP downloads appear to need a free API key |
| Spain | Iryo | None found | – | Manual entry |
| Italy | [Trenitalia, on the Italian NAP](https://www.cciss.it/nap/mmtis/public/en/catalog/Dataset/1077621) | NeTEx | Marked "No licence – No contract" | See below |
| Italy | [Italo, on the Italian NAP](https://www.cciss.it/nap/mmtis/public/en/catalog/Asset/1814124) | NeTEx | Marked "No licence – No contract" | Downloaded, not read yet |
| Italy | [Trenord](https://www.dati.lombardia.it/) | GTFS | CC BY 4.0 | Regional trains in Lombardy |
| Great Britain | [Network Rail open data](https://www.networkrail.co.uk/who-we-are/transparency-and-ethics/transparency/open-data-feeds/network-rail-infrastructure-limited-data-feeds-licence/) | CIF or JSON schedule | Open Government Licence | Commercial use allowed. Needs a free account. Not opened yet |

### Italy, open points

- **Coverage: settled.** The official file of 18 December has 774 Frecciarossa, 32 Frecciabianca
  and 15 Frecciargento entries, plus Intercity and regional trains.
- **Licence.** [One project](https://github.com/StructuralWizard/TrainRadar/pull/94) reports a Ministry reply that NAP data may be downloaded
  freely without an agreement. Second-hand: ask for our own confirmation before release.
- **Excluded (D1):** the ready-made BusOne Trenitalia GTFS. It is
  [non-commercial only](https://proxy.busone.app/#data-terms). (Its Italo feed is
  listed as free for commercial use too.)
- **Avoid:** the unofficial ViaggiaTreno endpoints. No published terms found, and they
  refused our request.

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
| Station identifiers across operators | [Trainline stations](https://github.com/trainline-eu/stations) | ODbL |

OpenFreeMap allows small offline downloads (up to 3,000 tiles and 50 MB each), not bulk copying.

## What the licences ask of us

- **ODbL (SNCF, OpenStreetMap, Trainline).** A video is a "produced work": it needs credit
  but does not itself become ODbL. Publishing a merged *database* would trigger
  share-alike, so we do not distribute one. Each user downloads their own data.
- **OpenStreetMap in video.** [The guideline](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)
  lets credit go in the description if the map is not the focus. Our clip *is* a map, so put
  a small credit in the picture by default.
- **Renfe.** Cite the source ("Origen de los datos: Renfe Operadora") and the update date.
  Do not suggest endorsement.

Every export should therefore include a small on-screen credit and a ready-to-paste text for
the YouTube description, built from the sources actually used.
