import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, FolderOpen } from "lucide-react";
import { DocList, SubjectTile } from "@/components/DocRow";
import { DemoNote, EmptyState, Pending, sectionLink } from "@/components/kit";
import { TopBar } from "@/components/TopBar";
import { CATEGORIES, docsInCategory, findCategory, type Category } from "@/lib/categories";
import { useDocs, useDocsStatus } from "@/lib/docs";
import { isPending } from "@/lib/remote";
import { findUE, LEVEL_NAMES, semesterNumber, subjectShort } from "@/lib/subjects";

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
  const total = docs.filter((d) => d.subject === matiere).length;

  return (
    <>
      <div className="flex items-center gap-4 rounded-3xl bg-card p-4 shadow-card">
        <SubjectTile subject={matiere} className="h-16 w-16 rounded-2xl text-[2rem]" />
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold leading-tight tracking-tight">{matiere}</h2>
          {ue && (
            <p className="mt-1 text-sm text-muted-foreground">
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

      {/* Les quatre catégories côte à côte, comme les tuiles des matières sur l'accueil. */}
      <ul className="mt-4 grid grid-cols-4 gap-2">
        {CATEGORIES.map((c) => {
          const n = docsInCategory(docs, matiere, c.type).length;
          const Icon = c.icon;
          const content = (
            <>
              <Icon aria-hidden className="h-7 w-7 fill-inherit" strokeWidth={1.75} />
              <span aria-hidden className="text-[0.8125rem] font-bold leading-none">
                {c.plural}
              </span>
              <span aria-hidden className="text-xs font-semibold leading-none opacity-80">
                {n === 0 ? "Aucun" : `${n} doc${n > 1 ? "s" : ""}`}
              </span>
            </>
          );
          const shape =
            "flex h-24 flex-col items-center justify-center gap-1.5 rounded-2xl px-1 text-center";
          return (
            <li key={c.type}>
              {n === 0 ? (
                <div
                  role="img"
                  aria-label={`${c.label} : aucun document pour l'instant`}
                  className={`${shape} border border-dashed border-input fill-transparent text-muted-foreground`}
                >
                  {content}
                </div>
              ) : (
                <Link
                  to="/matieres/$matiere"
                  params={{ matiere }}
                  search={{ categorie: c.type }}
                  aria-label={`${c.label} : ${n} document${n > 1 ? "s" : ""}`}
                  className={`press ${shape} ${c.tile}`}
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>

      {total > 0 && (
        <div className="mt-3 flex justify-center">
          <Link to="/catalogue" search={{ matiere }} className={sectionLink}>
            Rechercher dans cette matière <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        </div>
      )}
    </>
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
