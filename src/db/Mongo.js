import mongoose from "mongoose";
import { logger } from "../utils/logger.js";

class MongoConnection {
    static isConnected = false;

    static async connect(uri) {
        if (this.isConnected) {
            return;
        }

        try {
            await mongoose.connect(uri, {
                useNewUrlParser: true,
                useUnifiedTopology: true
            });

            this.isConnected = true;
            logger.info("MongoDB connected");
        } catch (err) {
            logger.error("MongoDB connection error: %o", err);
            throw err;
        }
    }
}

export default MongoConnection;
