import { GoogleGenAI, Type } from '@google/genai';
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
 * Gemini script provider.
 *
 * Structured output comes from `responseSchema` + JSON response mime type,
 * which constrains generation server-side — no prose parsing, no regex.
 */

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!ENV.geminiKey) {
    throw new Error(
      'GEMINI_API_KEY is not set. Add it to .env, then restart the server ' +
        '(the server does not watch .env).',
    );
  }
  client ??= new GoogleGenAI({ apiKey: ENV.geminiKey });
  return client;
}

const scriptSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: FIELD_DOCS.title },
    description: { type: Type.STRING, description: FIELD_DOCS.description },
    tags: { type: Type.ARRAY, items: { type: Type.STRING }, description: FIELD_DOCS.tags },
    scenes: {
      type: Type.ARRAY,
      description: `${SCENE_COUNT.min}-${SCENE_COUNT.max} scenes covering the whole topic.`,
      items: {
        type: Type.OBJECT,
        properties: {
          speaker: { type: Type.STRING, description: FIELD_DOCS.speaker },
          onScreen: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: FIELD_DOCS.onScreen,
          },
          line: { type: Type.STRING, description: FIELD_DOCS.line },
          emotion: { type: Type.STRING, description: FIELD_DOCS.emotion },
          imagePrompt: { type: Type.STRING, description: FIELD_DOCS.imagePrompt },
          backgroundPrompt: { type: Type.STRING, description: FIELD_DOCS.backgroundPrompt },
          motionPrompt: { type: Type.STRING, description: FIELD_DOCS.motionPrompt },
        },
        required: ['speaker', 'onScreen', 'line', 'emotion', 'imagePrompt', 'backgroundPrompt', 'motionPrompt'],
      },
    },
  },
  required: ['title', 'description', 'tags', 'scenes'],
};

function flowSchema(shots: number) {
  return {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: FLOW_FIELD_DOCS.title },
      description: { type: Type.STRING, description: FLOW_FIELD_DOCS.description },
      tags: { type: Type.ARRAY, items: { type: Type.STRING }, description: FLOW_FIELD_DOCS.tags },
      logline: { type: Type.STRING, description: FLOW_FIELD_DOCS.logline },
      world: { type: Type.STRING, description: FLOW_FIELD_DOCS.world },
      ambience: { type: Type.STRING, description: FLOW_FIELD_DOCS.ambience },
      characters: {
        type: Type.ARRAY,
        description: '1-3 characters — as many as the story needs, no more.',
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING, description: FLOW_FIELD_DOCS.characterName },
            description: { type: Type.STRING, description: FLOW_FIELD_DOCS.characterDescription },
          },
          required: ['name', 'description'],
        },
      },
      shots: {
        type: Type.ARRAY,
        description: `Exactly ${shots} scenes telling one story, in order.`,
        items: {
          type: Type.OBJECT,
          properties: {
            beat: { type: Type.STRING, description: FLOW_FIELD_DOCS.beat },
            cast: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: FLOW_FIELD_DOCS.cast,
            },
            transition: { type: Type.STRING, description: FLOW_FIELD_DOCS.transition },
            endState: { type: Type.STRING, description: FLOW_FIELD_DOCS.endState },
            trigger: { type: Type.STRING, description: FLOW_FIELD_DOCS.trigger },
            camera: { type: Type.STRING, description: FLOW_FIELD_DOCS.camera },
            lighting: { type: Type.STRING, description: FLOW_FIELD_DOCS.lighting },
          },
          required: ['beat', 'cast', 'transition', 'endState', 'trigger', 'camera', 'lighting'],
        },
      },
    },
    required: ['title', 'description', 'tags', 'logline', 'world', 'ambience', 'characters', 'shots'],
  };
}

const subjectSchema = {
  type: Type.OBJECT,
  properties: {
    subject: { type: Type.STRING, description: FLOW_FIELD_DOCS.world },
  },
  required: ['subject'],
};

const titlesSchema = {
  type: Type.OBJECT,
  properties: {
    titles: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          index: { type: Type.NUMBER, description: 'The clip number this title belongs to.' },
          title: { type: Type.STRING, description: 'Under 70 characters. No hashtags or emoji.' },
        },
        required: ['index', 'title'],
      },
    },
  },
  required: ['titles'],
};

const romanSchema = {
  type: Type.OBJECT,
  properties: {
    words: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          from: { type: Type.STRING, description: 'The word exactly as given.' },
          to: { type: Type.STRING, description: 'Its informal Latin-script spelling.' },
        },
        required: ['from', 'to'],
      },
    },
  },
  required: ['words'],
};

const topicSchema = {
  type: Type.OBJECT,
  properties: {
    topics: { type: Type.ARRAY, items: { type: Type.STRING }, description: FIELD_DOCS.topics },
  },
  required: ['topics'],
};

async function generateJson<T>(args: {
  system: string;
  user: string;
  schema: object;
}): Promise<T> {
  const response = await getClient().models.generateContent({
    model: ENV.geminiModel,
    contents: args.user,
    config: {
      systemInstruction: args.system,
      responseMimeType: 'application/json',
      responseSchema: args.schema as never,
    },
  });

  const text = response.text;
  if (!text) {
    // Usually a safety block or an empty candidate rather than a transport error.
    throw new Error(
      `Gemini returned no content (finish reason: ${
        response.candidates?.[0]?.finishReason ?? 'unknown'
      }). Try a different topic.`,
    );
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Gemini returned malformed JSON: ${text.slice(0, 200)}`);
  }
}

export const geminiProvider: ScriptProvider = {
  name: 'gemini',
  model: () => ENV.geminiModel,
  isConfigured: () => Boolean(ENV.geminiKey),

  async generateTopics(channel, count) {
    const { topics } = await generateJson<{ topics: string[] }>({
      system: TOPIC_SYSTEM,
      user: topicUserText(channel, count),
      schema: topicSchema,
    });
    const seen = new Set(channel.topicsUsed.slice(-150).map((t) => t.toLowerCase()));
    return (topics ?? []).filter((t) => t && !seen.has(t.toLowerCase()));
  },

  async generateScript(args) {
    return generateJson<RawScript>({
      system: scriptSystem(args.cast),
      user: scriptUserText(args),
      schema: scriptSchema,
    });
  },

  async generateFlowPlan(args) {
    return generateJson<RawFlowPlan>({
      system: flowSystem(args),
      user: flowUserText(args),
      schema: flowSchema(args.shots),
    });
  },

  generateClipTitles(args) {
    return generateJson<RawTitles>({
      system: TITLE_SYSTEM,
      user: titleUserText(args),
      schema: titlesSchema,
    });
  },

  romanise(words) {
    return generateJson<RawRoman>({
      system: ROMAN_SYSTEM,
      user: romanUserText(words),
      schema: romanSchema,
    });
  },

  async generateFlowSubject(topic) {
    const { subject } = await generateJson<{ subject: string }>({
      system: SUBJECT_SYSTEM,
      user: subjectUserText(topic),
      schema: subjectSchema,
    });
    return subject ?? '';
  },
};
