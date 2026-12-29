import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, ChevronRight, FolderOpen, HeartHandshake } from "lucide-react";
import { CategoryTile, DocList, DocRow } from "@/components/DocRow";
import { DemoNote, EmptyState, Pending, sectionLink, SectionTitle } from "@/components/kit";
import { TopBar } from "@/components/TopBar";
import {
  byNewest,
  CATEGORIES,
  categoryOf,
  docsInCategory,
  expectsCorrection,
  findCategory,
  hasCorrection,
  yearRange,
  type Category,
} from "@/lib/categories";
import { useDocs, useDocsStatus } from "@/lib/docs";
import { isPending } from "@/lib/remote";
import { findUE, LEVEL_NAMES, semesterNumber, subjectInfo, subjectShort } from "@/lib/subjects";

/** /matieres/Topologie : les catégories. /matieres/Topologie?categorie=Examen : une catégorie. */
export const Route = createFileRoute("/matieres/$matiere")({
  validateSearch: (s: Record<string, unknown>): { categorie?: Category["type"] } => {
    const c = typeof s["categorie"] === "string" ? findCategory(s["categorie"]) : undefined;
    return c ? { categorie: c.type } : {};
  },
  head: ({ params }) => {
    const title = `${params.matiere} — Mon Espace Math`;
    const description = `Cours, TD, devoirs et examens corrigés de ${params.matiere} à l'UASZ.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: MatierePage,
});

function MatierePage() {
  const { matiere } = Route.useParams();
  const { categorie } = Route.useSearch();
  const status = useDocsStatus();
  const docs = useDocs();
  const category = findCategory(categorie);

  return (
    <>
      <TopBar
        title={category ? `${category.label} · ${subjectShort(matiere)}` : matiere}
        back={category ? { matiere } : "/"}
      />
      <main className="px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-4">
        {docs.length === 0 && isPending(status) ? (
          <Pending status={status} />
        ) : category ? (
          <CategoryDocs matiere={matiere} category={category} />
        ) : (
          <Categories matiere={matiere} />
        )}
        {status === "demo" && (
          <DemoNote>
            Documents fictifs de démonstration — pas de véritables annales de l'UASZ.
          </DemoNote>
        )}
      </main>
    </>
  );
}

/** Premier écran d'une matière : on choisit d'abord ce que l'on cherche. */
function Categories({ matiere }: { matiere: string }) {
  const docs = useDocs();
  const ue = findUE(matiere);
  const subject = subjectInfo(matiere);
  const SubjectIcon = subject.icon;
  // Du plus récent au plus ancien, toutes catégories confondues (les cours n'ont pas de correction).
  const items = CATEGORIES.flatMap((c) => docsInCategory(docs, matiere, c.type)).sort(byNewest);
  const corrected = items.filter((d) => hasCorrection(docs, d));
  const waiting = items.filter((d) => expectsCorrection(d) && !hasCorrection(docs, d)).length;

  return (
    <>
      {/* La tuile de l'accueil en grand : même symbole, même couleur. */}
      <div className={`flex items-center gap-3 rounded-3xl p-4 ${subject.tile}`}>
        {SubjectIcon ? (
          <SubjectIcon aria-hidden className="mx-2 h-12 w-12 shrink-0" />
        ) : (
          <span
            aria-hidden
            className="w-16 shrink-0 text-center font-serif text-[3.25rem] italic leading-none"
          >
            {subject.glyph ?? "∑"}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold leading-tight tracking-tight">{matiere}</h2>
          {ue && (
            <p className="mt-1 text-sm font-medium text-foreground/75">
              {[
                LEVEL_NAMES[ue.level],
                ue.semester && `Semestre ${semesterNumber(ue.level, ue.semester)}`,
                ue.option,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </div>
      </div>

      <ul className="mt-4 space-y-2.5">
        {CATEGORIES.map((c) => (
          <li key={c.type}>
            <CategoryCard matiere={matiere} category={c} />
          </li>
        ))}
      </ul>

      {items.length > 0 && (
        <section className="mt-4">
          <SectionTitle title={corrected.length > 0 ? "Déjà corrigés" : "Les plus récents"}>
            <Link to="/catalogue" search={{ matiere }} className={sectionLink}>
              Tout voir <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </SectionTitle>
          <ul className="space-y-2">
            {(corrected.length > 0 ? corrected : items).slice(0, 3).map((d) => (
              <DocRow key={d.id} d={d} category={categoryOf(docs, d)} />
            ))}
          </ul>
        </section>
      )}

      <div className="mt-5 flex gap-3 rounded-2xl bg-secondary p-4 text-secondary-foreground">
        <HeartHandshake aria-hidden className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="text-[0.9375rem] font-bold">
            {waiting > 0
              ? `${waiting} sujet${waiting > 1 ? "s attendent" : " attend"} une correction`
              : "Aidez à compléter cette matière"}
          </p>
          <p className="mt-1 text-sm leading-relaxed">
            {waiting > 0
              ? "Vous en avez une ? Partagez-la avec le bureau de l'Espace Math : elle servira à toute la promotion."
              : "Vous avez un cours, un TD ou un ancien sujet ? Partagez-le avec le bureau de l'Espace Math."}
          </p>
        </div>
      </div>
    </>
  );
}

/** Une catégorie sur toute la largeur : combien de documents, combien de corrigés, quelles années. */
function CategoryCard({ matiere, category: c }: { matiere: string; category: Category }) {
  const docs = useDocs();
  const list = docsInCategory(docs, matiere, c.type);
  const n = list.length;

  if (n === 0) {
    return (
      <div className="flex min-h-18 items-center gap-4 rounded-2xl border border-dashed border-input px-3 py-2 text-muted-foreground">
        <span className="grid h-14 w-16 shrink-0 place-items-center">
          <c.icon className="h-8 w-8" />
        </span>
        <div className="min-w-0">
          <p className="text-base font-bold leading-snug">{c.label}</p>
          <p className="text-sm">Rien pour l'instant</p>
        </div>
      </div>
    );
  }

  const isCourse = c.type === "Fiche de cours";
  const corrected = isCourse ? 0 : list.filter((d) => hasCorrection(docs, d)).length;
  const pages = list.reduce((sum, d) => sum + d.pages, 0);
  return (
    <Link
      to="/matieres/$matiere"
      params={{ matiere }}
      search={{ categorie: c.type }}
      className="press flex min-h-22 items-center gap-4 rounded-2xl bg-card p-3 shadow-card"
    >
      <CategoryTile type={c.type} className="h-16 w-16 rounded-2xl" />
      <div className="min-w-0 flex-1">
        <p className="text-base font-bold leading-snug">{c.label}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-sm">
          <span>
            {n} document{n > 1 ? "s" : ""}
          </span>
          {corrected > 0 && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap font-bold text-primary">
              <Check aria-hidden className="h-4 w-4" strokeWidth={3} />
              {corrected} corrigé{corrected > 1 ? "s" : ""}
            </span>
          )}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {[!isCourse && yearRange(list), `${pages} page${pages > 1 ? "s" : ""}`]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function CategoryDocs({ matiere, category }: { matiere: string; category: Category }) {
  const list = docsInCategory(useDocs(), matiere, category.type);
  if (list.length === 0) {
    return (
      <EmptyState
        icon={FolderOpen}
        title="Rien pour l'instant"
        hint="Le bureau de l'Espace Math ajoutera ces documents dès qu'il les aura."
      />
    );
  }
  return (
    <>
      <p className="mb-3 text-sm font-bold">
        {list.length} document{list.length > 1 ? "s" : ""}
      </p>
      <DocList docs={list} category={category.type} />
    </>
  );
}
