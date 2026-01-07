import WebSocket from "ws";
import { EventEmitter } from "events";
import { logger } from "../utils/logger.js";

export class WSClient extends EventEmitter {
  constructor(wsUrl) {
    super();
    this.wsUrl = wsUrl;
    this.ws = null;
  }

  connect() {
    logger.info(`Connecting WebSocket: ${this.wsUrl}`);
    this.ws = new WebSocket(this.wsUrl);

    this.ws.on("open", () => {
      logger.info("WS opened");
      this.onOpen?.();
    });

    this.ws.on("message", (data) => {
      try {
        const json = JSON.parse(data.toString());
        this.onMessage?.(json);
      } catch (err) {
        logger.error("WS message error: %o", err);
      }
    });

    this.ws.on("close", () => {
      logger.warn("WS closed → reconnecting...");
      setTimeout(() => this.connect(), 3000);
    });

    this.ws.on("error", (err) => {
      logger.error("WS error: %o", err);
    });
  }

  send(payload) {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(payload));
  }
}
