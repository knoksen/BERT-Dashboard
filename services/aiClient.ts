import { GoogleGenAI } from '@google/genai';
import type { Content, CreateChatParameters, GenerateContentParameters, GenerateContentResponse, GenerateImagesParameters, GenerateImagesResponse } from '@google/genai';

export type Provider = 'ollama' | 'gemini';
export interface ModelInfo { name: string; size: number; family: string; quantization: string; parameters: string }
export interface RuntimeStatus {
  provider: Provider; model: string; models: ModelInfo[]; endpoint: string; geminiConfigured: boolean; busy: boolean;
  checked: {ok: boolean; ms: number; at: string; message: string} | null;
  last: {ok: boolean; provider: Provider; model: string; ms: number; at: string; message?: string; tokens?: number; tokensPerSecond?: number} | null;
}
type Result<T> = {ok: true; value: T} | {ok:false; error:string};
type TextResult = Pick<GenerateContentResponse,'text'|'candidates'>;
type ImageResult = Pick<GenerateImagesResponse,'generatedImages'>;
type Bridge = {
  status(): Promise<Result<RuntimeStatus>>;
  refresh(): Promise<Result<RuntimeStatus>>;
  configure(input: {provider?:Provider; model?:string; key?:string}): Promise<Result<RuntimeStatus>>;
  generate(input:GenerateContentParameters): Promise<Result<TextResult>>;
  image(input:GenerateImagesParameters): Promise<Result<ImageResult>>;
};
export const getBridge = () => (window as Window & {electron?:{ai?:Bridge}}).electron?.ai;
export class ProviderError extends Error {}
export async function unwrap<T>(request:Promise<Result<T>>):Promise<T> {
  const result=await request;
  if (!result.ok) throw new ProviderError(result.error);
  return result.value;
}
export function providerError(error:unknown, fallback:string) {
  return error instanceof ProviderError ? error : new Error(fallback);
}
export interface Chat { sendMessageStream(input:{message:string}): Promise<AsyncIterable<{text?:string}>> }
interface AIClient {
  models: {
    generateContent(input:GenerateContentParameters):Promise<TextResult>;
    generateImages(input:GenerateImagesParameters):Promise<ImageResult>;
  };
  chats:{create(input:CreateChatParameters):Chat};
}
let webClient: GoogleGenAI | undefined;
export function getAI():AIClient {
  const bridge=getBridge();
  if (!bridge) {
    const apiKey=process.env.API_KEY;
    if (!apiKey) throw new ProviderError('No AI connection in browser mode. Open the BERT desktop app to use local Ollama.');
    return webClient ??= new GoogleGenAI({apiKey});
  }
  return {
    models:{
      generateContent: input=>unwrap(bridge.generate(input)),
      generateImages: input=>unwrap(bridge.image(input))
    },
    chats:{
      create(input) {
        const history:Content[]=[...(input.history??[])];
        return {
          async sendMessageStream({message}) {
            const user:Content={role:'user',parts:[{text:message}]};
            const response=await unwrap(bridge.generate({
              model:input.model, contents:[...history,user], config:input.config
            }));
            const text=response.text;
            if(!text) throw new ProviderError('The selected model returned no text.');
            history.push(user,{role:'model',parts:[{text}]});
            return (async function*(){ yield {text}; })();
          },
        };
      }
    }
  };
}
