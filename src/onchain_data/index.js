import dotenv from "dotenv";

import { TxBehaviourCollector } from "./collectors/TxBehaviourCollector.js";
import { WhaleCollector } from "./collectors/WhaleCollector.js";
import { TVLCollector } from "./collectors/TVLCollector.js";

import config from "./config/protocols.json" with { type: "json" };
import { TokenRiskProfileCollector} from "./collectors/TokenRiskProfileCollector.js";
import { logger } from "./utils/logger.js";

import ProtocolSnapshotBuilder from '../db/ProtocolSnapshotBuilder.js';
import ProtocolSnapshotRepository from '../db/ProtocolSnapshotRepository.js'

dotenv.config();

const DEBUG = true;
const cgApiKey = process.env.COINGECKO_KEY;

const collectors = [
  new WhaleCollector(cgApiKey, config.curve),
  new TVLCollector(config.curve),
  new TokenRiskProfileCollector(cgApiKey, config.curve),
];

const builder = new ProtocolSnapshotBuilder("curve");

for (const collector of collectors) {
  const result = await collector.collect();
  builder.add(result);
}

await ProtocolSnapshotRepository.save(builder.build());

//I loose some code