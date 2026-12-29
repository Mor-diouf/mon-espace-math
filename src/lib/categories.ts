import {
  CoursIcon,
  DevoirIcon,
  ExamenIcon,
  TdIcon,
  type CategoryIcon,
} from "@/components/category-icons";
import type { Doc } from "./docs";

/**
 * Les quatre catégories d'une matière. `type` est la valeur enregistrée dans la base ;
 * les classes sont écrites en entier pour que Tailwind les trouve.
 */
export type Category = {
  type: "Fiche de cours" | "TD" | "Devoir" | "Examen";
  /** Titre de la catégorie dans une matière. */
  label: string;
  /** Nom court pour le formulaire du bureau. */
  short: string;
  icon: CategoryIcon;
  tile: string;
};

export const CATEGORIES: readonly Category[] = [
  {
    type: "Fiche de cours",
    label: "Cours",
    short: "Cours",
    icon: CoursIcon,
    tile: "bg-s-analyse/13 text-s-analyse dark:bg-s-analyse/20",
  },
  {
    type: "TD",
    label: "TD et exercices",
    short: "TD",
    icon: TdIcon,
    tile: "bg-s-mesure/13 text-s-mesure dark:bg-s-mesure/20",
  },
  {
    type: "Devoir",
    label: "Devoirs et contrôles",
    short: "Devoir",
    icon: DevoirIcon,
    tile: "bg-s-calc/13 text-s-calc dark:bg-s-calc/20",
  },
  {
    type: "Examen",
    label: "Examens",
    short: "Examen",
    icon: ExamenIcon,
    tile: "bg-s-proba/13 text-s-proba dark:bg-s-proba/20",
  },
];

export type CategoryType = Category["type"];

const COURS = CATEGORIES[0] as Category;
export const findCategory = (type: string | undefined) => CATEGORIES.find((c) => c.type === type);

/** Le PDF contient à la fois le sujet et sa correction. */
export const isSelfCorrected = (d: Doc) => d.corrigeDe === d.id;

/** Corrections rangées par sujet, calculées une seule fois par version du catalogue. */
const cache = new WeakMap<Doc[], Map<string, Doc[]>>();
function correctionIndex(docs: Doc[]) {
  let index = cache.get(docs);
  if (!index) {
    index = new Map();
    for (const d of docs) {
      if (!d.corrigeDe || isSelfCorrected(d)) continue;
      const list = index.get(d.corrigeDe);
      if (list) list.push(d);
      else index.set(d.corrigeDe, [d]);
    }
    cache.set(docs, index);
  }
  return index;
}

const NONE: Doc[] = [];
/** Les corrections d'un sujet, dans un autre PDF (il peut y en avoir plusieurs). */
export const correctionsOf = (docs: Doc[], d: Doc) => correctionIndex(docs).get(d.id) ?? NONE;

/** Le sujet dont ce document est la correction, s'il est en ligne. */
export const sujetOf = (docs: Doc[], d: Doc) =>
  d.corrigeDe && !isSelfCorrected(d) ? docs.find((x) => x.id === d.corrigeDe) : undefined;

/** Un corrigé publié seul : son sujet n'est pas en ligne (ou se trouve dans le même PDF). */
export const isLoneCorrection = (docs: Doc[], d: Doc) => d.type === "Corrigé" && !sujetOf(docs, d);

/** L'étudiant y trouve-t-il une correction ? (étiquette verte des listes) */
export const hasCorrection = (docs: Doc[], d: Doc) =>
  d.type === "Corrigé" || isSelfCorrected(d) || correctionsOf(docs, d).length > 0;

/** Ce document attend-il une correction ? Un cours n'en a pas, un corrigé en est déjà une. */
export const expectsCorrection = (d: Doc) =>
  d.type === "TD" || d.type === "Devoir" || d.type === "Examen";

/**
 * Catégorie d'un document. Un corrigé suit son sujet ; s'il est publié seul,
 * c'est son titre qui indique où le ranger.
 */
export function categoryOf(docs: Doc[], d: Doc): CategoryType {
  if (d.type === "Corrigé") {
    const sujet = sujetOf(docs, d);
    if (sujet && sujet.type !== "Corrigé") return categoryOf(docs, sujet);
    if (/devoir|contr[oô]le/i.test(d.title)) return "Devoir";
    if (/examen|rattrapage|session/i.test(d.title)) return "Examen";
    return "TD";
  }
  return (findCategory(d.type) ?? COURS).type;
}

/** Le bureau n'a pas trouvé l'année sur le document : celle de la fiche n'est qu'un repère. */
export const isUndated = (d: Doc) => /année non indiquée/i.test(d.description);
export const yearLabel = (d: Doc) => (isUndated(d) ? "Sans date" : String(d.year));

/** Années couvertes par une liste : « 2016 à 2026 » (les documents sans date ne comptent pas). */
export function yearRange(docs: Doc[]) {
  const years = docs.filter((d) => !isUndated(d)).map((d) => d.year);
  if (years.length === 0) return "Sans date";
  const [first, last] = [Math.min(...years), Math.max(...years)];
  return first === last ? String(first) : `${first} à ${last}`;
}

const byTitle = (a: Doc, b: Doc) => a.title.localeCompare(b.title, "fr", { numeric: true });
/** De l'année la plus récente à la plus ancienne, les documents sans date à la fin. */
export const byNewest = (a: Doc, b: Doc) =>
  Number(isUndated(a)) - Number(isUndated(b)) || b.year - a.year || byTitle(a, b);

/**
 * Les documents d'une catégorie dans une matière. Les corrections reliées à un sujet n'y sont
 * pas : on les ouvre depuis leur sujet. Les cours suivent l'ordre des chapitres, le reste va
 * de l'année la plus récente à la plus ancienne (les documents sans date à la fin).
 */
export function docsInCategory(docs: Doc[], subject: string, type: CategoryType): Doc[] {
  return docs
    .filter((d) => d.subject === subject && !sujetOf(docs, d) && categoryOf(docs, d) === type)
    .sort(type === "Fiche de cours" ? byTitle : byNewest);
}
