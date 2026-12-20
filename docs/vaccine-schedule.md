# Child vaccine schedule review

MaaYa snapshot `in-uip-2026` uses the Ministry of Health and Family Welfare's [Routine Immunization Manual for Health Workers, 2024, Unit 3, National Immunization Schedule, Table 3.1](https://www.mohfw.gov.in/sites/default/files/Routine%20Immunization%20Manual%20For%20Health%20Workers.pdf#page=42). The year in the ID identifies the app snapshot. The manual is the 2024 edition.

The last column uses PDF viewer pages [42](https://www.mohfw.gov.in/sites/default/files/Routine%20Immunization%20Manual%20For%20Health%20Workers.pdf#page=42) and [43](https://www.mohfw.gov.in/sites/default/files/Routine%20Immunization%20Manual%20For%20Health%20Workers.pdf#page=43). These are the child vaccine rows. Vitamin A supplementation and maternal entries are outside this tracker.

| Code       | Vaccine                  | Scheduled age | Maximum in table      | PDF page |
| ---------- | ------------------------ | ------------- | --------------------- | -------- |
| bcg-birth  | BCG                      | Birth         | Before first birthday | 42       |
| hepB-birth | Hepatitis B              | Birth         | Within 24 hours       | 42       |
| opv-0      | bOPV 0                   | Birth         | First 15 days         | 42       |
| opv-1      | bOPV 1                   | 6 weeks       | 5 years               | 42       |
| penta-1    | Pentavalent 1            | 6 weeks       | 1 year                | 42       |
| ipv-1      | fIPV 1                   | 6 weeks       | 1 year                | 42       |
| rvv-1      | Rotavirus 1              | 6 weeks       | 1 year                | 42       |
| pcv-1      | PCV 1                    | 6 weeks       | 1 year                | 42       |
| opv-2      | bOPV 2                   | 10 weeks      | 5 years               | 42       |
| penta-2    | Pentavalent 2            | 10 weeks      | 1 year                | 42       |
| rvv-2      | Rotavirus 2              | 10 weeks      | 1 year                | 42       |
| opv-3      | bOPV 3                   | 14 weeks      | 5 years               | 42       |
| penta-3    | Pentavalent 3            | 14 weeks      | 1 year                | 42       |
| ipv-2      | fIPV 2                   | 14 weeks      | 1 year                | 42       |
| rvv-3      | Rotavirus 3              | 14 weeks      | 1 year                | 42       |
| pcv-2      | PCV 2                    | 14 weeks      | 1 year                | 42       |
| mr-1       | MR 1                     | 9–11 months   | 5 years               | 43       |
| je-1       | JE 1, selected districts | 9–11 months   | 2 years               | 43       |
| pcv-b      | PCV booster              | 9–11 months   | 1 year                | 42       |
| ipv-3      | fIPV 3                   | 9–11 months   | 1 year                | 42       |
| mr-2       | MR 2                     | 16–23 months  | 5 years               | 43       |
| je-2       | JE 2, selected districts | 16–23 months  | 2 years               | 43       |
| dpt-b1     | DPT booster 1            | 16–23 months  | 7 years               | 43       |
| opv-b      | bOPV booster             | 16–23 months  | 5 years               | 43       |
| dpt-b2     | DPT booster 2            | 5–6 years     | 7 years               | 43       |
| td-y10     | Td                       | 10 years      | 16 years              | 43       |
| td-y16     | Td                       | 16 years      | 16 years              | 43       |

## App conventions to review

- Dates use the India calendar. Months clamp to their last day. Age ranges include the entire last named month or year. Single week targets are calendar days.
- The tracker switches to “Ask your doctor” at the maximum birthday. Td includes age 16 because the table also schedules it at 16. The birth time is unknown, so Hepatitis B switches to “Ask your doctor” on the next calendar date, potentially before 24 hours have elapsed.
- A doctor's override replaces the target date. Recorded history always wins. A date outside the maximum age stays under “Ask your doctor”. District-specific JE is excluded from automatic selection unless the owner enters a doctor date.
- The next visit and optional 9 am IST reminder follow the earliest outstanding eligible date, including unmarked and overdue history before future visits. Items stay grouped by their original age even when a doctor changes a date.
- The vaccination plan uses `anchor_date` for the first tracking date with `template_version = 'in-uip-2026:visits'`. Earlier plans stored the birthday there. Since older records have no first-save timestamp, the first opening of an existing record in Visits establishes its baseline. New tracking starts at the catch-up offer or first save, whichever comes first. Earlier dates show “Not marked yet” unless the maximum age has passed.
- Catch up records past visits on their displayed dates. All given becomes available seven days before the visit. Individual doses can still be recorded earlier. The bulk date defaults to the earlier of the scheduled date and today. Both preserve existing completed dates. An individual dose can be edited afterward. These are record-keeping shortcuts and do not calculate a catch-up schedule.
- Custom entries have a generated code, a private label and a recorded date. They do not modify the national schedule.
