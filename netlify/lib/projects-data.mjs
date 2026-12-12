// What's being built in McGinley Square. Every entry needs a 2024+ source and a last-checked date.
// status: open | construction | approved | city
// Pins are looked up from the address (Nominatim) the first time the page renders and cached; set lat/lng here to override.
// Off the page until someone checks them in person: Monticello Triangle (approved Feb 2023), 136 Summit Ave (99 units, loan 2021).

export const CHECKED = "2026-12-12";

export const PROJECTS = [
  { id: "orchard", name: "Orchard", address: "55 Orchard St", status: "open", statusText: "Open and leasing since June 2024",
    what: "285 rental apartments on 16 floors, with a coworking floor, roof deck and gym. The biggest new building in the neighborhood.",
    sources: [["StreetEasy", "https://streeteasy.com/building/orchard-55-orchard-street-jersey_city"], ["NJBIZ, Sep 2024", "https://njbiz.com/mcginley-square-re-emerging-as-jersey-citys-residential-hub/"]] },
  { id: "heritage-place", name: "Heritage Place", address: "35 Orchard St", status: "open", statusText: "Open, condos selling",
    what: "35 condos, one to three bedrooms, billed as the first boutique condo building of its kind in McGinley Square.",
    sources: [["StreetEasy", "https://streeteasy.com/building/35-orchard-street-jersey_city/803"]] },
  { id: "829-bergen", name: "829 Bergen Avenue", address: "829 Bergen Ave", status: "construction", statusText: "Work underway on site (Dec 2026)",
    what: "An 11-story building with 77 apartments, ground-floor retail and a business center, on Bergen between the square and Journal Square.",
    sources: [["Jersey Digs", "https://jerseydigs.com/829-bergen-avenue-jersey-city-approved/"], ["NY YIMBY, Oct 2025", "https://newyorkyimby.com/2025/10/new-design-revealed-for-829-bergen-avenue-in-journal-square-jersey-city.html"]] },
  { id: "712-bergen", name: "712-714 Bergen Avenue", address: "712 Bergen Ave", status: "approved", statusText: "Approved October 7, 2025",
    what: "Three vacant historic buildings at Bergen and Fairmount, restored and joined by a new fifth floor, with four new storefronts on the street.",
    sources: [["Jersey Digs, Oct 2025", "https://jerseydigs.com/712-bergen-avenue-jersey-city/"]] },
  { id: "250-fairmount", name: "250 Fairmount Avenue", address: "250 Fairmount Ave", status: "approved", statusText: "Approved August 25, 2026",
    what: "A new mid-rise mixed-use building with four retail spaces at Fairmount and Monticello, on the dug-out site of a 2021 project that stalled. Whether the new owner builds it is still an open question.",
    sources: [["Jersey Digs, Sep 2026", "https://jerseydigs.com/250-fairmount-ave-jersey-city-approved/"]] },
  { id: "128-glenwood", name: "128 Glenwood Avenue garden", address: "128 Glenwood Ave", status: "city", statusText: "City purchase approved December 9, 2026",
    what: "The City Council voted 5-4 to buy the lot for $1.2 million and make it a community garden again. It was the St. Aedan's Migrant Center garden for more than 20 years.",
    sources: [["Jersey Journal, Dec 2026", "https://www.yahoo.com/news/articles/jersey-city-makes-moves-snow-103705067.html"]] },
  { id: "xena-lounge", name: "The Lounge at Xena", address: "Xena Dispensary", geoq: "Xena Dispensary, Bergen Ave, Jersey City", status: "open", statusText: "Opened October 2026",
    what: "Jersey City's first cannabis consumption lounge, and the fifth in New Jersey, inside Xena on Bergen Avenue. 21 and over.",
    sources: [["Jersey Digs, Oct 2026", "https://jerseydigs.com/category/retail/"]] },
];
