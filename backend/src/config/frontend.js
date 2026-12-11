const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

const parseFrontendUrl = (value) => {
  try {
    const url = new URL(value);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) {
      return url;
    }
  } catch {
    return null;
  }
  return null;
};

const configuredFrontends = () => (process.env.FRONTEND_URL || '').split(',')
  .map((value) => parseFrontendUrl(value.trim()))
  .filter(Boolean);

const isDevelopmentOrigin = (origin) => {
  if (process.env.NODE_ENV === 'production' || !origin) return false;
  const url = parseFrontendUrl(origin);
  return url?.origin === origin && loopbackHosts.has(url.hostname);
};

const isAllowedFrontendOrigin = (origin) => Boolean(origin) && (
  configuredFrontends().some((url) => url.origin === origin) || isDevelopmentOrigin(origin)
);

const getPasswordResetUrl = (token, origin) => {
  const frontends = configuredFrontends();
  const defaultFrontend = frontends[0];
  const requestedFrontend = frontends.find((url) => url.origin === origin);
  const useDevelopmentOrigin = isDevelopmentOrigin(origin) &&
    (!defaultFrontend || loopbackHosts.has(defaultFrontend.hostname));
  const localFallback = process.env.NODE_ENV === 'production' ? null : new URL('http://localhost:5173');
  const frontend = requestedFrontend || (useDevelopmentOrigin ? new URL(origin) : defaultFrontend) || localFallback;

  if (!frontend) {
    throw new Error('Set FRONTEND_URL to the website URL before sending account emails.');
  }

  frontend.pathname = frontend.pathname.replace(/\/+$/, '') + '/reset-password/' + encodeURIComponent(token);
  frontend.search = '';
  frontend.hash = '';
  return frontend.href;
};

module.exports = { isAllowedFrontendOrigin, getPasswordResetUrl };
