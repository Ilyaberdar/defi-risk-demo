import axios from "axios";
import { BaseCollector } from "../base/BaseCollector.js";
import { getLogger } from "../utils/logger.js";

export class TVLCollector extends BaseCollector {
  constructor(config) {
    super(config.name, config);
    this.logger = getLogger("tvl");
  }

  async collect() {
    try {
      const tvlCfg = this.config.tvl;

      if (!tvlCfg?.api || !tvlCfg?.symbol) {
        throw new Error(`Missing TVL config for ${this.protocolName}`);
      }

      const { api, symbol } = tvlCfg;

      const response = await axios.get(api);
      const protocols = response.data;

      const match = protocols.find((p) =>
        p.name?.toLowerCase() === this.protocolName.toLowerCase() ||
        p.symbol?.toLowerCase() === symbol.toLowerCase()
      );

      if (!match) {
        throw new Error(`Protocol '${this.protocolName}' not found`);
      }

      const totalTVL = match.tvl ?? 0;

      this.logger.info(
        `TVL fetched for ${this.protocolName}: ${totalTVL.toLocaleString()} USD`
      );

      return this.normalizeOutput({
        collector: "TVLCollector",
        data: {
          tvl_usd: totalTVL
        }
      });

    } catch (err) {
      this.logger.error(
        `TVLCollector error [${this.protocolName}]: ${err.message}`
      );

      return this.normalizeOutput({
        collector: "TVLCollector",
        data: null,
        error: err.message
      });
    }
  }
}
