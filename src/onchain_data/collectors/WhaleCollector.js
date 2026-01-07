import { BaseCollector } from "../base/BaseCollector.js";
import { logger } from "../utils/logger.js";

export class WhaleCollector extends BaseCollector {
  constructor(cgApiKey, config) {
    super(config.name, config);
    this.cfg = config.whale;
    this.tokenAddress = this.cfg.token_address.toLowerCase();
    this.apiRoot = this.cfg.api_endpoint_root;
    this.network = this.cfg.network;
    this.cgApiKey = cgApiKey;
  }

  async collect() {
    try {
      const url = `${this.apiRoot}/onchain/networks/${this.network}/tokens/${this.tokenAddress}/info`;

      logger.info(`Fetching whale distribution → ${this.tokenAddress}`);

      const res = await fetch(url, {
        headers: {
          "accept": "application/json",
          "x-cg-demo-api-key": this.cgApiKey
        }
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const json = await res.json();
      const attr = json.data?.attributes || {};
      const holders = attr.holders || {};
      const dist = holders.distribution_percentage || {};

      return this.normalizeOutput({
        collector: "WhaleCollector",
        data: {
          distribution: {
            top10: Number(dist?.top_10 || 0),
            top11_30: Number(dist?.["11_30"] || 0),
            top31_50: Number(dist?.["31_50"] || 0),
            rest: Number(dist?.rest || 0)
          },
          total_holders: Number(holders?.count || 0)
        }
      });

    } catch (err) {
      logger.error("WhaleCollector error: %o", err);

      return this.normalizeOutput({
        collector: "WhaleCollector",
        data: null,
        error: err.message
      });
    }
  }
}
