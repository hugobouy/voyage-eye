# Reference journeys

Four real trains used to check data and routing. Checked 2026-12-27.

A train counts as found when its number, date and stops match. Differences of a few minutes do
not matter (D2).

| Train | Date | Expected | Found in | Timetable match |
|---|---|---|---|---|
| Eurostar 9013, Paris Nord – London St Pancras | 2026-12-17 | 08:42 – 10:00 | Archive copy of 2026-12-04 | Arrival yes. Departure outdated: the file says 08:32, the train left at 08:42 |
| TGV INOUI 8805, Paris Montparnasse – Angers Saint-Laud | 2026-12-11 | 10:52 – 12:14 | Archive copy of 2026-08-03 | Exact |
| Frecciarossa 9544, Florence SMN – Milan Centrale | 2026-10-01 | 16:55 – 18:55 | Archive copy of 2026-05-27 | Same stops. Arrival 18:50, not 18:55 |
| Avanti West Coast, London Euston – Chester via Stafford and Crewe | 2026-12-17 | 11:02 – 13:06 | Not checked: needs a Network Rail account | – |

**Eurostar shows why daily copies matter.** The train left at 08:42 (confirmed by a passenger). The
archive copy from 4 December says 08:32 for that day, so it was out of date. The feed saved on
27 December gives 08:42 on the later dates checked.

## Routes

| Train | Status |
|---|---|
| TGV 8805 | Public demo: 303 km, 78 min, against 82 min in the timetable. Path not yet checked on a map |
| The other three | Not computed. The demo refused our script (403), so this waits for our own router |

## Traps found in the feeds

- **Eurostar:** all times are in Paris time, including London stops (11:00 means 10:00 in
  London). That is normal GTFS: times follow the agency's time zone, not the stop's.
- **Eurostar:** no `calendar.txt`, only `calendar_dates.txt`.
- **Trenitalia:** one train number has several variants. Pick the one valid on the date.
- **Trenitalia:** the May file puts Napoli Afragola at 10.1, 40.1. Check coordinates on import.
- **Trenitalia:** about 400 to 500 MB of XML once unpacked, with several records on one line.
  Parse it as a stream, with a real XML parser.
- **All:** passengers often travel only part of a train's route. Search by any pair of stops.
