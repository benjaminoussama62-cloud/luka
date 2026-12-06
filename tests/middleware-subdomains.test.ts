import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";

const req = (url: string) => new NextRequest(new Request(url));
const loc = (r: Response) => r.headers.get("location");
const rw = (r: Response) => r.headers.get("x-middleware-rewrite");

describe("middleware — sous-domaines produits", () => {
  it("ayebamail.localhost/ réécrit vers /mail", () => {
    const r = middleware(req("http://ayebamail.localhost:3000/"));
    expect(rw(r)).toContain("/mail");
  });

  it("ayebamail.localhost/boite réécrit vers /mail/boite", () => {
    const r = middleware(req("http://ayebamail.localhost:3000/boite"));
    expect(rw(r)).toContain("/mail/boite");
  });

  it("ayebamail.localhost/mail/x retire le préfixe doublé", () => {
    const r = middleware(req("http://ayebamail.localhost:3000/mail/boite"));
    expect(loc(r)).toContain("/boite");
  });

  it("ayebamail.localhost/support reste sur le produit (support mail)", () => {
    const r = middleware(req("http://ayebamail.localhost:3000/support"));
    expect(rw(r)).toContain("/mail/support");
  });

  it("ayebamail.localhost/connexion redirige vers l'apex (SSO)", () => {
    const r = middleware(req("http://ayebamail.localhost:3000/connexion"));
    expect(loc(r)).toBe("http://localhost:3000/connexion");
  });

  it("ayebamail.localhost/mbongo/x redirige vers le sous-domaine mbongo", () => {
    const r = middleware(req("http://ayebamail.localhost:3000/mbongo/wallet"));
    expect(loc(r)).toContain("mbongo.localhost");
    expect(loc(r)).toContain("/wallet");
  });

  it("ayebamail.localhost/api/* passe sans réécriture", () => {
    const r = middleware(req("http://ayebamail.localhost:3000/api/mail/messages"));
    expect(rw(r)).toBeNull();
    expect(loc(r)).toBeNull();
  });

  it("mbongo.localhost/ réécrit vers /mbongo", () => {
    const r = middleware(req("http://mbongo.localhost:3000/"));
    expect(rw(r)).toContain("/mbongo");
  });

  it("developer.localhost/ réécrit vers /developers", () => {
    const r = middleware(req("http://developer.localhost:3000/"));
    expect(rw(r)).toContain("/developers");
  });

  it("sous-domaine inconnu → apex", () => {
    const r = middleware(req("http://foo.localhost:3000/ayebi"));
    expect(loc(r)).toBe("http://localhost:3000/ayebi");
  });

  it("www → apex 308", () => {
    const r = middleware(req("http://www.localhost:3000/ayebi"));
    expect(r.status).toBe(308);
  });

  it("apex /mail n'est PAS redirigé sans AYEBA_SUBDOMAIN_REDIRECT", () => {
    delete process.env.AYEBA_SUBDOMAIN_REDIRECT;
    const r = middleware(req("http://localhost:3000/mail"));
    expect(loc(r)).toBeNull();
    expect(rw(r)).toBeNull();
  });

  it("AYEBA_SUBDOMAIN_REDIRECT=1 : apex /mail/x → ayebamail.localhost/x", () => {
    process.env.AYEBA_SUBDOMAIN_REDIRECT = "1";
    try {
      const r = middleware(req("http://localhost:3000/mail/boite"));
      expect(loc(r)).toContain("ayebamail.localhost");
      expect(loc(r)).toContain("/boite");
      const r2 = middleware(req("http://localhost:3000/developers/console"));
      expect(loc(r2)).toContain("developer.localhost");
    } finally {
      delete process.env.AYEBA_SUBDOMAIN_REDIRECT;
    }
  });

  it("localhost/connexion n'est jamais réécrit", () => {
    const r = middleware(req("http://localhost:3000/connexion"));
    expect(rw(r)).toBeNull();
    expect(loc(r)).toBeNull();
  });
});
