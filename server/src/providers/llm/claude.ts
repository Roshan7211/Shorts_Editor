import Anthropic from '@anthropic-ai/sdk';
import { ENV } from '../../config.js';
import {
  FIELD_DOCS, SCENE_COUNT, TOPIC_SYSTEM,
  scriptSystem, scriptUserText, topicUserText, type RawScript,
} from './prompts.js';
import {
  FLOW_FIELD_DOCS, SUBJECT_SYSTEM, flowSystem, flowUserText, subjectUserText,
  type RawFlowPlan,
} from '../../flow/prompts.js';
import {
  ROMAN_SYSTEM, TITLE_SYSTEM, romanUserText, titleUserText,
  type RawRoman, type RawTitles,
} from '../../clips/prompts.js';
import type { ScriptProvider } from './types.js';

/**
 * Claude script provider.
 *
 * Structured output comes from a forced tool call — the installed SDK predates
 * typed `output_config.format`, and a forced tool is equally reliable.
 */

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!ENV.anthropicKey) {
    throw new Error(
      'ANTHROPIC_API_KEY is not set. Add it to .env, then restart the server ' +
        '(the server does not watch .env).',
    );
  }
  client ??= new Anthropic({ apiKey: ENV.anthropicKey });
  return client;
}

const scriptTool: Anthropic.Tool = {
  name: 'emit_script',
  description: 'Return the finished Short script as structured data.',
  input_schema: {
    type: 'object',
    properties: {
      title: { type: 'string', description: FIELD_DOCS.title },
      description: { type: 'string', description: FIELD_DOCS.description },
      tags: { type: 'array', items: { type: 'string' }, description: FIELD_DOCS.tags },
      scenes: {
        type: 'array',
        description: `${SCENE_COUNT.min}-${SCENE_COUNT.max} scenes covering the whole topic.`,
        items: {
          type: 'object',
          properties: {
            speaker: { type: 'string', description: FIELD_DOCS.speaker },
            onScreen: {
              type: 'array',
              items: { type: 'string' },
              description: FIELD_DOCS.onScreen,
            },
            line: { type: 'string', description: FIELD_DOCS.line },
            emotion: { type: 'string', description: FIELD_DOCS.emotion },
            imagePrompt: { type: 'string', description: FIELD_DOCS.imagePrompt },
            backgroundPrompt: { type: 'string', description: FIELD_DOCS.backgroundPrompt },
            motionPrompt: { type: 'string', description: FIELD_DOCS.motionPrompt },
          },
          required: ['speaker', 'onScreen', 'line', 'emotion', 'imagePrompt', 'backgroundPrompt', 'motionPrompt'],
        },
      },
    },
    required: ['title', 'description', 'tags', 'scenes'],
  },
};

function flowTool(shots: number): Anthropic.Tool {
  return {
    name: 'emit_flow_plan',
    description: 'Return the finished silent-film plan as structured data.',
    input_schema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: FLOW_FIELD_DOCS.title },
        description: { type: 'string', description: FLOW_FIELD_DOCS.description },
        tags: { type: 'array', items: { type: 'string' }, description: FLOW_FIELD_DOCS.tags },
        logline: { type: 'string', description: FLOW_FIELD_DOCS.logline },
        world: { type: 'string', description: FLOW_FIELD_DOCS.world },
        ambience: { type: 'string', description: FLOW_FIELD_DOCS.ambience },
        characters: {
          type: 'array',
          description: '1-3 characters — as many as the story needs, no more.',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: FLOW_FIELD_DOCS.characterName },
              description: { type: 'string', description: FLOW_FIELD_DOCS.characterDescription },
            },
            required: ['name', 'description'],
          },
        },
        shots: {
          type: 'array',
          description: `Exactly ${shots} scenes telling one story, in order.`,
          items: {
            type: 'object',
            properties: {
              beat: { type: 'string', description: FLOW_FIELD_DOCS.beat },
              cast: {
                type: 'array',
                items: { type: 'string' },
                description: FLOW_FIELD_DOCS.cast,
              },
              transition: { type: 'string', description: FLOW_FIELD_DOCS.transition },
              endState: { type: 'string', description: FLOW_FIELD_DOCS.endState },
              trigger: { type: 'string', description: FLOW_FIELD_DOCS.trigger },
              camera: { type: 'string', description: FLOW_FIELD_DOCS.camera },
              lighting: { type: 'string', description: FLOW_FIELD_DOCS.lighting },
            },
            required: ['beat', 'cast', 'transition', 'endState', 'trigger', 'camera', 'lighting'],
          },
        },
      },
      required: ['title', 'description', 'tags', 'logline', 'world', 'ambience', 'characters', 'shots'],
    },
  };
}

const subjectTool: Anthropic.Tool = {
  name: 'emit_subject',
  description: 'Return the physical subject of the ASMR video.',
  input_schema: {
    type: 'object',
    properties: {
      subject: { type: 'string', description: FLOW_FIELD_DOCS.world },
    },
    required: ['subject'],
  },
};

const titlesTool: Anthropic.Tool = {
  name: 'emit_titles',
  description: 'Return one title for each clip that was supplied.',
  input_schema: {
    type: 'object',
    properties: {
      titles: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            index: { type: 'number', description: 'The clip number this title belongs to.' },
            title: { type: 'string', description: 'Under 70 characters. No hashtags or emoji.' },
          },
          required: ['index', 'title'],
        },
      },
    },
    required: ['titles'],
  },
};

const romanTool: Anthropic.Tool = {
  name: 'emit_roman',
  description: 'Return the Latin-script spelling of every word supplied.',
  input_schema: {
    type: 'object',
    properties: {
      words: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            from: { type: 'string', description: 'The word exactly as given.' },
            to: { type: 'string', description: 'Its informal Latin-script spelling.' },
          },
          required: ['from', 'to'],
        },
      },
    },
    required: ['words'],
  },
};

const topicTool: Anthropic.Tool = {
  name: 'emit_topics',
  description: 'Return a batch of fresh video topic candidates.',
  input_schema: {
    type: 'object',
    properties: {
      topics: { type: 'array', items: { type: 'string' }, description: FIELD_DOCS.topics },
    },
    required: ['topics'],
  },
};

async function callTool<T>(system: string, user: string, tool: Anthropic.Tool): Promise<T> {
  const response = await getClient().messages.create({
    model: ENV.scriptModel,
    max_tokens: 8000,
    system,
    tools: [tool],
    tool_choice: { type: 'tool', name: tool.name },
    messages: [{ role: 'user', content: user }],
  });

  if (response.stop_reason === 'refusal') {
    throw new Error('The model declined this request. Try a different topic.');
  }

  const block = response.content.find(
    (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use',
  );
  if (!block) throw new Error(`Model did not return a ${tool.name} call.`);
  return block.input as T;
}

export const claudeProvider: ScriptProvider = {
  name: 'claude',
  model: () => ENV.scriptModel,
  isConfigured: () => Boolean(ENV.anthropicKey),

  async generateTopics(channel, count) {
    const { topics } = await callTool<{ topics: string[] }>(
      TOPIC_SYSTEM,
      topicUserText(channel, count),
      topicTool,
    );
    const seen = new Set(channel.topicsUsed.slice(-150).map((t) => t.toLowerCase()));
    return (topics ?? []).filter((t) => t && !seen.has(t.toLowerCase()));
  },

  async generateScript(args) {
    return callTool<RawScript>(scriptSystem(args.cast), scriptUserText(args), scriptTool);
  },

  async generateFlowPlan(args) {
    return callTool<RawFlowPlan>(
      flowSystem(args),
      flowUserText(args),
      flowTool(args.shots),
    );
  },

  generateClipTitles(args) {
    return callTool<RawTitles>(TITLE_SYSTEM, titleUserText(args), titlesTool);
  },

  romanise(words) {
    return callTool<RawRoman>(ROMAN_SYSTEM, romanUserText(words), romanTool);
  },

  async generateFlowSubject(topic) {
    const { subject } = await callTool<{ subject: string }>(
      SUBJECT_SYSTEM,
      subjectUserText(topic),
      subjectTool,
    );
    return subject ?? '';
  },
};
