import { kv } from "@vercel/kv";

// ─── Interfaces ────────────────────────────────────────────────────────────────

export interface WeeklyMessage {
  title: string;
  scripture: string;
  description: string;
}

export interface ServiceSchedule {
  dayOfWeek: number; // 0 = Sunday
  hour: number;
  minute: number;
  timezone: string;
}

export interface SocialLinks {
  tiktok: string;
  instagram: string;
  youtube?: string;
  facebook?: string;
}

export interface TikTokVideo {
  id: string;
  url: string;
  title: string;
}

export interface SiteContent {
  weeklyMessage: WeeklyMessage;
  serviceSchedule: ServiceSchedule;
  lobbyOpen: boolean;
  serviceLive: boolean;
  roomName: string;
  testMode: boolean;
  socialLinks: SocialLinks;
  tiktokVideos: TikTokVideo[];
  lastUpdated: string;
  googleMeetLink: string;
  youtubeLatestUrl: string;
  thisSunday: {
    date: string;
    title: string;
    scripture: string;
    description: string;
  };
  upcomingEvents: {
    id: string;
    title: string;
    date: string;
    time: string;
    description: string;
  }[];
  contactEmail: string;
  contactPhone: string;
  youtubeVideos: {
    id: string;
    url: string;
    title: string;
    date: string;
    scripture: string;
  }[];
}

export interface Prayer {
  id: string;
  name: string;
  request: string;
  prayerCount: number;
  createdAt: string;
  isAnonymous: boolean;
}

export interface PrayersData {
  prayers: Prayer[];
}

export interface Insight {
  id: string;
  topic: string;
  scripture: string;
  timestamp: string;
}

export interface InsightsData {
  insights: Insight[];
}

export interface Testimony {
  id: string;
  name: string;
  text: string;
  isAnonymous: boolean;
  blessedCount: number;
  createdAt: string;
  approved: boolean;
}

export interface DailyScripture {
  verse: string;
  reference: string;
  reflection: string;
  date: string;
  generatedAt: string;
  isManualOverride: boolean;
}

// ─── Defaults ──────────────────────────────────────────────────────────────────

const DEFAULT_CONTENT: SiteContent = {
  weeklyMessage: {
    title: "Welcome to L.I.F.E. Ministry",
    scripture: "Matthew 28:20",
    description: "Join us this Sunday for worship and fellowship.",
  },
  serviceSchedule: {
    dayOfWeek: 0,
    hour: 10,
    minute: 0,
    timezone: "America/New_York",
  },
  lobbyOpen: false,
  serviceLive: false,
  roomName: "LIFEMinistryService",
  testMode: false,
  socialLinks: {
    tiktok: "",
    instagram: "",
    youtube: "",
    facebook: "",
  },
  tiktokVideos: [],
  lastUpdated: new Date().toISOString(),
  googleMeetLink: "",
  youtubeLatestUrl: "",
  thisSunday: {
    date: "",
    title: "",
    scripture: "",
    description: "",
  },
  upcomingEvents: [],
  contactEmail: "",
  contactPhone: "",
  youtubeVideos: [],
};

const DEFAULT_DAILY_SCRIPTURE: DailyScripture = {
  verse: "",
  reference: "",
  reflection: "",
  date: "",
  generatedAt: "",
  isManualOverride: false,
};

// ─── Content functions ─────────────────────────────────────────────────────────

// Only a confirmed missing record can start an empty editor. Let storage
// failures propagate to authenticated reads and writes.
export async function getEditableContent(): Promise<SiteContent> {
  const data = await kv.get<SiteContent>("site-content");
  return data === null ? DEFAULT_CONTENT : data;
}

export async function getContent(): Promise<SiteContent> {
  try {
    return await getEditableContent();
  } catch (error) {
    console.error("KV error:", error);
    return DEFAULT_CONTENT;
  }
}

export async function updateContent(
  content: Partial<SiteContent>
): Promise<SiteContent> {
  // Writes must not use the public read fallback: a transient read failure
  // must never turn into an apparently successful overwrite of real content.
  const currentContent = await getEditableContent();
  const updatedContent: SiteContent = {
    ...currentContent,
    ...content,
    lastUpdated: new Date().toISOString(),
  };
  await kv.set("site-content", updatedContent);
  return updatedContent;
}

// ─── Prayer functions ──────────────────────────────────────────────────────────

export async function getPrayers(): Promise<Prayer[]> {
  try {
    const data = await kv.get<Prayer[]>("prayers");
    return data || [];
  } catch (error) {
    console.error("KV error:", error);
    return [];
  }
}

export async function addPrayer(
  prayer: Omit<Prayer, "id" | "createdAt" | "prayerCount">
): Promise<Prayer> {
  const prayers = await getPrayers();
  const newPrayer: Prayer = {
    ...prayer,
    id: Date.now().toString(),
    prayerCount: 0,
    createdAt: new Date().toISOString(),
  };

  prayers.unshift(newPrayer);

  try {
    await kv.set("prayers", prayers);
  } catch (error) {
    console.error("KV error:", error);
  }

  return newPrayer;
}

export async function updatePrayer(
  id: string,
  updates: Partial<Omit<Prayer, "id">>
): Promise<Prayer | null> {
  const prayers = await getPrayers();
  const prayerIndex = prayers.findIndex((p) => p.id === id);

  if (prayerIndex === -1) {
    return null;
  }

  prayers[prayerIndex] = { ...prayers[prayerIndex], ...updates };

  try {
    await kv.set("prayers", prayers);
  } catch (error) {
    console.error("KV error:", error);
  }

  return prayers[prayerIndex];
}

export async function deletePrayer(id: string): Promise<boolean> {
  const prayers = await getPrayers();
  const filteredPrayers = prayers.filter((p) => p.id !== id);

  if (filteredPrayers.length === prayers.length) {
    return false;
  }

  try {
    await kv.set("prayers", filteredPrayers);
  } catch (error) {
    console.error("KV error:", error);
  }

  return true;
}

export async function incrementPrayerCount(id: string): Promise<Prayer | null> {
  const prayers = await getPrayers();
  const prayerIndex = prayers.findIndex((p) => p.id === id);

  if (prayerIndex === -1) {
    return null;
  }

  prayers[prayerIndex].prayerCount += 1;

  try {
    await kv.set("prayers", prayers);
  } catch (error) {
    console.error("KV error:", error);
  }

  return prayers[prayerIndex];
}

// ─── Insight functions ─────────────────────────────────────────────────────────

export async function getInsights(): Promise<Insight[]> {
  const stored = await kv.get<Insight[]>("insights");
  if (stored === null) return [];
  if (!Array.isArray(stored) || !stored.every((item) =>
    item && typeof item.id === "string" && typeof item.topic === "string" &&
    typeof item.scripture === "string" && typeof item.timestamp === "string"
  )) throw new Error("Invalid insights data");
  return stored;
}

// Keep the legacy JSON array readable by previous deployments. Read, validate
// and update in one Redis operation so simultaneous changes cannot overwrite one another.
async function updateInsights(operation: "add" | "delete", value: string) {
  const result = await kv.eval(`
    local raw = redis.call("GET", KEYS[1]) or "[]"
    if not string.match(raw, "^%s*%[") then return -1 end
    local items = cjson.decode(raw)
    local adding = ARGV[1] == "add"
    local incoming = adding and cjson.decode(ARGV[2])
    local index
    for i, item in ipairs(items) do
      if type(item) ~= "table" or type(item.id) ~= "string"
        or type(item.topic) ~= "string" or type(item.scripture) ~= "string"
        or type(item.timestamp) ~= "string" then return -1 end
      if adding and item.id == incoming.id then return 1 end
      if not adding and item.id == ARGV[2] then index = i end
    end
    if adding then
      table.insert(items, 1, incoming)
    elseif index then
      table.remove(items, index)
    else
      return 0
    end
    -- cjson otherwise turns an empty Lua table into an object.
    redis.call("SET", KEYS[1], #items == 0 and "[]" or cjson.encode(items))
    return 1
  `, ["insights"], [operation, value]);
  if (operation === "delete" && result === 0) return false;
  if (result !== 1) throw new Error("Insight update failed");
  return true;
}

export async function addInsight(
  insight: Omit<Insight, "id" | "timestamp">
): Promise<Insight> {
  const newInsight: Insight = {
    topic: insight.topic,
    scripture: insight.scripture,
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
  };
  await updateInsights("add", JSON.stringify(newInsight));
  return newInsight;
}

export async function deleteInsight(id: string): Promise<boolean> {
  return updateInsights("delete", id);
}

// ─── Testimony functions ───────────────────────────────────────────────────────

export async function getTestimonies(): Promise<Testimony[]> {
  try {
    const data = await kv.get<Testimony[]>("testimonies");
    return data || [];
  } catch (error) {
    console.error("KV error:", error);
    return [];
  }
}

export async function addTestimony(
  testimony: Omit<Testimony, "id" | "createdAt" | "blessedCount" | "approved">
): Promise<Testimony> {
  const testimonies = await getTestimonies();
  const newTestimony: Testimony = {
    ...testimony,
    id: Date.now().toString(),
    blessedCount: 0,
    createdAt: new Date().toISOString(),
    approved: false,
  };

  testimonies.unshift(newTestimony);

  try {
    await kv.set("testimonies", testimonies);
  } catch (error) {
    console.error("KV error:", error);
  }

  return newTestimony;
}

export async function updateTestimony(
  id: string,
  updates: Partial<Omit<Testimony, "id">>
): Promise<Testimony | null> {
  const testimonies = await getTestimonies();
  const index = testimonies.findIndex((t) => t.id === id);

  if (index === -1) {
    return null;
  }

  testimonies[index] = { ...testimonies[index], ...updates };

  try {
    await kv.set("testimonies", testimonies);
  } catch (error) {
    console.error("KV error:", error);
  }

  return testimonies[index];
}

export async function deleteTestimony(id: string): Promise<boolean> {
  const testimonies = await getTestimonies();
  const filtered = testimonies.filter((t) => t.id !== id);

  if (filtered.length === testimonies.length) {
    return false;
  }

  try {
    await kv.set("testimonies", filtered);
  } catch (error) {
    console.error("KV error:", error);
  }

  return true;
}

export async function incrementBlessedCount(
  id: string
): Promise<Testimony | null> {
  const testimonies = await getTestimonies();
  const index = testimonies.findIndex((t) => t.id === id);

  if (index === -1) {
    return null;
  }

  testimonies[index].blessedCount += 1;

  try {
    await kv.set("testimonies", testimonies);
  } catch (error) {
    console.error("KV error:", error);
  }

  return testimonies[index];
}

// ─── Blast Log functions ──────────────────────────────────────────────────

export interface BlastLog {
  id: string;
  subject: string;
  message: string;
  channels: string[];
  emailsSent: number;
  smsSent: number;
  sentAt: string;
}

export async function getBlastLogs(): Promise<BlastLog[]> {
  try {
    const data = await kv.get<BlastLog[]>("blast-logs");
    return data || [];
  } catch {
    return [];
  }
}

export async function addBlastLog(
  log: Omit<BlastLog, "id" | "sentAt">
): Promise<BlastLog> {
  const logs = await getBlastLogs();
  const newLog: BlastLog = {
    ...log,
    id: Date.now().toString(),
    sentAt: new Date().toISOString(),
  };
  logs.unshift(newLog);
  // Keep only last 50 logs
  await kv.set("blast-logs", logs.slice(0, 50));
  return newLog;
}

// ─── Daily Scripture functions ─────────────────────────────────────────────────

export async function getDailyScripture(): Promise<DailyScripture> {
  try {
    const data = await kv.get<DailyScripture>("daily-scripture");
    return data || DEFAULT_DAILY_SCRIPTURE;
  } catch (error) {
    console.error("KV error:", error);
    return DEFAULT_DAILY_SCRIPTURE;
  }
}

export async function setDailyScripture(
  scripture: DailyScripture
): Promise<DailyScripture> {
  try {
    await kv.set("daily-scripture", scripture);
    return scripture;
  } catch (error) {
    console.error("KV error:", error);
    return scripture;
  }
}
