import type { LibraryScanSummary } from "./localLibrary.js";

export interface BgmSiteInfo {
  name: string;
  url: string;
  vocalAvailable: boolean;
  vocalType: ("Human" | "Vocaloid" | "AI/Synthesizer" | "Chorus")[];
  commercialUse: "Allowed" | "Conditional" | "Prohibited" | "PaidOnly";
  creditRequirement: "Required" | "Optional" | "NotRequired";
  tags: string[];
  description: string;
  vocalCategoryUrl?: string;
  licenseGuideUrl?: string;
  searchTips?: string;
}

export interface SearchSiteResult {
  title: string;
  url: string;
  snippet: string;
  detectedSite?: string;
  vocalKeywordsMatched: string[];
}

export interface SearchVocalResponse {
  results: SearchSiteResult[];
  warnings: string[];
  cached?: boolean;
  libraryScan?: LibraryScanSummary;
}

export interface SiteInspectionResult {
  url: string;
  pageTitle: string;
  isLikelyVocalBgm: boolean;
  vocalClues: string[];
  commercialUseClues: string[];
  creditClues: string[];
  audioLinks: string[];
  summary: string;
  recommendation: string;
  error?: string;
}
