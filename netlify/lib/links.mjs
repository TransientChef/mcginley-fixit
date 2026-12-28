import FOUND3 from "../seed/listings-3.json";
import { getStore } from "@netlify/blobs";

// One-time fixes to business listings: real websites, online ordering pages, corrected addresses and categories.
// fill = only set when the field is empty (so later edits from the map win); force = correct a wrong value.
const FIXES = [
  { m: /^caf[eé] alyce/i, fill: { website: "https://www.cafealyce.com", order: "https://www.toasttab.com/local/order/cafealyce" } },
  { m: /^one world pizza/i, fill: { order: "https://www.toasttab.com/local/order/one-world-pizza-49-baldwin-avenue" } },
  { m: /^prince of pizza/i, fill: { order: "https://slicelife.com/restaurants/nj/jersey-city/07306/prince-of-pizza/menu", address: "763 Bergen Ave" } },
  { m: /^santa maria/i, fill: { order: "https://slicelife.com/restaurants/nj/jersey-city/07306/santa-maria-s-brick-oven-pizza/menu", address: "390 Summit Ave" } },
  { m: /^guac time/i, fill: { website: "https://guactimeusa.com" }, force: { address: "725 Bergen Ave", phone: "(908) 933-0055", lat: 40.7246, lng: -74.06975 } },
  // Tory, Dec 4 2026: Guac Time is at 725 Bergen, not the Fairmount corner. Rimini Gelato is a second counter built into the Guac Time space.
  { m: /^rimini gelato/i, force: { status: "active", category: "Café & bakery", address: "725 Bergen Ave", lat: 40.72463, lng: -74.06971,
      blurb: "Gelato counter built into the Guac Time space, with its own counter and half of the storefront. Walk in through Guac Time." } },
  { m: /^elzaeem/i, force: { category: "Grocery & market", address: "911 Bergen Ave", blurb: "Middle Eastern grocery and butcher." } },
  { m: /^wonder bagels/i, fill: { address: "729 Bergen Ave" } },
  { m: /^(paparazzi|la brujer)/i, force: { name: "La Brujeria", address: "200 Summit Ave", blurb: "Mexican, open late: tacos, birria, burritos, breakfast burritos.", instagram: "labrujeria_jc",
      order: "https://www.toasttab.com/local/order/la-brujeria/r-7c3b5109-aa86-409e-b92c-261fe1a9516a" } },
  { m: /^(carvao|champs|paparazzi)/i, force: { status: "closed" } },
  // Dec 17 2026: SID posted 686 Bergen (the Trós space) for rent. Tory confirmed it is Trós.
  { m: /^tr[oó]s/i, force: { status: "closed", note: "686 Bergen listed for rent by the SID, Dec 16 2026" } },
  { m: /^the wanderer/i, force: { address: "53 Baldwin Ave", lat: 40.7236038, lng: -74.064489 } },
  // Tory's three, filled out Dec 5 2026 (hours from wandererjc.com and Tory)
  { m: /^the wanderer/i, force: { website: "https://wandererjc.com", instagram: "thewanderer_jerseycity",
      hours: "Daily 10am to 1am (Tuesdays from 4pm). Pizza 5 to 10:30pm. Sandwiches Mon, Wed, Thu 10am to 9pm, Fri and Sat to 10pm, Sun to 8pm",
      blurb: "A real bar in a real neighborhood, inside the 1894 Borden's Condensed Milk Factory. Cocktails, beer and wine, sandwiches all day and One World Pizza at night. Wednesday trivia 7 to 9pm, $1 oysters Thursdays from 10am, Tuesday happy hour 4pm to 1am, late-night happy hour every night from 11pm, and Sunday Pie & Pour: a pie plus a beer or house wine for $20. A 12-minute walk from the Loew's for drinks after the show." } },
  { m: /^one world pizza/i, force: { hours: "Daily 5 to 10:30pm", phone: "(201) 597-0761", website: "https://oneworld.pizza",
      blurb: "Globally inspired pizza that Food & Wine named one of the 9 hottest new pizzerias in America. Takeout and delivery, or eat it at The Wanderer next door, same building. Sunday Pie & Pour at The Wanderer: a pie plus a beer or house wine for $20." } },
  { m: /^caf[eé] alyce/i, force: { phone: "(201) 434-9583", website: "https://cafealyce.com", hours: "Sun 9am to 8pm, Mon 10am to 9pm, Tue closed, Wed and Thu 10am to 9pm, Fri and Sat 9am to 10pm", blurb: "Global comfort food, brunch through dinner, in the 1894 Borden's Condensed Milk Factory building. Dinner leans steak: ribeye, filet and steak frites, with crab, shrimp and scallop add-ons. $20 Steak Night every Monday. Closed Tuesdays. A 12-minute walk from the Loew's for dinner before the show." } },
  { m: /^one world pizza/i, force: { address: "49 Baldwin Ave", lat: 40.7235207, lng: -74.0645296 } },
  { m: /^our hero/i, fill: { blurb: "Old-school sub shop. Cash only." }, force: { phone: "(862) 703-9841" } },
  // Non-food categories checked against Google Maps, Dec 3 2026
  { m: /^(kim'?s beauty|tony mini|pyramid food|better way|exclusiva|hudson florist|mario.?s shoes|k&k$|al armir|new mini market)/i, force: { status: "closed" } },
  { m: /^alexey barber/i, force: { name: "Jersey Boys Barbershop", address: "729 Montgomery St" } },
  { m: /^four fitness/i, force: { name: "C4 Fitness JC", address: "667 Montgomery St" } },
  { m: /^franklin towing/i, force: { name: "Franklin Auto Service & Tire", address: "194 Fairmount Ave" } },
  { m: /^food shop$/i, force: { name: "Montgomery Food Shop", address: "644 Montgomery St" } },
  // Tory, Dec 24 2026: Sky Realty is on the north side of Montgomery next to the Food Shop, not beside Cafe Alyce.
  { m: /^sky realty/i, force: { lat: 40.72403, lng: -74.06439 } },
  { m: /^bergen$/i, force: { name: "Bergen Supermarket", address: "692 Bergen Ave" } },
  { m: /^montgomery food market/i, force: { name: "Montgomery Food Mart", address: "673 Montgomery St" } },
  { m: /^royal$/i, force: { name: "Royal Liquor & Deli", address: "730 Bergen Ave" } },
  { m: /^pastore$/i, force: { name: "Pastore Wines & Liquors", address: "665 Montgomery St" } },
  { m: /^javier deli/i, force: { address: "508 Mercer St" } },
  { m: /^t b liquors/i, force: { address: "368 Summit Ave" } },
  { m: /^lucky farmers/i, force: { address: "716 Bergen Ave" } },
  { m: /^d.mizael/i, force: { name: "D'Mizael Sensacion" } },
  { m: /^new horizon$/i, force: { name: "New Horizon Pharmacy", address: "711 Bergen Ave" } },
  { m: /^bergen fruit$/i, force: { name: "Bergen Fruits & Vegetables" } },
  { m: /^tom.s tub$/i, force: { name: "Tom's Tub Laundromat" } },
  // Tory, Dec 28 2026: JC Pet-Topia is gone; Bergen Bark & Bath (already listed at 729 Bergen, around the corner) replaced it.
  { m: /^(jc )?pet-?topia/i, force: { status: "closed", note: "Duplicate: replaced by Bergen Bark & Bath, already listed at 729 Bergen" } },
  // Tory, Dec 28 2026: Honeybees Sweets JC is not at 682 Bergen; that address is ITA.
  { m: /^honey ?bees/i, force: { status: "closed", note: "Not there; 682 Bergen is ITA (Tory, Dec 28 2026)" } },
  // Tory, Dec 28 2026: Tom's Tub Laundromat has been closed for years.
  { m: /^tom.s tub/i, force: { status: "closed", note: "Closed for years (Tory, Dec 28 2026)" } },
  { m: /^metro by t-mobile/i, force: { address: "759 Bergen Ave" } },
  { m: /^toy & game land/i, force: { address: "757 Bergen Ave" } },
  { m: /^the eagle cafe$/i, force: { status: "closed", note: "No trace on Google or the web" } },
  { m: /^boulevard mart$/i, force: { status: "closed", note: "Duplicate of Boulevard Mart & Liquors" } },
  { m: /^mofitness360/i, fill: { website: "https://mofitness360.com" }, force: { blurb: "Personal training, nutrition and coaching, in person or virtual." } },
  { m: /^mi mariachi$/i, force: { name: "Mi Mariachi Dos" } },
  // Checked against Google Maps, Dec 3 2026
  { m: /^anita/i, force: { status: "closed" } },
  { m: /^santa maria/i, force: { status: "closed" } },
  { m: /^sip /i, force: { status: "closed" } },
  { m: /^(century one|marty)/i, force: { name: "Marty's", address: "713 Bergen Ave", website: "https://martysnj.com", phone: "(201) 642-0031",
      blurb: "Burgers on potato rolls, hand-cut fries, banana pudding.", order: "" } },
  { m: /^hunan house/i, force: { address: "841 Bergen Ave", phone: "(201) 876-9908", order: "https://order.mealkeyway.com" } },
  { m: /^las americas/i, force: { address: "381 Summit Ave", phone: "", blurb: "Dominican." } },
  { m: /^old peking/i, force: { phone: "(201) 435-4664", order: "https://oldpeking.aiyaorder.us" } },
  { m: /^la brujer/i, force: { website: "https://la-brujeria.com", phone: "(201) 267-6760", hours: "Open 24 hours" } },
  { m: /^prince of pizza/i, force: { website: "https://princeofpizzaofjerseycity.com", phone: "(201) 434-9453" } },
  { m: /^pizza hut/i, force: { address: "739 Montgomery St", phone: "(201) 433-1878" } },
  { m: /^wonder bagels/i, force: { website: "https://wonderbagels.com", phone: "(201) 763-6066" } },
  { m: /^dunkin/i, force: { phone: "(201) 332-8033" } },
  { m: /^subway/i, force: { phone: "(201) 434-5099", hours: "Open 24 hours" } },
  { m: /^clo coffee/i, force: { address: "97 Newkirk St", website: "https://clocoffeecompany.com" } },
  { m: /^snapdragon/i, force: { address: "190 Monticello Ave", website: "https://snapdragonjc.com", phone: "(201) 878-3413" } },
  { m: /^astor bar/i, force: { address: "725 Montgomery St", phone: "(201) 333-9595", blurb: "Neighborhood bar and grill. Cash only." } },
  { m: /^crema$/i, force: { address: "695 Bergen Ave" } },
  { m: /^clo coffee/i, force: { hours: "Daily 8am to 4pm, weekends from 9am", blurb: "Pour-over coffee bar with cold steep brew, CLO lattes and pan de sal sandwiches. Quiet enough to work, with booths for calls." } },
  { m: /^root & nectar/i, force: { blurb: "Juice bar and healthy café: smoothies, juices and a mostly plant-based menu with plenty of vegan options." } },
  { m: /^pd billiards/i, force: { blurb: "Old-school pool hall upstairs, above the auto parts store on Montgomery St, down the hill toward West Side Ave. BYOB and cash only." } },
  { m: /^mcginley square pub/i, force: { address: "755 Montgomery St", website: "https://mcginleysquarepub.com", phone: "(347) 408-5194" } },
];


// Restaurants found open on Google Maps around the square, Dec 3 2026.
const ADD = [
  ["The Chop Shop", "Food", "753 Montgomery St", 40.7253901, -74.068621, "Neighborhood grill."],
  ["Krewe", "Food", "673 Bergen Ave", 40.7234037, -74.0708192, "Cajun."],
  ["Trós Greek Street Food", "Food", "686 Bergen Ave", 40.7235448, -74.070252, "Greek street food."],
  ["ITA Italian Kitchen", "Food", "682 Bergen Ave", 40.7234637, -74.0703173, "Italian: fresh pasta and Neapolitan pizza."],
  ["Wing Bar", "Food", "684 Bergen Ave", 40.72350, -74.07025, "Wings and bar food.", "https://wingbarjc.com"],
  ["Goldy's Fried Chicken", "Food", "670 Bergen Ave", 40.722977, -74.070652, "Fried chicken."],
  ["Alex Sazón Restaurant", "Food", "749 Bergen Ave", 40.725161, -74.0686807, "Dominican."],
  ["Sabor de Mi Pueblo", "Food", "713 Bergen Ave", 40.72452, -74.06990, "Latin home cooking."],
  ["Mi Mariachi Dos", "Food", "6 Jordan Ave", 40.7240202, -74.0663013, "Mexican."],
  ["Rinconcito Copaneco", "Food", "15 Jordan Ave", 40.724295, -74.0664652, "Honduran. Cash only."],
  ["Brisas Del Valle", "Food", "269 Monticello Ave", 40.7237803, -74.0679907, "Honduran."],
  ["Jersey809 Monticello", "Food", "197 Monticello Ave", 40.721597, -74.070199, "Dominican."],
  ["Mordi's Sandwich Shop", "Food", "132 Baldwin Ave", 40.726465, -74.0619809, "Sandwiches and chicken parm."],
  ["Venti Italian Specialties", "Food", "203 Academy St", 40.7274652, -74.0635469, "Italian deli and hot food."],
  ["Jersey Banh Mi", "Food", "190 Academy St", 40.7273998, -74.0626936, "Vietnamese banh mi."],
  ["Crema", "Café & bakery", "1 Duncan Ave", 40.7238375, -74.070464, "Espresso bar."],
  ["Root & Nectar Café", "Café & bakery", "201 Monticello Ave", 40.721629, -74.0701428, "Plant-based café."],
];

// Open businesses found on Google Maps around the square, Dec 3 2026 (non-food).
const ADD2 = [
  ["M S Grocery", "Grocery & market", "733 Montgomery St", 40.724937, -74.067908],
  ["Elmalek Market", "Grocery & market", "711 Montgomery St", 40.7243384, -74.0672218],
  ["Al Prince Market", "Grocery & market", "737 Bergen Ave", 40.7249684, -74.0690183],
  ["Harmony Mini Market & Deli", "Grocery & market", "", 40.7238406, -74.0681333],
  ["Sub Hub Market & Grill", "Grocery & market", "732 Bergen Ave", 40.7248343, -74.0687853],
  ["Good Point Mini Market & Deli", "Grocery & market", "662 Bergen Ave", 40.722674, -74.070975],
  ["Summit Food Market", "Grocery & market", "197 Summit Ave", 40.7218939, -74.0659558],
  ["Summit Grocery Market", "Grocery & market", "327 Summit Ave", 40.7267219, -74.0639644],
  ["Baldwin Fruit & Grocery", "Grocery & market", "110 Baldwin Ave", 40.7258348, -74.0624811],
  ["Beacon Deli", "Grocery & market", "4 Beacon Way", 40.722502, -74.0637038],
  ["La Perfecta Supermarket", "Grocery & market", "195 Monticello Ave", 40.7213663, -74.070299],
  ["Luchi's Mini Mart", "Grocery & market", "370 Summit Ave", 40.7281804, -74.062869],
  ["Convenient Shop", "Grocery & market", "", 40.723603, -74.070218],
  ["Crema", "Café & bakery", "695 Bergen Ave", 40.72395, -74.0703],
  ["Honeybees Sweets JC", "Café & bakery", "682 Bergen Ave", 40.7233978, -74.0702653],
  ["Joeycakes", "Café & bakery", "100 Clifton Pl", 40.7211605, -74.0643051],
  ["Plate of Cake", "Café & bakery", "364 Summit Ave", 40.7279404, -74.0631225],
  ["Crumbly Cookies Co.", "Café & bakery", "364 Summit Ave", 40.72797, -74.06308],
  ["Inner City Hair Studio", "Health & beauty", "779 Bergen Ave", 40.7260242, -74.0678642],
  ["El Barber Cuts", "Health & beauty", "221 Monticello Ave", 40.7224379, -74.06973],
  ["Biscott Styles Barbershop", "Health & beauty", "381 Summit Ave", 40.728734, -74.062681],
  ["Dominican Prestige Barbershop", "Health & beauty", "176 Monticello Ave", 40.7206135, -74.0704437],
  ["Salon Santo Domingo", "Health & beauty", "266 Fairmount Ave", 40.7238601, -74.0690872],
  ["Lisa's Hairzone", "Health & beauty", "699 Bergen Ave", 40.7241013, -74.0702322],
  ["Imago Beauty Group", "Health & beauty", "673 Bergen Ave", 40.7233225, -74.0707574],
  ["Monique's Techniques", "Health & beauty", "124 Storms Ave", 40.7246393, -74.0682676],
  ["Daurin's Hair Salon & Spa", "Health & beauty", "785 Bergen Ave", 40.72616, -74.06786],
  ["Viva Hair Salon", "Health & beauty", "297 Monticello Ave", 40.7240265, -74.0669367],
  ["Dorka Hair Salon", "Health & beauty", "297 Monticello Ave", 40.7240419, -74.0668172],
  ["Yaport Beauty Lounge", "Health & beauty", "297 Monticello Ave", 40.7240201, -74.0668908],
  ["Kenia Hair Studio & Barbershop", "Health & beauty", "10 Jordan Ave", 40.7241526, -74.066277],
  ["Our Urban Rose Hair Salon", "Health & beauty", "325 Summit Ave", 40.726637, -74.0641886],
  ["Justina Beauty Salon", "Health & beauty", "380 Summit Ave", 40.7284574, -74.0625722],
  ["Biscott Styles Hair Braiding", "Health & beauty", "383 Summit Ave", 40.7288255, -74.0626948],
  ["Ms Lee Nails & Spa", "Health & beauty", "264 Fairmount Ave", 40.7238239, -74.0689546],
  ["Lynda's Nail Salon", "Health & beauty", "791 Bergen Ave", 40.7265603, -74.0676546],
  ["Ann-Nail Salon", "Health & beauty", "765 Bergen Ave", 40.7256301, -74.0680399],
  ["Glossy Nails", "Health & beauty", "", 40.7262228, -74.070413],
  ["Bergen Ave Drugs", "Health & beauty", "745 Bergen Ave", 40.725137, -74.068724],
  ["Herbert's Drug & Surgical", "Health & beauty", "753 Bergen Ave", 40.7251963, -74.0684515],
  ["Ahmar Pharmacy", "Health & beauty", "52 Orchard St", 40.724291, -74.0665758],
  ["Jersey Meds Pharmacy", "Health & beauty", "15 Vroom St", 40.725729, -74.062502],
  ["Court Rx Pharmacy", "Health & beauty", "372 Summit Ave", 40.7282327, -74.0628063],
  ["The Hive Gym", "Fitness", "392 Summit Ave", 40.7288976, -74.0622087],
  ["Fit4Blast", "Fitness", "217 Summit Ave", 40.7227424, -74.0659947],
  ["MoFitness360", "Fitness", "130 Baldwin Ave", 40.7263283, -74.0619608],
  ["Diamond Laundromat", "Services", "670 Bergen Ave", 40.7230546, -74.070634],
  ["Chin Chin Laundromat & Cleaners", "Services", "759 Montgomery St", 40.7254514, -74.0688627],
  ["Spins Laundromat", "Services", "580 Montgomery St", 40.723055, -74.0606473],
  ["A2Z Wireless Center", "Services", "737 Montgomery St", 40.7250654, -74.0679711],
  ["Boost Mobile", "Services", "791 Bergen Ave", 40.72667, -74.06756],
  ["CFSC Checks Cashed", "Services", "755 Bergen Ave", 40.7253004, -74.0684332],
  ["Summit Pack & Ship", "Services", "217 Summit Ave", 40.72278, -74.06603],
  ["Dollar Ruby", "Shopping", "767 Bergen Ave", 40.7256875, -74.0680033],
  ["Kwick Discount Center", "Shopping", "", 40.7229241, -74.0707805],
  ["Grand Fanm Boutique", "Shopping", "221 Monticello Ave", 40.72247, -74.06977],
  ["Prospect Street Press", "Shopping", "98 Jewett Ave", 40.7220016, -74.0709502],
  ["Yam Smoke Shop", "Shopping", "687 Montgomery St", 40.7244245, -74.0665339],
  ["Storms Smoke", "Shopping", "124 Storms Ave", 40.7245401, -74.0683536],
  // Schools, childcare, churches, doctors, tax and insurance: Google Maps sweep Dec 3 2026
  ["Metropolitan AME Zion Church", "Community", "140 Belmont Ave", 40.7211882, -74.0728887, "AME Zion church."],
  ["Love of Jesus Church", "Community", "68 Storms Ave", 40.7227206, -74.0674901, "Church."],
  ["Bergen Bark & Bath", "Services", "729 Bergen Ave", 40.7248708, -74.0694431, "Dog grooming and pet supplies."],
  ["Paws & Tales Doggy Playgroup", "Services", "763 Montgomery St", 40.7255212, -74.0689802, "Dog day care."],
  ["Sweet Dreams Academy", "Community", "661 Montgomery St", 40.7238069, -74.0650587, "Day care and pre-K at Evangelismos Greek Orthodox Church."],
  ["Hudson Sprouts Academy", "Community", "769 Montgomery St", 40.7255214, -74.0692121, "Day care center."],
  ["Little Bergen Academy", "Community", "203 Academy St", 40.7274652, -74.0635469, "Preschool."],
  ["Academy House CDC", "Community", "895 Bergen Ave", 40.7298058, -74.0657278, "Child care agency."],
  ["Bergen-Lafayette Montessori School", "Community", "200 Monticello Ave", 40.7215025, -74.0697207, "Montessori school."],
  ["New City Kids", "Community", "240 Fairmount Ave", 40.7230645, -74.0686664, "After-school and youth program."],
  ["Dani's Tutors", "Community", "47 Glenwood Ave", 40.7262785, -74.0696957, "Math tutoring."],
  ["Primary Prep", "Community", "41 Tuers Ave", 40.7266252, -74.0664246, "Middle school."],
  ["Hudson Catholic Regional High School", "Community", "790 Bergen Ave", 40.7261568, -74.067417, "High school."],
  ["Martin Luther King Jr. School", "Community", "886 Bergen Ave", 40.7292174, -74.0652115, "Public school."],
  ["Joseph H. Brensinger School PS 17", "Community", "600 Bergen Ave", 40.7209438, -74.0717784, "Public elementary school."],
  ["Evangelismos Greek Orthodox Church", "Community", "661 Montgomery St", 40.7239312, -74.0650257, "Greek Orthodox church."],
  ["St. Aedan's Church", "Community", "800 Bergen Ave", 40.7265332, -74.0670813, "Catholic church."],
  ["Old Bergen Church", "Community", "1 Highland Ave", 40.7269803, -74.0675075, "Presbyterian church, founded 1660."],
  ["Freedom Church Jersey City", "Community", "11 Glenwood Ave", 40.7262403, -74.0680965, "Non-denominational church."],
  ["The Hub Church", "Community", "68 Storms Ave", 40.7227352, -74.0674445, "Church."],
  ["Vroom Street Evangelical Free Church", "Community", "155 Vroom St", 40.728779, -74.0677801, "Evangelical church."],
  ["St. George & St. Shenouda Coptic Orthodox Church", "Community", "835 Bergen Ave", 40.7281146, -74.0674416, "Coptic Orthodox church."],
  ["Good Shepherd Church of Christ", "Community", "633 Bergen Ave", 40.722136, -74.072024, "Church."],
  ["St. Paul's Episcopal Church", "Community", "38 Duncan Ave", 40.7248997, -74.0717223, "Episcopal church."],
  ["Eastern Christian Free Methodist Church", "Community", "355 Fairmount Ave", 40.7256725, -74.0721601, "Methodist church."],
  ["WomenRising", "Community", "270 Fairmount Ave", 40.7241151, -74.0687954, "Women's support and services nonprofit."],
  ["Cause Center", "Community", "741 Bergen Ave", 40.7250678, -74.0689003, "Social services."],
  ["Hudson Community Enterprises", "Community", "780 Montgomery St", 40.726061, -74.069132, "Nonprofit."],
  ["The Waterfront Project", "Community", "830 Bergen Ave", 40.7278335, -74.0668763, "Free legal help nonprofit."],
  ["Voluntary Action Center", "Community", "857 Bergen Ave", 40.7289244, -74.0669366, "Social services."],
  ["Let's Celebrate", "Community", "48 Fairview Ave", 40.7228056, -74.0703987, "Food pantry and social services."],
  ["Family Health Associates", "Health & beauty", "99 Storms Ave", 40.7236979, -74.0684964, "Medical clinic."],
  ["Saleem Mahmood MD", "Health & beauty", "8 Jordan Ave", 40.7241092, -74.066335, "Internist."],
  ["Montgomery Health Facility", "Health & beauty", "580 Montgomery St", 40.723055, -74.0606473, "Medical clinic."],
  ["Dr. Cesar Roque", "Health & beauty", "714 Bergen Ave", 40.7243034, -74.0697193, "Family doctor."],
  ["Dr. Samina Kathawala, Dentist", "Health & beauty", "714 Bergen Ave", 40.724327, -74.0695426, "Dentist."],
  ["Jersey City Dentistry", "Health & beauty", "22 Glenwood Ave", 40.7268838, -74.0683503, "Dentist."],
  ["Jersey Dental Arts", "Health & beauty", "846 Bergen Ave", 40.7284679, -74.0666614, "Dentist."],
  ["Dr. Lon J. Rosen DDS", "Health & beauty", "8 Baldwin Ave", 40.7221225, -74.0652555, "Dentist."],
  ["Midland Medical", "Health & beauty", "2726 John F. Kennedy Blvd", 40.7292119, -74.069149, "Doctor's office."],
  ["Ricardo Financial Services", "Services", "746 Bergen Ave", 40.72497, -74.068184, "Accounting and tax."],
  ["Diaz & Diaz Income Tax Services", "Services", "728 Bergen Ave", 40.7247638, -74.0689361, "Tax preparation."],
  ["MRT Advisors", "Services", "779 Bergen Ave", 40.7258807, -74.0678871, "Tax preparation."],
  ["Hussein Tax & Notary", "Services", "97 Newkirk St", 40.7289459, -74.0635739, "Tax and notary."],
  ["Soliman Agency (Allstate)", "Services", "844 Bergen Ave", 40.7283366, -74.0667911, "Insurance."],
  ["All Aspects Agency", "Services", "159 Baldwin Ave", 40.7275878, -74.0615213, "Insurance broker."],
  ["Alexander Anderson Real Estate Group", "Services", "840 Bergen Ave", 40.7281566, -74.0667599, "Real estate."],
  ["Hoyos Auto Repair", "Services", "532 Mercer St", 40.726047, -74.0655638, "Auto repair."],
  ["Medical Center Custom Tailor Dry Cleaners", "Services", "61 Baldwin Ave", 40.7241458, -74.0640597, "Dry cleaner and tailor."],
  ["Bergen Dry Cleaners", "Services", "664 Bergen Ave", 40.7227148, -74.0708882, "Dry cleaner."],
];

// Hangouts Tory flagged, Dec 3 2026 (addresses checked online; pins approximate, drag in staff mode if off).
const ADD3 = [
  ["Crazy Cues Billiards", "Bar & nightlife", "872 Bergen Ave", 40.72895, -74.06590, "Pool hall with 9-foot and snooker tables plus ping pong. BYOB, open late, tables bookable online."],
  ["PD Billiards", "Bar & nightlife", "911 Montgomery St", 40.72900, -74.07450, "Old-school pool hall. BYOB and cash only."],
  ["Xena Dispensary", "Shopping", "759A Bergen Ave", 40.72547, -74.06823, "Legal cannabis dispensary with The Lounge at Xena downstairs, Jersey City's first cannabis consumption lounge. 21+."],
  ["Moore's Lounge", "Bar & nightlife", "189 Monticello Ave", 40.72115, -74.07045, "Live jazz since 1968 and one of Jersey City's oldest Black-owned businesses. Check their page for current jam nights."],
  ["SMUSH Gallery", "Community", "340 Summit Ave", 40.72705, -74.06375, "Community art gallery and performance space: rotating shows, openings, dance and open mics.", "https://smushgallery.com"],
  ["Deep Space Gallery", "Community", "77 Cornelison Ave", 40.72010, -74.05960, "Contemporary art gallery showing local and international emerging artists. Monthly openings, a few minutes' walk from the square."],
  ["Hidden Grounds Chai & Coffee House", "Café & bakery", "144 Summit Ave", 40.72000, -74.06670, "Specialty coffee and chai.", "https://www.thehiddengrounds.com"],
];

// Dec 23 2026: Tory confirmed each of these is open.
// Pins are estimated from neighboring addresses: drag in staff mode if off.
const ADD4 = [
  ["Chicken Delight", "Food", "731 Montgomery St", 40.72490, -74.06786, "Fried chicken, wings and sandwiches.", "", "(201) 433-3012"],
  ["Panda House", "Food", "735 Montgomery St", 40.72498, -74.06798, "Chinese takeout.", "", "(201) 433-6787"],
  ["Taqueria Tlaloc", "Food", "713 Bergen Ave", 40.72449, -74.06993, "Mexican taqueria (also known as Delicias de mi Tierra).", "", "(201) 332-1621"],
  ["Adam Halal Food 2", "Food", "805 Bergen Ave", 40.72693, -74.06761, "Egyptian halal."],
  ["Lasani Afghani Restaurant", "Food", "580 Montgomery St", 40.72295, -74.06213, "Afghan.", "", "(201) 333-7400"],
  ["Mahaboob-E-Elahi Restaurant", "Food", "580 Montgomery St", 40.72298, -74.06217, "South Asian halal.", "", "(201) 333-3378"],
  ["Sabrosura Latina Restaurant", "Food", "681 Montgomery St", 40.72402, -74.06605, "Latin home cooking."],
  ["The Lounge at Xena", "Bar & nightlife", "759A Bergen Ave", 40.72549, -74.06821, "Jersey City's first cannabis consumption lounge, downstairs at Xena Dispensary. 21 and over."],
  ["JC Pet-Topia", "Services", "729A Bergen Ave", 40.72480, -74.06915, "Pet supplies and services.", "https://www.instagram.com/jcpettopia/", "(201) 685-7467"],
  ["530 Montgomery Pharmacy", "Health & beauty", "530 Montgomery St", 40.72242, -74.06018, "Pharmacy."],
  ["Sky Realty International", "Services", "646 Montgomery St", 40.72403, -74.06439, "Real estate brokerage.", "https://www.skyrealtyintl.com", "(551) 239-8040"],
];

const RESTO686 = "Complete built-out, fully vented restaurant, built out for $300K+ less than 2 years ago (former Trós)";
export async function linksOnce() {
  const meta = getStore("meta");
  if (await meta.get("seed-links-v39")) return;
  const store = getStore("places");
  const { blobs } = await store.list();
  const now = new Date().toISOString();
  for (const { key } of blobs) {
    const p = await store.get(key, { type: "json" });
    // 686 Bergen is the former Trós (before that Carvao BBQ): built-out restaurant space
    if (p && p.kind === "vacancy" && /^686 bergen/i.test(p.address || "") && p.headline !== RESTO686) {
      Object.assign(p, { ptype: "Restaurant-ready", use: "Restaurant", headline: RESTO686, updatedAt: now });
      await store.setJSON(key, p); continue;
    }
    // 713 Bergen is leased (Marty's, Sabor de Mi Pueblo): take it off "Spaces for lease"
    if (p && p.kind === "vacancy" && /^713 bergen/i.test(p.address || "") && (p.listed || p.status !== "filled")) {
      p.listed = false; p.status = "filled"; p.updatedAt = now;
      p.outreach = ((p.outreach ? p.outreach + "\n" : "") + "Dec 3 2026: filled. Marty's and Sabor de Mi Pueblo are open at 713 Bergen.").slice(0, 2000);
      await store.setJSON(key, p); continue;
    }
    if (p && p.kind === "vacancy" && /^712-714 bergen/i.test(p.address || "") && p.listed) {
      p.listed = false; p.updatedAt = now;
      p.outreach = ((p.outreach ? p.outreach + "\n" : "") + "Dec 3 2026: LoopNet says no longer advertised. Hidden until confirmed.").slice(0, 2000);
      await store.setJSON(key, p); continue;
    }
    if (p && p.kind === "vacancy" && /^55 jordan/i.test(p.address || "") && !/loopnet/.test(p.link || "")) {
      p.link = "https://www.loopnet.com/Listing/55-Jordan-Ave-Jersey-City-NJ/41721479/"; p.contact = "Kevin Oliveira or Natalia Rawska, SERHANT NJ"; p.sqft = "1,836-3,701 (2 spaces)"; p.updatedAt = now;
      await store.setJSON(key, p); continue;
    }
    const f3 = p && p.kind === "vacancy" && FOUND3.find((x) => x.address.toLowerCase() === (p.address || "").toLowerCase());
    if (f3 && (!p.listed || p.link !== f3.link || p.headline !== f3.headline)) {
      const { outreach, ...rest } = f3;
      Object.assign(p, rest, { status: "leasing", updatedAt: now, outreach: ((p.outreach ? p.outreach + "\n" : "") + outreach).slice(0, 2000) });
      await store.setJSON(key, p); continue;
    }
    const PIN = { "712-714 bergen ave": [40.72452, -74.06962], "706-710 bergen ave": [40.72400, -74.06978] };
    const pin = p && p.kind === "vacancy" && PIN[(p.address || "").toLowerCase()];
    if (pin && (p.lat !== pin[0] || p.lng !== pin[1])) { p.lat = pin[0]; p.lng = pin[1]; p.updatedAt = now; await store.setJSON(key, p); continue; }
    if (!p || p.kind !== "business") continue;
    const name0 = p.name || "";
    const fxs = FIXES.filter((f) => f.m.test(name0));
    if (!fxs.length) continue;
    let changed = false;
    for (const fx of fxs) {
      for (const [k, v] of Object.entries(fx.fill || {})) if (!p[k] || (k === "address" && /^mcginley square$/i.test(p[k]))) { p[k] = v; changed = true; }
      for (const [k, v] of Object.entries(fx.force || {})) if (p[k] !== v) { p[k] = v; changed = true; }
    }
    if (changed) { p.updatedAt = now; await store.setJSON(key, p); }
  }
  const all = (await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })))).filter(Boolean);
  // Undo the Dec 28 v38 rename: the old Pet-Topia record (729A) became a second Bergen Bark & Bath. Keep the real one at 729 Bergen.
  for (const d of all.filter((p) => p.kind === "business" && p.status === "active" && /^bergen bark/i.test(p.name || "") && /^729a\b/i.test(p.address || ""))) {
    d.status = "closed"; d.note = "Duplicate: old JC Pet-Topia record; Bergen Bark & Bath is listed at 729 Bergen"; d.updatedAt = now; await store.setJSON(d.id, d);
  }
  const cs = all.filter((p) => p.kind === "business" && p.status === "active" && /central square supermarket/i.test(p.name || ""));
  for (const d of cs.slice(1)) { d.status = "closed"; d.note = "Duplicate listing"; await store.setJSON(d.id, d); }
  const norm = (x) => String(x || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
  for (const [name, category, address, lat, lng, blurb, website, phone] of [...ADD, ...ADD2, ...ADD3, ...ADD4]) {
    if (all.some((p) => p.kind === "business" && norm(p.name).startsWith(norm(name).slice(0, 10)))) continue;
    const id = "add-" + norm(name).slice(0, 40);
    await store.setJSON(id, { id, kind: "business", status: "active", name, category, address, blurb: blurb || "", website: website || "", ...(phone ? { phone } : {}), lat, lng, source: "Staff", createdAt: now }, { onlyIfNew: true });
  }
  if (!all.some((p) => p.kind === "business" && /wang wang/i.test(p.name || ""))) {
    const marty = all.find((p) => p.kind === "business" && /^(marty|century one)/i.test(p.name || ""));
    const lat = marty ? marty.lat + 0.00004 : 40.72462, lng = marty ? marty.lng + 0.00001 : -74.06964;
    await store.setJSON("add-wang-wang", { id: "add-wang-wang", kind: "business", status: "active", name: "Wang Wang", category: "Food", address: "715A Bergen Ave",
      blurb: "Chinese takeout: lo mein, dumplings, orange chicken.", website: "https://wangwangnj.com", phone: "(201) 333-1688", lat, lng, source: "Staff", createdAt: now }, { onlyIfNew: true });
  }
  if (!all.some((p) => p.kind === "business" && /^jersey pizza shop/i.test(p.name || ""))) {
    await store.setJSON("add-jersey-pizza-shop", { id: "add-jersey-pizza-shop", kind: "business", status: "active", name: "Jersey Pizza Shop", category: "Food", address: "855 Bergen Ave",
      blurb: "Retro slice shop: pizza by the slice or whole pie, Italian sandwiches, handmade milkshakes. Gluten-free crust available.", phone: "(551) 655-0955",
      order: "https://www.toasttab.com/local/order/jersey-pizza-855-bergen-avenue", lat: 40.72886, lng: -74.06698, source: "Staff", createdAt: now }, { onlyIfNew: true });
  }
  if (!all.some((p) => p.kind === "business" && /^incontro/i.test(p.name || ""))) {
    await store.setJSON("add-incontro-caffe", { id: "add-incontro-caffe", kind: "business", status: "active", name: "Incontro Caffe", category: "Café & bakery", address: "351 Summit Ave",
      blurb: "Corner café at Summit and Academy: espresso, matcha, baked goods and homemade gelato. Good spot to sit and work.",
      lat: 40.72745, lng: -74.06345, source: "Staff", createdAt: now }, { onlyIfNew: true });
  }
  await meta.set("seed-links-v39", now);
}
