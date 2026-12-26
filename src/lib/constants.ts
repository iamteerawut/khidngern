import { faBagShopping, faBeerMugEmpty, faBed, faBox, faCar, faTicket, faUtensils } from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import type { CategoryId } from "./types";

export const COLORS = ["#4c8ddb", "#e0605a", "#e98a3a", "#9b6bd3", "#d95c97", "#6c71d9", "#d8a62b", "#6f7c8a"];

export const CATEGORIES: { id: CategoryId; icon: IconDefinition; color: string }[] = [
  { id: "food", icon: faUtensils, color: "#E5853F" },
  { id: "drink", icon: faBeerMugEmpty, color: "#D9A62E" },
  { id: "travel", icon: faCar, color: "#4A86D0" },
  { id: "stay", icon: faBed, color: "#7C6BD0" },
  { id: "shop", icon: faBagShopping, color: "#D4639F" },
  { id: "fun", icon: faTicket, color: "#3AA796" },
  { id: "other", icon: faBox, color: "#7C8791" },
];

export const CURRENCIES = [
  { code: "THB", sym: "฿", rate: 1 },
  { code: "CNY", sym: "¥", rate: 5.17 },
  { code: "JPY", sym: "¥", rate: 0.23 },
  { code: "KRW", sym: "₩", rate: 0.025 },
  { code: "USD", sym: "$", rate: 35 },
  { code: "EUR", sym: "€", rate: 38 },
  { code: "GBP", sym: "£", rate: 44 },
  { code: "SGD", sym: "S$", rate: 26 },
  { code: "MYR", sym: "RM", rate: 7.8 },
  { code: "VND", sym: "₫", rate: 0.0014 },
  { code: "TWD", sym: "NT$", rate: 1.1 },
  { code: "HKD", sym: "HK$", rate: 4.5 },
];

export const getCategory = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
export const getCurrency = (code: string) => CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
