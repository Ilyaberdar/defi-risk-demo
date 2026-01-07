// src/db/models/Protocol.js
import mongoose from "mongoose";

const ProtocolSchema = new mongoose.Schema(
    {
        protocol: { type: String, required: true, unique: true }, // "curve"
        name: { type: String, required: true },                   // "Curve Finance"
        networks: { type: [String], default: [] },                // ["eth", "arbitrum"]
        contracts: { type: [String], default: [] },

        metadata: {
            website: String,
            category: String
        }
    },
    { timestamps: true }
);

export default mongoose.models.Protocol ||
    mongoose.model("Protocol", ProtocolSchema);
