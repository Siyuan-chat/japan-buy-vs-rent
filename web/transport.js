export const browserMode = false;
export async function compare(request, url, signal) {
  const response = await fetch(url ? '/api/analyze-url' : '/api/compare', {
    method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(url ? {url, overrides: request.propertyCase} : request), signal
  });
  const data = await response.json();
  if (!response.ok || !data.ok) throw data.error;
  return data;
}
