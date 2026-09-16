import { EventEmitter } from 'node:events';
import type { ProgressEvent } from './types.js';

/**
 * Single in-process bus. The web app subscribes over SSE; stages publish here.
 * No persistence — the job's `log` array is the durable record.
 */
class ProgressBus extends EventEmitter {
  publish(event: ProgressEvent) {
    this.emit('progress', event);
    this.emit(`job:${event.jobId}`, event);
  }
}

export const bus = new ProgressBus();
// Several SSE clients plus the pipeline itself can listen at once.
bus.setMaxListeners(50);
