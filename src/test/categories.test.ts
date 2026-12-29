import { describe, expect, it } from "vitest";
import {
  categoryOf,
  correctionsOf,
  docsInCategory,
  hasCorrection,
  sujetOf,
} from "@/lib/categories";
import type { Doc } from "@/lib/docs";

const doc = (id: string, type: string, title: string, more: Partial<Doc> = {}): Doc => ({
  id,
  title,
  level: "L3",
  subject: "Topologie",
  type,
  year: 2025,
  size: "0,1 Mo",
  pages: 1,
  date: "2026-12-29",
  notions: [],
  description: "",
  ...more,
});

const sujet = doc("s", "Examen", "Examen 2024-2025");
const corrige = doc("c", "Corrigé", "Examen 2024-2025 — Corrigé", { corrigeDe: "s" });
const seul = doc("d", "Corrigé", "Devoir 2022-2023 — Corrigé", { year: 2023 });
const orphelin = doc("o", "Corrigé", "Exercices — Corrigé", { corrigeDe: "retiré" });
const complet = doc("m", "Examen", "Examen 2025-2026", { corrigeDe: "m", year: 2026 });
const attente = doc("a", "Examen", "Rattrapage 2024-2025");
const docs = [sujet, corrige, seul, orphelin, complet, attente];

describe("Catégories d'une matière", () => {
  it("relie une correction à son sujet", () => {
    expect(correctionsOf(docs, sujet)).toEqual([corrige]);
    expect(sujetOf(docs, corrige)).toBe(sujet);
  });

  it("montre le sujet, pas sa correction, de l'année la plus récente à la plus ancienne", () => {
    expect(docsInCategory(docs, "Topologie", "Examen")).toEqual([complet, sujet, attente]);
  });

  it("garde visible une correction sans sujet, rangée d'après son titre", () => {
    expect(categoryOf(docs, seul)).toBe("Devoir");
    expect(docsInCategory(docs, "Topologie", "Devoir")).toEqual([seul]);
    expect(docsInCategory(docs, "Topologie", "TD")).toEqual([orphelin]);
  });

  it("signale les documents corrigés, y compris sujet et correction dans le même PDF", () => {
    expect([sujet, complet, seul].every((d) => hasCorrection(docs, d))).toBe(true);
    expect(hasCorrection(docs, attente)).toBe(false);
  });
});
