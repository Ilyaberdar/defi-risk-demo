// src/db/repositories/ProtocolRepository.js
import Protocol from "../models/Protocol.js";

class ProtocolRepository {
    static async upsertProtocol(protocolData) {
        return Protocol.findOneAndUpdate(
            { protocol: protocolData.protocol },
            { $set: protocolData },
            { upsert: true, new: true }
        );
    }

    static async getProtocol(protocol) {
        return Protocol.findOne({ protocol });
    }
}

export default ProtocolRepository;
