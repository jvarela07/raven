export interface ApiKeyHashService {
  generateApiKey(): string;
  hashApiKey(apiKey: string): string;
  verifyApiKey(apiKey: string, hash: string): boolean;
}
