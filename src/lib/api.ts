// Keep session token strictly in JS memory (never localStorage/sessionStorage)
let inMemoryToken = '';

export function setAuthToken(token: string): void {
  inMemoryToken = token;
}

export function getAuthToken(): string {
  return inMemoryToken;
}

export function clearAuthToken(): void {
  inMemoryToken = '';
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');
  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Error de servidor (${response.status}).`;
    throw new ApiError(message, response.status);
  }

  return data as T;
}

export async function uploadImageFile(
  file: File,
  kind: 'service' | 'logo' | 'barber' | 'hero' = 'service',
): Promise<{ url: string; thumbnailUrl: string; sizeBytes: number; filename: string }> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('kind', kind);
  return apiFetch('/api/admin/uploads/image', {
    method: 'POST',
    body: formData,
  });
}

export async function downloadAuthenticatedFile(url: string, filename: string): Promise<void> {
  const headers = new Headers();
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');
  const response = await fetch(url, { headers, credentials: 'include' });
  if (!response.ok) {
    throw new ApiError('No se pudo descargar el archivo.', response.status);
  }
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}
