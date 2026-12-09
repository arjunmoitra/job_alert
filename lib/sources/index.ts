import type { CompanyConfig } from "../companies";
import type { RawJob } from "../types";
import { fetchAshby } from "./ashby";
import { fetchOracle } from "./oracle";
import { fetchJibe } from "./jibe";
import { fetchPhenom } from "./phenom";
import { fetchRss } from "./rss";
import { fetchSuccessFactors } from "./successfactors";
import { fetchWorkday } from "./workday";

/** Runs the direct fetcher for a company's platform. Throws when the site refuses or errors. */
export async function fetchDirect(c: CompanyConfig): Promise<RawJob[]> {
  switch (c.platform) {
    case "phenom":
      return fetchPhenom(c.params);
    case "successfactors":
      return fetchSuccessFactors(c.params);
    case "ashby":
      return fetchAshby(c.params);
    case "oracle":
      return fetchOracle(c.params);
    case "workday":
      return fetchWorkday(c.params);
    case "jibe":
      return fetchJibe(c.params);
    case "rss":
      return fetchRss(c.params);
    case "apify":
      throw new Error("No direct feed for this company");
  }
}
