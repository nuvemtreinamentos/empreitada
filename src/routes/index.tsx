import { createFileRoute } from "@tanstack/react-router";
import BuildTrackApp from "../app/BuildTrackApp";

// The app keeps its projects in browser storage and reads it on first render, so it renders client-side only.
export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "BuildTrack — Controle de Obras & Empreitada" },
      { name: "description", content: "Gerencie obras, cronograma, compras, equipes e contratos em um só lugar." },
      { property: "og:title", content: "BuildTrack — Controle de Obras & Empreitada" },
      { property: "og:description", content: "Gerencie obras, cronograma, compras, equipes e contratos em um só lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BuildTrackApp,
});
