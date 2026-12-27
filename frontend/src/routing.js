import { useCallback, useEffect, useState } from "react";

// Hash routes: #/page/segment/segment?key=value. Each in-app navigation is a browser history entry, so the
// browser's Back button walks the same path as the app's own Back buttons. Entries carry their
// position in history.state so the app knows what the previous entry was.

const stack = [];

function readPath() {
  return window.location.hash.replace(/^#\/?/, "");
}

function currentIndex() {
  return Number.isInteger(window.history.state?.routeIndex) ? window.history.state.routeIndex : 0;
}

/** "patients/12/sessions?status=review" -> { page, segments, query }. Unknown pages fall back. */
export function parseRoute(path, pages, fallback = pages[0]) {
  const [pathname, search = ""] = path.split("?");
  const [page, ...segments] = pathname.split("/").filter(Boolean);
  const query = Object.fromEntries(new URLSearchParams(search));
  return pages.includes(page) ? { page, segments, query } : { page: fallback, segments: [], query: {} };
}

/** The page and its first segment: "patients/12/sessions?x=1" -> "patients/12". */
function screenOf(path) {
  return path.split("?")[0].split("/").slice(0, 2).join("/");
}

/** The current route, and navigate(path, { replace }) / goBack(parentPath) to move between routes. */
export function useRoute(pages) {
  const [path, setPath] = useState(() => {
    const initial = readPath();
    stack[currentIndex()] = initial;
    return initial;
  });

  useEffect(() => {
    const sync = () => {
      const next = readPath();
      stack[currentIndex()] = next;
      setPath(next);
    };
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  const navigate = useCallback((next, { replace = false } = {}) => {
    const previous = readPath();
    if (next === previous) return;
    const index = replace ? currentIndex() : currentIndex() + 1;
    const method = replace ? "replaceState" : "pushState";
    window.history[method]({ ...window.history.state, routeIndex: index }, "", `#/${next}`);
    stack[index] = next;
    stack.length = index + 1;
    // A new screen starts at its top; tabs and filters within a screen keep the scroll position.
    if (screenOf(next) !== screenOf(previous)) document.documentElement.scrollTop = 0;
    setPath(next);
  }, []);

  // Back to the parent screen: through browser history when that is where the user came from
  // (whatever its filters were), so the browser's Forward still works; otherwise straight to the parent.
  const goBack = useCallback(
    (parent) => {
      const index = currentIndex();
      if (index > 0 && stack[index - 1]?.split("?")[0] === parent) window.history.back();
      else navigate(parent, { replace: true });
    },
    [navigate],
  );

  return { route: parseRoute(path, pages), navigate, goBack };
}
