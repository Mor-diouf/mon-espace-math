import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import {
  BookOpen,
  ChevronRight,
  CircleCheckBig,
  CircleCheck,
  CloudDownload,
  Clock,
  Download,
  FileQuestion,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import {
  CategoryTile,
  DocList,
  downloadSoon,
  OfflineButton,
  SubjectTile,
  useOfflineToggle,
} from "@/components/DocRow";
import { ActionBar, btnOutline, btnPrimary, DemoNote, EmptyState, Pending } from "@/components/kit";
import { barButton, TopBar } from "@/components/TopBar";
import {
  categoryOf,
  correctionsOf,
  expectsCorrection,
  isSelfCorrected,
  sujetOf,
  yearLabel,
} from "@/lib/categories";
import { DOCS, useDoc, useDocs, useDocsStatus, useFavorites, type Doc } from "@/lib/docs";
import { openStored, pdfName, savedPdfBytes } from "@/lib/offline";
import { loadPdfJs } from "@/lib/pdf";
import { isPending } from "@/lib/remote";
import { formatDate, subjectTile } from "@/lib/subjects";

export const Route = createFileRoute("/documents/$id")({
  head: ({ params }) => {
    const d = DOCS.find((x) => x.id === params.id);
    const title = d ? `${d.title} — Mon Espace Math` : "Document — Mon Espace Math";
    const description = d?.description ?? "Document de l'Espace Math de l'UASZ.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: DocumentPage,
});

function DocumentPage() {
  const { id } = Route.useParams();
  const d = useDoc(id);
  const status = useDocsStatus();
  const [favs, toggleFav] = useFavorites();
  const fav = d ? favs.includes(d.id) : false;

  if (!d && isPending(status)) {
    return (
      <>
        <TopBar title="Document" back="/catalogue" />
        <Pending status={status} />
      </>
    );
  }
  if (!d) {
    return (
      <>
        <TopBar title="Document" back="/catalogue" />
        <EmptyState
          icon={FileQuestion}
          title="Document introuvable"
          hint="Il a peut-être été retiré par le bureau."
        >
          <Link to="/catalogue" className={btnPrimary}>
            Voir le catalogue
          </Link>
        </EmptyState>
      </>
    );
  }

  const onFav = () => {
    toggleFav(d.id);
    toast(fav ? "Retiré des favoris" : "Ajouté aux favoris");
  };

  return (
    <>
      <TopBar
        title={`${d.type} · ${d.level}`}
        back="/catalogue"
        right={
          <button
            aria-label={fav ? "Retirer des favoris" : "Ajouter aux favoris"}
            aria-pressed={fav}
            onClick={onFav}
            className={barButton}
          >
            <Star className={`h-6 w-6 ${fav ? "fill-lime text-lime" : ""}`} />
          </button>
        }
      />
      <DocDetail d={d} demo={status === "demo"} />
    </>
  );
}

function DocDetail({ d, demo }: { d: Doc; demo: boolean }) {
  const [off, toggleOffline] = useOfflineToggle();
  const saved = off.includes(d.id);
  const downloadUrl = d.fileUrl && `${d.fileUrl}?download=${encodeURIComponent(pdfName(d))}`;
  // Document gardé hors ligne : on ouvre la copie du téléphone (sans réseau, sans consommer de données).
  const downloadFromPhone = (e: MouseEvent) => {
    if (!saved || !d.fileUrl) return;
    e.preventDefault();
    void openStored(d, true).then((ok) => {
      if (!ok && downloadUrl) location.assign(downloadUrl);
    });
  };
  // Même matière et même catégorie ; les corrections se trouvent sur la fiche de leur sujet.
  const docs = useDocs();
  const category = categoryOf(docs, d);
  const sujet = sujetOf(docs, d);
  const related = docs
    .filter(
      (x) =>
        x.id !== d.id &&
        x.id !== sujet?.id &&
        x.subject === d.subject &&
        !sujetOf(docs, x) &&
        categoryOf(docs, x) === category,
    )
    .slice(0, 3);

  // Sans fichier (démonstration, ou fiche publiée sans PDF), les boutons expliquent pourquoi.
  const read = () =>
    demo
      ? toast("Lecteur PDF bientôt disponible", {
          description: "Il s'ouvrira ici dès que les vrais documents seront en ligne.",
        })
      : toast("Le PDF de ce document n'est pas encore en ligne");

  return (
    <>
      <main className="px-4 pb-action pt-4">
        <PdfPreview d={d} demo={demo} />

        <div className="mt-5">
          <span
            className={`inline-flex h-7 items-center gap-1.5 rounded-full pl-1 pr-3 text-xs font-bold ${subjectTile(d.subject)}`}
          >
            <SubjectTile
              subject={d.subject}
              className="h-5 w-5 rounded-full bg-transparent! text-sm"
            />
            {d.subject}
          </span>
          <h2 className="mt-2 text-[1.375rem] font-extrabold leading-snug tracking-tight">
            {d.title}
          </h2>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">
            {d.description}
          </p>
        </div>

        <CorrectionSection d={d} docs={docs} />

        <dl className="mt-5 grid grid-cols-4 divide-x divide-border rounded-2xl bg-card py-3 text-center shadow-card">
          {[
            ["Année", yearLabel(d)],
            ["Pages", String(d.pages)],
            ["Taille", d.size],
            ["Publié", formatDate(d.date).replace(/ \d{4}$/, "")],
          ].map(([k, v]) => (
            <div key={k} className="px-1">
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="mt-0.5 text-sm font-bold">{v}</dd>
            </div>
          ))}
        </dl>

        {d.fileUrl ? (
          <a href={downloadUrl} onClick={downloadFromPhone} className={`${btnOutline} mt-3 w-full`}>
            <Download className="h-5 w-5" />
            Télécharger le PDF
          </a>
        ) : (
          <button onClick={demo ? downloadSoon : read} className={`${btnOutline} mt-3 w-full`}>
            <Download className="h-5 w-5" />
            Télécharger le PDF
          </button>
        )}

        <section className="mt-7">
          <h3 className="text-lg font-bold">Notions abordées</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Touchez une notion pour voir les autres documents qui en parlent.
          </p>
          <div className="mt-3 flex flex-wrap gap-x-2 gap-y-3">
            {d.notions.map((n) => (
              <Link
                key={n}
                to="/catalogue"
                search={{ q: n }}
                className="press hit flex h-10 items-center rounded-full bg-secondary px-4 text-sm font-semibold text-secondary-foreground"
              >
                {n}
              </Link>
            ))}
          </div>
        </section>

        {related.length > 0 && (
          <section className="mt-7">
            <h3 className="mb-3 text-lg font-bold">Dans la même matière</h3>
            <DocList docs={related} />
          </section>
        )}

        {demo && !d.local && (
          <DemoNote>
            Document fictif de démonstration — pas une véritable annale de l'UASZ.
          </DemoNote>
        )}
      </main>

      <ActionBar>
        {d.fileUrl ? (
          <Link to="/documents/$id/lire" params={{ id: d.id }} className={`${btnPrimary} flex-1`}>
            <BookOpen className="h-5 w-5" />
            Lire le document
          </Link>
        ) : (
          <button onClick={read} className={`${btnPrimary} flex-1`}>
            <BookOpen className="h-5 w-5" />
            Lire le document
          </button>
        )}
        <button
          aria-label={saved ? "Retirer des documents hors ligne" : "Garder hors ligne"}
          aria-pressed={saved}
          onClick={() => toggleOffline(d)}
          className={`press grid h-13 w-13 shrink-0 place-items-center rounded-full ${saved ? "bg-primary/12 text-primary" : "bg-secondary text-secondary-foreground"}`}
        >
          {saved ? <CircleCheck className="h-6 w-6" /> : <CloudDownload className="h-6 w-6" />}
        </button>
      </ActionBar>
    </>
  );
}

const cardRow = "press-row flex min-h-16 min-w-0 flex-1 items-center gap-3 py-3 pl-4 pr-2";

/**
 * Sous un sujet : sa correction, qui s'ouvre directement dans le lecteur, ou l'annonce
 * qu'elle n'est pas encore là. Sous une correction : le retour vers son sujet.
 */
function CorrectionSection({ d, docs }: { d: Doc; docs: Doc[] }) {
  const sujet = sujetOf(docs, d);
  if (sujet) {
    return (
      <div className="mt-5 flex overflow-hidden rounded-2xl bg-card shadow-card">
        <Link to="/documents/$id" params={{ id: sujet.id }} className={cardRow}>
          <CategoryTile type={categoryOf(docs, sujet)} className="h-10 w-10 rounded-xl" />
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-bold">Voir le sujet</span>
            <span className="block truncate text-xs text-muted-foreground">{sujet.title}</span>
          </span>
          <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
        </Link>
      </div>
    );
  }
  if (!expectsCorrection(d)) return null;

  if (isSelfCorrected(d)) {
    return (
      <p className="mt-5 flex min-h-16 items-center gap-3 rounded-2xl bg-primary/12 px-4 py-3 text-[0.9375rem] font-bold text-primary">
        <CircleCheckBig aria-hidden className="h-6 w-6 shrink-0" />
        La correction est dans ce document
      </p>
    );
  }

  const corrections = correctionsOf(docs, d);
  if (corrections.length === 0) {
    return (
      <div className="mt-5 flex min-h-16 items-center gap-3 rounded-2xl border border-dashed border-input px-4 py-3 text-muted-foreground">
        <Clock aria-hidden className="h-6 w-6 shrink-0" />
        <p className="text-[0.9375rem] font-semibold">Correction pas encore disponible</p>
      </div>
    );
  }
  return (
    <ul className="mt-5 space-y-2">
      {corrections.map((c) => (
        <li key={c.id} className="flex items-stretch overflow-hidden rounded-2xl bg-primary/12">
          <Link
            to={c.fileUrl ? "/documents/$id/lire" : "/documents/$id"}
            params={{ id: c.id }}
            className={cardRow}
          >
            <CircleCheckBig aria-hidden className="h-6 w-6 shrink-0 text-primary" />
            <span className="min-w-0 flex-1">
              <span className="block text-[0.9375rem] font-bold text-primary">
                Voir la correction
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {/* Avec plusieurs corrections, le titre dit laquelle ouvrir. */}
                {corrections.length > 1 || !c.title.startsWith(`${d.title} — Corrigé`)
                  ? c.title
                  : "PDF"}{" "}
                · {c.pages} page{c.pages > 1 ? "s" : ""}
              </span>
            </span>
            <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-primary" />
          </Link>
          <OfflineButton d={c} />
        </li>
      ))}
    </ul>
  );
}

/**
 * Cadre du texte sur la page dessinée : les marges blanches sont ignorées.
 * Seule la moitié haute de la page compte, puisque l'extrait n'en montre que le début.
 * Renvoie null si la page semble vide.
 */
function contentBox(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const rows = Math.floor(height / 2);
  const px = ctx.getImageData(0, 0, width, rows).data;
  let left = width;
  let right = -1;
  let top = -1;
  for (let yy = 0; yy < rows; yy++) {
    for (let xx = 0; xx < width; xx++) {
      const i = (yy * width + xx) * 4;
      // Un pixel « écrit » : nettement plus foncé que le blanc du papier.
      if ((px[i] ?? 255) + (px[i + 1] ?? 255) + (px[i + 2] ?? 255) < 600) {
        if (top < 0) top = yy;
        if (xx < left) left = xx;
        if (xx > right) right = xx;
      }
    }
  }
  return right < 0 ? null : { left, right, top };
}

/**
 * Extrait du document : le haut de sa première page, dessiné sur le téléphone avec le lecteur PDF.
 * Sans copie hors ligne, seuls les morceaux du fichier utiles à la page 1 sont téléchargés.
 * Tant que l'extrait n'est pas prêt (ou sans PDF, ou sans réseau), un dessin le remplace.
 */
function PdfPreview({ d, demo }: { d: Doc; demo: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const url = d.fileUrl;

  useEffect(() => {
    setReady(false);
    if (!url) return;
    let cancelled = false;
    let pdf: PDFDocumentProxy | null = null;
    let task: RenderTask | null = null;
    (async () => {
      try {
        const [pdfjs, saved] = await Promise.all([loadPdfJs(), savedPdfBytes(url)]);
        // Le service worker renvoie la copie entière d'un PDF gardé : on la lit donc directement.
        pdf = await pdfjs.getDocument(
          saved
            ? { data: saved }
            : { url, disableAutoFetch: true, disableStream: true, rangeChunkSize: 65536 },
        ).promise;
        const page = await pdf.getPage(1);
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (cancelled || !canvas || !ctx) return;
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        const fit = w / page.getViewport({ scale: 1 }).width;

        // 1er passage, en petit et hors écran : où se trouve le texte sur la page ?
        const probe = document.createElement("canvas");
        const probeVp = page.getViewport({ scale: fit });
        probe.width = Math.floor(probeVp.width);
        probe.height = Math.floor(probeVp.height);
        const probeCtx = probe.getContext("2d", { willReadFrequently: true });
        if (!probeCtx) return;
        probeCtx.fillStyle = "#fff";
        probeCtx.fillRect(0, 0, probe.width, probe.height);
        task = page.render({ canvasContext: probeCtx, viewport: probeVp });
        await task.promise;
        if (cancelled) return;
        const box = contentBox(probeCtx, probe.width, probe.height);

        // 2e passage : la page agrandie pour que le texte remplisse la largeur de la feuille.
        const PAD = 10;
        const zoom = box ? Math.min(Math.max(w / (box.right - box.left + 2 * PAD), 1), 1.8) : 1;
        const x = box ? Math.min(0, -(box.left - PAD) * zoom) : 0;
        const y = box ? Math.min(0, -(box.top - PAD) * zoom) : 0;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        task = page.render({
          canvasContext: ctx,
          viewport: page.getViewport({ scale: fit * zoom }),
          transform: [dpr, 0, 0, dpr, x * dpr, y * dpr],
        });
        await task.promise;
        if (!cancelled) setReady(true);
      } catch {
        /* pas de réseau, ou PDF illisible : le dessin de remplacement reste affiché */
      } finally {
        void pdf?.destroy();
        pdf = null;
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
      void pdf?.destroy();
    };
  }, [url]);

  const pages = `${d.pages} page${d.pages > 1 ? "s" : ""}`;
  const figure = (
    <figure className="relative overflow-hidden rounded-2xl bg-secondary">
      <div className="relative mx-auto mt-5 h-56 w-4/5 max-w-80 overflow-hidden rounded-t-md bg-white shadow-lg">
        <div
          aria-hidden
          className={`px-5 pt-5 text-neutral-800 transition-opacity duration-300 ${ready ? "opacity-0" : ""}`}
        >
          <p className="text-center text-[0.5rem] font-semibold uppercase tracking-widest opacity-60">
            UASZ · Département de Mathématiques
          </p>
          <p className="mt-2 line-clamp-2 text-center font-serif text-sm font-semibold leading-tight">
            {d.title}
          </p>
          <p className="mt-1 text-center text-[0.5rem] opacity-60">
            {d.level} · {d.year}
          </p>
          <div className="mt-4 space-y-2">
            {[92, 100, 85, 96, 60, 88, 74].map((w, i) => (
              <div key={i} className="h-1 rounded bg-neutral-800/15" style={{ width: `${w}%` }} />
            ))}
          </div>
        </div>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Extrait de la première page de « ${d.title} »`}
          aria-hidden={!ready}
          className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${ready ? "opacity-100" : "opacity-0"}`}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-linear-to-t from-white to-transparent"
        />
      </div>
      <span
        aria-hidden
        className="absolute right-3 top-3 rounded bg-pdf px-1.5 py-0.5 text-xs font-bold text-white"
      >
        PDF
      </span>
      <figcaption className="bg-card/70 py-2 text-center text-xs text-muted-foreground">
        {ready
          ? `Extrait de la page 1 · ${pages} · Touchez pour lire`
          : `${demo ? "Aperçu de démonstration" : "PDF"} · ${pages}`}
      </figcaption>
    </figure>
  );

  return url ? (
    <Link to="/documents/$id/lire" params={{ id: d.id }} className="press block rounded-2xl">
      {figure}
    </Link>
  ) : (
    figure
  );
}
