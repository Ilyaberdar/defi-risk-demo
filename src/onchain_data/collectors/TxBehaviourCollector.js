import { WebSocketProvider, Interface } from "ethers";
import { WSClient } from "../base/WSClient.js";
import { CollectorEnvelope } from "../base/CollectorEnvelope.js";
import { logger } from "../utils/logger.js";
import curveAbi from "../abi/curve.json" with { type: "json" };

export class TxBehaviourCollector extends WSClient {
  constructor(wsUrl, cfg) {
    super(wsUrl);
    this.cfg = cfg;
    this.target = this.cfg.contracts[0].toLowerCase();
    this.provider = new WebSocketProvider(wsUrl);
    this.iface = new Interface(curveAbi);
    this.flaggedMethods = this.cfg.flaggedMethods ?? [];
    this.protocolName = this.cfg.name;
  }

  /**
   * Emit normalized risk event
   */
  emitRisk(payload) {
    const normalized = CollectorEnvelope.wrap({
      protocol: this.protocolName,
      collector: "TxBehaviourCollector",
      data: payload
    });

    this.emit("risk_event", normalized);
  }

  start(bDebug = false) {
    if (bDebug) {
      logger.warn("Debug mode enabled!");
    }

    this.connect();
    logger.info("Monitoring pending TX & logs for %s", this.target);

    // Pending TX filtering
    this.provider.on("pending", async (txHash) => {
      const tx = await this.provider.getTransaction(txHash).catch(() => null);
      if (!bDebug && (!tx || !tx.from || !tx.to)) {
        return;
      }

      // Filter out irrelevant pending transactions.
      // We only care about transactions that are interacting with the target protocol.
      // If neither `to` nor `from` matches the target contract address, skip this tx.
      // This prevents flooding with unrelated mempool events and reduces noise/load.
      if (!bDebug && tx.to.toLowerCase() !== this.target && tx.from.toLowerCase() !== this.target) {
        return;
      }

      // Decode method signature
      let decoded;
      try {
        decoded = this.iface.parseTransaction({ data: tx.data });
      } catch (_) {
        return; // not a known ABI method → ignore
      }

      if (!decoded) {
        return;
      }

      const { name: method, args } = decoded;
      if (!method || !args) {
        return;
      }

      // parse transfer() arguments
      const toAddress = args[0];
      const rawAmount = args[1];
      const amount = Number(rawAmount) / 1e18; //assumes 18 decimals

      logger.info(`Decoded TX:
        method: ${method}
        from: ${tx.from}
        to: ${toAddress}
        amount: ${amount}
      `);

      this.emitRisk({
        type: "pending",
        method,
        from: tx.from,
        to: args[0],
        amount: Number(args[1]) / 1e18,
        hash: tx.hash
      });
    });
  }

  onOpen = () => {
    logger.info("Subscribing logs for %s", this.target);
    this.send({
      id: 10,
      method: "eth_subscribe",
      params: ["logs", { address: this.target }]
    });
  };

  onMessage = (msg) => {
    if (msg.method !== "eth_subscription") return;

    const log = msg.params?.result;
    if (!log?.topics) return;

    try {
      const decoded = this.iface.parseLog(log);
      logger.info(
        "LOG Event: %s | hash: %s | from: %s → to: %s",
        decoded.name,
        log.transactionHash,
        decoded.args.from,
        decoded.args.to
      );

      this.emitRisk({
        type: "log",
        protocol: this.protocolName,
        event: decoded.name,
        from: decoded.args.from,
        to: decoded.args.to,
        amount: Number(decoded.args.value) / 1e18,
        hash: log.transactionHash,
        block: parseInt(log.blockNumber)
      });
    } catch {
      // ignore out-of-ABI logs
    }
  };
}
