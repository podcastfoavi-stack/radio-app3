import handler from './index.mjs';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function catchAllHandler(req, res) {
  try {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    urlObj.searchParams.delete('...path');
    const qs = urlObj.searchParams.toString();
    req.url = `${urlObj.pathname}${qs ? `?${qs}` : ''}`;
  } catch {}
  return handler(req, res);
}
