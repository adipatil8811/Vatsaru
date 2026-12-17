import type { StarterTripTemplate } from '../types/trip';

/**
 * Curated India road-trip starter templates across trip categories
 * (Coastal, Forts & Heritage, Wildlife, Nature & Waterfalls, Mountains, Spiritual).
 * Note: Only search query prompts and scenic note ideas are stored here.
 * All real place names, addresses, Place IDs, and coordinates are fetched
 * dynamically at runtime through the Geoapify geocoding and places provider.
 */
export const STARTER_TRIP_TEMPLATES: StarterTripTemplate[] = [
  {
    id: 'konkan-western-ghats',
    name: 'Konkan Coast & Sahyadri Ghats',
    subtitle: '2-day scenic drive from Sahyadri ridges to Konkan beaches & Goa',
    category: 'coastal',
    days: [
      {
        title: 'Sahyadri Ghats to Mahabaleshwar',
        subtitle: 'Misty valley viewpoints, ghat bends & plateau farms',
      },
      {
        title: 'Konkan Coastal Highway to Goa',
        subtitle: 'Palm-lined bays, backwaters & laterite sea forts',
      },
    ],
    stops: [
      {
        dayIndex: 0,
        searchQuery: 'Tiger Point Lonavala Maharashtra India',
        category: 'scenic-overlook',
        bestTime: 'Early morning valley mist',
        scenicNotes:
          'Arrive before 8:30 AM for sweeping Sahyadri cliff views and hot masala chai with roasted corn by the overlook.',
      },
      {
        dayIndex: 0,
        searchQuery: 'Arthur Seat Point Mahabaleshwar Maharashtra India',
        category: 'scenic-overlook',
        bestTime: 'Late morning clear ridge',
        scenicNotes:
          'Known as the Queen of Points overlooking the Savitri valley; stop at Panchgani tableland on the way in.',
      },
      {
        dayIndex: 1,
        searchQuery: 'Ganpatipule Beach Ratnagiri Maharashtra India',
        category: 'coastal-beach',
        bestTime: 'Morning coastal breeze',
        scenicNotes:
          'Clean white-sand bay along the Konkan coast road with seaside temple promenade and kokum sharbat stalls.',
      },
      {
        dayIndex: 1,
        searchQuery: 'Tarkarli Beach Malvan Maharashtra India',
        category: 'coastal-beach',
        bestTime: 'Afternoon lagoon light',
        scenicNotes:
          'Calm Karli river backwater confluence—great midday stop for Malvani coastal thali before crossing into Goa.',
      },
      {
        dayIndex: 1,
        searchQuery: 'Chapora Fort Bardez Goa India',
        category: 'fort-heritage',
        bestTime: 'Sunset Arabian Sea view',
        scenicNotes:
          'Red laterite fort ramparts above Vagator beach offering panoramic sunset views over the Chapora river mouth.',
      },
    ],
  },
  {
    id: 'mewar-forts-heritage',
    name: 'Mewar Forts & Aravalli Palaces',
    subtitle: '2-day Rajasthan heritage drive across hill citadels & marble temples',
    category: 'fort-heritage',
    days: [
      {
        title: 'Chittorgarh Citadel to Kumbhalgarh',
        subtitle: 'Rajput ramparts, Victory Tower & Aravalli ridge walls',
      },
      {
        title: 'Ranakpur Valley to Udaipur Lakes',
        subtitle: 'Carved marble sanctuaries, palace courtyards & sunset ghats',
      },
    ],
    stops: [
      {
        dayIndex: 0,
        searchQuery: 'Chittorgarh Fort Rajasthan India',
        category: 'fort-heritage',
        bestTime: '8:30 AM morning fort drive',
        scenicNotes:
          'Drive all seven historic pol gates up the hill plateau; walk Vijay Stambh and Padmini Palace before midday heat.',
      },
      {
        dayIndex: 0,
        searchQuery: 'Kumbhalgarh Fort Rajsamand Rajasthan India',
        category: 'fort-heritage',
        bestTime: 'Golden hour Great Wall view',
        scenicNotes:
          'Second-longest continuous fort wall in the world snaking across forested Aravalli peaks—stay nearby for evening light show.',
      },
      {
        dayIndex: 1,
        searchQuery: 'Ranakpur Jain Temple Pali Rajasthan India',
        category: 'temple-spiritual',
        bestTime: 'Noon courtyard calm',
        scenicNotes:
          '1,444 uniquely carved white-marble pillars tucked in a lush Aravalli valley; visitors enter after noon hours.',
      },
      {
        dayIndex: 1,
        searchQuery: 'City Palace Udaipur Rajasthan India',
        category: 'overnight',
        bestTime: 'Sunset Pichola lakefront',
        scenicNotes:
          'Overlooks Lake Pichola and Jag Mandir; park outside the old city lanes and stroll down to Gangaur Ghat for dinner.',
      },
    ],
  },
  {
    id: 'central-india-wildlife',
    name: 'Central India Tiger & Wildlife Trail',
    subtitle: '2-day Satpura & Vindhya safari circuit through teak & sal forests',
    category: 'wildlife',
    days: [
      {
        title: 'Pench Sanctuary to Kanha Meadows',
        subtitle: 'Mowgli country teak corridors & sal forest buffer drives',
      },
      {
        title: 'Bandhavgarh Reserves to Bhedaghat',
        subtitle: 'Tala safari gates & Narmada white marble river gorge',
      },
    ],
    stops: [
      {
        dayIndex: 0,
        searchQuery: 'Pench National Park Turia Gate Seoni Madhya Pradesh India',
        category: 'wildlife-safari',
        bestTime: '6:00 AM morning Gypsy safari',
        scenicNotes:
          'Classic teak forest inspiration for The Jungle Book; Turia gate offers open meadows and Pench river sightings.',
      },
      {
        dayIndex: 0,
        searchQuery: 'Kanha National Park Khatia Gate Mandla Madhya Pradesh India',
        category: 'wildlife-safari',
        bestTime: 'Afternoon safari & forest halt',
        scenicNotes:
          'Home to hardground barasingha deer and towering sal canopies—book core zone permits early and check Wednesday closures.',
      },
      {
        dayIndex: 1,
        searchQuery: 'Bandhavgarh National Park Tala Gate Umaria Madhya Pradesh India',
        category: 'wildlife-safari',
        bestTime: 'Dawn Tala zone entry',
        scenicNotes:
          'Lush bamboo valleys crowned by the ancient Bandhavgarh hill fort ruins—high tiger density around meadow waterholes.',
      },
      {
        dayIndex: 1,
        searchQuery: 'Bhedaghat Marble Rocks Jabalpur Madhya Pradesh India',
        category: 'nature-waterfall',
        bestTime: 'Late afternoon Dhuandhar Falls',
        scenicNotes:
          'Watch the Narmada plunge through Dhuandhar Falls and glide between towering 100-foot white marble cliffs.',
      },
    ],
  },
  {
    id: 'meghalaya-waterfalls-nature',
    name: 'Meghalaya Waterfalls & Living Roots',
    subtitle: '2-day Khasi Hills drive past misty canyons, falls & crystal rivers',
    category: 'nature',
    days: [
      {
        title: 'Umiam Lake to Sohra Canyon Falls',
        subtitle: 'Pine ridges, canyon viewpoints & plunging monsoon cascades',
      },
      {
        title: 'Mawlynnong Forests to Dawki River',
        subtitle: 'Living root bridges, hillside bamboo trails & emerald waters',
      },
    ],
    stops: [
      {
        dayIndex: 0,
        searchQuery: 'Umiam Lake Barapani Meghalaya India',
        category: 'nature-waterfall',
        bestTime: 'Early morning pine lake',
        scenicNotes:
          'Stop at the main highway viewpoint overlooking islands in Barapani reservoir with hot momos and black tea.',
      },
      {
        dayIndex: 0,
        searchQuery: 'Elephant Falls Shillong Meghalaya India',
        category: 'nature-waterfall',
        bestTime: 'Mid-morning three-tier cascade',
        scenicNotes:
          'Easy stone stairway descending past three fern-lined waterfall tiers just outside Shillong toward Sohra.',
      },
      {
        dayIndex: 0,
        searchQuery: 'Nohkalikai Falls Cherrapunji Meghalaya India',
        category: 'scenic-overlook',
        bestTime: 'Afternoon canyon mist break',
        scenicNotes:
          'India’s tallest plunge waterfall dropping 340 metres into an emerald pool; clouds clear in dramatic bursts.',
      },
      {
        dayIndex: 1,
        searchQuery: 'Mawlynnong East Khasi Hills Meghalaya India',
        category: 'trailhead',
        bestTime: 'Morning living root bridge walk',
        scenicNotes:
          'Walk the nearby Jingmaham single-decker living root bridge and bamboo skywalk overlooking Bangladesh plains.',
      },
      {
        dayIndex: 1,
        searchQuery: 'Umngot River Dawki Meghalaya India',
        category: 'nature-waterfall',
        bestTime: 'Clear midday boat view',
        scenicNotes:
          'Crystal-clear emerald river at the Shnongpdeng suspension bridge—brightest underwater visibility from November to April.',
      },
    ],
  },
  {
    id: 'manali-leh-himalayas',
    name: 'Manali–Leh Himalayan Highway',
    subtitle: '2-day high-altitude NH-3 traverse across tunnels & mountain passes',
    category: 'mountain',
    days: [
      {
        title: 'Manali & Atal Tunnel to Jispa',
        subtitle: 'Deodar forests, Lahaul waterfalls & riverside camps',
      },
      {
        title: 'High Passes to Leh Valley',
        subtitle: 'Glacial lakes, barren ridges & Indus monastery views',
      },
    ],
    stops: [
      {
        dayIndex: 0,
        searchQuery: 'Hadimba Devi Temple Manali Himachal Pradesh India',
        category: 'temple-spiritual',
        bestTime: 'Early morning cedar grove',
        scenicNotes:
          'Quiet 16th-century pagoda nestled in tall deodar cedars—top up fuel in Manali before heading toward Solang.',
      },
      {
        dayIndex: 0,
        searchQuery: 'Sissu Waterfall Lahaul Himachal Pradesh India',
        category: 'nature-waterfall',
        bestTime: 'Late morning tunnel exit',
        scenicNotes:
          'Dramatic waterfall plunging down sheer Lahaul cliffs right after exiting the Atal Tunnel North Portal.',
      },
      {
        dayIndex: 0,
        searchQuery: 'Jispa Lahaul and Spiti Himachal Pradesh India',
        category: 'overnight',
        bestTime: 'Evening Bhaga river halt',
        scenicNotes:
          'Peaceful Himalayan riverside hamlet at 10,500 ft—ideal acclimatisation halt before crossing high passes.',
      },
      {
        dayIndex: 1,
        searchQuery: 'Baralacha La Pass Himachal Pradesh India',
        category: 'scenic-overlook',
        bestTime: 'Mid-morning snow pass',
        scenicNotes:
          'High-altitude 16,040 ft pass flanked by snow walls; pause briefly at Suraj Tal glacial lake just below the summit.',
      },
      {
        dayIndex: 1,
        searchQuery: 'Shanti Stupa Leh Ladakh India',
        category: 'temple-spiritual',
        bestTime: 'Sunset Indus valley view',
        scenicNotes:
          'Hilltop white-domed stupa overlooking Leh town and snow-dusted Stok Kangri peaks at golden hour.',
      },
    ],
  },
  {
    id: 'nilgiris-coorg-karnataka',
    name: 'Mysuru, Nilgiris & Coorg Trail',
    subtitle: '2-day southern nature & heritage drive across 36 hairpins & estates',
    category: 'nature',
    days: [
      {
        title: 'Mysuru Palace to Ooty Ridge',
        subtitle: 'Royal avenues, Bandipur forest corridor & Nilgiri climbs',
      },
      {
        title: 'Tea Estates & Kodagu Coffee Hills',
        subtitle: 'Botanical gardens, filter coffee stops & misty valleys',
      },
    ],
    stops: [
      {
        dayIndex: 0,
        searchQuery: 'Mysore Palace Mysuru Karnataka India',
        category: 'fort-heritage',
        bestTime: 'Morning courtyard tour',
        scenicNotes:
          'Start early in Mysuru for warm filter coffee and palace architecture before entering the Bandipur forest stretch.',
      },
      {
        dayIndex: 0,
        searchQuery: 'Bandipur Tiger Reserve Karnataka India',
        category: 'wildlife-safari',
        bestTime: 'Morning forest transit',
        scenicNotes:
          'Keep speeds low and windows up along the NH-766 forest highway—watch for elephants and spotted deer along the verge.',
      },
      {
        dayIndex: 0,
        searchQuery: 'Doddabetta Peak Ooty Tamil Nadu India',
        category: 'scenic-overlook',
        bestTime: 'Afternoon Nilgiri summit',
        scenicNotes:
          'Highest peak in the Nilgiris after climbing the Kalhatti 36-hairpin-bend ghat road through eucalyptus groves.',
      },
      {
        dayIndex: 1,
        searchQuery: 'Sims Park Coonoor Tamil Nadu India',
        category: 'trailhead',
        bestTime: 'Morning tea-country walk',
        scenicNotes:
          'Terraced hillside botanical garden surrounded by Nilgiri tea estates and roadside fresh-brewed tea stalls.',
      },
      {
        dayIndex: 1,
        searchQuery: 'Rajas Seat Madikeri Coorg Karnataka India',
        category: 'overnight',
        bestTime: 'Sunset Kodagu valley view',
        scenicNotes:
          'Elevated garden pavilion overlooking rolling Western Ghats coffee valleys and layered mist at dusk.',
      },
    ],
  },
  {
    id: 'bundelkhand-kashi-spiritual',
    name: 'Varanasi, Orchha & Khajuraho',
    subtitle: '2-day spiritual & heritage corridor from Ganga ghats to sandstone temples',
    category: 'spiritual',
    days: [
      {
        title: 'Kashi Ganga Ghats to Sarnath',
        subtitle: 'Dawn river boats, ancient stupas & evening aarti',
      },
      {
        title: 'Khajuraho Temples to Orchha Fort',
        subtitle: 'Chandel sandstone carvings & Betwa river cenotaphs',
      },
    ],
    stops: [
      {
        dayIndex: 0,
        searchQuery: 'Dashashwamedh Ghat Varanasi Uttar Pradesh India',
        category: 'temple-spiritual',
        bestTime: 'Sunrise boat & evening aarti',
        scenicNotes:
          'Arrive 45 minutes before dusk for the Ganga Aarti; park near Godowlia and walk the vibrant old-city lanes.',
      },
      {
        dayIndex: 0,
        searchQuery: 'Dhamek Stupa Sarnath Varanasi Uttar Pradesh India',
        category: 'temple-spiritual',
        bestTime: 'Quiet morning walk',
        scenicNotes:
          'Serene deer park and Ashokan pillar ruins just 10 km northeast of Varanasi—pair with the Archaeological Museum.',
      },
      {
        dayIndex: 1,
        searchQuery: 'Western Group of Temples Khajuraho Madhya Pradesh India',
        category: 'fort-heritage',
        bestTime: 'Morning sandstone light',
        scenicNotes:
          'UNESCO sandstone temple complex with landscaped gardens; warm morning light brings out intricate wall reliefs.',
      },
      {
        dayIndex: 1,
        searchQuery: 'Orchha Fort Complex Niwari Madhya Pradesh India',
        category: 'fort-heritage',
        bestTime: 'Sunset over Betwa river',
        scenicNotes:
          '16th-century Jehangir Mahal palaces and riverside royal chhatris overlooking calm Betwa river rapids.',
      },
    ],
  },
];
