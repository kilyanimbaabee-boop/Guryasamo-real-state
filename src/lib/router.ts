import { useCallback, useEffect, useState } from 'react';

function getBasePrefix(): string {
  const base = import.meta.env.BASE_URL || '/';
  return base === '/' ? '' : base.replace(/\/+$/, '');
}

export function withBasePath(path: string): string {
  const prefix = getBasePrefix();
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (!prefix) return normalized;
  if (normalized === '/') return `${prefix}/`;
  if (normalized === prefix || normalized.startsWith(`${prefix}/`)) return normalized;
  return `${prefix}${normalized}`;
}

export function stripBasePath(pathname: string): string {
  const prefix = getBasePrefix();
  if (!prefix) return pathname || '/';
  if (pathname === prefix || pathname === `${prefix}/`) return '/';
  if (pathname.startsWith(`${prefix}/`)) {
    return pathname.slice(prefix.length) || '/';
  }
  return pathname || '/';
}

export function navigateTo(path: string) {
  const target = withBasePath(path);
  if (window.location.pathname + window.location.search === target) return;
  window.history.pushState({}, '', target);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}

export function useRouter() {
  const [locationState, setLocationState] = useState(() => ({
    pathname: stripBasePath(window.location.pathname),
    search: window.location.search,
  }));

  useEffect(() => {
    const onPop = () => {
      setLocationState({
        pathname: stripBasePath(window.location.pathname),
        search: window.location.search,
      });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string) => {
    navigateTo(to);
  }, []);

  return {
    pathname: locationState.pathname,
    search: locationState.search,
    navigate,
  };
}
