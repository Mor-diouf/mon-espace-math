import type { ComponentType, SVGProps } from "react";

/**
 * Icônes des catégories, dessinées pour l'app : des formes pleines d'une seule couleur,
 * comme les symboles des matières, pour rester nettes sur une petite tuile.
 * Les détails sont découpés dans la forme (fillRule « evenodd »).
 */
export type CategoryIcon = ComponentType<SVGProps<SVGSVGElement>>;

const icon = (path: string): CategoryIcon =>
  function Icon(props) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden {...props}>
        <path d={path} />
      </svg>
    );
  };

/** Cours : un livre ouvert. */
export const CoursIcon = icon(
  "M11.2 6C9.3 4.7 6.6 4 3.5 4A1.5 1.5 0 0 0 2 5.5V17a1.5 1.5 0 0 0 1.5 1.5c3.1 0 5.8.7 7.7 2z" +
    "M4.6 8c1.7.1 3.1.4 4.3.9v1.7c-1.2-.5-2.6-.8-4.3-.9zM4.6 12c1.7.1 3.1.4 4.3.9v1.7c-1.2-.5-2.6-.8-4.3-.9z" +
    "M12.8 6c1.9-1.3 4.6-2 7.7-2A1.5 1.5 0 0 1 22 5.5V17a1.5 1.5 0 0 1-1.5 1.5c-3.1 0-5.8.7-7.7 2z" +
    "M19.4 8c-1.7.1-3.1.4-4.3.9v1.7c1.2-.5 2.6-.8 4.3-.9zM19.4 12c-1.7.1-3.1.4-4.3.9v1.7c1.2-.5 2.6-.8 4.3-.9z",
);

/** TD et exercices : un crayon qui écrit sur une ligne. */
export const TdIcon = icon(
  "M14 5.6 18.4 10 7.9 20.5 3.6 21.4a.8.8 0 0 1-1-1l.9-4.3z" +
    "M15.3 4.3l1.5-1.5a2 2 0 0 1 2.8 0l1.6 1.6a2 2 0 0 1 0 2.8l-1.5 1.5z" +
    "M13.4 19.4H20.7a1.1 1.1 0 0 1 0 2.2H13.4a1.1 1.1 0 0 1 0-2.2z",
);

/** Devoirs et contrôles : la feuille sur son support, vérifiée. */
export const DevoirIcon = icon(
  "M6.9 4h-.4A2.5 2.5 0 0 0 4 6.5v13A2.5 2.5 0 0 0 6.5 22h11a2.5 2.5 0 0 0 2.5-2.5v-13A2.5 2.5 0 0 0 17.5 4h-.4v1.2a2.4 2.4 0 0 1-2.4 2.4H9.3a2.4 2.4 0 0 1-2.4-2.4z" +
    "M10.9 18.9 7.3 15.3l1.5-1.5 2.1 2.1 4.6-4.9 1.6 1.4z" +
    "M9.7 2h4.6a1.4 1.4 0 0 1 1.4 1.4v1.4a1.4 1.4 0 0 1-1.4 1.4H9.7a1.4 1.4 0 0 1-1.4-1.4V3.4A1.4 1.4 0 0 1 9.7 2z",
);

/** Examens : la copie et l'horloge, une épreuve en temps limité. */
export const ExamenIcon = icon(
  "M5.5 2H12l5 5v3a7 7 0 0 0-5.745 11H5.5A2.5 2.5 0 0 1 3 18.5v-14A2.5 2.5 0 0 1 5.5 2z" +
    "M6.2 8.2h6.2V10H6.2zM6.2 12h4v1.8h-4z" +
    "M17 11.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z" +
    "M16.1 13.8h1.7v2.9l2 1.2-.85 1.45-2.85-1.7z",
);
