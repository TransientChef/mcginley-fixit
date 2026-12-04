// Neighborhood calendar data.
// RECURRING: weekly specials and events. day: 0=Sun ... 6=Sat. Times are 24h "HH:MM"; end "close" or "" allowed.
// starts/ends (YYYY-MM-DD) limit when a weekly item runs.
// DATED: one-off events. Submitted events live in the "events" blob store and are merged in by the site.

export const RECURRING = [
  // Café Alyce, 641 Montgomery St
  { id: "alyce-steak-night", day: 1, start: "10:00", end: "21:00", title: "$20 Steak Night", venue: "Café Alyce", address: "641 Montgomery St", kind: "special",
    blurb: "Hanger steak frites with hand-cut fries and your choice of sauce, $20 all day Monday." },

  // The Wanderer, 53 Baldwin Ave
  { id: "wanderer-tue-hh", day: 2, start: "16:00", end: "01:00", title: "Tuesday happy hour", venue: "The Wanderer", address: "53 Baldwin Ave", kind: "special",
    blurb: "Happy hour from 4pm to 1am." },
  { id: "wanderer-trivia", day: 3, start: "19:00", end: "21:00", title: "Trivia night", venue: "The Wanderer", address: "53 Baldwin Ave", kind: "event",
    blurb: "Wednesday trivia, 7 to 9pm." },
  { id: "wanderer-oysters", day: 4, start: "10:00", end: "", title: "$1 oysters", venue: "The Wanderer", address: "53 Baldwin Ave", kind: "special",
    blurb: "Every Thursday from 10am until they run out." },
  { id: "wanderer-pie-pour", day: 0, start: "17:00", end: "22:30", starts: "2026-12-06", title: "Sunday Pie & Pour", venue: "The Wanderer", address: "53 Baldwin Ave", kind: "special",
    blurb: "$20 for a One World Pizza pie plus a bottled beer or house wine. Specialty cocktail $5 more, mocktail $2 more. Dine-in at The Wanderer." },
  ...[0, 1, 3, 4, 5, 6].map((day) => ({ id: "wanderer-late-hh-" + day, day, start: "23:00", end: "close", title: "Late-night happy hour", venue: "The Wanderer", address: "53 Baldwin Ave", kind: "special",
    blurb: "Late-night happy hour, 11pm to close." })),
  { id: "wanderer-late-hh-2", day: 2, start: "22:00", end: "close", title: "Late-night happy hour", venue: "The Wanderer", address: "53 Baldwin Ave", kind: "special",
    blurb: "Tuesday's late-night happy hour starts early, 10pm to close." },

  // Wing Bar, 684 Bergen Ave
  { id: "wingbar-trivia", day: 2, start: "", end: "", title: "Trivia Tuesday", venue: "Wing Bar", address: "684 Bergen Ave", kind: "event",
    blurb: "Weekly trivia night." },
  { id: "wingbar-wings", day: 3, start: "", end: "", title: "$1 wings", venue: "Wing Bar", address: "684 Bergen Ave", kind: "special",
    blurb: "Dollar wings every Wednesday night." },
  { id: "wingbar-karaoke", day: 4, start: "", end: "", title: "Karaoke Thursday", venue: "Wing Bar", address: "684 Bergen Ave", kind: "event",
    blurb: "Karaoke every Thursday night, no cover." },
];

export const DATED = [
  { id: "tree-2026", date: "2026-12-04", start: "16:30", end: "", title: "Tree lighting at McGinley Square Plaza", venue: "McGinley Square Plaza", address: "Montgomery St & Bergen Ave", kind: "community",
    blurb: "The neighborhood's annual holiday tree lighting.", link: "http://www.mcginleysquarepartnership.com/" },
  { id: "loews-hough", date: "2026-12-08", start: "19:00", end: "", title: "Derek Hough: Dance for the Holidays", venue: "Loew's Jersey Theatre", address: "54 Journal Square", kind: "show", walk: true,
    blurb: "Holiday dance show at the restored Loew's, a 12-minute walk." },
  { id: "loews-unwrapped", date: "2026-12-09", start: "19:00", end: "", title: "Unwrapped: An Acoustic Holiday", venue: "Loew's Jersey Theatre", address: "54 Journal Square", kind: "show", walk: true,
    blurb: "Smith and Myers of Shinedown, Ice Nine Kills and The Warning, acoustic." },
  { id: "loews-tomlin", date: "2026-12-10", start: "17:30", end: "", title: "Chris Tomlin", venue: "Loew's Jersey Theatre", address: "54 Journal Square", kind: "show", walk: true,
    blurb: "Live at the Loew's, a 12-minute walk." },
  { id: "loews-nutcracker", date: "2026-12-19", start: "11:00", end: "", title: "Nimbus Dance: The Nutcracker", venue: "Loew's Jersey Theatre", address: "54 Journal Square", kind: "show", walk: true,
    blurb: "Jersey City's own Nimbus Dance company performs The Nutcracker." },
];

export const KINDS = { special: "Food & drink special", event: "Bar night", show: "Show", community: "Community" };
