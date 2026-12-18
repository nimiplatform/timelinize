import type { LifeChapter, MemoryItem, TimelineArchiveState } from './types';

export const TIMELINIZE_STORAGE_KEY = 'timelinize.archive.v1';

export const STARTER_CHAPTERS: readonly LifeChapter[] = [
  {
    id: 'ch-kyoto-exchange',
    title: 'University & Kyoto Exchange',
    subtitle: '2021 – 2022 · Autumn Temples, Thesis Nights & First Solo Living',
    startDate: '2021-03-01',
    endDate: '2022-11-30',
    accentColor: '#1d649c',
    description:
      'Acceptance into the Kyoto architecture exchange, rain-soaked morning runs through Arashiyama, late-night ramen sketches with Kenji, and graduating with honors.',
    locationSummary: 'Kyoto, Japan · Seattle, WA',
  },
  {
    id: 'ch-first-startup',
    title: 'First Startup Launch',
    subtitle: '2023 – 2024 · Whiteboards, Shipping v1 & First Customers',
    startDate: '2023-01-01',
    endDate: '2024-06-30',
    accentColor: '#b45309',
    description:
      'Building a small local-first design tool from a cramped loft with Maya and Devon—from 2 AM prototypes to the unforgettable morning our first paying subscriber arrived.',
    locationSummary: 'San Francisco, CA · Oakland, CA',
  },
  {
    id: 'ch-coastal-road-trip',
    title: 'Coastal Road Trip',
    subtitle: '2024 – 2025 · Highway 1 Fog, Redwoods & Campfire Notes',
    startDate: '2024-07-01',
    endDate: '2025-05-31',
    accentColor: '#0f766e',
    description:
      'Three unhurried weeks driving down the Pacific Coast Highway with analog film, GPS elevation logs, postcards to Grandma Evelyn, and Pacific tidepool mornings.',
    locationSummary: 'Big Sur, CA · Carmel, CA · Mendocino, CA',
  },
  {
    id: 'ch-home-archive',
    title: 'Home Archive & New Horizons',
    subtitle: '2025 – 2026 · Putting Down Roots & Digitizing Family Heritage',
    startDate: '2025-06-01',
    endDate: '2026-12-31',
    accentColor: '#047857',
    description:
      'Moving into a sunlit neighborhood studio, scanning 1990s family Kodachrome slides with Dad, and consolidating a decade of digital memories onto our own machine.',
    locationSummary: 'Portland, OR · Hood River, OR',
  },
];

export const STARTER_MEMORIES: readonly MemoryItem[] = [
  {
    id: 'mem-2021-03-kyoto-offer',
    title: 'Kyoto University Exchange Acceptance Letter',
    occurredAt: '2021-03-18T09:14:00Z',
    category: 'milestones',
    source: 'Email Archive',
    chapterId: 'ch-kyoto-exchange',
    summary:
      'Opened the official PDF from the International Architecture Fellowship right before morning studio critique. Called Mom from the stairwell with shaking hands—six months in Sakyo Ward starts this autumn.',
    people: ['Mom', 'Prof. Takahashi'],
    place: { name: 'Seattle, WA', region: 'United States', lat: 47.6553, lng: -122.3035 },
    tags: ['scholarship', 'kyoto', 'university', 'turning-point'],
    mediaMeta: {
      kind: 'letter',
      caption: 'EML archived · Subject: Fellowship Offer — Autumn Term 2021',
      palette: ['#044577', '#3185c5'],
    },
    favorite: true,
    createdAt: '2021-03-18T09:20:00Z',
  },
  {
    id: 'mem-2021-10-arashiyama-run',
    title: 'Dawn 14 km Loop Through Arashiyama Bamboo Grove',
    occurredAt: '2021-10-12T06:05:00Z',
    category: 'health-travel',
    source: 'Location History',
    chapterId: 'ch-kyoto-exchange',
    summary:
      'Left the dorm before sunrise to beat every tour bus. Mist curled off the Katsura River while cedar incense drifted down from Tenryu-ji. Best negative split of the semester.',
    people: ['Kenji Sato'],
    place: { name: 'Arashiyama, Kyoto', region: 'Japan', lat: 35.017, lng: 135.6713 },
    tags: ['running', 'morning', 'kyoto', 'gpx'],
    mediaMeta: {
      kind: 'route',
      caption: '14.2 km · 1h 09m · +218 m elevation gain',
      stats: '14.2 km · 4:52 /km',
      palette: ['#0f766e', '#2dd4bf'],
    },
    createdAt: '2021-10-12T07:30:00Z',
  },
  {
    id: 'mem-2021-11-ramen-thesis',
    title: 'Midnight Ramen & Structural Timber Notes with Kenji',
    occurredAt: '2021-11-24T23:42:00Z',
    category: 'messages-letters',
    source: 'Messages',
    chapterId: 'ch-kyoto-exchange',
    summary:
      'Kenji texted from the counter at Ichijoji: "Bring your mortise-and-tenon sketches, saved you the corner stool." We stayed until 1 AM debating cypress joinery over steaming bowls of shoyu ramen.',
    people: ['Kenji Sato'],
    place: { name: 'Ichijoji, Kyoto', region: 'Japan', lat: 35.0437, lng: 135.7867 },
    tags: ['friendship', 'architecture', 'late-night', 'ramen'],
    mediaMeta: {
      kind: 'letter',
      caption: '19 messages archived · Signal thread export',
      palette: ['#4c1d95', '#7c3aed'],
    },
    createdAt: '2021-11-25T00:15:00Z',
  },
  {
    id: 'mem-2022-04-philosophers-path',
    title: 'Cherry Blossom Dusk Along the Philosopher’s Path',
    occurredAt: '2022-04-06T17:48:00Z',
    category: 'photos-places',
    source: 'Local Photos',
    chapterId: 'ch-kyoto-exchange',
    summary:
      'Petals drifted like slow snow over the canal water as paper lanterns flickered on outside the bookshop. Shot on a borrowed 35 mm lens—still the calmest photograph in my archive.',
    people: ['Kenji Sato', 'Hana Mori'],
    place: { name: 'Philosopher’s Path, Kyoto', region: 'Japan', lat: 35.0268, lng: 135.7955 },
    tags: ['sakura', '35mm', 'canal', 'spring'],
    mediaMeta: {
      kind: 'photo',
      caption: 'DSC_4108.JPG · 35mm f/2.0 · 1/125s · ISO 400',
      palette: ['#be185d', '#60a5fa'],
    },
    favorite: true,
    createdAt: '2022-04-06T19:10:00Z',
  },
  {
    id: 'mem-2022-06-graduation-journal',
    title: 'Packing Up the Studio Desk After Thesis Defense',
    occurredAt: '2022-06-14T20:15:00Z',
    category: 'journals',
    source: 'Journal',
    chapterId: 'ch-kyoto-exchange',
    summary:
      'Wrapped the basswood models in newspaper and wrote down five lessons I never want to forget from college: build tools that outlast trends, walk slowly when stuck, and keep letters from people you love.',
    people: ['Mom', 'Dad'],
    place: { name: 'Seattle, WA', region: 'United States', lat: 47.6553, lng: -122.3035 },
    tags: ['graduation', 'reflection', 'thesis'],
    createdAt: '2022-06-14T20:45:00Z',
  },
  {
    id: 'mem-2023-02-whiteboard-loft',
    title: '2 AM Prototype Whiteboard in the Mission Loft',
    occurredAt: '2023-02-19T02:10:00Z',
    category: 'photos-places',
    source: 'Local Photos',
    chapterId: 'ch-first-startup',
    summary:
      'Maya drew the entire local-first sync engine in blue dry-erase marker while Devon brewed a third Chemex pot. Three months later that exact diagram became our shipping storage architecture.',
    people: ['Maya Lin', 'Devon Brooks'],
    place: { name: 'Mission District, San Francisco', region: 'California', lat: 37.7599, lng: -122.4148 },
    tags: ['startup', 'prototype', 'whiteboard', 'coffee'],
    mediaMeta: {
      kind: 'photo',
      caption: 'IMG_8821.HEIC · 26mm f/1.6 · Loft Whiteboard',
      palette: ['#1e3a8a', '#0284c7'],
    },
    createdAt: '2023-02-19T02:18:00Z',
  },
  {
    id: 'mem-2023-05-local-first-essay',
    title: 'Saved Classic Essay: Local-First Software & User Ownership',
    occurredAt: '2023-05-09T14:22:00Z',
    category: 'saved-media',
    source: 'Takeout Import',
    chapterId: 'ch-first-startup',
    summary:
      'Archived an annotated snapshot of the Ink & Switch essay on owning your creative files forever. Highlighted the seven ideals and shared them in our team handbook the same evening.',
    people: ['Maya Lin'],
    place: { name: 'San Francisco, CA', region: 'California', lat: 37.7749, lng: -122.4194 },
    tags: ['reading', 'local-first', 'software-craft', 'bookmark'],
    mediaMeta: {
      kind: 'link',
      caption: 'Web archive snapshot · 14 annotated highlights',
      url: 'https://www.inkandswitch.com/local-first/',
      palette: ['#9d174d', '#f43f5e'],
    },
    createdAt: '2023-05-09T14:30:00Z',
  },
  {
    id: 'mem-2023-09-first-customer',
    title: 'First Paying Customer Invoice (#0001)',
    occurredAt: '2023-09-28T15:03:00Z',
    category: 'milestones',
    source: 'Email Archive',
    chapterId: 'ch-first-startup',
    summary:
      'An independent bookbinder in Utrecht subscribed to the studio tier six hours after our quiet v1 launch—and replied with a four-paragraph note thanking us for working completely offline.',
    people: ['Maya Lin', 'Devon Brooks'],
    place: { name: 'Oakland, CA', region: 'California', lat: 37.8044, lng: -122.2712 },
    tags: ['launch', 'milestone', 'customer-one', 'revenue'],
    mediaMeta: {
      kind: 'letter',
      caption: 'Receipt archived · Utrecht Studio Plan #0001',
      palette: ['#b45309', '#f59e0b'],
    },
    favorite: true,
    createdAt: '2023-09-28T15:15:00Z',
  },
  {
    id: 'mem-2023-12-family-thread',
    title: 'Family Group Chat After Our Year-One Launch Milestone',
    occurredAt: '2023-12-18T19:40:00Z',
    category: 'messages-letters',
    source: 'Messages',
    chapterId: 'ch-first-startup',
    summary:
      'Grandma Evelyn sent a voice memo saying she still wasn’t sure what "local-first" meant, only that she was proud we didn’t sell anyone’s diary. Dad followed up with a photo of champagne glasses.',
    people: ['Grandma Evelyn', 'Mom', 'Dad'],
    place: { name: 'Oakland, CA', region: 'California', lat: 37.8044, lng: -122.2712 },
    tags: ['family', 'celebration', 'voice-memo'],
    mediaMeta: {
      kind: 'audio',
      caption: 'Voice memo + 12 replies · Family archive thread',
      palette: ['#5b21b6', '#8b5cf6'],
    },
    createdAt: '2023-12-18T20:00:00Z',
  },
  {
    id: 'mem-2024-04-clarity-journal',
    title: 'Spring Sabbatical Notes: Slowing Down After v1.4',
    occurredAt: '2024-04-21T08:30:00Z',
    category: 'journals',
    source: 'Journal',
    chapterId: 'ch-first-startup',
    summary:
      'Sixteen months of sprint cadence finally caught up with me. Sitting by Lake Merritt with black tea, I decided to take three real weeks off in August and drive the Pacific Coast with my phone on airplane mode.',
    people: ['Maya Lin'],
    place: { name: 'Lake Merritt, Oakland', region: 'California', lat: 37.8012, lng: -122.2584 },
    tags: ['rest', 'clarity', 'sabbatical', 'journal'],
    createdAt: '2024-04-21T09:00:00Z',
  },
  {
    id: 'mem-2024-08-bixby-fog',
    title: 'Morning Marine Fog Lifting Over Bixby Creek Bridge',
    occurredAt: '2024-08-11T08:12:00Z',
    category: 'photos-places',
    source: 'Local Photos',
    chapterId: 'ch-coastal-road-trip',
    summary:
      'Pulled into the north turnout with thermoses of oat cortado. Within ninety seconds the silver fog tore open, revealing turquoise surf crashing two hundred feet below the concrete arch.',
    people: ['Maya Lin'],
    place: { name: 'Big Sur, CA', region: 'California', lat: 36.3714, lng: -121.9017 },
    tags: ['highway-1', 'ocean', 'fog', 'road-trip'],
    mediaMeta: {
      kind: 'photo',
      caption: 'PORTRA_400_09.JPG · Medium Format Scan · Big Sur',
      palette: ['#0369a1', '#14b8a6'],
    },
    favorite: true,
    createdAt: '2024-08-11T09:30:00Z',
  },
  {
    id: 'mem-2024-08-highway1-track',
    title: 'Highway 1 Coastal Drive & Redwood Ridge GPS Track',
    occurredAt: '2024-08-14T16:45:00Z',
    category: 'health-travel',
    source: 'Location History',
    chapterId: 'ch-coastal-road-trip',
    summary:
      'Logged 286 km of coastal switchbacks from Carmel to Ragged Point plus a 9 km hike up Ewoldsen Trail through old-growth coastal redwoods smelling of bay laurel.',
    people: ['Maya Lin'],
    place: { name: 'Julia Pfeiffer Burns, Big Sur', region: 'California', lat: 36.1588, lng: -121.6708 },
    tags: ['gps-track', 'redwoods', 'hiking', 'pacific-coast'],
    mediaMeta: {
      kind: 'route',
      caption: '286 km drive + 9.1 km redwood trail · GPX verified',
      stats: '286 km · +610 m trail',
      palette: ['#047857', '#0ea5e9'],
    },
    createdAt: '2024-08-14T18:00:00Z',
  },
  {
    id: 'mem-2024-08-grandma-postcard',
    title: 'Handwritten Cypress Postcard Sent to Grandma Evelyn',
    occurredAt: '2024-08-16T11:20:00Z',
    category: 'messages-letters',
    source: 'Messages',
    chapterId: 'ch-coastal-road-trip',
    summary:
      'Photographed the back of the postcard before dropping it in the Carmel wooden postbox—told her about the sea otters rafting in kelp beds and promised to bring home cedar honey.',
    people: ['Grandma Evelyn'],
    place: { name: 'Carmel-by-the-Sea, CA', region: 'California', lat: 36.5552, lng: -121.9233 },
    tags: ['postcard', 'family', 'handwriting'],
    mediaMeta: {
      kind: 'letter',
      caption: 'Scanned postcard front & back · Carmel Post Office',
      palette: ['#6d28d9', '#ec4899'],
    },
    createdAt: '2024-08-16T11:25:00Z',
  },
  {
    id: 'mem-2025-03-campfire-notes',
    title: 'Rain-Tap Field Notes From Mendocino Headlands Cabin',
    occurredAt: '2025-03-18T21:10:00Z',
    category: 'journals',
    source: 'Journal',
    chapterId: 'ch-coastal-road-trip',
    summary:
      'Four years to the day after the Kyoto letter arrived, I sat beside a woodstove listening to Pacific squalls rattle the windowpanes and sketched the floor plan for a quiet home studio up north.',
    people: ['Maya Lin'],
    place: { name: 'Mendocino, CA', region: 'California', lat: 39.3077, lng: -123.7995 },
    tags: ['cabin', 'anniversary', 'rain', 'future'],
    createdAt: '2025-03-18T21:40:00Z',
  },
  {
    id: 'mem-2025-09-portland-keys',
    title: 'Got the Keys to Our Sunlit Studio Home in Portland',
    occurredAt: '2025-09-05T13:30:00Z',
    category: 'milestones',
    source: 'Local Photos',
    chapterId: 'ch-home-archive',
    summary:
      'Ate Thai noodles on cardboard moving boxes in the empty living room as afternoon sun lit up the Douglas fir floorboards. Finally have wall space for all our framed maps and Kyoto prints.',
    people: ['Maya Lin', 'Mom', 'Dad'],
    place: { name: 'Laurelhurst, Portland', region: 'Oregon', lat: 45.5267, lng: -122.6244 },
    tags: ['home', 'moving-day', 'portland', 'milestone'],
    mediaMeta: {
      kind: 'photo',
      caption: 'FIRST_EVENING_PDX.JPG · Empty room & warm fir light',
      palette: ['#d97706', '#059669'],
    },
    favorite: true,
    createdAt: '2025-09-05T15:00:00Z',
  },
  {
    id: 'mem-2026-02-family-slides',
    title: 'Digitized 1994–1999 Family Kodachrome Slide Carousel',
    occurredAt: '2026-02-14T16:05:00Z',
    category: 'saved-media',
    source: 'Takeout Import',
    chapterId: 'ch-home-archive',
    summary:
      'Spent a snowy Saturday afternoon with Dad scanning 142 family slides from the Mt. Hood cabin and coastal camping trips, tagging every person and date so the stories stay intact forever.',
    people: ['Dad', 'Mom', 'Grandma Evelyn'],
    place: { name: 'Portland, OR', region: 'Oregon', lat: 45.5231, lng: -122.6765 },
    tags: ['family-history', 'kodachrome', 'preservation', 'archive'],
    mediaMeta: {
      kind: 'doc',
      caption: '142 Kodachrome scans · Metadata & entity tags preserved',
      palette: ['#044577', '#0f766e'],
    },
    favorite: true,
    createdAt: '2026-02-14T17:20:00Z',
  },
];

export function createStarterArchive(): TimelineArchiveState {
  return {
    version: 1,
    chapters: STARTER_CHAPTERS.map((ch) => ({ ...ch })),
    memories: STARTER_MEMORIES.map((mem) => ({
      ...mem,
      people: [...mem.people],
      tags: [...mem.tags],
      place: mem.place ? { ...mem.place } : undefined,
      mediaMeta: mem.mediaMeta
        ? {
            ...mem.mediaMeta,
            palette: mem.mediaMeta.palette ? ([...mem.mediaMeta.palette] as [string, string]) : undefined,
          }
        : undefined,
    })),
  };
}

export function loadArchiveFromStorage(
  storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): TimelineArchiveState {
  if (!storage) return createStarterArchive();
  try {
    const raw = storage.getItem(TIMELINIZE_STORAGE_KEY);
    if (!raw) return createStarterArchive();
    const parsed = JSON.parse(raw) as Partial<TimelineArchiveState>;
    if (
      !parsed ||
      !Array.isArray(parsed.memories) ||
      !Array.isArray(parsed.chapters) ||
      parsed.memories.length === 0
    ) {
      return createStarterArchive();
    }
    return {
      version: 1,
      memories: parsed.memories,
      chapters: parsed.chapters.length > 0 ? parsed.chapters : [...STARTER_CHAPTERS],
    };
  } catch {
    return createStarterArchive();
  }
}

export function saveArchiveToStorage(
  state: TimelineArchiveState,
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(TIMELINIZE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully.
  }
}
