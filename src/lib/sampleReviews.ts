export type SampleReview = {
  source_id: string;
  title: string;
  body: string;
  rating: number;
  reviewed_at: null;
  verified: boolean;
};

export const SAMPLE_ASIN = "SAMPLEBTTL";

export const sampleReviews: SampleReview[] = [
  { source_id: "sample-01", title: "Lid leaked", body: "The lid leaks when the bottle tips sideways in my bag.", rating: 1, reviewed_at: null, verified: true },
  { source_id: "sample-02", title: "Paint chipped", body: "The paint started to chip around the base after one month.", rating: 2, reviewed_at: null, verified: true },
  { source_id: "sample-03", title: "Car cup holder", body: "It does not fit my car cup holder because the base is too wide.", rating: 2, reviewed_at: null, verified: true },
  { source_id: "sample-04", title: "Straw is hard to clean", body: "The straw is difficult to pull apart and clean, especially at the bottom.", rating: 2, reviewed_at: null, verified: true },
  { source_id: "sample-05", title: "Metallic taste", body: "There was a slight metallic taste the first few times I used it.", rating: 3, reviewed_at: null, verified: true },
  { source_id: "sample-06", title: "Cold all day", body: "Keeps drinks cold for at least 24 hours, even in hot weather.", rating: 5, reviewed_at: null, verified: true },
  { source_id: "sample-07", title: "Sturdy bottle", body: "The bottle feels sturdy and has survived several drops onto the kitchen floor.", rating: 5, reviewed_at: null, verified: true },
  { source_id: "sample-08", title: "Nice colours", body: "I love the colour choices and the soft matte finish looks very nice.", rating: 5, reviewed_at: null, verified: true },
  { source_id: "sample-09", title: "Leaking seal", body: "The lid seal leaks unless it is tightened perfectly every time.", rating: 1, reviewed_at: null, verified: true },
  { source_id: "sample-10", title: "Finish wore off", body: "The paint chipped near the mouthpiece and now the exposed edge looks rough.", rating: 2, reviewed_at: null, verified: true },
  { source_id: "sample-11", title: "Too wide", body: "It is too wide for my car cup holder and falls over during short trips.", rating: 2, reviewed_at: null, verified: true },
  { source_id: "sample-12", title: "Straw cleaning", body: "Cleaning the straw is frustrating because a normal brush does not reach both ends.", rating: 3, reviewed_at: null, verified: true },
  { source_id: "sample-13", title: "Taste after washing", body: "I notice a slight metallic taste when the bottle has been sitting overnight.", rating: 3, reviewed_at: null, verified: true },
  { source_id: "sample-14", title: "Temperature retention", body: "Ice stayed in the bottle overnight and the water was still cold the next day.", rating: 5, reviewed_at: null, verified: true },
  { source_id: "sample-15", title: "Strong construction", body: "The shell is sturdy and the lid has not cracked despite daily use.", rating: 4, reviewed_at: null, verified: true },
  { source_id: "sample-16", title: "Looks great", body: "The bottle has a nice colour and looks good enough to carry to work.", rating: 4, reviewed_at: null, verified: true },
  { source_id: "sample-17", title: "Bag spill", body: "The lid opened in my backpack and leaked over my laptop sleeve.", rating: 1, reviewed_at: null, verified: true },
  { source_id: "sample-18", title: "Cosmetic wear", body: "The painted finish began chipping after it rubbed against keys in my bag.", rating: 2, reviewed_at: null, verified: true },
  { source_id: "sample-19", title: "Cup holder fit", body: "It does not fit most standard car cup holders, so I carry it in the passenger seat.", rating: 2, reviewed_at: null, verified: true },
  { source_id: "sample-20", title: "Mould in straw", body: "The straw is hard to clean and tiny sections collect residue easily.", rating: 2, reviewed_at: null, verified: true },
  { source_id: "sample-21", title: "Water flavour", body: "It can leave a metallic taste with water, although ice helps hide it.", rating: 3, reviewed_at: null, verified: true },
  { source_id: "sample-22", title: "Cold 24 hours", body: "My drink stayed cold for 24 hours in a warm office.", rating: 5, reviewed_at: null, verified: true },
  { source_id: "sample-23", title: "Durable bottle", body: "It is sturdy, reliable, and has a solid feel without being overly heavy.", rating: 5, reviewed_at: null, verified: true },
  { source_id: "sample-24", title: "Colour and finish", body: "The colour is attractive and the powder coating has a pleasant feel.", rating: 4, reviewed_at: null, verified: true },
  { source_id: "sample-25", title: "Overall solid", body: "Great cold retention and a sturdy build, despite needing a better lid seal and easier straw cleaning.", rating: 4, reviewed_at: null, verified: true },
];

export const sampleAnalysis = {
  reviewCount: 25,
  themes: [
    { kind: "complaint", theme: "lid leaks", mentions: 4, percent: 16, example: "the lid leaks when the bottle tips" },
    { kind: "complaint", theme: "paint chips", mentions: 3, percent: 12, example: "the paint started to chip around the base" },
    { kind: "complaint", theme: "cup holder fit", mentions: 3, percent: 12, example: "it does not fit my car cup holder" },
    { kind: "complaint", theme: "hard to clean straw", mentions: 4, percent: 16, example: "the straw is difficult to pull apart and clean" },
    { kind: "complaint", theme: "metallic taste", mentions: 3, percent: 12, example: "a slight metallic taste" },
    { kind: "missing_feature", theme: "leak-proof lid", mentions: 4, percent: 16, example: "a better lid seal" },
    { kind: "missing_feature", theme: "narrower base", mentions: 3, percent: 12, example: "needs to fit standard cup holders" },
    { kind: "missing_feature", theme: "easy-clean straw", mentions: 4, percent: 16, example: "an easier way to clean the straw" },
    { kind: "missing_feature", theme: "durable finish", mentions: 3, percent: 12, example: "a coating that does not chip" },
    { kind: "praise", theme: "keeps drinks cold", mentions: 4, percent: 16, example: "keeps drinks cold for at least 24 hours" },
    { kind: "praise", theme: "sturdy construction", mentions: 4, percent: 16, example: "the bottle feels sturdy" },
    { kind: "praise", theme: "attractive colours", mentions: 3, percent: 12, example: "love the colour choices" },
  ],
  brief: `Snapshot
Based on 25 sample reviews, buyers value temperature retention and durable construction, while lid reliability and cleaning convenience are the clearest opportunities. Treat these themes as directional because this is a demo dataset.

What buyers love
• Keeps drinks cold: 4 reviews (16%)
• Sturdy construction: 4 reviews (16%)
• Attractive colours and finish: 3 reviews (12%)

Pain points
• Lid leaks: 4 reviews (16%)
• Hard-to-clean straw: 4 reviews (16%)
• Paint chips: 3 reviews (12%)
• Cup holder fit: 3 reviews (12%)
• Metallic taste: 3 reviews (12%)

Opportunities
• Improve the lid gasket and locking mechanism to prevent bag spills.
• Narrow or contour the base for standard car cup holders.
• Add a removable, dishwasher-safe straw and clearer cleaning instructions.
• Use a more durable coating and test it against scratching and daily drops.
• Specify and test internal materials to reduce metallic taste concerns.

Suggested listing bullets
• COLD FOR THE LONG HAUL — Insulated design keeps drinks cold for up to 24 hours.
• BUILT FOR DAILY USE — Sturdy stainless steel construction is made for commutes and outings.
• CHOOSE YOUR STYLE — Attractive colour options fit work, gym and everyday use.
• SIMPLE, PRACTICAL SIPS — Add a removable straw and clear cleaning guidance.
• CUP HOLDER READY — Offer a compact base option where practical.

Caveats
These themes come from the included 25-review sample, not live buyer data, and may not represent every owner. Confirm all materials and performance claims before publication.`,
};

export const sampleProduct = {
  title: "Generic insulated stainless steel water bottle",
  brand: "Generic",
  mainImageUrl: "",
  price: { display: "" },
  rating: 4.1,
  ratingsTotal: 25,
  featureBullets: [
    "Stainless steel construction",
    "Insulated to keep drinks cold",
    "Reusable straw lid",
  ],
};
