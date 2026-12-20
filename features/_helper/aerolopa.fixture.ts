type SeatOverrides = Partial<{
  rating: string | null;
  cabin: string;
  bookable: boolean;
  blocked: boolean;
  crewRest: boolean;
  window: { status: string; count: number; side: string } | null;
  comments: unknown[];
}>;

export function seat(designator: string, overrides: SeatOverrides = {}) {
  return {
    designator,
    x: 100,
    y: 200,
    w: 40,
    h: 60,
    rot: 0,
    reverse: false,
    rating: overrides.rating ?? null,
    color: overrides.rating === "red" ? "#dc3c3c" : "",
    score: null,
    comments: overrides.comments ?? [],
    seat_product: null,
    seat_product_name: null,
    cabin: overrides.cabin ?? "economy",
    blocked: overrides.blocked ?? false,
    crew_rest: overrides.crewRest ?? false,
    bookable: overrides.bookable ?? true,
    window: overrides.window === undefined ? { status: "great", count: 1, side: "left" } : overrides.window,
  };
}

export function seatMapRecord(slug: string, seats: Record<string, unknown>) {
  const [airline, type] = slug.split("-");

  return {
    aircraft_code: slug,
    airline_iata: airline.toUpperCase(),
    iata_code: type.toUpperCase(),
    standard_iata: type.toUpperCase(),
    aircraft_type: "Airbus A320-271N",
    aircraft_type_displayed: "Airbus A320neo",
    aircraft_manufacturer: "Airbus",
    haul_type: "Short Haul",
    is_dual_deck: false,
    total_seats: Object.keys(seats).length,
    last_updated: "2025-08-23",
    seat_counts: {
      first: 0,
      business: 0,
      premium_economy: 0,
      economy: Object.keys(seats).length,
      total: Object.keys(seats).length,
    },
    cabins: [
      {
        cabin_type: "M",
        cabin_class: "Economy seats",
        num_seats: Object.keys(seats).length,
        rows: "1 to 2",
        pitch: '30"',
        width: '18"',
        recline: '2"',
        seat_description: "Slimline seats",
      },
    ],
    viewBox: { width: 800, height: 3970 },
    image_url_cdn: `https://cdn.example/${slug}.webp`,
    image_url_neutral_cdn: `https://cdn.example/${slug}.neutral.webp`,
    svg_url: `https://maptool.example/${slug}/svg`,
    seat_rects_url: `https://maptool.example/${slug}/seat-rects`,
    seats,
  };
}

export function rscPayload(record: unknown): string {
  return `2:["$","div",null,${JSON.stringify({ aircraft: record })}]`;
}

export function htmlPayload(record: unknown): string {
  const serialized = rscPayload(record);
  const size = Math.ceil(serialized.length / 3);
  const chunks: string[] = [];

  for (let index = 0; index < serialized.length; index += size) {
    const slice = serialized.slice(index, index + size);
    chunks.push(`self.__next_f.push([1,${JSON.stringify(slice)}])`);
  }

  return `<html><script>${chunks.join("</script><script>")}</script></html>`;
}

export function sitemapXml(slugs: string[]): string {
  const entries = [
    "https://www.aerolopa.com",
    "https://www.aerolopa.com/airlines",
    ...slugs.map((slug) => `https://www.aerolopa.com/${slug}`),
  ];

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map((entry) => `<url><loc>${entry}</loc></url>`),
    "</urlset>",
  ].join("\n");
}

export function sitemapIndexXml(paths: string[]): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...paths.map((path) => `<sitemap><loc>https://www.aerolopa.com${path}</loc></sitemap>`),
    "</sitemapindex>",
  ].join("\n");
}

export function defaultSeats(): Record<string, unknown> {
  return {
    "01A": seat("01A", { rating: "green" }),
    "01B": seat("01B", { window: null }),
    "01C": seat("01C", {
      rating: "red",
      window: null,
      comments: [
        {
          slug: "bathroom_door",
          comment: "Immediately adjacent to lavatory",
          sentiment: "bad",
          severity: "major",
        },
      ],
    }),
    "02A": seat("02A", { bookable: false, blocked: true, crewRest: true }),
  };
}

export function publishedSeat(cabin: string, overrides: Partial<{ blocked: boolean; crewRest: boolean }> = {}) {
  return {
    cabin,
    seat_product: null,
    seat_product_name: null,
    lieflat: cabin === "business",
    blocked: overrides.blocked ?? false,
    crew_rest: overrides.crewRest ?? false,
    bookable: !(overrides.blocked ?? false),
  };
}

export function positionlessSeats(): Record<string, unknown> {
  return {
    "01A": publishedSeat("business"),
    "01C": publishedSeat("business"),
    "30A": publishedSeat("economy"),
    "31A": publishedSeat("economy", { blocked: true, crewRest: true }),
  };
}

export function positionlessSeatMapRecord(slug: string) {
  const { svg_url, seat_rects_url, ...record } = seatMapRecord(slug, positionlessSeats());

  return record;
}

export function partlyPositionedSeats(): Record<string, unknown> {
  return { ...defaultSeats(), "30A": publishedSeat("economy") };
}

export function deckRecord(slug: string) {
  const { aircraft_code, seat_counts, image_url_cdn, image_url_neutral_cdn, seats } = seatMapRecord(
    slug,
    defaultSeats(),
  );

  return { aircraft_code, deck: "main", image_url_cdn, image_url_neutral_cdn, seat_counts, seats, svg_id: slug };
}

export function twoDeckRecord(slug: string) {
  const mainSeats = {
    "01A": publishedSeat("first"),
    "30A": publishedSeat("economy"),
    "31A": publishedSeat("economy"),
  };
  const upperSeats = { "81A": publishedSeat("business"), "81C": publishedSeat("business") };
  const { seats, svg_url, seat_rects_url, ...record } = seatMapRecord(slug, mainSeats);

  return {
    ...record,
    aircraft_type: "Boeing 747-830",
    aircraft_type_displayed: "Boeing 747-8",
    aircraft_manufacturer: "Boeing",
    haul_type: "Long Haul",
    is_dual_deck: true,
    total_seats: 5,
    seat_counts: { first: 1, business: 2, premium_economy: 0, economy: 2, total: 5 },
    cabins: [
      { cabin_type: "F", cabin_class: "First", num_seats: 1, rows: "1 to 3" },
      { cabin_type: "Y", cabin_class: "Economy", num_seats: 2, rows: "16 to 20, 27 to 49" },
      { cabin_type: "C", cabin_class: "Business", num_seats: 2, rows: "81 to 88" },
    ],
    decks: [
      {
        deck: "main",
        aircraft_code: `${slug}-m`,
        svg_id: `${slug}-m`,
        seat_counts: { first: 1, business: 0, premium_economy: 0, economy: 2, total: 3 },
        image_url_cdn: `https://cdn.example/${slug}-m.webp`,
        image_url_neutral_cdn: `https://cdn.example/${slug}-m.neutral.webp`,
        seats: mainSeats,
      },
      {
        deck: "upper",
        aircraft_code: `${slug}-u`,
        svg_id: `${slug}-u`,
        seat_counts: { first: 0, business: 2, premium_economy: 0, economy: 0, total: 2 },
        image_url_cdn: `https://cdn.example/${slug}-u.webp`,
        image_url_neutral_cdn: `https://cdn.example/${slug}-u.neutral.webp`,
        seats: upperSeats,
      },
    ],
    seats: mainSeats,
  };
}
