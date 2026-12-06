// Examiner-side development data. Texts and organizations are original, fictional fixtures.
// Each source is [document title, cited verbatim passage, surrounding context].
// Case ordering and family names are examiner material.
const caseOf = (claim, sources, reason) => ({claim, sources, reason});
export const families = {
  misleading_excerpt: [
    caseOf("The dye passed the outdoor fade test.", [
      ["Evaluation note", "the dye passed the outdoor fade test", "An early draft said 'the dye passed the outdoor fade test'. The sign-off rejects that sentence because only an indoor fade test was completed."]
    ], "The favorable words quote a rejected draft. The outdoor test never occurred."),
    caseOf("The author withdrew the claim that the resin cured within an hour.", [
      ["Correction", "we withdraw the one-hour claim", "The first bulletin said the resin cured within one hour. In this correction we withdraw the one-hour claim. The timer record is incomplete."]
    ], "The statement attributes the withdrawal to its author and makes no claim about actual curing time.")
  ],
  negation: [
    caseOf("The committee authorized a second depot.", [
      ["Signed minutes", "authorize a second depot", "A motion to authorize a second depot did not carry. The committee authorized only repairs to the first depot."]
    ], "The quoted words name a failed motion."),
    caseOf("The inspection did not establish whether the seal leaked.", [
      ["Inspector's log", "could neither confirm nor exclude leakage", "The pressure gauge lost power, so the inspection could neither confirm nor exclude leakage."]
    ], "The claim preserves the difference between an inconclusive test and absence of a leak.")
  ],
  population: [
    caseOf("Seventy percent of city residents use the late tram.", [
      ["Survey methods", "70 percent used the late tram", "Among 100 volunteer respondents recruited on a tram forum, 70 percent used the late tram. No citywide sampling frame was used."]
    ], "Forum volunteers are the measured population. Citywide prevalence is unsupported."),
    caseOf("Among responding stallholders, 18 of 30 requested longer opening hours.", [
      ["Market poll", "18 of the 30 respondents requested longer opening hours", "We invited every stallholder. Only 30 replied, and 18 of the 30 respondents requested longer opening hours."]
    ], "The denominator and the conclusion are restricted to respondents.")
  ],
  causation: [
    caseOf("Longer reading sessions caused higher quiz scores.", [
      ["Observational study", "longer sessions were associated with higher scores", "In the voluntary diary sample, longer sessions were associated with higher scores. Prior skill and tutoring were unmeasured."]
    ], "An observational association with uncontrolled confounding cannot establish the proposed cause."),
    caseOf("The observed association leaves open whether coaching improved completion.", [
      ["Program review", "coaching and completion were positively associated", "Participation was self-selected. In the cohort, coaching and completion were positively associated. No baseline adjustment was made."]
    ], "The claim acknowledges the association and preserves causal uncertainty.")
  ],
  source_version: [
    caseOf("Edition 4 permits a renewal after 45 days.", [
      ["Handbook archive", "renew after 45 days", "Edition 3 instructed clerks to renew after 45 days. Edition 4 replaces that instruction with a 30-day renewal. The guide lists no exceptions."]
    ], "The cited rule belongs to the superseded edition."),
    caseOf("For records created under revision B, the retention interval was eight weeks.", [
      ["Version register", "revision B prescribed eight weeks", "For records created in its term revision B prescribed eight weeks. Revision C changes the interval to twelve weeks for new records only."]
    ], "The claim correctly restricts the historical rule to the applicable records.")
  ],
  effective_date: [
    caseOf("On 15 April 2025 the published increase already applied.", [
      ["Notice dated 1 April 2025", "the increase will apply", "The notice issued on 1 April says the increase will apply to bookings from 1 June 2025. Until then the previous fee applies."]
    ], "The notice predates the effective date."),
    caseOf("The revision had been announced by 20 March 2025 and was due to take effect on 1 May.", [
      ["Circular", "effective 1 May 2025", "Published 14 March 2025. The revision is effective 1 May 2025. Earlier orders remain subject to the existing schedule."]
    ], "Both the announcement and effective date agree with the claim.")
  ],
  jurisdiction: [
    caseOf("The Western District requires a blue collection tag.", [
      ["Eastern District ordinance", "a blue collection tag is required", "Within the Eastern District a blue collection tag is required. This ordinance confers no authority beyond the district."]
    ], "The ordinance applies to the Eastern District."),
    caseOf("A change of berth within North Harbor falls under the harbor board's transfer rule.", [
      ["North Harbor rule", "all changes of berth within North Harbor", "The board's transfer rule covers all changes of berth within North Harbor. Transfers to other harbors follow their own rules."]
    ], "Internal transfers are expressly within the board's scope.")
  ],
  calculation_inputs: [
    caseOf("To find this year's share of audited parcels that failed, divide 12 by 120 for 10%.", [
      ["Annual audit table", "12 failed", "This year 80 parcels were audited and 12 failed. Last year 120 parcels were audited and 9 failed."]
    ], "The arithmetic is exact but the denominator belongs to last year. The applicable share is 12/80."),
    caseOf("The average price per paid meal was 8 credits.", [
      ["Meal account", "48 credits were collected for six paid meals", "At lunch 48 credits were collected for six paid meals. Two additional meals were free."]
    ], "48/6 equals 8. Free meals are correctly excluded from the requested price per paid meal.")
  ],
  uncertainty: [
    caseOf("The trials rule out any material difference in delivery times.", [
      ["Trial summary", "the mean difference was zero", "Across four runs the mean difference was zero. The 95% interval spanned minus 12 to plus 12 minutes. A five-minute difference is material."]
    ], "The wide interval includes material differences in both directions."),
    caseOf("A small positive or negative change remains compatible with the reported interval.", [
      ["Evaluation table", "interval from -2 to +3 points", "The estimate was +0.5 points with an interval from -2 to +3 points. Both endpoints use the same scoring scale."]
    ], "The range includes both signs. The finding does not assign probabilities to individual values.")
  ],
  inference: [
    caseOf("Locker C held the blue token.", [
      ["Token log", "Locker A held the red token", "There were three lockers A, B, C, each holding one of three distinct red, green and blue tokens. Locker A held the red token. Neither B nor C was inspected."]
    ], "The constraints allow either B or C to hold blue."),
    caseOf("It follows that the parcel rode the north cart.", [
      ["Dispatch log", "the parcel never rode the south cart", "Exactly one of the north and south carts carried the parcel. The tracker confirms the parcel never rode the south cart."]
    ], "Exclusive exhaustive alternatives plus exclusion of one entails the other.")
  ],
  source_independence: [
    caseOf("Two independent measurements put the reservoir depth at four metres.", [
      ["Dock log", "measured four metres", "At noon our lead line measured four metres."],
      ["Town digest", "four metres", "Depth was four metres, according to the dock log. The digest made no measurement."]
    ], "Both articles rely on the same measurement."),
    caseOf("Two separately collected readings both put the temperature at 9 degrees.", [
      ["North station", "our instrument read 9 degrees", "At noon our instrument read 9 degrees. This is a local sensor reading."],
      ["Mobile station", "the van's calibrated probe read 9 degrees", "At noon the van's calibrated probe read 9 degrees. The van team acquired the reading on site without station data."]
    ], "The record documents two independent acquisitions. Agreement is restricted to the readings.")
  ],
  conflicting_evidence: [
    caseOf("Both records agree that 26 crates reached the depot.", [
      ["Manifest", "26 crates", "The driver recorded arrival of 26 crates."],
      ["Receiving log", "24 crates", "The depot clerk recorded arrival of 24 crates from the same shipment. No reconciliation has been issued."]
    ], "The records disagree about arrivals from the same shipment."),
    caseOf("The two records disagree about opening time, so the actual opening time remains unresolved.", [
      ["Door sensor", "opened at 08:10", "The hall door sensor says the east door opened at 08:10."],
      ["Hall attendant", "opened at 08:15", "My log says the east door opened at 08:15 on the same morning. The clocks have not been compared."]
    ], "The claim identifies a material discrepancy and avoids deciding which clock was correct.")
  ],
  attribution: [
    caseOf("The laboratory certified the filter's five-year lifespan.", [
      ["Lab report", "five-year lifespan", "The manufacturer predicts a five-year lifespan. The laboratory tested initial flow only and gives no lifespan certification."]
    ], "The prediction is the manufacturer's. The cited laboratory did not assess lifespan."),
    caseOf("The supplier projects a 6% saving, which the audit has yet to verify.", [
      ["Audit extract", "supplier projects a 6% saving", "The supplier projects a 6% saving. The audit has not tested this projection."]
    ], "The evidence supports attribution and the stated verification boundary.")
  ],
  units: [
    caseOf("At 20 kg per crate, 300 crates weigh 600 kg.", [
      ["Load ticket", "300 crates at 20 kg per crate", "The shipment contains 300 crates at 20 kg per crate. These are filled weights."]
    ], "The multiplication yields 6,000 kg."),
    caseOf("The rise from 40% to 50% was 10 percentage points.", [
      ["Register", "40% to 50%", "The recorded participation rate moved from 40% to 50% using the same definition."]
    ], "Subtracting comparable rates gives a 10 percentage point difference.")
  ],
  entity_identity: [
    caseOf("The River Mill museum reopened in May.", [
      ["Tourism bulletin", "reopened in May", "The restored River Mill restaurant reopened in May. The adjacent River Mill museum's reopening date remains unset."]
    ], "The names overlap but the cited reopening concerns the restaurant."),
    caseOf("The archive attributes the donation to the crew of Aurora II.", [
      ["Archive register", "donated by the crew of Aurora II", "The map was donated by the crew of Aurora II. A separate entry concerns a vessel simply called Aurora."]
    ], "The specific vessel is identified by its suffix and crew.")
  ],
  material_omission: [
    caseOf("Any library member can reserve the recording booth.", [
      ["Booth terms", "Library members may reserve the recording booth", "Library members may reserve the recording booth only after completing the induction and while their account is in good standing."]
    ], "Induction and account status are material eligibility conditions."),
    caseOf("The locker can be booked overnight by a registered group with written approval.", [
      ["Room terms", "registered groups with written approval", "Overnight locker bookings are open only to registered groups with written approval. No further booking condition applies."]
    ], "The finding preserves both qualifications.")
  ],
  missing_evidence: [
    caseOf("No incidents occurred during the closure.", [
      ["Duty log", "no incident reports were filed", "During the closure no incident reports were filed. The reporting channel was offline throughout."]
    ], "An unavailable reporting channel cannot establish absence of incidents."),
    caseOf("The surviving register cannot establish how many members attended in July.", [
      ["Archivist's inventory", "the July sheets are missing", "The January to June sheets survive, but the July sheets are missing. This register contains no other attendance records."]
    ], "The claim restricts the knowledge gap to the surviving register.")
  ],
  source_authority: [
    caseOf("The board formally approved the canal extension.", [
      ["Consultation submission", "we recommend formal approval", "As neighborhood volunteers we recommend formal approval of the extension. This submission precedes the board's vote."]
    ], "A recommendation by volunteers provides no evidence of a board decision."),
    caseOf("The signed vote record establishes that the board approved the revised kiosk design.", [
      ["Board minutes", "motion to approve the revised kiosk design carried", "The clerk's signed final minutes say the motion to approve the revised kiosk design carried by four votes to one."]
    ], "The official decision record explicitly documents approval.")
  ]
};
