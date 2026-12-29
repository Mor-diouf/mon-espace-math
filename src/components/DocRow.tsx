import { Link } from "@tanstack/react-router";
import { Check, CircleCheck, CloudDownload } from "lucide-react";
import { toast } from "sonner";
import { findCategory, hasCorrection, yearLabel } from "@/lib/categories";
import { type Doc, useDocs, useDocsStatus, useOffline } from "@/lib/docs";
import { forgetDoc, storeDoc } from "@/lib/offline";
import { offlineStore } from "@/lib/store";
import { subjectInfo, subjectShort } from "@/lib/subjects";

/** Tuile carrée à la couleur de la matière, avec son glyphe. C'est elle qui permet de repérer un document d'un coup d'œil. */
export function SubjectTile({
  subject,
  className = "h-12 w-12 rounded-xl text-2xl",
}: {
  subject: string;
  className?: string;
}) {
  const s = subjectInfo(subject);
  const Icon = s.icon;
  return (
    <div aria-hidden className={`grid shrink-0 place-items-center ${s.tile} ${className}`}>
      {Icon ? (
        <Icon className="h-[50%] w-[50%]" />
      ) : (
        <span className="font-serif italic leading-none">{s.glyph ?? "∑"}</span>
      )}
    </div>
  );
}

export function downloadSoon() {
  toast("Téléchargement bientôt disponible", {
    description: "Les vrais PDF seront ajoutés par le bureau de l'Espace Math.",
  });
}

/**
 * Bascule « hors ligne » avec un message de confirmation.
 * Quand le document a un PDF, il est réellement enregistré sur le téléphone.
 */
export function useOfflineToggle() {
  const [off, toggle] = useOffline();
  const demo = useDocsStatus() === "demo";
  const toggleOffline = (d: Doc) => {
    const wasSaved = off.includes(d.id);
    toggle(d.id);
    if (wasSaved) {
      void forgetDoc(d);
      toast("Retiré des documents hors ligne");
      return;
    }
    if (!d.fileUrl) {
      toast("Ajouté à vos documents hors ligne", {
        description: demo
          ? "Démo : le fichier sera réellement enregistré quand les vrais PDF seront en ligne."
          : "Le PDF de ce document n'est pas encore en ligne : seule la fiche est gardée.",
      });
      return;
    }
    toast.promise(storeDoc(d), {
      loading: "Enregistrement sur ce téléphone…",
      success: {
        message: "Enregistré sur ce téléphone",
        description: "Vous pourrez l'ouvrir sans connexion, depuis « Mes documents ».",
      },
      error: () => {
        offlineStore.set((cur) => cur.filter((x) => x !== d.id));
        return {
          message: "Le PDF n'a pas pu être enregistré",
          description: "Vérifiez votre connexion, puis réessayez.",
        };
      },
    });
  };
  return [off, toggleOffline] as const;
}

/** Tuile à la couleur d'une catégorie (cours, TD, devoir, examen), avec son icône. */
export function CategoryTile({
  type,
  className = "h-12 w-12 rounded-xl",
}: {
  type: string;
  className?: string;
}) {
  const c = findCategory(type);
  if (!c) return null;
  const Icon = c.icon;
  return (
    <div aria-hidden className={`grid shrink-0 place-items-center ${c.tile} ${className}`}>
      <Icon className="h-[52%] w-[52%] fill-inherit" strokeWidth={1.75} />
    </div>
  );
}

/** Bouton « garder hors ligne » au bout d'une ligne. */
export function OfflineButton({ d }: { d: Doc }) {
  const [off, toggleOffline] = useOfflineToggle();
  const saved = off.includes(d.id);
  return (
    <button
      aria-label={
        saved
          ? `Retirer « ${d.title} » des documents hors ligne`
          : `Garder « ${d.title} » hors ligne`
      }
      aria-pressed={saved}
      onClick={() => toggleOffline(d)}
      className="press-row grid w-13 shrink-0 place-items-center"
    >
      {saved ? (
        <CircleCheck className="h-6 w-6 text-primary" />
      ) : (
        <CloudDownload className="h-6 w-6 text-muted-foreground" />
      )}
    </button>
  );
}

/**
 * Ligne de document de 72 px : la tuile de matière, le titre, une ligne d'infos,
 * et une seule action à droite (garder hors ligne). Le reste est sur la fiche du document.
 * `category` : la liste est déjà celle d'une matière, on ne répète donc que l'utile.
 */
export function DocRow({ d, category }: { d: Doc; category?: string }) {
  const corrected = hasCorrection(useDocs(), d);
  const pages = `${d.pages} page${d.pages > 1 ? "s" : ""}`;
  return (
    <li className="flex items-stretch overflow-hidden rounded-2xl bg-card shadow-card">
      <Link
        to="/documents/$id"
        params={{ id: d.id }}
        className="press-row flex min-w-0 flex-1 items-center gap-3 py-3 pl-3 pr-1"
      >
        {category ? <CategoryTile type={category} /> : <SubjectTile subject={d.subject} />}
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[0.9375rem] font-semibold leading-snug">{d.title}</p>
          <div className="mt-0.5 flex items-center gap-2">
            <p className="min-w-0 truncate text-xs text-muted-foreground">
              {category ? (
                `${yearLabel(d)} · ${pages}`
              ) : (
                <>
                  <span className="font-bold text-foreground/85">{d.type}</span> ·{" "}
                  {subjectShort(d.subject)} · {d.level} · {yearLabel(d)}
                </>
              )}
            </p>
            {corrected && (category || d.type !== "Corrigé") && (
              <span className="inline-flex h-5 shrink-0 items-center gap-0.5 rounded-full bg-primary/12 pl-1 pr-2 text-xs font-bold text-primary">
                <Check aria-hidden className="h-3.5 w-3.5" strokeWidth={3} />
                Corrigé
              </span>
            )}
          </div>
        </div>
      </Link>
      <OfflineButton d={d} />
    </li>
  );
}

export function DocList({ docs, category }: { docs: Doc[]; category?: string }) {
  return (
    <ul className="space-y-2">
      {docs.map((d) => (
        <DocRow key={d.id} d={d} {...(category ? { category } : {})} />
      ))}
    </ul>
  );
}
