// A fixed number of records of one type. Everything is allocated up front.
import { REC_FLAGS, FLAG_ACTIVE } from './structs.js';

export class Pool {
  // Record is Struct or a subclass of it. Create pools at start-up, never during play.
  constructor(Record, count, size) {
    this.bytes = new Uint8Array(count * size);
    this.size = size;
    this.count = count;
    this.records = [];
    for (let i = 0; i < count; i++) {
      this.records.push(new Record(this.bytes, i * size));
    }
  }

  // Returns a zeroed, active record, or null if the pool is full.
  allocate() {
    for (let i = 0; i < this.count; i++) {
      const record = this.records[i];
      if (record.active) continue;
      for (let offset = 0; offset < this.size; offset++) record.set8(offset, 0);
      record.set8(REC_FLAGS, FLAG_ACTIVE);
      return record;
    }
    return null;
  }

  free(record) {
    record.set8(REC_FLAGS, 0);
  }

  clear() {
    for (let i = 0; i < this.count; i++) this.free(this.records[i]);
  }

  activeCount() {
    let total = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.records[i].active) total++;
    }
    return total;
  }
}
