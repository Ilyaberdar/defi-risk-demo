// src/db/repositories/ProtocolSnapshotRepository.js
import ProtocolSnapshot from "./ProtocolSnapshot.js";

class ProtocolSnapshotRepository {
  static async save(snapshot) {
    return ProtocolSnapshot.create(snapshot);
  }

  static async getLatest(protocol) {
    return ProtocolSnapshot
      .findOne({ protocol })
      .sort({ snapshot_at: -1 });
  }

  static async getHistory(protocol, from, to) {
    return ProtocolSnapshot.find({
      protocol,
      snapshot_at: {
        $gte: from,
        $lte: to
      }
    }).sort({ snapshot_at: 1 });
  }
}

export default ProtocolSnapshotRepository;
