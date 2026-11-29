# Gold labelling guide (50 articles)

Open `data/annotated/gold_to_label.csv` in Excel. For each row, read the title, summary and text (open the URL only if they are unclear), and fill the columns below. Label from the article alone. Don't look at the app or the LLM output. When unsure, write your best answer and add a note.

| Column | What to write |
|---|---|
| `is_crime` | `yes` if the article reports a specific crime incident (an arrest, FIR, seizure, attack, scam). `no` for road accidents with no case, speeches, statistics, court scheduling, opinion or analysis pieces, and awareness drives. |
| `in_telangana` | `yes` if the crime happened in Telangana. `no` if it happened elsewhere, even when a Telangana person is involved. Leave blank if `is_crime` is `no` and no place is involved. |
| `category` | One value from the table below. Leave blank if `is_crime` is `no`. |
| `locality` | The most specific place the article names for the incident (a colony, town or village), spelled as in the article. Blank if none is named. |
| `district` | The Telangana district or commissionerate (Hyderabad, Cyberabad, Rachakonda, Warangal, Nizamabad…). Blank if you can't tell. |
| `incident_date` | `YYYY-MM-DD` only if the article states or clearly implies the day ("on Tuesday" counts, resolved from the publish date). Otherwise blank. Never use the publish date by default. |
| `labeller` | Your initials. |
| `notes` | Anything unclear. |

## Categories (use exactly these)
| Category | Examples |
|---|---|
| Violent & bodily harm | murder, attempt to murder, assault, kidnapping, robbery with violence |
| Sexual offences | rape, POCSO, molestation, stalking |
| Domestic & dowry | dowry harassment or death, cruelty by husband or in-laws |
| Property crime | theft, burglary, chain snatching |
| Economic, fraud & organised | cheating, ACB bribery, scams, illegal money-lending, gangs |
| Cyber crime | online fraud, investment, trading or job scams, sextortion, hacking |
| Narcotics & excise | ganja, drugs, NDPS, illicit liquor |
| Public order & security | rioting, group clashes, arms, explosives |
| Crimes against SC/ST | SC/ST Act atrocities |
| Negligence & traffic | rash driving **with a case registered** |
| Other / regulatory | gambling, child marriage case, sand mining, food adulteration case |
| Unclassified | a crime that fits none of the above |

Save the file as CSV, keep the name, and tell the team it's done. Results are reported as "measured on 50 hand-labelled articles".
