// 12-season palettes. Names are generated at runtime (colorName) so data stays compact.

export type SeasonId =
  | "light-spring" | "true-spring" | "bright-spring"
  | "light-summer" | "true-summer" | "soft-summer"
  | "soft-autumn" | "true-autumn" | "deep-autumn"
  | "deep-winter" | "true-winter" | "bright-winter";

export type Metal = "gold" | "silver" | "rosegold" | "bronze";

export interface Season {
  id: SeasonId;
  /** English type name, shown as-is everywhere (site, PDF, emails). */
  name: string;
  family: "Хавар" | "Зун" | "Намар" | "Өвөл";
  summary: string;
  neutrals: string[];
  accents: string[];
  avoid: string[];
  metals: Metal[];
}

export const METALS: Record<Metal, { name: string; gradient: string }> = {
  gold: { name: "Алт", gradient: "linear-gradient(135deg,#F6E27A,#D4AF37 45%,#A8841C)" },
  silver: { name: "Мөнгө", gradient: "linear-gradient(135deg,#F4F5F7,#C0C0C8 45%,#8E9099)" },
  rosegold: { name: "Ягаан алт", gradient: "linear-gradient(135deg,#F7CDC2,#D69A8E 45%,#A8665E)" },
  bronze: { name: "Хүрэл / Зэс", gradient: "linear-gradient(135deg,#E1B382,#B87333 50%,#7A4A22)" },
};

export const SEASONS: Record<SeasonId, Season> = {
  "light-spring": {
    id: "light-spring", name: "Light Spring", family: "Хавар",
    summary: "Цайвар, дулаан, гэрэлтэй. Зөөлөн тод, шингэн өнгө танд хамгийн сайн зохино.",
    neutrals: ["#F5F0E1", "#E8D9BF", "#C9B79C", "#B5AFA3", "#8B7765", "#6E7F95"],
    accents: ["#FFB7A1", "#F88379", "#FFD966", "#A8D58B", "#7FD1C7", "#8EC5E8", "#B4A7E5", "#F7A8C4", "#FFC48C", "#F3E37C", "#5FB7A9", "#FF9E7A"],
    avoid: ["#000000", "#3B3B3B", "#800020", "#556B2F", "#4B0082", "#708090"],
    metals: ["gold", "rosegold"],
  },
  "true-spring": {
    id: "true-spring", name: "True Spring", family: "Хавар",
    summary: "Тод дулаан, алтлаг туяатай. Шаргал суурьтай, амьд өнгө танд гэрэл нэмнэ.",
    neutrals: ["#FFF8E7", "#D9B98C", "#C2A878", "#9C8C7A", "#8B5A2B", "#2F4A6D"],
    accents: ["#FF7F50", "#FFC72C", "#7AC74F", "#2BB3A3", "#3FA9F5", "#FF5A5F", "#F4A259", "#FF8FA3", "#9ACD32", "#00A693", "#8E7CC3", "#FFB347"],
    avoid: ["#000000", "#4A4A6A", "#800080", "#8B008B", "#708090", "#DCD9F0"],
    metals: ["gold", "bronze"],
  },
  "bright-spring": {
    id: "bright-spring", name: "Bright Spring", family: "Хавар",
    summary: "Өндөр тодосголтой, тунгалаг, дулаавтар. Цэвэр тод өнгө таныг гялалзуулна.",
    neutrals: ["#FAF6EA", "#E5E1D8", "#C8B08A", "#7D6E5C", "#4A4A48", "#2C3E73"],
    accents: ["#FF3B30", "#FF6B35", "#FFD60A", "#00C49A", "#00B5E2", "#3366FF", "#FF4F9A", "#9B5DE5", "#32CD32", "#FF8C69", "#00CED1", "#F15BB5"],
    avoid: ["#8B7D6B", "#A89F91", "#6B4F3A", "#9AA5A0", "#C8A2A8", "#556B2F"],
    metals: ["gold", "silver"],
  },
  "light-summer": {
    id: "light-summer", name: "Light Summer", family: "Зун",
    summary: "Цайвар, сэрүүн, зөөлөн. Пастел, тоостой гэрэлтэй өнгө танд зохино.",
    neutrals: ["#F8F6F2", "#D7D2CB", "#B0B3B8", "#9E8F8A", "#8C9DB5", "#4F5D75"],
    accents: ["#F4B6C2", "#E8A0B4", "#C3B1E1", "#A7C7E7", "#8FB9E3", "#9ED9CC", "#A8D8C0", "#E6A8D7", "#7FA7D9", "#D8BFD8", "#F2C6D0", "#6FA8C9"],
    avoid: ["#000000", "#FF8C00", "#8B4513", "#DAA520", "#556B2F", "#FF4500"],
    metals: ["silver", "rosegold"],
  },
  "true-summer": {
    id: "true-summer", name: "True Summer", family: "Зун",
    summary: "Сэрүүн, ягаавтар-хөх туяатай. Дунд зэргийн гүнтэй, зөөлөн сэрүүн өнгө тохирно.",
    neutrals: ["#F2F0EB", "#A39BA0", "#8E9AAF", "#6E6A6F", "#5B6B83", "#2F3E5C"],
    accents: ["#C2577A", "#E091A8", "#7F7FD5", "#5B8DB8", "#4A90A4", "#7FB5B5", "#9C89B8", "#B784A7", "#6CA0DC", "#A3C1DA", "#3E8E8A", "#D45D79"],
    avoid: ["#FF8C00", "#FFD700", "#8B4513", "#9ACD32", "#FF6347", "#D2691E"],
    metals: ["silver", "rosegold"],
  },
  "soft-summer": {
    id: "soft-summer", name: "Soft Summer", family: "Зун",
    summary: "Бүдэгдүү, сэрүүн-саармаг. Тоосорхог, зөөлөн холимог өнгө таныг тайван харагдуулна.",
    neutrals: ["#EDE8E3", "#A59D95", "#8B7F86", "#7D7D80", "#6B6E70", "#555E6B"],
    accents: ["#B48A9A", "#C9A0A8", "#8E9FBC", "#7A9E9F", "#9FB1A1", "#A08BB0", "#6D8AA8", "#B6A6C8", "#5E7D7E", "#C08497", "#8C6E80", "#9DB4C0"],
    avoid: ["#000000", "#FF4500", "#FFD700", "#00FF7F", "#FF1493", "#FF8C00"],
    metals: ["silver", "rosegold"],
  },
  "soft-autumn": {
    id: "soft-autumn", name: "Soft Autumn", family: "Намар",
    summary: "Бүдэгдүү, дулаан-саармаг. Газар шороон, зөөлөн дулаан өнгө танд зохино.",
    neutrals: ["#F1E9DA", "#C8B49A", "#9C8A73", "#7A7563", "#6F5E4C", "#4A5240"],
    accents: ["#C98B6B", "#D9A37E", "#B9A35A", "#8FA37E", "#6E8B74", "#5F8A8B", "#A0674B", "#D4A373", "#C47C7C", "#8E7A93", "#E0B566", "#7E9A9A"],
    avoid: ["#000000", "#FFFFFF", "#FF1493", "#0000FF", "#8A2BE2", "#00FFFF"],
    metals: ["gold", "bronze"],
  },
  "true-autumn": {
    id: "true-autumn", name: "True Autumn", family: "Намар",
    summary: "Дулаан, баялаг, алтлаг. Халуун ногоотой, шороон гүн өнгө таны давуу тал.",
    neutrals: ["#F3E5C8", "#A0785A", "#8B8B5A", "#6B4226", "#5A5A3C", "#3E2F23"],
    accents: ["#CC5500", "#C46A2D", "#E1A325", "#B8860B", "#6B8E23", "#3E6B48", "#00796B", "#A0522D", "#A83C32", "#E07B39", "#C9A227", "#8B5A2B"],
    avoid: ["#FF69B4", "#E6E6FA", "#0047AB", "#FF00FF", "#C0C0C0", "#000080"],
    metals: ["gold", "bronze"],
  },
  "deep-autumn": {
    id: "deep-autumn", name: "Deep Autumn", family: "Намар",
    summary: "Гүн, дулаан, баялаг. Бараан шороон болон гүн эрдэнийн өнгө танд хүч өгнө.",
    neutrals: ["#EFE2C8", "#6B4E31", "#556B2F", "#4B3621", "#3B3F2E", "#2A2420"],
    accents: ["#8B0000", "#A0522D", "#B5651D", "#C49A2A", "#2F6B5E", "#355E3B", "#7B2D26", "#D2691E", "#4B5320", "#8B6914", "#1F5F5B", "#9C4A1A"],
    avoid: ["#FFB6C1", "#ADD8E6", "#E6E6FA", "#FF69B4", "#F0F8FF", "#C0C0C0"],
    metals: ["gold", "bronze"],
  },
  "deep-winter": {
    id: "deep-winter", name: "Deep Winter", family: "Өвөл",
    summary: "Гүн, сэрүүн, тодосголтой. Бараан эрдэнийн чулууны өнгө танд хамгийн сайн.",
    neutrals: ["#FFFFFF", "#4A4A4A", "#3B1F3B", "#2B2B2B", "#1C2541", "#000000"],
    accents: ["#9B111E", "#C8102E", "#00563F", "#004D61", "#0F52BA", "#4B0082", "#800080", "#C71585", "#006A6A", "#E30B5C", "#0047AB", "#50C878"],
    avoid: ["#F4A460", "#DEB887", "#FFDAB9", "#D2B48C", "#C3B091", "#FFA07A"],
    metals: ["silver", "gold"],
  },
  "true-winter": {
    id: "true-winter", name: "True Winter", family: "Өвөл",
    summary: "Цэвэр сэрүүн, тод тодосголтой. Хүйтэн тод болон мөсөн өнгө таныг тодруулна.",
    neutrals: ["#FFFFFF", "#C0C0C8", "#808080", "#36454F", "#1B1F3B", "#000000"],
    accents: ["#DC143C", "#E0115F", "#0047AB", "#4169E1", "#00A86B", "#008080", "#7B1FA2", "#FF1493", "#DDEBFF", "#F0E6FF", "#E8F8F5", "#FFE4F0"],
    avoid: ["#FF8C00", "#DAA520", "#8B4513", "#808000", "#F5DEB3", "#CD853F"],
    metals: ["silver"],
  },
  "bright-winter": {
    id: "bright-winter", name: "Bright Winter", family: "Өвөл",
    summary: "Хамгийн тод, сэрүүвтэр, өндөр тодосголтой. Цэвэр хурц өнгө танд зохино.",
    neutrals: ["#FFFFFF", "#B8BCC6", "#6C757D", "#2E2E3A", "#14213D", "#000000"],
    accents: ["#FF0040", "#FF1493", "#00A3E0", "#0033CC", "#00C389", "#7F00FF", "#E4007C", "#00B3B3", "#FFE600", "#3A5FCD", "#E0115F", "#9932CC"],
    avoid: ["#A0522D", "#BDB76B", "#C2B280", "#8F9779", "#B5838D", "#D2B48C"],
    metals: ["silver", "gold"],
  },
};
