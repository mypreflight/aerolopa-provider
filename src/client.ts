import { AerolopaUnavailableError, SeatMapNotFoundError, SeatMapUnreadableError } from "./errors";
import { describeError, Logger } from "./logger";
import { parseConfigurationIndex } from "./parser/configuration-index.parser";
import { layoutSitemapPath, parseLayoutIndex } from "./parser/layout-index.parser";
import { decodeRscPayload, extractSeatMapRecords } from "./parser/rsc-payload.parser";
import {
  type AerolopaConfiguration,
  type AerolopaLayout,
  type AerolopaSeatMap,
  hasSeatGeometry,
  seatMapRecordOf,
  transformSeatMap,
} from "./types";

const CACHE_TTL_MS = 86_400_000;

const CONFIGURATION_INDEX_KEY = "configurations";

const LAYOUT_INDEX_KEY = "layouts";

const SEAT_MAP_MARKER = '"seats":{';

const TIMEOUT_MS = 15_000;

const RETRIES = 2;

const BACKOFF_MS = 500;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type AerolopaClientOptions = {
  baseUrl: string;
  userAgent: string;
};

export class AerolopaClient {
  private readonly logger = new Logger(AerolopaClient.name);
  private readonly baseUrl: string;
  private readonly userAgent: string;
  private readonly cache = new Map<string, { value: unknown; expiresAt: number }>();

  constructor(options: AerolopaClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.userAgent = options.userAgent;
  }

  async getSeatMap(slug: string): Promise<AerolopaSeatMap> {
    return this.cached(`seat-map:${slug}`, async () => {
      const record = seatMapRecordOf(
        extractSeatMapRecords(decodeRscPayload(await this.fetchSeatMapPayload(slug))),
        slug,
      );

      if (!record) {
        throw new SeatMapUnreadableError(slug);
      }

      if (!hasSeatGeometry(record)) {
        this.logger.warn(`AeroLOPA sent seat map ${slug} without seat positions; passing its seats on without them.`);
      }

      return transformSeatMap(record);
    });
  }

  async listConfigurations(): Promise<AerolopaConfiguration[]> {
    return this.cached(CONFIGURATION_INDEX_KEY, async () =>
      this.listedAtAll(parseConfigurationIndex(await this.fetchLayoutSitemap())),
    );
  }

  async listLayouts(): Promise<AerolopaLayout[]> {
    return this.cached(LAYOUT_INDEX_KEY, async () =>
      this.listedAtAll(parseLayoutIndex(await this.fetchLayoutSitemap())),
    );
  }

  async findConfigurations(airlineIata: string, aircraftIata: string): Promise<AerolopaConfiguration[]> {
    const airline = airlineIata.toUpperCase();
    const aircraft = aircraftIata.toUpperCase();

    return (await this.listConfigurations()).filter(
      (configuration) => configuration.airlineIata === airline && configuration.aircraftIata === aircraft,
    );
  }

  private async cached<T>(key: string, produce: () => Promise<T>): Promise<T> {
    const entry = this.cache.get(key);

    if (entry && entry.expiresAt > Date.now()) {
      this.logger.debug(`Serving ${key} from cache.`);

      return entry.value as T;
    }

    const value = await produce();
    this.cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });

    return value;
  }

  private async fetchLayoutSitemap(): Promise<string> {
    const sitemap = await this.request(`${this.baseUrl}/sitemap.xml`, { Accept: "application/xml" });
    const layoutsPath = layoutSitemapPath(sitemap);

    return layoutsPath === null
      ? sitemap
      : this.request(`${this.baseUrl}${layoutsPath}`, { Accept: "application/xml" });
  }

  private listedAtAll<T>(entries: T[]): T[] {
    if (entries.length === 0) {
      this.logger.warn("AeroLOPA's sitemap listed no layouts.");

      throw new AerolopaUnavailableError();
    }

    return entries;
  }

  private async fetchSeatMapPayload(slug: string): Promise<string> {
    const payload = await this.request(`${this.baseUrl}/${slug}`, { Accept: "text/x-component", RSC: "1" }, slug);

    if (payload.includes(SEAT_MAP_MARKER)) {
      return payload;
    }

    return this.request(`${this.baseUrl}/${slug}`, { Accept: "text/html" }, slug);
  }

  private async request(url: string, headers: Record<string, string>, slug?: string): Promise<string> {
    const startedAt = Date.now();
    const response = await this.fetchWithRetry(url, headers);

    if (response.status === 404 && slug) {
      this.logger.debug(`AeroLOPA has no configuration ${slug}.`);

      throw new SeatMapNotFoundError(slug);
    }

    if (!response.ok) {
      this.logger.warn(`AeroLOPA answered ${response.status} for ${url}.`);

      throw new AerolopaUnavailableError();
    }

    try {
      const body = await response.text();
      this.logger.debug(`Read ${body.length} bytes from ${url} in ${Date.now() - startedAt}ms.`);

      return body;
    } catch (error) {
      this.logger.warn(`Could not read the AeroLOPA response from ${url}: ${describeError(error)}`);

      throw new AerolopaUnavailableError();
    }
  }

  private async fetchWithRetry(url: string, headers: Record<string, string>): Promise<Response> {
    for (let attempt = 0; attempt <= RETRIES; attempt++) {
      try {
        return await fetch(url, {
          headers: { "User-Agent": this.userAgent, ...headers },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (error) {
        if (attempt === RETRIES) {
          this.logger.error(`Could not reach ${url} in ${RETRIES + 1} attempts: ${describeError(error)}`);

          throw new AerolopaUnavailableError();
        }

        const backoff = BACKOFF_MS * 2 ** attempt;
        this.logger.warn(
          `Attempt ${attempt + 1} to reach ${url} failed: ${describeError(error)}. Retrying in ${backoff}ms.`,
        );

        await delay(backoff);
      }
    }

    throw new AerolopaUnavailableError();
  }
}
