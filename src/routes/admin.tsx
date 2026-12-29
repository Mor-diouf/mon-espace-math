import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ChevronDown,
  FileCheck2,
  FilePlus2,
  FileText,
  LogIn,
  Megaphone,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { btnOutline, btnPrimary, Pending, SearchField, Segmented } from "@/components/kit";
import { TopBar } from "@/components/TopBar";
import { CatMedallion } from "@/components/CatBadge";
import { addAnnonce, ANNONCE_CATS, removeAnnonce, useAnnonces } from "@/lib/annonces";
import { recheckAuth, signIn, signOut, useAuth } from "@/lib/auth";
import {
  CATEGORIES,
  expectsCorrection,
  hasCorrection,
  isLoneCorrection,
  type CategoryType,
} from "@/lib/categories";
import {
  addDoc,
  filterDocs,
  linkCorrection,
  MAX_PDF_BYTES,
  removeDoc,
  useDocs,
  useDocsStatus,
  type Doc,
  type NewDoc,
} from "@/lib/docs";
import { countPages } from "@/lib/pdf";
import {
  findUE,
  formatDate,
  LEVEL_NAMES,
  LEVELS,
  semesterNumber,
  UES,
  uesOf,
} from "@/lib/subjects";
import { supabaseReady } from "@/lib/supabase";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Espace bureau — Mon Espace Math" },
      {
        name: "description",
        content: "Ajout de documents et publication d'annonces par le bureau de l'Espace Math.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Espace bureau — Mon Espace Math" },
      {
        property: "og:description",
        content: "Ajout de documents et publication d'annonces par le bureau de l'Espace Math.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Admin,
});

type Tab = "doc" | "annonce" | "publies";

function Admin() {
  const status = useDocsStatus();
  return (
    <>
      <TopBar title="Espace bureau" back="/plus" />
      <main className="px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-4">
        {status === "demo" ? (
          <Workspace demo />
        ) : status === "loading" ? (
          <Pending status={status} />
        ) : (
          <Gate />
        )}
      </main>
    </>
  );
}

/** En ligne, l'espace bureau n'est ouvert qu'aux comptes inscrits dans la table « bureau ». */
function Gate() {
  const auth = useAuth();
  if (auth.status === "loading") return <Pending status="loading" />;
  if (auth.status === "out") return <LoginForm />;
  if (!auth.bureau) {
    return (
      <div className="mt-10 text-center">
        <ShieldAlert aria-hidden className="mx-auto h-10 w-10 text-muted-foreground" />
        <p className="mt-3 text-base font-bold">
          {auth.unverified ? "Vérification impossible" : "Accès réservé au bureau"}
        </p>
        <p className="mx-auto mt-1 max-w-[19rem] text-sm text-muted-foreground">
          {auth.unverified
            ? "Pas de connexion Internet : impossible de vérifier ce compte pour l'instant."
            : `Le compte ${auth.email} n'est pas inscrit comme membre du bureau.`}
        </p>
        <div className="mt-6 flex flex-col items-center gap-2">
          {auth.unverified && (
            <button onClick={recheckAuth} className={btnPrimary}>
              Réessayer
            </button>
          )}
          <button onClick={() => void signOut()} className={btnOutline}>
            Se déconnecter
          </button>
        </div>
      </div>
    );
  }
  return <Workspace email={auth.email} />;
}

function LoginForm() {
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await signIn(str(f, "email"), String(f.get("password") ?? ""));
    } catch (err) {
      toast.error(message(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-4 space-y-4">
      <p className="text-sm text-muted-foreground">
        Cet espace est réservé aux membres du bureau de l'Espace Math. Connectez-vous avec le compte
        qui vous a été remis.
      </p>
      <Field label="Adresse e-mail" required>
        <input
          name="email"
          type="email"
          required
          autoComplete="username"
          inputMode="email"
          className={input}
        />
      </Field>
      <Field label="Mot de passe" required>
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className={input}
        />
      </Field>
      <button disabled={busy} className={`${btnPrimary} w-full`}>
        <LogIn className="h-5 w-5" />
        {busy ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}

/** Les formulaires du bureau. `demo` : rien ne quitte ce téléphone ; sinon tout part dans Supabase. */
function Workspace({ demo = false, email }: { demo?: boolean; email?: string }) {
  const [tab, setTab] = useState<Tab>("doc");
  const docs = useDocs();
  const annonces = useAnnonces();
  const mine = demo
    ? docs.filter((d) => d.local).length + annonces.filter((a) => a.local).length
    : docs.length + annonces.length;

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Stat icon={FileText} value={docs.length} label="documents" />
        <Stat icon={Megaphone} value={annonces.length} label="annonces" />
      </div>

      {demo ? (
        <div className="mt-3 flex gap-3 rounded-2xl bg-gold/16 p-3">
          <ShieldAlert aria-hidden className="h-5 w-5 shrink-0 text-foreground" />
          <p className="text-sm">
            <b>Mode démonstration.</b> Les ajouts restent sur ce téléphone.{" "}
            {supabaseReady
              ? "Supabase est connecté, mais ses tables n'existent pas encore : lancez le script supabase/schema.sql dans SQL Editor."
              : "La connexion réservée au bureau et l'envoi des PDF arriveront avec la mise en ligne."}
          </p>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-primary/10 py-1 pl-3 pr-1">
          <ShieldCheck aria-hidden className="h-5 w-5 shrink-0 text-primary" />
          <p className="min-w-0 flex-1 truncate text-sm">
            Connecté : <b>{email}</b>
          </p>
          <button
            onClick={() => void signOut()}
            className="press flex h-12 shrink-0 items-center rounded-full px-3 text-sm font-bold text-primary"
          >
            Se déconnecter
          </button>
        </div>
      )}

      <div className="mt-5">
        <Segmented
          label="Espace bureau"
          value={tab}
          onChange={setTab}
          options={[
            ["doc", "Document"],
            ["annonce", "Annonce"],
            ["publies", `${demo ? "Ajouts" : "Publiés"} (${mine})`],
          ]}
        />
      </div>

      {tab === "doc" && <DocForm demo={demo} />}
      {tab === "annonce" && <AnnonceForm />}
      {tab === "publies" && <Published demo={demo} />}
    </>
  );
}

const input =
  "min-h-12 w-full rounded-xl border border-input bg-card px-3 py-2.5 text-base text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/40";

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </span>
      {children}
    </label>
  );
}

/** Liste des UE rangées par niveau (« Licence 1 › Analyse 1 · S1 »). */
function UESelect({
  name,
  value,
  onChange,
}: {
  name: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <span className="relative block">
      <select
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${input} appearance-none pr-9`}
      >
        {LEVELS.map((l) => (
          <optgroup key={l} label={LEVEL_NAMES[l] ?? l}>
            {uesOf(l).map((u) => (
              <option key={u.name} value={u.name}>
                {[u.name, u.semester && `S${semesterNumber(u.level, u.semester)}`, u.option]
                  .filter(Boolean)
                  .join(" · ")}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
      />
    </span>
  );
}

function Select({
  name,
  options,
  defaultValue,
  onChange,
}: {
  name: string;
  options: readonly string[];
  defaultValue?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <span className="relative block">
      <select
        name={name}
        defaultValue={defaultValue ?? options[0]}
        onChange={onChange && ((e) => onChange(e.target.value))}
        className={`${input} appearance-none pr-9`}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
      />
    </span>
  );
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const message = (err: unknown) =>
  err instanceof Error ? err.message : "Une erreur est survenue. Réessayez.";

/** Vérifie un PDF choisi. Renvoie le message à afficher, ou rien s'il convient. */
function pdfProblem(file: File): string | undefined {
  if (file.type !== "application/pdf") return "Le fichier doit être un PDF";
  if (file.size > MAX_PDF_BYTES) return "Le PDF dépasse 20 Mo : compressez-le avant de l'envoyer";
  return undefined;
}

const picked = (f: FormData, k: string) => {
  const file = f.get(k);
  return file instanceof File && file.size > 0 ? file : undefined;
};

/** Publie la correction d'un sujet déjà en ligne : tout sauf le PDF vient de la fiche du sujet. */
async function addCorrection(sujet: Doc, file: File | undefined, pages: number) {
  const input: NewDoc = {
    title: `${sujet.title} — Corrigé`,
    level: sujet.level,
    subject: sujet.subject,
    type: "Corrigé",
    year: sujet.year,
    notions: sujet.notions,
    pages,
    description: `Correction de « ${sujet.title} ».`,
  };
  return addDoc(input, file, { de: sujet.id });
}

/** Zone en pointillés pour choisir un PDF. */
function PdfPicker({ name, label, hint }: { name: string; label: string; hint: string }) {
  const [fileName, setFileName] = useState("");
  return (
    <label className="press flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-input bg-card p-5 text-center focus-within:border-primary">
      <Upload aria-hidden className="h-6 w-6 text-primary" />
      <span className="max-w-full break-words text-[0.9375rem] font-bold">{fileName || label}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
      <input
        name={name}
        type="file"
        accept="application/pdf"
        className="sr-only"
        onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
      />
    </label>
  );
}

const TITLE_HINT: Record<CategoryType, string> = {
  "Fiche de cours": "Ex. Chapitre 2 — Espaces compacts",
  TD: "Ex. TD2 2025-2026",
  Devoir: "Ex. Devoir 2025-2026",
  Examen: "Ex. Examen 2025-2026",
};

/** Où se trouve la correction : dans un autre PDF, dans celui du sujet, ou déjà en ligne (son id). */
const OTHER_PDF = "autre";
const SAME_PDF = "meme";

function DocForm({ demo }: { demo: boolean }) {
  const navigate = useNavigate();
  const docs = useDocs();
  const [busy, setBusy] = useState(false);
  // Change après chaque ajout : les fichiers choisis sont vidés, la matière et la catégorie restent.
  const [round, setRound] = useState(0);
  const [subject, setSubject] = useState(UES[0]?.name ?? "");
  const [type, setType] = useState<CategoryType>("Fiche de cours");
  const [corrected, setCorrected] = useState(false);
  const [where, setWhere] = useState(OTHER_PDF);
  const isCourse = type === "Fiche de cours";
  // Corrigés déjà en ligne dont le sujet manquait : on peut les relier à celui qu'on ajoute.
  // (en démo, seulement ceux ajoutés sur cet appareil : les autres sont fixes)
  const lone = docs.filter(
    (d) => d.subject === subject && (!demo || d.local) && isLoneCorrection(docs, d),
  );

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const title = str(f, "title");
    if (!title) {
      toast.error("Le titre est obligatoire");
      return;
    }
    const withCorrection = !isCourse && corrected;
    const needsSecond = withCorrection && where === OTHER_PDF;
    const file = picked(f, "file");
    const second = needsSecond ? picked(f, "correction") : undefined;
    if (!demo && !file) {
      toast.error("Choisissez le fichier PDF du document");
      return;
    }
    if (!demo && needsSecond && !second) {
      toast.error("Choisissez le PDF de la correction", {
        description: "Ou répondez « Pas encore » : vous pourrez l'ajouter plus tard.",
      });
      return;
    }
    const problem = (file && pdfProblem(file)) ?? (second && pdfProblem(second));
    if (problem) {
      toast.error(problem);
      return;
    }

    setBusy(true);
    let doc: Doc | undefined;
    try {
      // Les deux fichiers sont ouverts avant d'envoyer quoi que ce soit.
      const pages = file ? await countPages(file) : 1;
      const secondPages = second ? await countPages(second) : 1;
      doc = await addDoc(
        {
          title,
          // Le niveau découle de l'UE choisie : impossible de ranger un cours de M2 en M1.
          level: findUE(subject)?.level ?? "L1",
          subject,
          type,
          year: Number(str(f, "year")) || new Date().getFullYear(),
          notions: str(f, "notions")
            .split(",")
            .map((n) => n.trim())
            .filter(Boolean),
          pages,
          description: str(f, "description") || "Document ajouté par le bureau de l'Espace Math.",
        },
        file,
        withCorrection && where === SAME_PDF ? "lui-même" : undefined,
      );
      if (needsSecond) await addCorrection(doc, second, secondPages);
      else if (withCorrection && where !== SAME_PDF) await linkCorrection(where, doc.id);
      const { id } = doc;
      toast.success(
        withCorrection ? "Document et correction publiés" : "Document ajouté au catalogue",
        {
          action: {
            label: "Voir",
            onClick: () => navigate({ to: "/documents/$id", params: { id } }),
          },
        },
      );
    } catch (err) {
      if (doc) {
        // Le sujet est en ligne : le renvoyer ferait un doublon, on ne garde donc pas le formulaire.
        toast.error("Le sujet est publié, mais pas sa correction", {
          description: `${message(err)} Ajoutez-la depuis l'onglet « ${demo ? "Ajouts" : "Publiés"} ».`,
          duration: 12_000,
        });
      } else toast.error("Le document n'a pas été ajouté", { description: message(err) });
    } finally {
      setBusy(false);
    }
    if (doc) {
      setRound((n) => n + 1);
      setCorrected(false);
      setWhere(OTHER_PDF);
    }
  };

  const hint = demo
    ? "En démo, seuls le nom et la taille sont gardés."
    : "PDF uniquement, 20 Mo au plus.";

  return (
    <form key={round} onSubmit={submit} className="mt-5 space-y-4">
      <Field label="Matière (UE)" required>
        <UESelect
          name="subject"
          value={subject}
          onChange={(v) => {
            setSubject(v);
            setWhere(OTHER_PDF);
          }}
        />
      </Field>

      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">
          Catégorie<span className="text-destructive"> *</span>
        </legend>
        <div className="grid grid-cols-4 gap-2">
          {CATEGORIES.map(({ type: t, short, icon: Icon }) => (
            <label
              key={t}
              className={`press flex h-20 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 text-[0.8125rem] font-bold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring ${type === t ? "border-primary bg-primary/12 text-primary" : "border-transparent bg-card text-foreground shadow-card"}`}
            >
              <input
                type="radio"
                name="type"
                value={t}
                checked={type === t}
                onChange={() => setType(t)}
                className="sr-only"
              />
              <Icon aria-hidden className="h-6 w-6" strokeWidth={1.75} />
              {short}
            </label>
          ))}
        </div>
      </fieldset>

      <Field label="Titre" required>
        <input name="title" required placeholder={TITLE_HINT[type]} className={input} />
      </Field>
      <PdfPicker
        name="file"
        label={isCourse ? "Choisir le PDF du cours" : "Choisir le PDF du sujet"}
        hint={hint}
      />

      {!isCourse && (
        <fieldset className="space-y-3 rounded-2xl bg-secondary p-3">
          <legend className="contents">
            <span className="mb-3 block text-sm font-semibold">La correction existe-t-elle ?</span>
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {[true, false].map((v) => (
              <label
                key={String(v)}
                className={`press flex h-12 cursor-pointer items-center justify-center rounded-full text-sm font-bold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring ${corrected === v ? "bg-primary text-primary-foreground" : "bg-card text-foreground"}`}
              >
                <input
                  type="radio"
                  name="corrected"
                  checked={corrected === v}
                  onChange={() => setCorrected(v)}
                  className="sr-only"
                />
                {v ? "Oui" : "Pas encore"}
              </label>
            ))}
          </div>
          {corrected ? (
            <>
              <Field label="Où est-elle ?">
                <span className="relative block">
                  <select
                    value={where}
                    onChange={(e) => setWhere(e.target.value)}
                    className={`${input} appearance-none pr-9`}
                  >
                    <option value={OTHER_PDF}>Dans un autre PDF</option>
                    <option value={SAME_PDF}>Dans le même PDF que le sujet</option>
                    {lone.length > 0 && (
                      <optgroup label="Déjà en ligne, sans son sujet">
                        {lone.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  <ChevronDown
                    aria-hidden
                    className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
                  />
                </span>
              </Field>
              {where === OTHER_PDF && (
                <PdfPicker name="correction" label="Choisir le PDF de la correction" hint={hint} />
              )}
            </>
          ) : (
            <p className="text-xs text-muted-foreground">
              Les étudiants verront « Correction pas encore disponible ». Vous pourrez l'ajouter
              plus tard depuis l'onglet « {demo ? "Ajouts" : "Publiés"} ».
            </p>
          )}
        </fieldset>
      )}

      <Field label="Année">
        <input
          name="year"
          type="number"
          inputMode="numeric"
          min={2000}
          max={2100}
          defaultValue={2026}
          className={input}
        />
        <span className="mt-1.5 block text-xs text-muted-foreground">
          Pour 2025-2026, écrivez 2026. Le nombre de pages est compté tout seul.
        </span>
      </Field>
      <Field label="Notions (séparées par des virgules)">
        <input name="notions" placeholder="suites, limites, continuité" className={input} />
      </Field>
      <Field label="Description">
        <textarea
          name="description"
          rows={3}
          placeholder="Ce que contient le document…"
          className={input}
        />
      </Field>

      <button disabled={busy} className={`${btnPrimary} w-full`}>
        <FilePlus2 className="h-5 w-5" />
        {busy ? "Envoi en cours…" : "Publier"}
      </button>
    </form>
  );
}

function AnnonceForm() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [cat, setCat] = useState<string>(ANNONCE_CATS[0]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const title = str(f, "title");
    const date = str(f, "date");
    if (!title || !date) {
      toast.error("Le titre et la date sont obligatoires");
      return;
    }
    const time = str(f, "time");
    const desc = str(f, "desc");
    setBusy(true);
    try {
      const a = await addAnnonce({
        title,
        cat: str(f, "cat"),
        date,
        ...(time ? { time } : {}),
        place: str(f, "place") || "Espace Math",
        desc: desc || title,
        body: str(f, "body") || desc || title,
      });
      form.reset();
      setCat(ANNONCE_CATS[0]);
      toast.success("Annonce publiée", {
        action: {
          label: "Voir",
          onClick: () => navigate({ to: "/annonces/$id", params: { id: a.id } }),
        },
      });
    } catch (err) {
      toast.error("L'annonce n'a pas été publiée", { description: message(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-5 space-y-4">
      <Field label="Titre" required>
        <input
          name="title"
          required
          placeholder="Ex. Séance de tutorat en Algèbre"
          className={input}
        />
      </Field>
      <Field label="Catégorie">
        <div className="flex items-center gap-3">
          <CatMedallion cat={cat} size="md" />
          <div className="min-w-0 flex-1">
            <Select name="cat" options={ANNONCE_CATS} onChange={setCat} />
          </div>
        </div>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date" required>
          <input name="date" type="date" required className={input} />
        </Field>
        <Field label="Heure">
          <input name="time" placeholder="15 h 00" className={input} />
        </Field>
      </div>
      <Field label="Lieu">
        <input name="place" placeholder="Amphithéâtre, Espace Math…" className={input} />
      </Field>
      <Field label="Résumé (une ligne)">
        <input name="desc" placeholder="Ouvert à tous les étudiants de L1" className={input} />
      </Field>
      <Field label="Texte complet">
        <textarea name="body" rows={4} className={input} />
        <p className="mt-1.5 text-xs text-muted-foreground">
          Astuce : les emojis du clavier 🎓📐🏆 sont acceptés dans le titre et le texte.
          {cat === "Urgent" && " Une annonce Urgent reste épinglée en haut jusqu'à sa date."}
        </p>
      </Field>
      <button disabled={busy} className={`${btnPrimary} w-full`}>
        <Megaphone className="h-5 w-5" />
        {busy ? "Envoi en cours…" : "Publier l'annonce"}
      </button>
    </form>
  );
}

/** En démo : ce qui a été ajouté sur ce téléphone. En ligne : tout ce qui est publié. */
function Published({ demo }: { demo: boolean }) {
  const allDocs = useDocs();
  const allAnnonces = useAnnonces();
  const docs = demo ? allDocs.filter((d) => d.local) : allDocs;
  const annonces = demo ? allAnnonces.filter((a) => a.local) : allAnnonces;
  const [q, setQ] = useState("");
  const shownDocs = filterDocs(docs, { q });
  // Ajout d'une correction : la ligne touchée ouvre le choix du fichier, partagé par toute la liste.
  const fileInput = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<Doc | null>(null);
  const [sending, setSending] = useState(false);

  const sendCorrection = async (file: File) => {
    if (!target) return;
    const problem = pdfProblem(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    if (!window.confirm(`Publier « ${file.name} » comme correction de « ${target.title} » ?`))
      return;
    setSending(true);
    try {
      await addCorrection(target, file, await countPages(file));
      toast.success("Correction publiée");
    } catch (err) {
      toast.error("La correction n'a pas été publiée", { description: message(err) });
    } finally {
      setSending(false);
    }
  };

  // En ligne, la suppression retire le document pour tous les étudiants : on demande confirmation.
  const remove = async (title: string, run: () => Promise<void>, done: string) => {
    if (!demo && !window.confirm(`Retirer définitivement « ${title} » pour tout le monde ?`))
      return;
    try {
      await run();
      toast(done);
    } catch (err) {
      toast.error("La suppression a échoué", { description: message(err) });
    }
  };

  if (docs.length + annonces.length === 0) {
    return (
      <p className="mt-12 text-center text-sm text-muted-foreground">
        {demo ? "Rien n'a encore été ajouté depuis ce téléphone." : "Rien n'est encore publié."}
      </p>
    );
  }
  return (
    <>
      {docs.length > 10 && (
        <div className="mt-4 rounded-full shadow-card">
          <SearchField value={q} onChange={setQ} />
        </div>
      )}
      <input
        ref={fileInput}
        type="file"
        accept="application/pdf"
        aria-label="PDF de la correction"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void sendCorrection(file);
        }}
      />
      <ul className="mt-4 space-y-2">
        {shownDocs.map((d) => (
          <Item
            key={d.id}
            icon={FileText}
            title={d.title}
            sub={`${d.level} · ${d.subject} · ${d.type}`}
            {...(expectsCorrection(d) && !hasCorrection(allDocs, d)
              ? {
                  busy: sending,
                  onAddCorrection: () => {
                    setTarget(d);
                    fileInput.current?.click();
                  },
                }
              : {})}
            onDelete={() => void remove(d.title, () => removeDoc(d.id), "Document retiré")}
          />
        ))}
        {!q &&
          annonces.map((a) => (
            <Item
              key={a.id}
              icon={Megaphone}
              title={a.title}
              sub={`${a.cat} · ${formatDate(a.date)}`}
              onDelete={() => void remove(a.title, () => removeAnnonce(a.id), "Annonce retirée")}
            />
          ))}
      </ul>
    </>
  );
}

function Item({
  icon: I,
  title,
  sub,
  onDelete,
  onAddCorrection,
  busy = false,
}: {
  icon: typeof FileText;
  title: string;
  sub: string;
  onDelete: () => void;
  /** Présent quand le sujet attend encore sa correction. */
  onAddCorrection?: () => void;
  busy?: boolean;
}) {
  return (
    <li className="flex min-h-16 items-center gap-3 rounded-2xl bg-card py-2 pl-4 pr-1 shadow-card">
      <I aria-hidden className="h-5 w-5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.9375rem] font-semibold">{title}</p>
        <p className="truncate text-xs text-muted-foreground">{sub}</p>
        {onAddCorrection && (
          <button
            onClick={onAddCorrection}
            disabled={busy}
            aria-label={`Ajouter la correction de « ${title} »`}
            className="press hit -ml-1 mt-1 flex h-10 items-center gap-1.5 rounded-full px-1 text-sm font-bold text-primary disabled:opacity-40"
          >
            <FileCheck2 aria-hidden className="h-4 w-4" />
            Ajouter la correction
          </button>
        )}
      </div>
      <button
        aria-label={`Supprimer « ${title} »`}
        onClick={onDelete}
        className="press grid h-12 w-12 shrink-0 place-items-center rounded-full text-muted-foreground"
      >
        <Trash2 className="h-5 w-5" />
      </button>
    </li>
  );
}

function Stat({ icon: I, value, label }: { icon: typeof FileText; value: number; label: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-card">
      <I aria-hidden className="h-6 w-6 shrink-0 text-primary" />
      <p className="text-sm text-muted-foreground">
        <span className="block text-2xl font-extrabold leading-none text-foreground">{value}</span>
        {label}
      </p>
    </div>
  );
}
