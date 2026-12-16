declare module 'openai-edge' {
  export class Configuration {
    constructor(options: { apiKey?: string });
  }

  export class OpenAIApi {
    constructor(configuration: Configuration);
    createChatCompletion(options: Record<string, unknown>): Promise<Response>;
  }
}
