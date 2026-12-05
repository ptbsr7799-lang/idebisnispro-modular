"use client";

import { useCallback, useEffect, useState } from "react";

export default function HomePage() {
  const [templateUrl, setTemplateUrl] = useState("/template.html");

  // Teruskan parameter artikel dan ebook ke frontend HTML.
  const syncTemplateUrl = useCallback(() => {
    const currentParams = new URLSearchParams(window.location.search);
    const forwardedParams = new URLSearchParams();

    const article = currentParams.get("article");
    const news = currentParams.get("news");
    const ebook = currentParams.get("ebook");
    const action = currentParams.get("action");
    const view = currentParams.get("view");

    if (article) forwardedParams.set("article", article);
    if (news) forwardedParams.set("news", news);
    if (ebook) forwardedParams.set("ebook", ebook);
    if (action && ebook) forwardedParams.set("action", action);
    if (view === "dashboard" || view === "ebook") forwardedParams.set("view", view);

    const query = forwardedParams.toString();

    setTemplateUrl(
      query ? `/template.html?${query}` : "/template.html"
    );
  }, []);

  useEffect(() => {
    syncTemplateUrl();

    const handlePopState = () => {
      syncTemplateUrl();
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;

      if (event.data?.type === "IDEBISNISPRO_ARTICLE") {
        const slug = event.data.slug;

        if (typeof slug !== "string" || !slug.trim()) return;

        const url = new URL(window.location.href);
        url.searchParams.set("article", slug);

        window.history.pushState(
          { articleSlug: slug },
          "",
          url.pathname + url.search + url.hash
        );

        return;
      }

      if (event.data?.type === "IDEBISNISPRO_NEWS") {
        const slug = event.data.slug;
        if (typeof slug !== "string" || !slug.trim()) return;

        const url = new URL(window.location.href);
        url.searchParams.set("news", slug);
        url.searchParams.delete("article");

        window.history.pushState(
          { newsSlug: slug },
          "",
          url.pathname + url.search + url.hash
        );
        return;
      }

      if (
        event.data?.type === "IDEBISNISPRO_CLEAR_ARTICLE" ||
        event.data?.type === "IDEBISNISPRO_CLEAR_NEWS"
      ) {
        const url = new URL(window.location.href);
        const key = event.data.type === "IDEBISNISPRO_CLEAR_NEWS" ? "news" : "article";

        if (url.searchParams.has(key)) {
          url.searchParams.delete(key);
          window.history.replaceState(
            window.history.state,
            "",
            url.pathname + url.search + url.hash
          );
        }
      }
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("message", handleMessage);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("message", handleMessage);
    };
  }, [syncTemplateUrl]);

  return (
    <main className="template-shell" aria-label="IdeBisnisPro website">
      <iframe
        key={templateUrl}
        className="template-frame"
        src={templateUrl}
        title="IdeBisnisPro - template HTML asli"
        allow="clipboard-read; clipboard-write"
      />
    </main>
  );
}