export function resumableUpload(options: {
  endpoint: string; objectName: string; file: Blob; contentType: string;
  token: string; apiKey: string; storage?: Storage; request?: typeof fetch;
}): Promise<boolean>;
