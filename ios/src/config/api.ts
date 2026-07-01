import { configureApiBaseUrl } from "@studying-app/shared";

let _baseUrl = "http://localhost:8000/api/v1";

export { configureApiBaseUrl };

export function getBaseUrl(): string {
  return _baseUrl;
}

export function setBaseUrl(url: string): void {
  _baseUrl = url;
  configureApiBaseUrl(url);
}
