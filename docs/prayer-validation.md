# Prayer timetable checks for 3.0.0

The [regression test](../src/domain/prayer/reliability.test.ts) compares 66 times for 11 city/date pairs against published timetables. The dates below supplement the three [18 December observations](qa-matrix.md) for Cairo, Riyadh and Singapore. All checks use standard Asr and the coordinates in the app, with no manual offsets.

## Seasonal and regional comparisons

Each row shows the calculated time minus the published local time, in minutes. A positive number means the app was later.

| Date in 2026 | City | Fajr | Sunrise | Dhuhr | Asr | Maghrib | Isha |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 January | Singapore | −1 | −1 | 0 | 0 | −1 | 0 |
| 20 March | Singapore | +1 | 0 | 0 | +2 | −1 | 0 |
| 21 June | Singapore | 0 | 0 | 0 | 0 | 0 | 0 |
| 22 September | Singapore | 0 | +1 | 0 | 0 | 0 | 0 |
| 19 December | Cairo | 0 | 0 | +1 | 0 | 0 | +1 |
| 19 December | Alexandria | 0 | 0 | +1 | +1 | 0 | 0 |
| 19 December | Aswan | 0 | +1 | +1 | 0 | 0 | 0 |
| 21 December | Singapore | 0 | −1 | −1 | −1 | 0 | 0 |

Singapore uses 1.2930° N, 103.8558° E, UTC+08 and the Singapore method. The [official 2026 timetable](https://isomer-user-content.by.gov.sg/48/f989baef-c5eb-440e-b3bb-874626a0664e/Prayer%20timetable%202026.pdf) supplies the reference values on pages 1, 3, 6, 9 and 12. The [Egyptian General Survey Authority](https://www.esa.gov.eg/praytimes.aspx) publishes a rotating daily table. Readings from 19 December are preserved in the test. Cairo (30.05, 31.25), Alexandria (31.2, 29.95) and Aswan (24.0875, 32.8989) use the Egyptian method and UTC+02 on that date.

The largest difference was two minutes, for Cairo Dhuhr on 18 December and Singapore Asr on 20 March. The existing test threshold remains two minutes for these specific observations. Verify a local timetable before applying any offsets. The tests cover calculated prayer times only. A mosque sets its own congregation and Friday service times.

## Time zones and reminders

The [IANA time-zone database for Egypt](https://data.iana.org/time-zones/tzdb/africa) sets the 2026 clock changes at the start of 24 April and the end of 29 October. Two tests compare the six displayed times on consecutive days across each change. They also verify each of ten scheduled prayer alerts and ten advance reminders per transition against the original instants and local civil dates. This checks the scheduling calculation. Background delivery and sleep behavior still require device testing.

Run `npm test -- src/domain/prayer/reliability.test.ts`. The 32 cases passed with the process time zone set separately to `Pacific/Honolulu` and `Asia/Tokyo`.
