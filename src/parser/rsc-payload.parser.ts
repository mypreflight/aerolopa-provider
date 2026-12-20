import type { AerolopaSeatMapApiInput } from "../types";

const CHUNK_PATTERN = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;

const SEAT_MAP_MARKER = '"seats":{';

export function decodeRscPayload(raw: string): string {
  if (!raw.includes("self.__next_f.push")) {
    return raw;
  }

  const chunks: string[] = [];

  for (const match of raw.matchAll(CHUNK_PATTERN)) {
    chunks.push(JSON.parse(match[1]) as string);
  }

  return chunks.join("");
}

function findObjectStart(payload: string, from: number): number {
  let depth = 0;

  for (let index = from; index >= 0; index--) {
    const character = payload[index];

    if (character === "}") {
      depth++;
      continue;
    }

    if (character === "{") {
      if (depth === 0) {
        return index;
      }
      depth--;
    }
  }

  return -1;
}

function findObjectEnd(payload: string, start: number): number {
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < payload.length; index++) {
    const character = payload[index];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (character === "\\") {
        escaped = true;
      } else if (character === '"') {
        inString = false;
      }
      continue;
    }

    if (character === '"') {
      inString = true;
    } else if (character === "{") {
      depth++;
    } else if (character === "}") {
      depth--;
      if (depth === 0) {
        return index;
      }
    }
  }

  return -1;
}

function parseRecord(text: string): AerolopaSeatMapApiInput | null {
  try {
    return JSON.parse(text) as AerolopaSeatMapApiInput;
  } catch {
    return null;
  }
}

export function extractSeatMapRecords(payload: string): AerolopaSeatMapApiInput[] {
  const records: AerolopaSeatMapApiInput[] = [];
  const starts = new Set<number>();

  for (
    let marker = payload.indexOf(SEAT_MAP_MARKER);
    marker >= 0;
    marker = payload.indexOf(SEAT_MAP_MARKER, marker + 1)
  ) {
    const start = findObjectStart(payload, marker);
    const end = start < 0 || starts.has(start) ? -1 : findObjectEnd(payload, start);
    starts.add(start);

    const record = end < 0 ? null : parseRecord(payload.slice(start, end + 1));
    if (record !== null) {
      records.push(record);
    }
  }

  return records;
}
