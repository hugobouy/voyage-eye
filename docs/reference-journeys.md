# Reference journeys

Four real trains used to check data and routing. Checked 2026-12-27.

A train counts as found when its number, date and stops match. Differences of a few minutes do
not matter (D2).

| Train | Date | Expected | Found in | Timetable match |
|---|---|---|---|---|
| Eurostar 9013, Paris Nord – London St Pancras | 2026-12-17 | 08:42 – 10:00 | Archive copy of 2026-12-04 | Arrival yes. Departure outdated: the file says 08:32, the train left at 08:42 |
| TGV INOUI 8805, Paris Montparnasse – Angers Saint-Laud | 2026-12-11 | 10:52 – 12:14 | Archive copy of 2026-08-03 | Exact |
| Frecciarossa 9544, Florence SMN – Milan Centrale | 2026-10-01 | 16:55 – 18:55 | Archive copy of 2026-05-27 | Same stops. Arrival 18:50, not 18:55 |
| Avanti West Coast, London Euston – Chester via Stafford and Crewe | 2026-12-17 | 11:02 – 13:06 | Not checked: set aside, needs an account (D3) | – |

**Eurostar shows why daily copies matter.** The train left at 08:42 (confirmed by a passenger). The
archive copy from 4 December says 08:32 for that day, so it was out of date. The feed saved on
27 December gives 08:42 on the later dates checked.

## Routes

Computed 2026-12-27 with OpenRailRouting on this machine, from OpenStreetMap data of 26 December.
Each path was measured against stations it must pass (within 300 m) and stations on wrong
alternative lines (at least 1 km away).

| Train | Distance | Router / timetable | Path | Check |
|---|---|---|---|---|
| Eurostar 9013 | 491 km | 132 / 138 min | LGV Nord, Lille, Channel Tunnel, High Speed 1 | Pass |
| TGV 8805 | 303 km | 78 / 82 min | LGV Atlantique, Le Mans bypass, Sablé link, Angers | Pass |
| Frecciarossa 9544 | 306 km | 82 / 115 min, stops included | High-speed lines through Bologna and Reggio Emilia AV | Pass |
| Avanti Euston – Chester | 288 km | 121 / 124 min | Trent Valley, Stafford, Crewe | Pass, but the stop list is incomplete |

Router times leave out stops, acceleration and braking: use them to compare paths, not as train times.

Not proven: that TGV 8805 took the Le Mans bypass (forced through Le Mans it needs 84 min, more than the
timetable allows), the Avanti path between known stops, and the platform used anywhere.

**Our own path finder gives the same routes.** Checked 2026-12-27 on the same map data with `npm run check:routes`:
distances within 0.1 km, never more than 114 m from the OpenRailRouting path, 0.3 to 1.5 s per route. The check also
covers London – Edinburgh, and Lyon – Marseille St-Charles – Nice, where the train reverses.
It treats a station as any track nearby, because station coordinates do not identify a track: at Crewe,
using the nearest one had forced two false reversals.

### Routes without a reference line

Checked 2026-12-27 with `npm run check:routes`: length, stations the line must pass (within 300 m) and stations on other
lines (at least 1 km away). The expected lengths do not come from our own results.

| Route | Expected | Ours | Source of the expected length |
|---|---|---|---|
| Paris Nord – Brussels – Cologne | 535.7 km | 535.9 km | Line drawn in the Eurostar timetable |
| Brussels – Amsterdam, through Rotterdam | 214.1 km | 211.9 km | Same. It runs up to 2 km further east between Brussels and Mechelen |
| Madrid – Zaragoza – Barcelona | 621 km | 625.0 km | Kilometre posts of the line, which avoids Zaragoza. Without that stop: 620.0 km |
| Madrid – Ávila – Salamanca, 1668 mm | 231.7 km | 232.3 km | Kilometre posts: 120.6 to Ávila, then 111.1 |
| Madrid – Santiago, changes gauge at Taboadela | 550.8 km | 549.6 km | Kilometre posts |
| Madrid – Gijón, changes gauge near León | 483 km, approximate | 477.3 km | 345.5 to León by kilometre posts, then the lengths of the three sections: 25.0, 50 and 62.8 |
| Paris – Barcelona, through Perpignan and Figueres | 1,079 km, approximate | 1,082.7 km | Kilometre posts from Valence. Before it, the lengths of the high-speed lines towards Lyon and around it |

### Cross-border journeys through the app

Checked 2026-12-27 through the API: search on 27 December, save, route. The first stops and times are those of the timetable.

| Route | Trains found | Length | Plausible because |
|---|---|---|---|
| Paris Nord – Amsterdam | 14 | 524.8 km | Paris – Brussels as part of Paris – Cologne, then Brussels – Amsterdam, both above |
| Brussels – London | 9 | 371.8 km | Not compared with a published length |
| Paris – Milan Centrale, Frecciarossa 9281 | 2 | 881.6 km | Through Lyon, Chambéry, Modane, the Fréjus tunnel (29.9 km from Modane to Oulx) and the high-speed line from Turin |
| Paris – Turin Porta Susa | 5 | 734.0 km without Lyon, 738.8 km through it | Same line |
| Lyon – Barcelona, AVE 9742 | 1 | 658.1 km | Paris – Barcelona above, less Paris – Lyon |
| Madrid – Marseille, AVE 9725 | 1 | 1,153.0 km | 625 to Barcelona, then through Perpignan, Nîmes and Avignon TGV |
| Paris – Cologne | 6 | 536.0 km | As above |
| Paris – Zürich, Geneva; Vigo – Porto | 6, 7, 2 | No route | Warned before saving: no rail data in Switzerland and Portugal |

Kilometre posts and section lengths were read on the French and Spanish Wikipedia pages of each line. Railway Gazette gives
508 km for Madrid – Gijón, close to the length by the old line over the pass (516 km).

## Traps found in the feeds

- **Eurostar:** all times are in Paris time, including London stops (11:00 means 10:00 in
  London). That is normal GTFS: times follow the agency's time zone, not the stop's.
- **Eurostar:** no `calendar.txt`, only `calendar_dates.txt`.
- **SNCF:** coaches are mixed with trains, often on railway routes. Only the stop ids tell: `StopPoint:OCECar TER-…`.
- **SNCF:** the kind of train (TGV INOUI, OUIGO, Intercités) is also only in the stop ids.
- **SNCF:** a copy can announce one or two trains a day for months it does not cover yet.
- **SNCF:** trains that split have one entry per part, and some trains are listed under two numbers (8502 and 12250).
- **Trenitalia France:** all times are in UTC, and there are no train numbers.
- **Trenitalia France:** until the copy of 4 December, Avignon TGV and Aix-en-Provence TGV have the position of the stations in
  town, on another line. We give these two stops their codes.
- **Trenitalia France:** some stops are not for passengers (St-Cassin-la-Cascade, Pressins), and nothing marks them.
- **SNCF:** on the nights when the clocks change, night trains have the same times as on other nights. Read by the rule of
  GTFS (hours since noon minus 12), their arrival is then one hour early in October and one hour late in March. Not
  corrected: about ten trains, two nights a year.
- **Trenitalia:** one train number has several variants. Pick the one valid on the date.
- **Trenitalia:** the days are in `ValidDayBits`, one digit a day from `FromDate`.
- **Trenitalia:** the May file puts Napoli Afragola at latitude 10.1 and longitude 40.1, in Ethiopia, and the December file
  puts Casalnuovo 42 km off. The stop codes are right: use the position of the station list.
- **Trenitalia:** 320 to 390 MB of XML once unpacked, with several records on one line.
  Parse it as a stream, with a real XML parser.
- **Trenitalia:** names with an apostrophe are in CDATA sections, which XML parsers report apart from other texts.
- **Trenitalia:** about one entry in six is a bus, on the line "Autobus". "FrecciaLink" is marked `rail` but is a coach;
  no entry uses it yet.
- **Trenitalia:** trains that split (night trains to Sicily, Vienna and Munich, Intercity to Sicily) have one entry per part,
  with the same number. The search shows them once up to where they split.
- **Trenitalia:** its trains in France are here with their numbers, and in the feed of Trenitalia France without. We show the
  one with the number when the times are the same: always on 20 June, 10 July and 24, 26 and
  27 December 2026. On 2 October the two copies are three months apart, so 43 of 222 results still appear twice, a few minutes apart.
- **Trenitalia and Italo:** two different trains can leave Venezia S. Lucia and reach Mestre at the same minutes (Regionale
  16310 and Italo 8974). Same times do not mean the same train: compare the operator.
- **Renfe:** every line is filled up with spaces, and train numbers with zeros ("03142").
- **Renfe:** `calendar.txt` says every day of the week for all trains. The days without the train are in `calendar_dates.txt`.
- **Renfe:** one train can have several entries with the same number: the whole run, then parts of it. On 27 December 2026,
  115 of its numbers did. Some differ in their stops, so both are shown (18030, Madrid – Jaén).
- **Renfe:** no entry of the daily copies is marked as a coach (one of January has two "Bus" routes, which we leave out).
  Short entries such as 18030, Vilches – Linares-Baeza, may be connecting coaches: their times do not fit the train with
  the same number. Not confirmed.
- **Renfe:** the names of the kinds of train changed between 1 November and 4 December 2026. Before: ALVIA, MD, REG.EXP.,
  PROXIMDAD, TRENCELTA. Since: "Alvia" does not appear, and all regional trains are "Regional". We show the names of the feed,
  written out, so they can differ from the ticket.
- **Renfe:** Barcelona – Figueres trains have two numbers (Avant 34125 and AVE 9725). Both are shown.
- **Renfe and SNCF** share no train: each lists only its own between France and Spain. The same goes for SNCF and Eurostar.
- **Renfe:** stations in France have made-up codes (87089 is Marseille), and so do those of tourist trains (99…) and in
  Portugal. Times are in Spanish time, also in Portugal.
- **Renfe:** the copy of 27 December also has trains on the 26th, but only 8 Intercity instead of about 140.
- **Renfe international:** the server sometimes re-zips the same timetable, so our snapshots can hold
  two files with identical contents. Harmless.
- **Renfe:** "Medina del Campo AV" has the position of the station in town, 3 km from the high-speed line. We use the
  position of the station list, which is right.
- **Italo:** stops are often stored out of order. Sort them by the `order` attribute.
- **Italo:** connecting coaches are marked `rail`. Seven stops have "BUS" in their name (Cortina,
  Sorrento, Treviso and others): never draw those legs on railway tracks. The coach to Cortina also stops at
  Longarone-Zoldo, a railway station without "BUS" in its name.
- **Italo:** "Treviso BUS" is on the way of real trains between Udine and Venezia Mestre: their times are those of
  Trenitalia's trains (35 minutes from Udine to Pordenone, where a coach takes 75), and the stop is 5 km from the station. We
  keep the train and leave out the stop, so nobody can search from Treviso.
- **Italo:** the public number is buried in names like `9907_#2`. About 40% of entries carry two numbers, such as
  `8971_9916_#1`. They are not one train with two numbers but a journey with a change: 8971 from Udine to Milan, then
  9916 an hour later. Numbers from 1000 to 1099 are the coaches. Nearly always each train also has an entry of its own that
  day. When it has none, we take its part of the longest such journey, cut at the stop with the longest wait. Checked against
  trains that do have their own entry: right in all 17,800 cases but one, where the stop of the change is missing.
- **Italo:** in about a quarter of the entries, one stop on the way has an arrival but no departure. We take the arrival, a
  few minutes early, so that people can still board there.
- **Italo:** Sorrento is at 40.61, 15.30, almost 80 km too far east. Only a coach stops there, so it is never used.
- **All:** passengers often travel only part of a train's route. Search by any pair of stops.
