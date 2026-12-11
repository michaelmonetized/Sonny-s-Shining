import type { Metadata, Viewport } from "next";
import { Bowlby_One_SC, Patrick_Hand_SC } from "next/font/google";
import PlayClient from "./PlayClient";
import "./play.css";

const display = Bowlby_One_SC({ subsets: ["latin"], weight: "400" });
const hand = Patrick_Hand_SC({ subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "Play Sonny's Shining — Bertie's Bustling Bubbles",
  description: "A 1930s rubber-hose beat-em-up in your browser. Level 1: Bertie's Bustling Bubbles.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#1c1815",
};

export default function PlayPage() {
  return <PlayClient fontDisplay={display.style.fontFamily} fontHand={hand.style.fontFamily} />;
}
