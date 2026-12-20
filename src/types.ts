export type SeatRating = "green" | "yellow" | "red";

export type CabinClass = "first" | "business" | "premium_economy" | "economy";

export type WindowStatus = "great" | "average" | "poor" | "none";

export type CommentSentiment = "good" | "bad" | "neutral";

export type CommentSeverity = "minor" | "moderate" | "major";

export type AerolopaSeatCommentApiInput = {
  slug: string;
  comment: string;
  sentiment: CommentSentiment;
  severity: CommentSeverity | null;
  score_override: number | null;
};

export type AerolopaSeatApiInput = {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  rot?: number;
  reverse?: boolean;
  rating?: SeatRating | null;
  color?: string;
  score?: number | null;
  comments?: AerolopaSeatCommentApiInput[];
  seat_product: string | null;
  seat_product_name: string | null;
  cabin: CabinClass;
  blocked: boolean;
  crew_rest: boolean;
  bookable: boolean;
  window?: {
    status: WindowStatus;
    count: number;
    side: "left" | "right";
  } | null;
};

export type AerolopaCabinApiInput = {
  cabin_type: string;
  cabin_class: string;
  num_seats: number;
  rows?: string;
  pitch?: string;
  width?: string;
  recline?: string;
  seat_description?: string;
  product_tier?: string;
};

export type AerolopaDeckApiInput = {
  deck: string;
  aircraft_code: string;
  seat_counts: Record<string, number>;
  image_url_cdn?: string;
  image_url_neutral_cdn?: string;
  seats: Record<string, AerolopaSeatApiInput>;
};

export type AerolopaSeatMapApiInput = {
  aircraft_code: string;
  airline_iata: string;
  iata_code: string;
  standard_iata: string;
  aircraft_type: string;
  aircraft_type_displayed: string;
  aircraft_manufacturer: string;
  haul_type: string;
  is_dual_deck: boolean;
  total_seats: number;
  last_updated: string;
  seat_counts: Record<string, number>;
  cabins: AerolopaCabinApiInput[];
  viewBox: { width: number; height: number };
  image_url_cdn: string;
  image_url_neutral_cdn: string;
  svg_url?: string;
  seat_rects_url?: string;
  decks?: AerolopaDeckApiInput[] | string;
  seats: Record<string, AerolopaSeatApiInput>;
};

export type AerolopaSeatComment = {
  slug: string;
  comment: string;
  sentiment: CommentSentiment;
  severity: CommentSeverity | null;
};

export type AerolopaSeat = {
  designator: string;
  x: number | null;
  y: number | null;
  width: number | null;
  height: number | null;
  rotation: number | null;
  reversed: boolean | null;
  cabin: CabinClass;
  rating: SeatRating | null;
  color: string | null;
  bookable: boolean;
  blocked: boolean;
  crewRest: boolean;
  windowStatus: WindowStatus | null;
  seatProduct: string | null;
  comments: AerolopaSeatComment[];
};

export type AerolopaCabin = {
  code: string;
  name: string;
  seatCount: number;
  rows: string | null;
  pitch: string | null;
  width: string | null;
  recline: string | null;
  description: string | null;
};

export type AerolopaAssets = {
  image: string;
  imageNeutral: string;
  svg: string | null;
  seatRects: string | null;
};

export type AerolopaSeatMap = {
  slug: string;
  airlineIata: string;
  aircraftIata: string;
  aircraftType: string;
  aircraftTypeDisplayed: string;
  manufacturer: string;
  haulType: string;
  isDualDeck: boolean;
  totalSeats: number;
  lastUpdated: string;
  seatCounts: Record<string, number>;
  canvas: { width: number; height: number };
  cabins: AerolopaCabin[];
  assets: AerolopaAssets;
  seats: AerolopaSeat[];
};

export type AerolopaConfiguration = {
  slug: string;
  airlineIata: string;
  aircraftIata: string;
};

export type AerolopaLayout = {
  id: string;
  airlineIata: string;
  aircraftIata: string;
  variant: string | null;
};

function transformComment(input: AerolopaSeatCommentApiInput): AerolopaSeatComment {
  return {
    slug: input.slug,
    comment: input.comment,
    sentiment: input.sentiment,
    severity: input.severity,
  };
}

type SeatPosition = Pick<AerolopaSeat, "x" | "y" | "width" | "height" | "rotation" | "reversed">;

const NO_POSITION: SeatPosition = { x: null, y: null, width: null, height: null, rotation: null, reversed: null };

function isCoordinate(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function positionOf({ x, y, w, h, rot, reverse }: AerolopaSeatApiInput): SeatPosition {
  if (
    !isCoordinate(x) ||
    !isCoordinate(y) ||
    !isCoordinate(w) ||
    !isCoordinate(h) ||
    !isCoordinate(rot) ||
    typeof reverse !== "boolean"
  ) {
    return NO_POSITION;
  }

  return { x, y, width: w, height: h, rotation: rot, reversed: reverse };
}

export function isSeatMapOf(input: AerolopaSeatMapApiInput, slug: string): boolean {
  return (
    input.aircraft_code === slug &&
    typeof input.airline_iata === "string" &&
    typeof input.iata_code === "string" &&
    typeof input.aircraft_type === "string" &&
    isCoordinate(input.viewBox?.width) &&
    isCoordinate(input.viewBox?.height) &&
    typeof input.seats === "object" &&
    input.seats !== null
  );
}

const ROW_RANGE_PATTERN = /^(\d+)(?:\s*(?:to|-)\s*(\d+))?$/;

function rowOf(designator: string): number | null {
  const row = Number.parseInt(designator, 10);

  return Number.isNaN(row) ? null : row;
}

function rowRangesOf(rows: string): [number, number][] | null {
  const ranges: [number, number][] = [];

  for (const part of rows.split(",")) {
    const range = ROW_RANGE_PATTERN.exec(part.trim());
    if (!range) {
      return null;
    }
    ranges.push([Number(range[1]), Number(range[2] ?? range[1])]);
  }

  return ranges;
}

function isOnDeck(cabin: AerolopaCabinApiInput, rows: number[]): boolean {
  const ranges = cabin.rows === undefined ? null : rowRangesOf(cabin.rows);

  return ranges === null || rows.some((row) => ranges.some(([first, last]) => row >= first && row <= last));
}

function mainDeckOf(input: AerolopaSeatMapApiInput): AerolopaDeckApiInput | null {
  if (!Array.isArray(input.decks)) {
    return null;
  }

  return (
    input.decks.find((deck) => deck.deck === "main" && typeof deck.seats === "object" && deck.seats !== null) ?? null
  );
}

function narrowedToDeck(
  input: AerolopaSeatMapApiInput,
  deck: AerolopaDeckApiInput,
  slug: string,
): AerolopaSeatMapApiInput {
  const designators = Object.keys(deck.seats);
  const rows = designators.map(rowOf).filter((row) => row !== null);

  return {
    ...input,
    aircraft_code: slug,
    total_seats: designators.length,
    seat_counts: deck.seat_counts,
    cabins: (input.cabins ?? []).filter((cabin) => isOnDeck(cabin, rows)),
    image_url_cdn: deck.image_url_cdn ?? input.image_url_cdn,
    image_url_neutral_cdn: deck.image_url_neutral_cdn ?? input.image_url_neutral_cdn,
    decks: undefined,
    seats: deck.seats,
  };
}

export function seatMapRecordOf(records: AerolopaSeatMapApiInput[], slug: string): AerolopaSeatMapApiInput | null {
  for (const record of records) {
    const mainDeck = mainDeckOf(record);
    const candidate =
      mainDeck !== null && (record.aircraft_code === slug || mainDeck.aircraft_code === slug)
        ? narrowedToDeck(record, mainDeck, slug)
        : record;

    if (isSeatMapOf(candidate, slug)) {
      return candidate;
    }
  }

  return null;
}

export function hasSeatGeometry(input: AerolopaSeatMapApiInput): boolean {
  return Object.values(input.seats).every((seat) => positionOf(seat) !== NO_POSITION);
}

export function transformSeat(designator: string, input: AerolopaSeatApiInput): AerolopaSeat {
  return {
    designator,
    ...positionOf(input),
    cabin: input.cabin,
    rating: input.rating ?? null,
    color: input.color ?? null,
    bookable: input.bookable,
    blocked: input.blocked,
    crewRest: input.crew_rest,
    windowStatus: input.window?.status ?? null,
    seatProduct: input.seat_product_name ?? input.seat_product,
    comments: (input.comments ?? []).map(transformComment),
  };
}

function transformCabin(input: AerolopaCabinApiInput): AerolopaCabin {
  return {
    code: input.cabin_type,
    name: input.cabin_class,
    seatCount: input.num_seats,
    rows: input.rows ?? null,
    pitch: input.pitch ?? null,
    width: input.width ?? null,
    recline: input.recline ?? null,
    description: input.seat_description ?? null,
  };
}

export function transformSeatMap(input: AerolopaSeatMapApiInput): AerolopaSeatMap {
  const positioned = hasSeatGeometry(input);

  return {
    slug: input.aircraft_code,
    airlineIata: input.airline_iata,
    aircraftIata: input.iata_code,
    aircraftType: input.aircraft_type,
    aircraftTypeDisplayed: input.aircraft_type_displayed,
    manufacturer: input.aircraft_manufacturer,
    haulType: input.haul_type,
    isDualDeck: input.is_dual_deck,
    totalSeats: input.total_seats,
    lastUpdated: input.last_updated,
    seatCounts: input.seat_counts,
    canvas: { width: input.viewBox.width, height: input.viewBox.height },
    cabins: (input.cabins ?? []).map(transformCabin),
    assets: {
      image: input.image_url_cdn,
      imageNeutral: input.image_url_neutral_cdn,
      svg: input.svg_url ?? null,
      seatRects: input.seat_rects_url ?? null,
    },
    seats: Object.entries(input.seats).map(([designator, seat]) => ({
      ...transformSeat(designator, seat),
      ...(positioned ? {} : NO_POSITION),
    })),
  };
}
