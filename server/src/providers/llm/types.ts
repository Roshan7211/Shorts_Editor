import type { CastConfig, ChannelConfig, StylePreset } from '../../types.js';
import type { RawScript } from './prompts.js';
import type { RawFlowPlan } from '../../flow/prompts.js';
import type { RawRoman, RawTitles } from '../../clips/prompts.js';

/**
 * The script stage behind one interface, so the model vendor is a config
 * choice rather than a code change — same idea as the clip providers.
 */
export interface ScriptProvider {
  name: 'claude' | 'gemini';
  /** Resolved model id, for display in the status bar. */
  model(): string;
  isConfigured(): boolean;
  generateTopics(channel: ChannelConfig, count: number): Promise<string[]>;
  generateScript(args: {
    topic: string;
    channel: ChannelConfig;
    cast: CastConfig;
    style: StylePreset;
  }): Promise<RawScript>;
  /**
   * Shot plan for a Google Flow ASMR short. Unrelated to `generateScript` —
   * different output shape, different prompt, no cast — but it goes through the
   * same provider so the vendor choice stays in one place.
   */
  generateFlowPlan(args: {
    topic: string;
    subject: string;
    shots: number;
    shotSeconds: number;
  }): Promise<RawFlowPlan>;
  /**
   * The subject alone, from a topic. Split out from `generateFlowPlan` so it can
   * be reviewed and edited before the shots are written — it is the text that
   * gets copied into every prompt, so it is the cheapest thing to get right and
   * the most expensive to get wrong.
   */
  generateFlowSubject(topic: string): Promise<string>;
  /**
   * Titles for Shorts cut out of someone else's video. Nothing is generated
   * here — the model is only naming moments it is shown, so all of them go in
   * one call rather than one call per clip.
   */
  generateClipTitles(args: {
    sourceTitle: string;
    channel: string;
    clips: { index: number; transcript: string }[];
  }): Promise<RawTitles>;
  /** Latin-script spellings for caption vocabulary. Spelling, not translation. */
  romanise(words: string[]): Promise<RawRoman>;
}
