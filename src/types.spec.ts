import {
  type AerolopaSeatApiInput,
  type AerolopaSeatMapApiInput,
  hasSeatGeometry,
  isSeatMapOf,
  seatMapRecordOf,
  transformSeat,
  transformSeatMap,
} from "./types";

const seat: AerolopaSeatApiInput = {
  x: 177.5,
  y: 3318.3,
  w: 36.6,
  h: 52.2,
  rot: -13.1,
  reverse: true,
  rating: "yellow",
  color: "#f0c030",
  score: null,
  comments: [
    {
      slug: "bassinet_mount",
      comment: "Bassinet position at this seat",
      sentiment: "bad",
      severity: null,
      score_override: null,
    },
  ],
  seat_product: null,
  seat_product_name: null,
  cabin: "economy",
  blocked: false,
  crew_rest: false,
  bookable: true,
  window: { status: "average", count: 1, side: "left" },
};

const seatMap: AerolopaSeatMapApiInput = {
  aircraft_code: "lh-32n",
  airline_iata: "LH",
  iata_code: "32N",
  standard_iata: "32N",
  aircraft_type: "Airbus A320-271N",
  aircraft_type_displayed: "Airbus A320neo",
  aircraft_manufacturer: "Airbus",
  haul_type: "Short Haul",
  is_dual_deck: false,
  total_seats: 1,
  last_updated: "2025-08-23",
  seat_counts: { business: 48, economy: 132, total: 180 },
  cabins: [{ cabin_type: "M", cabin_class: "Economy seats", num_seats: 180 }],
  viewBox: { width: 800, height: 3970 },
  image_url_cdn: "https://cdn.example/lh-32n.webp",
  image_url_neutral_cdn: "https://cdn.example/lh-32n.neutral.webp",
  svg_url: "https://maptool.example/lh-32n/svg",
  seat_rects_url: "https://maptool.example/lh-32n/seat-rects",
  seats: { "30A": seat },
};

describe("transformSeat", () => {
  it("maps payload keys onto the domain shape", () => {
    expect(transformSeat("30A", seat)).toEqual({
      designator: "30A",
      x: 177.5,
      y: 3318.3,
      width: 36.6,
      height: 52.2,
      rotation: -13.1,
      reversed: true,
      cabin: "economy",
      rating: "yellow",
      color: "#f0c030",
      bookable: true,
      blocked: false,
      crewRest: false,
      windowStatus: "average",
      seatProduct: null,
      comments: [
        {
          slug: "bassinet_mount",
          comment: "Bassinet position at this seat",
          sentiment: "bad",
          severity: null,
        },
      ],
    });
  });

  it("reports a missing window as no window status", () => {
    expect(transformSeat("30B", { ...seat, window: null }).windowStatus).toBeNull();
  });

  it("prefers the seat product name over its identifier", () => {
    const named = {
      ...seat,
      seat_product: "zim01",
      seat_product_name: "ZIM Aero",
    };

    expect(transformSeat("01A", named).seatProduct).toBe("ZIM Aero");
  });

  it("tolerates a seat carrying no comments", () => {
    const bare = { ...seat, comments: undefined as never };

    expect(transformSeat("30C", bare).comments).toEqual([]);
  });
});

describe("transformSeatMap", () => {
  it("flattens the seat dictionary and keeps the canvas", () => {
    const map = transformSeatMap(seatMap);

    expect(map.slug).toBe("lh-32n");
    expect(map.canvas).toEqual({ width: 800, height: 3970 });
    expect(map.seats.map((entry) => entry.designator)).toEqual(["30A"]);
    expect(map.assets.seatRects).toBe("https://maptool.example/lh-32n/seat-rects");
  });

  it("keeps the commercial seat split even when one physical cabin is listed", () => {
    const map = transformSeatMap(seatMap);

    expect(map.cabins).toHaveLength(1);
    expect(map.seatCounts).toEqual({ business: 48, economy: 132, total: 180 });
  });
});

const published: AerolopaSeatApiInput = {
  seat_product: null,
  seat_product_name: null,
  cabin: "economy",
  blocked: false,
  crew_rest: false,
  bookable: true,
};

const noPosition = { x: null, y: null, width: null, height: null, rotation: null, reversed: null };

describe("hasSeatGeometry", () => {
  it("accepts a seat map whose seats all have a position", () => {
    expect(hasSeatGeometry(seatMap)).toBe(true);
  });

  it("refuses a seat map whose seats have no position", () => {
    expect(hasSeatGeometry({ ...seatMap, seats: { "30A": published } })).toBe(false);
  });

  it("refuses a seat map where one seat lacks a coordinate", () => {
    const seats = { "30A": seat, "30B": { ...seat, x: Number.NaN } };

    expect(hasSeatGeometry({ ...seatMap, seats })).toBe(false);
  });
});

describe("seats published without a position", () => {
  it("map onto a seat with no position, rating or colour", () => {
    expect(transformSeat("30A", published)).toEqual({
      designator: "30A",
      ...noPosition,
      cabin: "economy",
      rating: null,
      color: null,
      bookable: true,
      blocked: false,
      crewRest: false,
      windowStatus: null,
      seatProduct: null,
      comments: [],
    });
  });

  it("leave every seat of the map without a position when one lacks it", () => {
    const map = transformSeatMap({ ...seatMap, seats: { "30A": seat, "30B": published } });

    expect(
      map.seats.map(({ x, y, width, height, rotation, reversed }) => ({ x, y, width, height, rotation, reversed })),
    ).toEqual([noPosition, noPosition]);
    expect(map.seats[0].rating).toBe("yellow");
  });

  it("keep the drawing links AeroLOPA still publishes", () => {
    const { svg_url, seat_rects_url, ...unlinked } = seatMap;

    expect(transformSeatMap(unlinked).assets).toEqual({
      image: "https://cdn.example/lh-32n.webp",
      imageNeutral: "https://cdn.example/lh-32n.neutral.webp",
      svg: null,
      seatRects: null,
    });
  });
});

describe("isSeatMapOf", () => {
  it("accepts the record of the configuration asked for", () => {
    expect(isSeatMapOf(seatMap, "lh-32n")).toBe(true);
  });

  it("refuses the record of another configuration", () => {
    expect(isSeatMapOf(seatMap, "lh-32q")).toBe(false);
  });

  it("refuses a deck's seats that come without the configuration", () => {
    const deck = {
      aircraft_code: "lh-74h-m",
      seat_counts: seatMap.seat_counts,
      seats: seatMap.seats,
    } as unknown as AerolopaSeatMapApiInput;

    expect(isSeatMapOf(deck, "lh-74h-m")).toBe(false);
  });
});

describe("seatMapRecordOf", () => {
  const mainSeats = { "01A": { ...seat, cabin: "first" as const }, "30A": seat };
  const upperSeats = { "81A": { ...seat, cabin: "business" as const } };
  const combined: AerolopaSeatMapApiInput = {
    ...seatMap,
    aircraft_code: "lh-74h",
    iata_code: "74H",
    is_dual_deck: true,
    total_seats: 3,
    seat_counts: { first: 1, business: 1, economy: 1, total: 3 },
    cabins: [
      { cabin_type: "F", cabin_class: "First", num_seats: 1, rows: "1 to 3" },
      { cabin_type: "Y", cabin_class: "Economy", num_seats: 1, rows: "16 to 20, 27 to 49" },
      { cabin_type: "C", cabin_class: "Business", num_seats: 1, rows: "81 to 88" },
      { cabin_type: "W", cabin_class: "Premium", num_seats: 0 },
    ],
    image_url_cdn: "https://cdn.example/lh-74h.webp",
    decks: [
      {
        deck: "main",
        aircraft_code: "lh-74h-m",
        seat_counts: { first: 1, business: 0, economy: 1, total: 2 },
        image_url_cdn: "https://cdn.example/lh-74h-m.webp",
        image_url_neutral_cdn: "https://cdn.example/lh-74h-m.neutral.webp",
        seats: mainSeats,
      },
      {
        deck: "upper",
        aircraft_code: "lh-74h-u",
        seat_counts: { first: 0, business: 1, economy: 0, total: 1 },
        seats: upperSeats,
      },
    ],
    seats: mainSeats,
  };
  const [mainDeck, upperDeck] = combined.decks as NonNullable<Exclude<AerolopaSeatMapApiInput["decks"], string>>;
  const deckOnly = { ...mainDeck } as unknown as AerolopaSeatMapApiInput;

  it("takes the record of the configuration asked for, past records of others", () => {
    const other = { ...seatMap, aircraft_code: "lh-32a" };

    expect(seatMapRecordOf([other, seatMap], "lh-32n")).toBe(seatMap);
  });

  it("answers a page that carries both decks with its main deck alone", () => {
    const record = seatMapRecordOf([deckOnly, combined], "lh-74h");

    expect(record).toMatchObject({
      aircraft_code: "lh-74h",
      total_seats: 2,
      seat_counts: { first: 1, business: 0, economy: 1, total: 2 },
      image_url_cdn: "https://cdn.example/lh-74h-m.webp",
      image_url_neutral_cdn: "https://cdn.example/lh-74h-m.neutral.webp",
      viewBox: { width: 800, height: 3970 },
      seats: mainSeats,
    });
    expect(record?.cabins.map((cabin) => cabin.cabin_type)).toEqual(["F", "Y", "W"]);
    expect(record?.decks).toBeUndefined();
  });

  it("answers the main deck under its own code when AeroLOPA serves it on the aircraft's page", () => {
    const record = seatMapRecordOf([deckOnly, combined], "lh-74h-m");

    expect(record).toMatchObject({ aircraft_code: "lh-74h-m", total_seats: 2, seats: mainSeats });
  });

  it("never answers the upper deck from the aircraft's page, whose canvas is the main deck's", () => {
    const upperOnly = { ...upperDeck } as unknown as AerolopaSeatMapApiInput;

    expect(seatMapRecordOf([deckOnly, upperOnly, combined], "lh-74h-u")).toBeNull();
  });

  it("answers nothing for a deck's seats that come without the configuration", () => {
    expect(seatMapRecordOf([deckOnly], "lh-74h-m")).toBeNull();
  });

  it("keeps a single-deck page whole, decks left undefined by AeroLOPA", () => {
    const single = { ...seatMap, decks: "$undefined" };

    expect(seatMapRecordOf([single], "lh-32n")).toBe(single);
  });
});
