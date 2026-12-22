import { crc32 } from 'node:zlib';

import { fromNodeProviderChain } from '@aws-sdk/credential-providers';
import { awsCredentialsProvider } from '@vercel/oidc-aws-credentials-provider';
import { readUIMessageStream, stepCountIs, streamText } from 'ai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cardFixtures } from '../cards/fixtures';
import { characterCard } from '../cards/kinds/character';
import { cardFromToolPart } from '../cards/registry';
import { cardTools } from '../cards/tools';
import { getChatModel } from './model';
import { SYSTEM_PROMPT } from './prompts';

vi.mock('@aws-sdk/credential-providers', () => ({
  fromNodeProviderChain: vi.fn(),
}));
vi.mock('@vercel/oidc-aws-credentials-provider', () => ({
  awsCredentialsProvider: vi.fn(),
}));

const modelId = 'us.amazon.nova-2-lite-v1:0';
const toolUseId = 'character-1';
const prompt = 'Create a character.';
const reply = 'Behold, fresh from my quill.';
const card = {
  kind: 'character',
  version: characterCard.version,
  data: cardFixtures.character,
};

function stringHeader(name: string, value: string) {
  const length = Buffer.alloc(2);
  length.writeUInt16BE(Buffer.byteLength(value));
  return Buffer.concat([
    Buffer.from([Buffer.byteLength(name)]),
    Buffer.from(name),
    Buffer.from([7]),
    length,
    Buffer.from(value),
  ]);
}

function eventFrame(type: string, data: object) {
  const headers = Buffer.concat([
    stringHeader(':message-type', 'event'),
    stringHeader(':event-type', type),
    stringHeader(':content-type', 'application/json'),
  ]);
  const payload = Buffer.from(JSON.stringify(data));
  const frame = Buffer.alloc(16 + headers.length + payload.length);
  frame.writeUInt32BE(frame.length);
  frame.writeUInt32BE(headers.length, 4);
  frame.writeUInt32BE(crc32(frame.subarray(0, 8)), 8);
  headers.copy(frame, 12);
  payload.copy(frame, 12 + headers.length);
  frame.writeUInt32BE(crc32(frame.subarray(0, -4)), frame.length - 4);
  return frame;
}

function converseStream(
  stopReason: 'tool_use' | 'end_turn',
  ...blocks: [type: string, data: object][]
) {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(eventFrame('messageStart', { role: 'assistant' }));
      for (const [type, data] of blocks) {
        controller.enqueue(eventFrame(type, { contentBlockIndex: 0, ...data }));
      }
      controller.enqueue(
        eventFrame('contentBlockStop', { contentBlockIndex: 0 }),
      );
      controller.enqueue(eventFrame('messageStop', { stopReason }));
      controller.enqueue(
        eventFrame('metadata', {
          usage: { inputTokens: 20, outputTokens: 10, totalTokens: 30 },
          metrics: { latencyMs: 100 },
        }),
      );
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { 'content-type': 'application/vnd.amazon.eventstream' },
  });
}

function toolResponse(input: unknown) {
  const json = JSON.stringify(input);
  const middle = Math.floor(json.length / 2);
  return converseStream(
    'tool_use',
    [
      'contentBlockStart',
      { start: { toolUse: { toolUseId, name: 'create_character' } } },
    ],
    [
      'contentBlockDelta',
      { delta: { toolUse: { input: json.slice(0, middle) } } },
    ],
    [
      'contentBlockDelta',
      { delta: { toolUse: { input: json.slice(middle) } } },
    ],
  );
}

function textResponse() {
  return converseStream('end_turn', [
    'contentBlockDelta',
    { delta: { text: reply } },
  ]);
}

function streamReply() {
  return streamText({
    model: getChatModel(),
    system: SYSTEM_PROMPT,
    prompt,
    tools: cardTools(),
    stopWhen: stepCountIs(3),
    maxRetries: 0,
    onError: vi.fn(),
  });
}

describe('Bedrock chat model', () => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  const credentials = vi.fn(async () => ({
    accessKeyId: 'offline-access-key',
    secretAccessKey: 'offline-secret-key',
    sessionToken: 'offline-session-token',
  }));

  beforeEach(() => {
    fetch.mockReset().mockRejectedValue(new Error('Unexpected network call'));
    credentials.mockClear();
    vi.mocked(fromNodeProviderChain).mockReset().mockReturnValue(credentials);
    vi.mocked(awsCredentialsProvider).mockReset().mockReturnValue(credentials);
    vi.stubGlobal('fetch', fetch);
    vi.stubEnv('AI_MODEL', `bedrock:${modelId}`);
    vi.stubEnv('AWS_REGION', 'us-east-1');
    vi.stubEnv('AWS_ROLE_ARN', undefined);
    vi.stubEnv('AWS_BEARER_TOKEN_BEDROCK', undefined);
    vi.stubEnv('AWS_ENDPOINT_URL_BEDROCK_RUNTIME', undefined);
    vi.stubEnv('AWS_ENDPOINT_URL', undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('streams a validated character card and sends it back for the final reply', async () => {
    fetch
      .mockResolvedValueOnce(toolResponse(card.data))
      .mockResolvedValueOnce(textResponse());

    const result = streamReply();
    const messages = await Array.fromAsync(
      readUIMessageStream({
        stream: result.toUIMessageStream(),
        terminateOnError: true,
      }),
    );

    expect(
      messages.at(-1)?.parts.map(cardFromToolPart).filter(Boolean),
    ).toEqual([{ ok: true, card }]);
    expect(await result.text).toBe(reply);
    expect(fromNodeProviderChain).toHaveBeenCalledOnce();
    expect(awsCredentialsProvider).not.toHaveBeenCalled();
    expect(credentials).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [url, init] of fetch.mock.calls) {
      expect(url).toBe(
        `https://bedrock-runtime.us-east-2.amazonaws.com/model/${encodeURIComponent(modelId)}/converse-stream`,
      );
      expect(new Headers(init?.headers).get('authorization')).toContain(
        '/us-east-2/bedrock/aws4_request',
      );
    }

    const [first, followUp] = fetch.mock.calls.map(([, init]) =>
      JSON.parse(String(init?.body)),
    );
    expect(first).toMatchObject({
      system: [{ text: SYSTEM_PROMPT }],
      messages: [{ role: 'user', content: [{ text: prompt }] }],
      toolConfig: {
        tools: expect.arrayContaining([
          {
            toolSpec: expect.objectContaining({
              name: 'create_character',
              inputSchema: {
                json: expect.objectContaining({
                  type: 'object',
                  required: expect.arrayContaining(['level', 'abilities']),
                  properties: expect.objectContaining({
                    level: expect.objectContaining({
                      type: 'integer',
                      minimum: 1,
                    }),
                    abilities: expect.objectContaining({ type: 'object' }),
                  }),
                }),
              },
            }),
          },
        ]),
      },
    });
    expect(followUp.messages).toEqual([
      { role: 'user', content: [{ text: prompt }] },
      {
        role: 'assistant',
        content: [
          {
            toolUse: { toolUseId, name: 'create_character', input: card.data },
          },
        ],
      },
      {
        role: 'user',
        content: [
          {
            toolResult: { toolUseId, content: [{ text: expect.any(String) }] },
          },
        ],
      },
    ]);
    expect(
      JSON.parse(followUp.messages[2].content[0].toolResult.content[0].text),
    ).toEqual(card);
  });

  it('chooses OIDC for a configured role and streams a text-only reply', async () => {
    const roleArn = 'arn:aws:iam::123456789012:role/offline';
    vi.stubEnv('AWS_ROLE_ARN', roleArn);
    fetch.mockResolvedValueOnce(textResponse());

    const result = streamReply();
    expect(await result.text).toBe(reply);
    expect(await result.toolResults).toEqual([]);
    expect(awsCredentialsProvider).toHaveBeenCalledExactlyOnceWith({ roleArn });
    expect(fromNodeProviderChain).not.toHaveBeenCalled();
    expect(credentials).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('rejects a streamed character with input that fails Zod validation', async () => {
    fetch
      .mockResolvedValueOnce(toolResponse({ ...card.data, level: 0 }))
      .mockResolvedValueOnce(
        converseStream('end_turn', [
          'contentBlockDelta',
          {
            delta: { text: 'Apologies, master; that character is not ready.' },
          },
        ]),
      );

    const messages = await Array.fromAsync(
      readUIMessageStream({
        stream: streamReply().toUIMessageStream(),
        terminateOnError: true,
      }),
    );
    const parts = messages.at(-1)?.parts ?? [];

    expect(parts).toContainEqual(
      expect.objectContaining({
        type: 'tool-create_character',
        state: 'output-error',
        input: expect.objectContaining({ level: 0 }),
      }),
    );
    expect(parts.map(cardFromToolPart).filter(Boolean)).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each([
    [429, 'ThrottlingException'],
    [403, 'AccessDeniedException'],
  ])('surfaces HTTP %i (%s) without producing a card', async (status, type) => {
    const message = 'Bedrock rejected the request';
    fetch.mockResolvedValueOnce(
      Response.json(
        { message },
        {
          status,
          headers: { 'x-amzn-errortype': type },
        },
      ),
    );

    const chunks = await Array.fromAsync(streamReply().fullStream);

    expect(chunks).toContainEqual(
      expect.objectContaining({
        type: 'error',
        error: expect.objectContaining({ statusCode: status, message }),
      }),
    );
    expect(chunks).not.toContainEqual(
      expect.objectContaining({ type: 'tool-result' }),
    );
    expect(fetch).toHaveBeenCalledOnce();
  });

  it.each([undefined, 'arn:aws:iam::123456789012:role/offline'])(
    'streams mock output without constructing AWS credentials or fetching (role: %s)',
    async roleArn => {
      vi.stubEnv('AI_MODEL', 'mock:dm');
      vi.stubEnv('AWS_ROLE_ARN', roleArn);
      vi.stubEnv('AWS_REGION', undefined);
      vi.stubEnv('AWS_ACCESS_KEY_ID', undefined);
      vi.stubEnv('AWS_SECRET_ACCESS_KEY', undefined);
      vi.stubEnv('AWS_SESSION_TOKEN', undefined);

      const result = streamReply();

      expect(await result.text).toBe(reply);
      expect(fromNodeProviderChain).not.toHaveBeenCalled();
      expect(awsCredentialsProvider).not.toHaveBeenCalled();
      expect(credentials).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
    },
  );
});
