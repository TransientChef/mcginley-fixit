// Neighborhood calendar data.
// RECURRING: weekly specials and events. day: 0=Sun ... 6=Sat. Times are 24h "HH:MM"; end "close" or "" allowed.
// starts/ends (YYYY-MM-DD) limit when a weekly item runs.
// DATED: one-off events. Submitted events live in the "events" blob store and are merged in by the site.

export const RECURRING = [
  // Café Alyce, 641 Montgomery St
  { id: "alyce-steak-night", short: "$20 Steak Night", day: 1, start: "10:00", end: "21:00", title: "$20 Steak Night", venue: "Café Alyce", address: "641 Montgomery St", kind: "special",
    blurb: "Hanger steak frites with hand-cut fries and your choice of sauce, $20 all day Monday." },

  // The Wanderer, 53 Baldwin Ave
  { id: "wanderer-tue-hh", short: "Wanderer HH", day: 2, start: "16:00", end: "01:00", title: "Tuesday happy hour", venue: "The Wanderer", address: "53 Baldwin Ave", kind: "special",
    blurb: "Happy hour from 4pm to 1am." },
  { id: "wanderer-trivia", short: "Wanderer trivia", day: 3, start: "19:00", end: "21:00", title: "Trivia night", venue: "The Wanderer", address: "53 Baldwin Ave", kind: "event",
    blurb: "Wednesday trivia, 7 to 9pm." },
  { id: "wanderer-oysters", short: "$1 oysters", day: 4, start: "10:00", end: "", title: "$1 oysters", venue: "The Wanderer", address: "53 Baldwin Ave", kind: "special",
    blurb: "Every Thursday from 10am until they run out." },
  { id: "wanderer-pie-pour", short: "Pie & Pour", day: 0, start: "17:00", end: "22:30", starts: "2026-12-06", title: "Sunday Pie & Pour", venue: "The Wanderer", address: "53 Baldwin Ave", kind: "special",
    blurb: "$20 for a One World Pizza pie plus a bottled beer or house wine. Specialty cocktail $5 more, mocktail $2 more. Dine-in at The Wanderer." },
  ...[0, 1, 3, 4, 5, 6].map((day) => ({ id: "wanderer-late-hh-" + day, day, start: "23:00", end: "close", title: "Late-night happy hour", venue: "The Wanderer", address: "53 Baldwin Ave", kind: "special",
    blurb: "Late-night happy hour, 11pm to close." })),
  { id: "wanderer-late-hh-2", day: 2, start: "22:00", end: "close", title: "Late-night happy hour", venue: "The Wanderer", address: "53 Baldwin Ave", kind: "special",
    blurb: "Tuesday's late-night happy hour starts early, 10pm to close." },

  // Wing Bar, 684 Bergen Ave
  { id: "wingbar-trivia", short: "Wing Bar trivia", day: 2, start: "", end: "", title: "Trivia Tuesday", venue: "Wing Bar", address: "684 Bergen Ave", kind: "event",
    blurb: "Weekly trivia night." },
  { id: "wingbar-wings", short: "$1 wings", day: 3, start: "", end: "", title: "$1 wings", venue: "Wing Bar", address: "684 Bergen Ave", kind: "special",
    blurb: "Dollar wings every Wednesday night." },
  { id: "wingbar-karaoke", short: "Karaoke", day: 4, start: "", end: "", title: "Karaoke Thursday", venue: "Wing Bar", address: "684 Bergen Ave", kind: "event",
    blurb: "Karaoke every Thursday night, no cover." },
];

export const DATED = [
  { id: "tree-2026", short: "Tree lighting", date: "2026-12-04", start: "16:30", end: "", title: "Tree lighting at McGinley Square Plaza", venue: "McGinley Square Plaza", address: "Montgomery St & Bergen Ave", kind: "community",
    blurb: "Carols, the countdown to light the tree, cocoa and cookies, pizza and a visit from Santa. Free.", link: "https://www.mcginleysquarepartnership.com/community-events" },
  { id: "loews-hough", short: "Derek Hough", date: "2026-12-08", start: "19:00", end: "", title: "Derek Hough: Dance for the Holidays", venue: "Loew's Jersey Theatre", address: "54 Journal Square", kind: "show", walk: true,
    blurb: "Holiday dance show at the restored Loew's, a 12-minute walk." },
  { id: "loews-unwrapped", short: "Unwrapped (Loew's)", date: "2026-12-09", start: "19:00", end: "", title: "Unwrapped: An Acoustic Holiday", venue: "Loew's Jersey Theatre", address: "54 Journal Square", kind: "show", walk: true,
    blurb: "Smith and Myers of Shinedown, Ice Nine Kills and The Warning, acoustic." },
  { id: "loews-tomlin", short: "Chris Tomlin", date: "2026-12-10", start: "17:30", end: "", title: "Chris Tomlin", venue: "Loew's Jersey Theatre", address: "54 Journal Square", kind: "show", walk: true,
    blurb: "Live at the Loew's, a 12-minute walk." },
  { id: "loews-handler", short: "Chelsea Handler", date: "2026-12-12", start: "19:00", end: "", title: "Chelsea Handler", venue: "Loew's Jersey Theatre", address: "54 Journal Square", kind: "show", walk: true,
    blurb: "Stand-up at the Loew's, a 12-minute walk. Dinner at Café Alyce before, late-night happy hour at The Wanderer after." },
  { id: "loews-dunham", short: "Jeff Dunham", date: "2027-01-09", start: "15:00", end: "", title: "Jeff Dunham", venue: "Loew's Jersey Theatre", address: "54 Journal Square", kind: "show", walk: true,
    blurb: "Afternoon show at the Loew's, doors at 2pm. Out by early evening: walk back for dinner at Café Alyce and drinks at The Wanderer." },
  { id: "loews-nutcracker", short: "Nutcracker", date: "2026-12-19", start: "11:00", end: "", title: "Nimbus Dance: The Nutcracker", venue: "Loew's Jersey Theatre", address: "54 Journal Square", kind: "show", walk: true,
    blurb: "Jersey City's own Nimbus Dance company performs The Nutcracker." },

  // Public meetings. City Council regular meetings: 2nd and 4th Wednesdays, 6pm, City Hall (check the city's schedule; dates can move).
  { id: "council-2026-12-09", short: "City Council", date: "2026-12-09", start: "18:00", end: "", title: "Jersey City Council meeting", venue: "City Hall", address: "280 Grove St", kind: "civic",
    blurb: "Regular City Council meeting, open to the public with time for public comment. Contact the City Clerk ahead if you want to speak.", link: "https://www.jerseycitynj.gov/cityhall/CityCouncil/CityCouncilMeetings" },
  { id: "jcra-2026-12-15", short: "JCRA meeting", date: "2026-12-15", start: "17:00", end: "", title: "Jersey City Redevelopment Agency board meeting", venue: "Jersey City Redevelopment Agency", address: "Jersey City", kind: "civic",
    blurb: "Regular JCRA meeting. Redevelopment plans that shape McGinley and Journal Square come through here.", link: "https://thejcra.org/" },
  { id: "jcedc-2026-12-17", short: "JCEDC meeting", date: "2026-12-17", start: "18:00", end: "", title: "Jersey City Economic Development Corp. board meeting", venue: "JCEDC", address: "Jersey City", kind: "civic",
    blurb: "Board of Trustees meeting of the city's small-business and economic development arm. Date subject to change.", link: "https://www.jcedc.org/" },
  { id: "council-2026-12-23", short: "City Council", date: "2026-12-23", start: "18:00", end: "", title: "Jersey City Council meeting", venue: "City Hall", address: "280 Grove St", kind: "civic",
    blurb: "Regular City Council meeting, open to the public. Holiday-week dates sometimes move: confirm on the city's schedule.", link: "https://www.jerseycitynj.gov/cityhall/CityCouncil/CityCouncilMeetings" },
];

// Venue websites. An event's title links to its own link if set, else the venue's site here, else the site on its directory listing.
export const VENUE_SITES = {
  "Café Alyce": "https://cafealyce.com/",
  "One World Pizza": "https://oneworld.pizza/",
  "The Wanderer": "https://wandererjc.com/",
  "Wing Bar": "https://wingbarjc.com/",
  "Loew's Jersey Theatre": "https://loewsjersey.com/events",
  "McGinley Square Plaza": "https://www.mcginleysquarepartnership.com/community-events",
};

export const KINDS = { special: "Food & drink special", event: "Bar night", show: "Show", community: "Community", civic: "Public meeting" };
