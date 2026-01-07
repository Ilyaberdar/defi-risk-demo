// src/onchain_data/collectors/TokenRiskProfileCollector.js
import axios from "axios";
import { BaseCollector } from "../base/BaseCollector.js";
import { logger } from "../utils/logger.js";

export class TokenRiskProfileCollector extends BaseCollector {
    constructor(cgApiKey, config) {
        super(config.name, config);
        this.cgApiKey = cgApiKey;
    }

    async collect() {
        try {
            const cfg = this.config.token_health || {};
            const { network, token_address: address, api_endpoint_root: apiRoot } = cfg;

            if (!network || !address || !apiRoot || !this.cgApiKey) {
                throw new Error(`Invalid token_health config for ${this.protocolName}`);
            }

            const url = `${apiRoot}/onchain/networks/${network}/tokens/${address}`;
            const response = await axios.get(url, {
                headers: {
                    "accept": "application/json",
                    "x-cg-demo-api-key": this.cgApiKey
                }
            });

            const data = response.data?.data?.attributes ?? {};

            /** -------------------------
                Volatility (best-effort)
            -------------------------- */
            const prices7d = data.prices?.last_7d || [];
            let volatility7d = null;

            if (prices7d.length > 2) {
                const mean = prices7d.reduce((a, b) => a + b, 0) / prices7d.length;
                const variance = prices7d.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / prices7d.length;
                volatility7d = Math.sqrt(variance) / mean;
            }

            /* -------------------------
                Liquidity
            -------------------------- */
            const reservesUsd = parseFloat(data.total_reserve_in_usd || 0);

            // Simple slippage approximation (placeholder → replace with DEX calc later)
            const slippage_10k = 10000 / Math.max(reservesUsd, 1);
            const slippage_100k = 100000 / Math.max(reservesUsd, 1);

            const liquidityScore = Math.min(reservesUsd / 10_000_000, 1.0);
            const volatilityScore = volatility7d ? Math.min(volatility7d * 5, 1.0) : null;

            return this.normalizeOutput({
                collector: "TokenRiskProfileCollector",
                data: {
                    token_metadata: {
                        name: data.name,
                        symbol: data.symbol,
                        decimals: data.decimals,
                        address: data.address,
                        coingecko_id: data.coingecko_coin_id,
                    },
                    price: {
                        usd: parseFloat(data.price_usd || 0),
                        market_cap_usd: parseFloat(data.market_cap_usd || 0),
                        fdv_usd: parseFloat(data.fdv_usd || 0),
                    },
                    liquidity_risk: {
                        reserves_usd: reservesUsd,
                        slippage_10k,
                        slippage_100k,
                        liquidity_score: liquidityScore
                    },
                    market_risk: {
                        volatility_7d: volatility7d,
                        volatility_score: volatilityScore,
                        volume_usd_24h: parseFloat(data.volume_usd?.h24 || 0)
                    },
                    flags: {
                        high_price_volatility: volatilityScore > 0.8,
                        low_liquidity: liquidityScore < 0.2,
                    },
                    score_components: {
                        liquidity: liquidityScore,
                        volatility: volatilityScore
                    }
                }
            });

        } catch (err) {
            logger.error(
                "TokenRiskProfileCollector error [%s]: %o",
                this.protocolName,
                err
            );

            return this.normalizeOutput({
                collector: "TokenRiskProfileCollector",
                data: null,
                error: err.message
            });
        }
    }
}
