"use client";

import { useMemo, useState, type MouseEvent } from "react";
import DOMPurify from "dompurify";
import { openExternal } from "@/lib/mobile-app";

/**
 * Rendu HTML d'un mail externe (newsletters, mails riches — TunnelBear & co).
 * - DOMPurify : scripts/iframes/forms/handlers supprimés — un mail ne peut
 *   pas exécuter de JS dans la webmail.
 * - Images distantes bloquées par défaut (pas de pixel de pistage), bouton
 *   « Afficher les images » pour les charger.
 * - Liens : ouverts via openExternal → SFSafariViewController dans l'app iOS,
 *   nouvel onglet sur le web.
 */
export function MailHtmlBody({ html }: { html: string }) {
  const [showImages, setShowImages] = useState(false);

  const { clean, blockedImages } = useMemo(() => {
    let blocked = 0;
    const purified = DOMPurify.sanitize(html, {
      FORBID_TAGS: [
        "script", "iframe", "object", "embed", "form", "input", "button",
        "select", "textarea", "meta", "link", "base", "style", "noscript",
        "applet", "frame", "frameset", "svg", "math",
      ],
      FORBID_ATTR: ["srcdoc", "formaction", "background", "dynsrc", "lowsrc"],
      ALLOW_DATA_ATTR: false,
    }) as unknown as string;

    const body = showImages
      ? purified
      : purified.replace(
          /<img([^>]*?)\ssrc=(?:"https?:[^"]*"|'https?:[^']*'|https?:[^\s>]+)([^>]*)>/gi,
          (match) => {
            blocked++;
            return match.replace(/\ssrc=/, " data-blocked-src=");
          },
        );
    return { clean: body, blockedImages: blocked };
  }, [html, showImages]);

  function onClick(e: MouseEvent) {
    const a = (e.target as HTMLElement).closest("a");
    if (!a) return;
    const href = a.getAttribute("href") || "";
    e.preventDefault();
    e.stopPropagation();
    if (/^https?:/i.test(href)) openExternal(href);
  }

  return (
    <div className="mail-html-wrap">
      {!showImages && blockedImages > 0 && (
        <div className="mail-html-imgnote">
          <span>{blockedImages} image{blockedImages > 1 ? "s" : ""} distante{blockedImages > 1 ? "s" : ""} bloquée{blockedImages > 1 ? "s" : ""}</span>
          <button type="button" onClick={() => setShowImages(true)}>
            Afficher les images
          </button>
        </div>
      )}
      <div className="mail-html-frame" onClick={onClick} dangerouslySetInnerHTML={{ __html: clean }} />
    </div>
  );
}
