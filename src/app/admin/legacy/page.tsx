"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { redirect, useSearchParams } from "next/navigation";
import { AdminLogin, LoadingAdmin } from "@/components/admin/AdminSession";
import styles from "./tools.module.css";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { adminTokenExpiresAt } from "@/lib/admin-token-client";

// ─── Interfaces ─────────────────────────────────────────────────────────────────

interface YouTubeVideo {
  id: string;
  url: string;
  title: string;
  date: string;
  scripture: string;
}

interface Testimony {
  id: string;
  name: string;
  text: string;
  isAnonymous: boolean;
  blessedCount: number;
  createdAt: string;
  approved: boolean;
}

interface DailyScripture {
  verse: string;
  reference: string;
  reflection: string;
  date: string;
  generatedAt: string;
  isManualOverride: boolean;
}

interface Insight {
  id: string;
  topic: string;
  scripture: string;
  timestamp: string;
}

interface Subscriber {
  id: string;
  name: string;
  contactType: "email" | "phone";
  contact: string;
  createdAt: string;
  consent?: { recordedAt: string; source: string; version: string };
  suppressedAt?: string | null;
}

interface BlastLog {
  id: string;
  subject: string;
  message: string;
  channels: string[];
  emailsSent: number;
  smsSent: number;
  sentAt: string;
}

const tabs = [
  { id: "daily-scripture", label: "Daily Scripture" },
  { id: "past-lessons", label: "Messages & media" },
  { id: "flyer", label: "Flyer Generator" },
  { id: "testimonies", label: "Testimonies" },
  { id: "insights", label: "Ask the Word topics" },
  { id: "messaging", label: "Messaging" },
] as const;

// ─── Toast Component ────────────────────────────────────────────────────────────

function Toast({
  message,
  type,
  onClose,
}: {
  message: string;
  type: "success" | "error";
  onClose: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div role="status" className="fixed bottom-6 right-4 z-50 max-w-[calc(100%-2rem)] animate-fade-in">
      <div
        className={`flex items-center gap-3 px-5 py-3 rounded-xl shadow-lg text-sm font-body font-medium ${
          type === "success"
            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
            : "bg-red-50 text-red-800 border border-red-200"
        }`}
      >
        <span className="text-lg">{type === "success" ? "\u2713" : "\u2717"}</span>
        <span>{message}</span>
        <button
          aria-label="Dismiss"
          onClick={onClose}
          className="ml-2 opacity-50 hover:opacity-100 text-lg leading-none"
        >
          {"\u00d7"}
        </button>
      </div>
    </div>
  );
}

// ─── Spinner SVG ────────────────────────────────────────────────────────────────

function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

// ─── Trash Icon SVG ─────────────────────────────────────────────────────────────

function TrashIcon() {
  return (
    <svg
      className="w-4 h-4"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
      />
    </svg>
  );
}

// ─── Helper: format date nicely ─────────────────────────────────────────────────

function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const date = new Date(dateStr + "T00:00:00");
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function formatTimestamp(dateStr: string): string {
  if (!dateStr) return "";
  try {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

// ─── Shared label class ─────────────────────────────────────────────────────────

const labelClass = "block text-sm font-semibold font-body text-[#102c34] mb-1.5";

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function AdminPage() {
  // ─── Auth State ─────────────────────────────────────────────────────────────
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // ─── Dashboard State ───────────────────────────────────────────────────────
  const requestedTab = useSearchParams().get("tab");
  const activeTab = tabs.find((tab) => tab.id === requestedTab)?.id ?? "flyer";
  const [testimonies, setTestimonies] = useState<Testimony[]>([]);
  const [dailyScripture, setDailyScripture] = useState<DailyScripture | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // ─── Daily Scripture Form ──────────────────────────────────────────────────
  const [scriptureOverride, setScriptureOverride] = useState(false);
  const [customVerse, setCustomVerse] = useState("");
  const [customReference, setCustomReference] = useState("");
  const [customReflection, setCustomReflection] = useState("");
  const [isSavingScripture, setIsSavingScripture] = useState(false);

  // ─── Past Lessons Form ─────────────────────────────────────────────────────
  const [videoState, setVideoState] = useState<"loading" | "ready" | "failed">("loading");
  const [videosChanged, setVideosChanged] = useState(false);
  const [youtubeVideos, setYoutubeVideos] = useState<YouTubeVideo[]>([]);
  const [newVideoUrl, setNewVideoUrl] = useState("");
  const [newVideoTitle, setNewVideoTitle] = useState("");
  const [newVideoDate, setNewVideoDate] = useState("");
  const [newVideoScripture, setNewVideoScripture] = useState("");
  const [isSavingVideos, setIsSavingVideos] = useState(false);

  // ─── Flyer Generator (AI Image) ──────────────────────────────────────────
  interface FlyerMessage {
    role: "user" | "ai";
    text: string;
    image?: string;
    mimeType?: string;
  }
  const [flyerMessages, setFlyerMessages] = useState<FlyerMessage[]>([]);
  const [flyerPrompt, setFlyerPrompt] = useState("");
  const [isGeneratingFlyer, setIsGeneratingFlyer] = useState(false);
  const flyerScrollRef = useRef<HTMLDivElement>(null);

  const [isDeletingTestimony, setIsDeletingTestimony] = useState<string | null>(null);
  const [isApprovingTestimony, setIsApprovingTestimony] = useState<string | null>(null);

  // ─── Testimony Edit Dialog ─────────────────────────────────────────────────
  const [editingTestimony, setEditingTestimony] = useState<Testimony | null>(null);
  const [editTestimonyName, setEditTestimonyName] = useState("");
  const [editTestimonyText, setEditTestimonyText] = useState("");
  const [editTestimonyAnonymous, setEditTestimonyAnonymous] = useState(false);
  const [editTestimonyApproved, setEditTestimonyApproved] = useState(false);
  const [isSavingTestimony, setIsSavingTestimony] = useState(false);

  // ─── Messaging State ──────────────────────────────────────────────────────
  const [messagingSubscribers, setMessagingSubscribers] = useState<Subscriber[]>([]);
  const [blastSubject, setBlastSubject] = useState("");
  const [blastMessage, setBlastMessage] = useState("");
  const [blastEmail, setBlastEmail] = useState(true);
  const [blastSms, setBlastSms] = useState(true);
  const [isSendingBlast, setIsSendingBlast] = useState(false);
  const [blastResult, setBlastResult] = useState<{ emailsSent: number; smsSent: number; errors: string[] } | null>(null);
  const [blastLogs, setBlastLogs] = useState<BlastLog[]>([]);
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [confirmBlastOpen, setConfirmBlastOpen] = useState(false);
  const [newContactName, setNewContactName] = useState("");
  const [newContactType, setNewContactType] = useState<"email" | "phone">("email");
  const [newContactValue, setNewContactValue] = useState("");
  const [isSavingContact, setIsSavingContact] = useState(false);
  const [bulkImportText, setBulkImportText] = useState("");
  const [bulkImportName, setBulkImportName] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [isDeletingSubscriber, setIsDeletingSubscriber] = useState<string | null>(null);
  const [contactConsentConfirmed, setContactConsentConfirmed] = useState(false);
  const [importConsentConfirmed, setImportConsentConfirmed] = useState(false);

  const verifyExistingToken = async (t: string) => {
    try {
      const res = await fetch("/api/auth", {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (res.ok) {
        setToken(t);
      } else {
        localStorage.removeItem("admin_token");
      }
    } catch {
      localStorage.removeItem("admin_token");
    }
    setIsLoading(false);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const savedToken = localStorage.getItem("admin_token");
      if (savedToken) {
        void verifyExistingToken(savedToken);
      } else {
        setIsLoading(false);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setIsLoggingIn(true);

    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json();

      if (res.ok) {
        localStorage.setItem("admin_token", data.token);
        setToken(data.token);
        setPassword("");
      } else {
        setLoginError(data.error || "Invalid password");
      }
    } catch {
      setLoginError("Connection error. Please try again.");
    }
    setIsLoggingIn(false);
  };

  const handleLogout = () => {
    localStorage.removeItem("admin_token");
    setToken(null);
    setVideoState("loading");
    setTestimonies([]);
    setDailyScripture(null);
  };

  useEffect(() => {
    if (!token) return;
    const expiresAt = adminTokenExpiresAt(token);
    const expire = () => {
      localStorage.removeItem("admin_token");
      setToken(null);
      setVideoState("loading");
      setTestimonies([]);
      setMessagingSubscribers([]);
      setDailyScripture(null);
    };
    if (!expiresAt || expiresAt <= Date.now()) {
      const immediate = window.setTimeout(expire, 0);
      return () => window.clearTimeout(immediate);
    }
    const timer = window.setTimeout(expire, expiresAt - Date.now());
    const checkVisibility = () => {
      if (document.visibilityState === "visible" && Date.now() >= expiresAt) expire();
    };
    document.addEventListener("visibilitychange", checkVisibility);
    window.addEventListener("focus", checkVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", checkVisibility);
      window.removeEventListener("focus", checkVisibility);
    };
  }, [token]);

  // ═══════════════════════════════════════════════════════════════════════════
  // DATA LOADING
  // ═══════════════════════════════════════════════════════════════════════════

  // Load the archive independently so an unavailable tool cannot block editing it.
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = window.setTimeout(async () => {
      setVideoState("loading");
      setVideosChanged(false);
      try {
        const response = await fetch("/api/content?admin=1", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
          signal,
        });
        if (!response.ok) throw new Error("Could not load videos");
        const content = await response.json();
        if (signal.aborted) return;
        if (!Array.isArray(content.youtubeVideos)) throw new Error("Invalid video archive");
        setYoutubeVideos(content.youtubeVideos);
        setVideoState("ready");
      } catch {
        if (!signal.aborted) setVideoState("failed");
      }
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [token]);

  const loadAllData = useCallback(
    async (t: string) => {
      try {
        const [testimoniesRes, scriptureRes, subscribersRes, blastLogsRes] =
          await Promise.all([
            fetch("/api/testimonies", {
              headers: { Authorization: `Bearer ${t}` },
            }),
            fetch("/api/daily-scripture"),
            fetch("/api/subscribers", {
              headers: { Authorization: `Bearer ${t}` },
            }),
            fetch("/api/send-blast", {
              headers: { Authorization: `Bearer ${t}` },
            }),
          ]);

        if (testimoniesRes.ok) {
          const t2 = await testimoniesRes.json();
          setTestimonies(t2.testimonies || []);
        }

        if (scriptureRes.ok) {
          const s = await scriptureRes.json();
          setDailyScripture(s);
        }

        if (subscribersRes.ok) {
          const s = await subscribersRes.json();
          setMessagingSubscribers(s.subscribers || []);
        }

        if (blastLogsRes.ok) {
          const b = await blastLogsRes.json();
          setBlastLogs(b.logs || []);
        }
      } catch (error) {
        console.error("Error loading data:", error);
        setToast({ message: "Failed to load data", type: "error" });
      }
    },
    []
  );

  useEffect(() => {
    if (!token) return;

    const timer = window.setTimeout(() => {
      void loadAllData(token);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [token, loadAllData]);

  // ═══════════════════════════════════════════════════════════════════════════
  // TOAST HELPER
  // ═══════════════════════════════════════════════════════════════════════════

  const showToast = (message: string, type: "success" | "error") => {
    setToast({ message, type });
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // TAB 2: DAILY SCRIPTURE — SAVE
  // ═══════════════════════════════════════════════════════════════════════════

  const handleSaveScripture = async () => {
    if (!token) return;
    setIsSavingScripture(true);
    try {
      const res = await fetch("/api/daily-scripture", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          verse: customVerse,
          reference: customReference,
          reflection: customReflection,
        }),
      });

      if (res.ok) {
        const updated = await res.json();
        setDailyScripture(updated);
        showToast("Custom scripture saved!", "success");
      } else {
        showToast("Failed to save scripture.", "error");
      }
    } catch {
      showToast("Connection error.", "error");
    }
    setIsSavingScripture(false);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // TAB 3: PAST LESSONS — ADD / DELETE / SAVE
  // ═══════════════════════════════════════════════════════════════════════════

  const handleAddVideo = () => {
    if (!newVideoUrl.trim() || !newVideoTitle.trim()) {
      showToast("Please fill in the URL and Title.", "error");
      return;
    }
    const video: YouTubeVideo = {
      id: Date.now().toString(),
      url: newVideoUrl.trim(),
      title: newVideoTitle.trim(),
      date: newVideoDate || new Date().toISOString().split("T")[0],
      scripture: newVideoScripture.trim(),
    };
    setVideosChanged(true);
    setYoutubeVideos((prev) => [video, ...prev]);
    setNewVideoUrl("");
    setNewVideoTitle("");
    setNewVideoDate("");
    setNewVideoScripture("");
  };

  const handleDeleteVideo = (id: string) => {
    setVideosChanged(true);
    setYoutubeVideos((prev) => prev.filter((v) => v.id !== id));
  };

  const handleSaveVideos = async () => {
    if (!token || videoState !== "ready" || !videosChanged || isSavingVideos) return;
    setIsSavingVideos(true);
    try {
      const res = await fetch("/api/content", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ youtubeVideos: youtubeVideos }),
      });

      if (res.ok) {
        setVideosChanged(false);
        showToast("Past lessons saved!", "success");
      } else {
        showToast("Could not save videos. Check the links and try again.", "error");
      }
    } catch {
      showToast("Connection error.", "error");
    }
    setIsSavingVideos(false);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // TAB 4: FLYER GENERATOR (AI IMAGE)
  // ═══════════════════════════════════════════════════════════════════════════

  const handleGenerateFlyer = async () => {
    if (!token) return;
    if (!flyerPrompt.trim()) {
      showToast("Describe the flyer you want.", "error");
      return;
    }

    const userMessage: FlyerMessage = { role: "user", text: flyerPrompt.trim() };
    const newMessages = [...flyerMessages, userMessage];
    setFlyerMessages(newMessages);
    setFlyerPrompt("");
    setIsGeneratingFlyer(true);

    // Scroll to bottom
    setTimeout(() => {
      flyerScrollRef.current?.scrollTo({
        top: flyerScrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }, 100);

    try {
      // Build history from previous messages (not including the current one)
      const history = flyerMessages.map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const res = await fetch("/api/flyer-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          prompt: flyerPrompt.trim(),
          history,
        }),
      });

      const data = await res.json();

      if (res.ok && data.image) {
        const aiMessage: FlyerMessage = {
          role: "ai",
          text: data.text || "",
          image: data.image,
          mimeType: data.mimeType,
        };
        setFlyerMessages((prev) => [...prev, aiMessage]);
        showToast("Flyer generated!", "success");
      } else {
        showToast(data.error || "Failed to generate flyer.", "error");
        // Remove the user message if generation failed
        setFlyerMessages(flyerMessages);
      }
    } catch {
      showToast("Connection error.", "error");
      setFlyerMessages(flyerMessages);
    }
    setIsGeneratingFlyer(false);

    // Scroll to bottom after image loads
    setTimeout(() => {
      flyerScrollRef.current?.scrollTo({
        top: flyerScrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }, 300);
  };

  const handleDownloadFlyer = (image: string, mimeType: string) => {
    const ext = mimeType.includes("png") ? "png" : "jpg";
    const link = document.createElement("a");
    link.href = `data:${mimeType};base64,${image}`;
    link.download = `LIFE-Ministry-Flyer.${ext}`;
    link.click();
  };

  const handleNewFlyerThread = () => {
    setFlyerMessages([]);
    setFlyerPrompt("");
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // TAB 6: TESTIMONIES — APPROVE / DELETE
  // ═══════════════════════════════════════════════════════════════════════════

  const handleApproveTestimony = async (id: string) => {
    if (!token) return;
    setIsApprovingTestimony(id);
    try {
      const res = await fetch("/api/testimonies", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id, approved: true }),
      });

      if (res.ok) {
        setTestimonies((prev) =>
          prev.map((t) => (t.id === id ? { ...t, approved: true } : t))
        );
        showToast("Testimony approved!", "success");
      } else {
        showToast("Failed to approve testimony.", "error");
      }
    } catch {
      showToast("Connection error.", "error");
    }
    setIsApprovingTestimony(null);
  };

  const handleDeleteTestimony = async (id: string) => {
    if (!token) return;
    setIsDeletingTestimony(id);
    try {
      const res = await fetch(`/api/testimonies?id=${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        setTestimonies((prev) => prev.filter((t) => t.id !== id));
        showToast("Testimony removed.", "success");
      } else {
        showToast("Failed to delete testimony.", "error");
      }
    } catch {
      showToast("Connection error.", "error");
    }
    setIsDeletingTestimony(null);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // TESTIMONY EDIT — SAVE
  // ═══════════════════════════════════════════════════════════════════════════

  const openEditTestimony = (testimony: Testimony) => {
    setEditingTestimony(testimony);
    setEditTestimonyName(testimony.name);
    setEditTestimonyText(testimony.text);
    setEditTestimonyAnonymous(testimony.isAnonymous);
    setEditTestimonyApproved(testimony.approved);
  };

  const handleSaveTestimonyEdit = async () => {
    if (!token || !editingTestimony) return;
    setIsSavingTestimony(true);
    try {
      const res = await fetch("/api/testimonies", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: editingTestimony.id,
          name: editTestimonyAnonymous ? "Anonymous" : editTestimonyName,
          text: editTestimonyText,
          isAnonymous: editTestimonyAnonymous,
          approved: editTestimonyApproved,
        }),
      });

      if (res.ok) {
        const updated = await res.json();
        setTestimonies((prev) =>
          prev.map((t) =>
            t.id === editingTestimony.id ? { ...t, ...updated } : t
          )
        );
        setEditingTestimony(null);
        showToast("Testimony updated successfully!", "success");
      } else {
        showToast("Failed to update testimony.", "error");
      }
    } catch {
      showToast("Connection error.", "error");
    }
    setIsSavingTestimony(false);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // TAB 9: MESSAGING — HANDLERS
  // ═══════════════════════════════════════════════════════════════════════════

  const emailSubscriberCount = messagingSubscribers.filter(
    (s) => s.contactType === "email" && !s.suppressedAt
  ).length;
  const phoneSubscriberCount = messagingSubscribers.filter(
    (s) => s.contactType === "phone" && !s.suppressedAt
  ).length;

  const handleAddContact = async () => {
    if (!token) return;
    setIsSavingContact(true);
    try {
      const res = await fetch("/api/subscribers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: newContactName.trim(),
          contactType: newContactType,
          contact: newContactValue.trim(),
          consentConfirmed: contactConsentConfirmed,
        }),
      });

      if (res.ok) {
        const newSub = await res.json();
        setMessagingSubscribers((prev) => [...prev, newSub]);
        setNewContactName("");
        setNewContactValue("");
        setContactConsentConfirmed(false);
        setAddContactOpen(false);
        showToast("Contact added!", "success");
      } else {
        const err = await res.json();
        showToast(err.error || "Failed to add contact.", "error");
      }
    } catch {
      showToast("Connection error.", "error");
    }
    setIsSavingContact(false);
  };

  const handleBulkImport = async () => {
    if (!token) return;
    setIsImporting(true);
    try {
      const lines = bulkImportText
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      if (lines.length === 0) {
        showToast("No contacts to import.", "error");
        setIsImporting(false);
        return;
      }

      const contacts = lines.map((line) => ({
        name: bulkImportName.trim() || "Imported Contact",
        contactType: "email" as const,
        contact: line,
      }));

      const res = await fetch("/api/subscribers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ bulk: true, contacts, consentConfirmed: importConsentConfirmed }),
      });

      if (res.ok) {
        const result = await res.json();
        showToast(
          `Imported ${result.added} contacts (${result.skipped} skipped).`,
          "success"
        );
        setBulkImportText("");
        setBulkImportName("");
        setImportConsentConfirmed(false);
        setBulkImportOpen(false);
        // Refresh subscribers
        if (token) {
          const subRes = await fetch("/api/subscribers", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (subRes.ok) {
            const s = await subRes.json();
            setMessagingSubscribers(s.subscribers || []);
          }
        }
      } else {
        const err = await res.json();
        showToast(err.error || "Import failed.", "error");
      }
    } catch {
      showToast("Connection error.", "error");
    }
    setIsImporting(false);
  };

  const handleDeleteSubscriber = async (id: string) => {
    if (!token) return;
    setIsDeletingSubscriber(id);
    try {
      const res = await fetch(`/api/subscribers?id=${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        setMessagingSubscribers((prev) => prev.filter((s) => s.id !== id));
        showToast("Contact removed.", "success");
      } else {
        showToast("Failed to delete contact.", "error");
      }
    } catch {
      showToast("Connection error.", "error");
    }
    setIsDeletingSubscriber(null);
  };

  const handleSendBlast = async () => {
    if (!token) return;
    setIsSendingBlast(true);
    setBlastResult(null);
    setConfirmBlastOpen(false);
    try {
      const channels: string[] = [];
      if (blastEmail) channels.push("email");
      if (blastSms) channels.push("sms");

      const res = await fetch("/api/send-blast", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          subject: blastSubject,
          message: blastMessage,
          channels,
        }),
      });

      if (res.ok) {
        const result = await res.json();
        setBlastResult(result);
        showToast(
          `Sent ${result.emailsSent} emails, ${result.smsSent} texts.`,
          "success"
        );
        // Refresh blast logs
        const logsRes = await fetch("/api/send-blast", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (logsRes.ok) {
          const b = await logsRes.json();
          setBlastLogs(b.logs || []);
        }
      } else {
        const err = await res.json();
        showToast(err.error || "Failed to send blast.", "error");
      }
    } catch {
      showToast("Connection error.", "error");
    }
    setIsSendingBlast(false);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // Service details now belong to the weekly gathering editor.
  if (["this-sunday", "this-wednesday", "weekly-message", "settings"].includes(requestedTab ?? "")) {
    redirect("/admin");
  }
  if (isLoading) return <LoadingAdmin />;
  if (!token) {
    return <AdminLogin error={loginError} password={password} setPassword={setPassword} submitting={isLoggingIn} login={handleLogin} />;
  }

  return (
    <div className={`tide-page ${styles.tools}`}>
      {/* Toast */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <header className={styles.title}>
        <h1>Ministry tools</h1>
        <Button variant="outline" onClick={handleLogout}>Sign out</Button>
      </header>
      <Tabs
        value={activeTab}
        onValueChange={(tab) => window.history.replaceState(null, "", `/admin/legacy?tab=${tab}`)}
        className={styles.layout}
      >
        <nav aria-label="Ministry tools">
          <TabsList className={styles.nav}>
            {tabs.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id}>{tab.label}</TabsTrigger>
            ))}
          </TabsList>
        </nav>
        <div className={styles.panel}>
            <TabsContent value="daily-scripture">
              <div className="space-y-6 animate-fade-in">
                <div>
                  <h2 className="text-xl font-display font-semibold text-[#102c34] mb-1">
                    Daily Scripture
                  </h2>
                  <p className="text-sm font-body text-[#455e60] mb-6">
                    View today&apos;s auto-generated scripture or override it with
                    your own.
                  </p>
                </div>

                {/* Current Scripture Display */}
                {dailyScripture && dailyScripture.verse && (
                  <Card className="shadow-sm border-0">
                    <CardHeader>
                      <div className="flex flex-wrap items-start justify-between gap-2 w-full">
                        <Badge variant="secondary" className="font-body text-xs">
                          Today&apos;s Scripture
                        </Badge>
                        {dailyScripture.isManualOverride && (
                          <Badge variant="outline" className="font-body text-xs text-amber-700 bg-amber-50 border-amber-200">
                            Custom Override
                          </Badge>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent>
                      <blockquote className="font-display text-lg text-[#102c34] italic leading-relaxed mb-3">
                        &ldquo;{dailyScripture.verse}&rdquo;
                      </blockquote>
                      <p className="text-sm font-body text-[#13585b] font-semibold mb-2">
                        {dailyScripture.reference}
                      </p>
                      <p className="text-sm font-body text-[#455e60] leading-relaxed">
                        {dailyScripture.reflection}
                      </p>
                      <Separator className="my-4" />
                      <p className="text-xs font-body text-[#455e60]">
                        Generated: {formatTimestamp(dailyScripture.generatedAt)}
                      </p>
                    </CardContent>
                  </Card>
                )}

                {/* Override Toggle */}
                <Card className="shadow-sm border-0">
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <div>
                        <p className="font-semibold font-body text-[#102c34] text-sm">
                          Override with custom scripture
                        </p>
                        <p className="text-xs font-body text-[#455e60] mt-0.5">
                          Replace the AI-generated scripture for today
                        </p>
                      </div>
                      <button
                        aria-label="Override with custom scripture"
                        aria-pressed={scriptureOverride}
                        onClick={() => setScriptureOverride(!scriptureOverride)}
                        className={`relative shrink-0 w-12 h-6 rounded-full transition-colors ${
                          scriptureOverride ? "bg-[#13585b]" : "bg-gray-300"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                            scriptureOverride ? "translate-x-6" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>

                    {scriptureOverride && (
                      <div className="space-y-4 pt-4 border-t border-border">
                        <div>
                          <label htmlFor="customVerse" className={labelClass}>Verse Text</label>
                          <Textarea id="customVerse"
                            rows={3}
                            value={customVerse}
                            onChange={(e) => setCustomVerse(e.target.value)}
                            placeholder="For God so loved the world..."
                            className="px-4 py-3 font-body resize-y"
                          />
                        </div>
                        <div>
                          <label htmlFor="customReference" className={labelClass}>Reference</label>
                          <Input id="customReference"
                            type="text"
                            value={customReference}
                            onChange={(e) => setCustomReference(e.target.value)}
                            placeholder="John 3:16"
                            className="h-11 px-4 font-body"
                          />
                        </div>
                        <div>
                          <label htmlFor="customReflection" className={labelClass}>Reflection</label>
                          <Input id="customReflection"
                            type="text"
                            value={customReflection}
                            onChange={(e) => setCustomReflection(e.target.value)}
                            placeholder="A warm, encouraging one-line reflection..."
                            className="h-11 px-4 font-body"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                          <p className="text-xs font-body text-[#455e60]">
                            Leave empty to use AI-generated scripture tomorrow.
                          </p>
                          <Button
                            onClick={handleSaveScripture}
                            disabled={
                              isSavingScripture ||
                              !customVerse.trim() ||
                              !customReference.trim() ||
                              !customReflection.trim()
                            }
                            className="bg-[#13585b] hover:bg-[#0d4446] text-white font-semibold font-body"
                            size="lg"
                          >
                            {isSavingScripture ? (
                              <>
                                <Spinner />
                                Saving...
                              </>
                            ) : (
                              "Save Custom Scripture"
                            )}
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* ═════════════════════════════════════════════════════════════════
                TAB 3: PAST LESSONS
                ═════════════════════════════════════════════════════════════════ */}
            <TabsContent value="past-lessons">
              <div className="space-y-6 animate-fade-in">
                <div>
                  <h2 className="text-xl font-display font-semibold text-[#102c34] mb-1">
                    Messages &amp; media
                  </h2>
                  <p className="text-sm font-body text-[#455e60] mb-6">
                    Add or remove past sermons and Bible studies, then save the list.
                    For this week’s message or Meet link, <Link className="font-semibold underline underline-offset-4" href="/admin">edit a gathering</Link>.
                  </p>
                </div>

                {videoState === "loading" ? <p role="status">Loading videos…</p>
                  : videoState === "failed" ? (
                    <div role="alert">Videos couldn’t load. Reload the page before editing.</div>
                  ) : (
                    <>
                      {/* Add Video Form */}
                      <Card className="shadow-sm border-0">
                        <CardHeader>
                          <CardTitle className="font-display text-[#102c34]">Add New Video</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="sm:col-span-2">
                              <label htmlFor="newVideoUrl" className={labelClass}>YouTube URL</label>
                              <Input id="newVideoUrl"
                                type="text"
                                value={newVideoUrl}
                                onChange={(e) => setNewVideoUrl(e.target.value)}
                                placeholder="https://youtube.com/watch?v=..."
                                className="h-11 px-4 font-body"
                              />
                            </div>
                            <div>
                              <label htmlFor="newVideoTitle" className={labelClass}>Title</label>
                              <Input id="newVideoTitle"
                                type="text"
                                value={newVideoTitle}
                                onChange={(e) => setNewVideoTitle(e.target.value)}
                                placeholder="Walking in the Light"
                                className="h-11 px-4 font-body"
                              />
                            </div>
                            <div>
                              <label htmlFor="newVideoDate" className={labelClass}>Date</label>
                              <Input id="newVideoDate"
                                type="date"
                                value={newVideoDate}
                                onChange={(e) => setNewVideoDate(e.target.value)}
                                className="h-11 px-4 font-body"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label htmlFor="newVideoScripture" className={labelClass}>
                                Scripture Reference{" "}
                                <span className="text-[#455e60] font-normal">
                                  (optional)
                                </span>
                              </label>
                              <Input id="newVideoScripture"
                                type="text"
                                value={newVideoScripture}
                                onChange={(e) => setNewVideoScripture(e.target.value)}
                                placeholder="John 8:12"
                                className="h-11 px-4 font-body"
                              />
                            </div>
                          </div>
                          <div className="mt-4 flex justify-end">
                            <Button
                              disabled={isSavingVideos}
                              onClick={handleAddVideo}
                              className="bg-[#102c34] hover:bg-[#102c34]/80 text-white font-semibold font-body"
                            >
                              Add Video
                            </Button>
                          </div>
                        </CardContent>
                      </Card>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm" role="status">{videosChanged ? "You have unsaved changes." : ""}</p>
                        <Button
                          onClick={handleSaveVideos}
                          disabled={!videosChanged || isSavingVideos}
                          className="bg-[#13585b] hover:bg-[#0d4446] text-white font-semibold font-body"
                        >
                          {isSavingVideos ? <><Spinner /> Saving…</> : "Save All Videos"}
                        </Button>
                      </div>

                      {/* Video List */}
                      {youtubeVideos.length > 0 ? (
                        <div className="space-y-3">
                          {youtubeVideos.map((video) => (
                            <Card key={video.id} className="shadow-sm border-0">
                              <CardContent className="py-4">
                                <div className="flex items-center justify-between gap-4">
                                  <div className="flex-1 min-w-0">
                                    <p className="font-semibold font-body text-[#102c34] text-sm truncate">
                                      {video.title}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-3 mt-1">
                                      {video.date && (
                                        <span className="text-xs font-body text-[#455e60]">
                                          {formatDate(video.date)}
                                        </span>
                                      )}
                                      {video.scripture && (
                                        <Badge variant="secondary" className="font-body text-xs">
                                          {video.scripture}
                                        </Badge>
                                      )}
                                    </div>
                                    <p className="text-xs font-body text-[#455e60] mt-0.5 truncate">
                                      {video.url}
                                    </p>
                                  </div>
                                  <Button
                                    variant="destructive"
                                    size="icon"
                                    disabled={isSavingVideos}
                                    onClick={() => handleDeleteVideo(video.id)}
                                    title="Remove video"
                                  >
                                    <TrashIcon />
                                  </Button>
                                </div>
                              </CardContent>
                            </Card>
                          ))}


                        </div>
                      ) : (
                        <Card className="shadow-sm border-0">
                          <CardContent className="text-center py-12">
                            <p className="text-[#455e60] text-sm font-body">
                              No past lessons yet. Add your first video above.
                            </p>
                          </CardContent>
                        </Card>
                      )}
                    </>
                  )}
              </div>
            </TabsContent>

            {/* ═════════════════════════════════════════════════════════════════
                TAB 4: FLYER GENERATOR
                ═════════════════════════════════════════════════════════════════ */}
            <TabsContent value="flyer">
              <div className="space-y-6 animate-fade-in">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-display font-semibold text-[#102c34] mb-1">
                      Flyer Generator
                    </h2>
                    <p className="text-sm font-body text-[#455e60]">
                      Describe the flyer you want and AI will create it. Edit by sending follow-up messages.
                    </p>
                  </div>
                  {flyerMessages.length > 0 && (
                    <Button
                      variant="outline"
                      onClick={handleNewFlyerThread}
                      className="font-body text-sm shrink-0"
                    >
                      New Flyer
                    </Button>
                  )}
                </div>

                {/* Chat Thread */}
                <Card className="shadow-sm border-0">
                  <CardContent className="pt-6">
                    {/* Messages Area */}
                    <div
                      ref={flyerScrollRef}
                      className="space-y-4 max-h-[55dvh] overflow-y-auto mb-4 scroll-smooth"
                    >
                      {flyerMessages.length === 0 && !isGeneratingFlyer && (
                        <div className="text-center py-6 sm:py-14 text-[#455e60] font-body">
                          <div className="text-4xl mb-3 opacity-40">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0022.5 18.75V5.25A2.25 2.25 0 0020.25 3H3.75A2.25 2.25 0 001.5 5.25v13.5A2.25 2.25 0 003.75 21z" />
                            </svg>
                          </div>
                          <p className="text-sm font-medium mb-1">No flyers yet</p>
                          <p className="text-xs max-w-sm mx-auto">
                            Try “An Easter Sunday celebration with a golden sunrise.”
                          </p>
                        </div>
                      )}

                      {flyerMessages.map((msg, i) => (
                        <div key={i}>
                          {msg.role === "user" ? (
                            <div className="flex justify-end">
                              <div className="bg-[#13585b] text-white px-4 py-2.5 rounded-2xl rounded-br-md max-w-[80%] font-body text-sm">
                                {msg.text}
                              </div>
                            </div>
                          ) : (
                            <div className="flex justify-start">
                              <div className="bg-[#e4eeeb] rounded-2xl rounded-bl-md p-3 max-w-[90%]">
                                {msg.image && msg.mimeType && (
                                  <div className="mb-3">
                                    <Image
                                      src={`data:${msg.mimeType};base64,${msg.image}`}
                                      alt="Generated flyer"
                                      width={480}
                                      height={480}
                                      className="rounded-xl w-full max-w-[480px]"
                                      unoptimized
                                    />
                                  </div>
                                )}
                                {msg.text && (
                                  <p className="text-xs font-body text-[#455e60] mb-2">
                                    {msg.text}
                                  </p>
                                )}
                                {msg.image && msg.mimeType && (
                                  <div className="flex gap-2">
                                    <Button
                                      size="sm"
                                      className="h-8 px-4 bg-[#13585b] hover:bg-[#0d4446] text-white font-body text-xs"
                                      onClick={() =>
                                        handleDownloadFlyer(msg.image!, msg.mimeType!)
                                      }
                                    >
                                      <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                      </svg>
                                      Download
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}

                      {isGeneratingFlyer && (
                        <div className="flex justify-start">
                          <div className="bg-[#e4eeeb] rounded-2xl rounded-bl-md px-5 py-4">
                            <div className="flex items-center gap-2 text-[#455e60] font-body text-sm">
                              <Spinner />
                              <span>Creating your flyer...</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Input Bar */}
                    <div className="flex gap-2 items-end">
                      <Textarea
                        aria-label="Flyer description"
                        value={flyerPrompt}
                        onChange={(e) => setFlyerPrompt(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            if (flyerPrompt.trim() && !isGeneratingFlyer) {
                              handleGenerateFlyer();
                            }
                          }
                        }}
                        placeholder={
                          flyerMessages.length === 0
                            ? "Describe the flyer you want..."
                            : "Describe what to change..."
                        }
                        rows={1}
                        className="flex-1 px-4 py-3 font-body resize-none min-h-[44px] max-h-[120px]"
                      />
                      <Button
                        aria-label="Generate flyer"
                        onClick={handleGenerateFlyer}
                        disabled={isGeneratingFlyer || !flyerPrompt.trim()}
                        className="h-11 px-5 bg-[#13585b] hover:bg-[#0d4446] text-white font-semibold font-body shrink-0"
                      >
                        {isGeneratingFlyer ? (
                          <Spinner />
                        ) : (
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                          </svg>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* ═════════════════════════════════════════════════════════════════
                TAB 6: TESTIMONIES
                ═════════════════════════════════════════════════════════════════ */}
            <TabsContent value="testimonies">
              <div className="space-y-6 animate-fade-in">
                <div>
                  <h2 className="text-xl font-display font-semibold text-[#102c34] mb-1">
                    Testimonies
                  </h2>
                  <p className="text-sm font-body text-[#455e60]">
                    {testimonies.length} testimon
                    {testimonies.length !== 1 ? "ies" : "y"} total.{" "}
                    {testimonies.filter((t) => !t.approved).length} awaiting
                    approval.
                  </p>
                </div>

                {testimonies.length > 0 ? (
                  <div className="space-y-3">
                    {testimonies.map((testimony) => (
                      <Card
                        key={testimony.id}
                        className={`shadow-sm border-0 ${
                          !testimony.approved
                            ? "border-l-4 border-l-amber-400"
                            : ""
                        }`}
                      >
                        <CardContent className="py-4">
                          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-2 flex-wrap">
                                <p className="font-semibold font-body text-[#102c34] text-sm">
                                  {testimony.name}
                                </p>
                                {!testimony.approved ? (
                                  <Badge variant="outline" className="font-body text-xs text-amber-700 bg-amber-50 border-amber-200">
                                    Pending Approval
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="font-body text-xs text-emerald-700 bg-emerald-50 border-emerald-200">
                                    Approved
                                  </Badge>
                                )}
                                {testimony.isAnonymous && (
                                  <Badge variant="secondary" className="font-body text-xs">
                                    Anonymous
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm font-body text-[#455e60] leading-relaxed">
                                {testimony.text}
                              </p>
                              <div className="flex flex-wrap items-center gap-3 mt-3">
                                <span className="text-xs font-body text-[#455e60]">
                                  {formatTimestamp(testimony.createdAt)}
                                </span>
                                <Badge variant="outline" className="font-body text-xs text-[#13585b]">
                                  {testimony.blessedCount} blessed
                                </Badge>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {!testimony.approved && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() =>
                                    handleApproveTestimony(testimony.id)
                                  }
                                  disabled={
                                    isApprovingTestimony === testimony.id
                                  }
                                  className="text-emerald-500 hover:text-emerald-700 hover:bg-emerald-50"
                                  title="Approve testimony"
                                >
                                  {isApprovingTestimony === testimony.id ? (
                                    <Spinner />
                                  ) : (
                                    <svg
                                      className="w-5 h-5"
                                      fill="none"
                                      stroke="currentColor"
                                      viewBox="0 0 24 24"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M5 13l4 4L19 7"
                                      />
                                    </svg>
                                  )}
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEditTestimony(testimony)}
                                className="text-[#13585b] hover:text-[#0d4446] hover:bg-[#e4eeeb]"
                                title="Edit testimony"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </Button>
                              <Button
                                variant="destructive"
                                size="icon"
                                onClick={() =>
                                  handleDeleteTestimony(testimony.id)
                                }
                                disabled={isDeletingTestimony === testimony.id}
                                title="Delete testimony"
                              >
                                {isDeletingTestimony === testimony.id ? (
                                  <Spinner />
                                ) : (
                                  <TrashIcon />
                                )}
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <Card className="shadow-sm border-0">
                    <CardContent className="text-center py-12">
                      <p className="text-[#455e60] text-sm font-body">
                        No testimonies yet.
                      </p>
                    </CardContent>
                  </Card>
                )}

                {/* Testimony Edit Dialog */}
                <Dialog open={!!editingTestimony} onOpenChange={(open) => { if (!open) setEditingTestimony(null); }}>
                  <DialogContent className={styles.dialog}>
                    <DialogHeader>
                      <DialogTitle className="font-display text-[#102c34]">Edit Testimony</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                      <div>
                        <label htmlFor="editTestimonyName" className={labelClass}>Name</label>
                        <Input id="editTestimonyName"
                          type="text"
                          value={editTestimonyName}
                          onChange={(e) => setEditTestimonyName(e.target.value)}
                          placeholder="Name"
                          className="h-11 px-4 font-body"
                          disabled={editTestimonyAnonymous}
                        />
                      </div>
                      <div>
                        <label htmlFor="editTestimonyText" className={labelClass}>Testimony</label>
                        <Textarea id="editTestimonyText"
                          rows={5}
                          value={editTestimonyText}
                          onChange={(e) => setEditTestimonyText(e.target.value)}
                          placeholder="Testimony text..."
                          className="px-4 py-3 font-body resize-y"
                        />
                      </div>
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editTestimonyAnonymous}
                          onChange={(e) => {
                            setEditTestimonyAnonymous(e.target.checked);
                            if (e.target.checked) setEditTestimonyName("Anonymous");
                          }}
                          className="w-4 h-4 rounded border-gray-300 text-[#13585b] focus:ring-[#13585b]"
                        />
                        <span className="text-sm font-body text-[#102c34]">Anonymous</span>
                      </label>
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editTestimonyApproved}
                          onChange={(e) => setEditTestimonyApproved(e.target.checked)}
                          className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-600"
                        />
                        <span className="text-sm font-body text-[#102c34]">Approved</span>
                      </label>
                    </div>
                    <DialogFooter>
                      <Button
                        onClick={handleSaveTestimonyEdit}
                        disabled={isSavingTestimony || !editTestimonyText.trim()}
                        className="bg-[#13585b] hover:bg-[#0d4446] text-white font-semibold font-body"
                      >
                        {isSavingTestimony ? (
                          <>
                            <Spinner />
                            Saving...
                          </>
                        ) : (
                          "Save Changes"
                        )}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </TabsContent>

            {/* ═════════════════════════════════════════════════════════════════
                TAB 8: INSIGHTS
                ═════════════════════════════════════════════════════════════════ */}
            <TabsContent value="insights">
              {activeTab === "insights" && token && (
                <InsightInbox key={token} token={token} showToast={showToast} />
              )}
            </TabsContent>

            {/* ═════════════════════════════════════════════════════════════════
                TAB 9: MESSAGING
                ═════════════════════════════════════════════════════════════════ */}
            <TabsContent value="messaging">
              <div className="space-y-8 animate-fade-in">
                <div>
                  <h2 className="text-xl font-display font-semibold text-[#102c34] mb-1">
                    Messaging
                  </h2>
                  <p className="text-sm font-body text-[#455e60]">
                    Send blast messages to your subscribers via email and SMS.
                  </p>
                </div>

                {/* ─── Section 1: Contacts ──────────────────────────────────────── */}
                <div>
                  <h3 className="text-base font-display font-semibold text-[#102c34] mb-3">
                    Contacts
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 mb-4">
                    <Badge variant="secondary" className="font-body text-xs">
                      {emailSubscriberCount} email subscriber{emailSubscriberCount !== 1 ? "s" : ""}
                    </Badge>
                    <Badge variant="secondary" className="font-body text-xs">
                      {phoneSubscriberCount} phone subscriber{phoneSubscriberCount !== 1 ? "s" : ""}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-3 mb-4">
                    <Button
                      onClick={() => setAddContactOpen(true)}
                      className="bg-[#13585b] hover:bg-[#0d4446] text-white font-body font-semibold"
                    >
                      Add Contact
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setBulkImportOpen(true)}
                      className="font-body font-semibold"
                    >
                      Bulk Import
                    </Button>
                  </div>

                  <div className="max-h-[320px] overflow-y-auto space-y-2">
                    {messagingSubscribers.length > 0 ? (
                      messagingSubscribers.map((sub) => (
                        <Card key={sub.id} className="shadow-sm border-0">
                          <CardContent className="py-3">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
                                <div className="min-w-0 flex-1 basis-40">
                                  <p className="font-semibold font-body text-[#102c34] text-sm truncate">
                                    {sub.name}
                                  </p>
                                  <p className="text-xs font-body text-[#455e60] truncate">
                                    {sub.contact}
                                  </p>
                                </div>
                                <Badge
                                  variant={sub.contactType === "email" ? "default" : "secondary"}
                                  className="font-body text-xs shrink-0"
                                >
                                  {sub.contactType}
                                </Badge>
                                {sub.suppressedAt && <Badge variant="outline" className="font-body text-xs shrink-0">suppressed</Badge>}
                              </div>
                              <Button
                                variant="destructive"
                                size="icon"
                                onClick={() => handleDeleteSubscriber(sub.id)}
                                disabled={isDeletingSubscriber === sub.id}
                                title="Delete contact"
                                className="shrink-0"
                              >
                                {isDeletingSubscriber === sub.id ? (
                                  <Spinner />
                                ) : (
                                  <TrashIcon />
                                )}
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))
                    ) : (
                      <Card className="shadow-sm border-0">
                        <CardContent className="text-center py-8">
                          <p className="text-[#455e60] text-sm font-body">
                            No subscribers yet. Add contacts to get started.
                          </p>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                </div>

                <Separator />

                {/* ─── Section 2: Send a Blast ──────────────────────────────────── */}
                <div>
                  <h3 className="text-base font-display font-semibold text-[#102c34] mb-3">
                    Send a Blast
                  </h3>
                  <Card className="shadow-sm border-0">
                    <CardContent className="pt-6">
                      <div className="space-y-4">
                        <div>
                          <label htmlFor="blastSubject" className={labelClass}>Subject</label>
                          <Input id="blastSubject"
                            value={blastSubject}
                            onChange={(e) => setBlastSubject(e.target.value)}
                            placeholder="e.g. This Sunday: Walking in Faith"
                            className="h-11 px-4 font-body"
                          />
                        </div>

                        <div>
                          <label htmlFor="blastMessage" className={labelClass}>Message</label>
                          <Textarea id="blastMessage"
                            value={blastMessage}
                            onChange={(e) => setBlastMessage(e.target.value)}
                            placeholder="Write your message here..."
                            rows={6}
                            className="px-4 py-3 font-body"
                          />
                        </div>

                        <div>
                          <label className={labelClass}>Channels</label>
                          <div className="flex flex-wrap gap-3">
                            <Button
                              type="button"
                              variant={blastEmail ? "default" : "outline"}
                              aria-pressed={blastEmail}
                              onClick={() => setBlastEmail(!blastEmail)}
                              className={`font-body font-semibold ${blastEmail ? "bg-[#13585b] hover:bg-[#0d4446] text-white" : ""}`}
                            >
                              Email ({emailSubscriberCount})
                            </Button>
                            <Button
                              type="button"
                              variant={blastSms ? "default" : "outline"}
                              aria-pressed={blastSms}
                              onClick={() => setBlastSms(!blastSms)}
                              className={`font-body font-semibold ${blastSms ? "bg-[#13585b] hover:bg-[#0d4446] text-white" : ""}`}
                            >
                              SMS ({phoneSubscriberCount})
                            </Button>
                          </div>
                        </div>

                        {/* Preview */}
                        {(blastSubject || blastMessage) && (
                          <div>
                            <label className={labelClass}>Preview</label>
                            <div className="border rounded-lg p-4 bg-[#f8f9f6]">
                              {blastEmail && (
                                <div className="mb-4">
                                  <p className="text-sm font-body text-[#455e60] mb-2 font-semibold">
                                    Email Preview
                                  </p>
                                  <div className="bg-white rounded-lg p-4 border">
                                    <h4 className="font-semibold text-[#102c34] text-sm mb-2">
                                      {blastSubject || "(No subject)"}
                                    </h4>
                                    <p className="text-xs text-[#455e60] whitespace-pre-wrap">
                                      {blastMessage || "(No message)"}
                                    </p>
                                    <hr className="my-3 border-[#d6e3df]" />
                                    <p className="text-xs text-[#455e60]">
                                      L.I.F.E. Ministry — Lord Is Forever Emmanuel
                                    </p>
                                  </div>
                                </div>
                              )}
                              {blastSms && (
                                <div>
                                  <p className="text-sm font-body text-[#455e60] mb-2 font-semibold">
                                    SMS Preview
                                  </p>
                                  <div className="bg-white rounded-lg p-4 border">
                                    <p className="text-xs text-[#102c34] whitespace-pre-wrap">
                                      {blastSubject || "(No subject)"}{"\n\n"}
                                      {blastMessage || "(No message)"}{"\n\n"}
                                      {"— L.I.F.E. Ministry"}
                                    </p>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        <Button
                          onClick={() => setConfirmBlastOpen(true)}
                          disabled={
                            isSendingBlast ||
                            !blastSubject.trim() ||
                            !blastMessage.trim() ||
                            (!blastEmail && !blastSms)
                          }
                          className="w-full h-11 bg-[#13585b] hover:bg-[#0d4446] text-white font-semibold font-body"
                          size="lg"
                        >
                          {isSendingBlast ? (
                            <>
                              <Spinner />
                              Sending...
                            </>
                          ) : (
                            "Send to All Subscribers"
                          )}
                        </Button>

                        {/* Result */}
                        {blastResult && (
                          <Card className="border-emerald-200 bg-emerald-50">
                            <CardContent className="py-4">
                              <p className="text-sm font-body text-emerald-800 font-semibold">
                                Sent {blastResult.emailsSent} email{blastResult.emailsSent !== 1 ? "s" : ""},{" "}
                                {blastResult.smsSent} text{blastResult.smsSent !== 1 ? "s" : ""}
                              </p>
                              {blastResult.errors.length > 0 && (
                                <div className="mt-2">
                                  <p className="text-xs font-body text-amber-700 font-semibold">
                                    {blastResult.errors.length} warning{blastResult.errors.length !== 1 ? "s" : ""}:
                                  </p>
                                  {blastResult.errors.map((err, i) => (
                                    <p
                                      key={i}
                                      className="text-xs font-body text-amber-600 mt-0.5"
                                    >
                                      {err}
                                    </p>
                                  ))}
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Separator />

                {/* ─── Section 3: Sent History ──────────────────────────────────── */}
                <div>
                  <h3 className="text-base font-display font-semibold text-[#102c34] mb-3">
                    Sent History
                  </h3>
                  {blastLogs.length > 0 ? (
                    <div className="space-y-2">
                      {blastLogs.map((log) => (
                        <Card key={log.id} className="shadow-sm border-0">
                          <CardContent className="py-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1 basis-40">
                                <p className="font-semibold font-body text-[#102c34] text-sm truncate">
                                  {log.subject}
                                </p>
                                <div className="flex flex-wrap items-center gap-3 mt-2">
                                  <span className="text-xs font-body text-[#455e60]">
                                    {formatTimestamp(log.sentAt)}
                                  </span>
                                  {log.emailsSent > 0 && (
                                    <Badge variant="secondary" className="font-body text-xs">
                                      {log.emailsSent} email{log.emailsSent !== 1 ? "s" : ""}
                                    </Badge>
                                  )}
                                  {log.smsSent > 0 && (
                                    <Badge variant="secondary" className="font-body text-xs">
                                      {log.smsSent} text{log.smsSent !== 1 ? "s" : ""}
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <Card className="shadow-sm border-0">
                      <CardContent className="text-center py-8">
                        <p className="text-[#455e60] text-sm font-body">
                          No blasts sent yet. Send your first message above.
                        </p>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>

              {/* ─── Add Contact Dialog ──────────────────────────────────────────── */}
              <Dialog open={addContactOpen} onOpenChange={setAddContactOpen}>
                <DialogContent className={styles.dialog}>
                  <DialogHeader>
                    <DialogTitle className="font-display text-[#102c34]">
                      Add Contact
                    </DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-2">
                    <div>
                      <label htmlFor="newContactName" className={labelClass}>Name</label>
                      <Input id="newContactName"
                        value={newContactName}
                        onChange={(e) => setNewContactName(e.target.value)}
                        placeholder="John Doe"
                        className="h-11 px-4 font-body"
                      />
                    </div>
                    <label className="flex items-start gap-3 text-sm font-body leading-relaxed text-[#455e60]">
                      <input checked={contactConsentConfirmed} className="mt-1 size-4" onChange={(event) => setContactConsentConfirmed(event.target.checked)} type="checkbox" />
                      This person asked to receive ministry messages.
                    </label>
                    <div>
                      <label className={labelClass}>Contact Type</label>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant={newContactType === "email" ? "default" : "outline"}
                          onClick={() => setNewContactType("email")}
                          className={`flex-1 font-body font-semibold ${newContactType === "email" ? "bg-[#13585b] hover:bg-[#0d4446] text-white" : ""}`}
                        >
                          Email
                        </Button>
                        <Button
                          type="button"
                          variant={newContactType === "phone" ? "default" : "outline"}
                          onClick={() => setNewContactType("phone")}
                          className={`flex-1 font-body font-semibold ${newContactType === "phone" ? "bg-[#13585b] hover:bg-[#0d4446] text-white" : ""}`}
                        >
                          Phone
                        </Button>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="newContactValue" className={labelClass}>
                        {newContactType === "email" ? "Email Address" : "Phone Number"}
                      </label>
                      <Input id="newContactValue"
                        type={newContactType === "email" ? "email" : "tel"}
                        value={newContactValue}
                        onChange={(e) => setNewContactValue(e.target.value)}
                        placeholder={
                          newContactType === "email"
                            ? "john@example.com"
                            : "+1 555 123 4567"
                        }
                        className="h-11 px-4 font-body"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      onClick={handleAddContact}
                      disabled={
                        isSavingContact ||
                        !newContactName.trim() ||
                        !newContactValue.trim() ||
                        !contactConsentConfirmed
                      }
                      className="bg-[#13585b] hover:bg-[#0d4446] text-white font-semibold font-body"
                    >
                      {isSavingContact ? (
                        <>
                          <Spinner />
                          Saving...
                        </>
                      ) : (
                        "Save Contact"
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {/* ─── Bulk Import Dialog ──────────────────────────────────────────── */}
              <Dialog open={bulkImportOpen} onOpenChange={setBulkImportOpen}>
                <DialogContent className={styles.dialog}>
                  <DialogHeader>
                    <DialogTitle className="font-display text-[#102c34]">
                      Bulk Import Emails
                    </DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-2">
                    <div>
                      <label htmlFor="bulkImportName" className={labelClass}>Default Name</label>
                      <Input id="bulkImportName"
                        value={bulkImportName}
                        onChange={(e) => setBulkImportName(e.target.value)}
                        placeholder="Imported Contact"
                        className="h-11 px-4 font-body"
                      />
                    </div>
                    <div>
                      <label htmlFor="bulkImportText" className={labelClass}>
                        Paste emails, one per line
                      </label>
                      <Textarea id="bulkImportText"
                        value={bulkImportText}
                        onChange={(e) => setBulkImportText(e.target.value)}
                        placeholder={"john@example.com\njane@example.com\n..."}
                        rows={8}
                        className="px-4 py-3 font-body font-mono text-sm"
                      />
                      <p className="text-xs font-body text-[#455e60] mt-1">
                        {bulkImportText
                          .split("\n")
                          .filter((l) => l.trim().length > 0).length}{" "}
                        email(s) detected
                      </p>
                    </div>
                    <label className="flex items-start gap-3 text-sm font-body leading-relaxed text-[#455e60]">
                      <input checked={importConsentConfirmed} className="mt-1 size-4" onChange={(event) => setImportConsentConfirmed(event.target.checked)} type="checkbox" />
                      Every person in this list asked to receive ministry messages.
                    </label>
                  </div>
                  <DialogFooter>
                    <Button
                      onClick={handleBulkImport}
                      disabled={
                        isImporting ||
                        bulkImportText
                          .split("\n")
                          .filter((l) => l.trim().length > 0).length === 0 ||
                        !importConsentConfirmed
                      }
                      className="bg-[#13585b] hover:bg-[#0d4446] text-white font-semibold font-body"
                    >
                      {isImporting ? (
                        <>
                          <Spinner />
                          Importing...
                        </>
                      ) : (
                        "Import"
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {/* ─── Confirm Blast Dialog ─────────────────────────────────────────── */}
              <Dialog open={confirmBlastOpen} onOpenChange={setConfirmBlastOpen}>
                <DialogContent className={styles.dialog}>
                  <DialogHeader>
                    <DialogTitle className="font-display text-[#102c34]">
                      Confirm Send
                    </DialogTitle>
                  </DialogHeader>
                  <div className="py-2">
                    <p className="text-sm font-body text-[#455e60]">
                      Are you sure? This will send to{" "}
                      <span className="font-semibold text-[#102c34]">
                        {(blastEmail ? emailSubscriberCount : 0) +
                          (blastSms ? phoneSubscriberCount : 0)}{" "}
                        people
                      </span>
                      .
                    </p>
                    {blastEmail && emailSubscriberCount > 0 && (
                      <p className="text-xs font-body text-[#455e60] mt-1">
                        {emailSubscriberCount} email{emailSubscriberCount !== 1 ? "s" : ""}
                      </p>
                    )}
                    {blastSms && phoneSubscriberCount > 0 && (
                      <p className="text-xs font-body text-[#455e60] mt-1">
                        {phoneSubscriberCount} text message{phoneSubscriberCount !== 1 ? "s" : ""}
                      </p>
                    )}
                  </div>
                  <DialogFooter className="gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setConfirmBlastOpen(false)}
                      className="font-body"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleSendBlast}
                      className="bg-[#13585b] hover:bg-[#0d4446] text-white font-semibold font-body"
                    >
                      Send Now
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </TabsContent>

        </div>
      </Tabs>
    </div>
  );
}

function InsightInbox({ token, showToast }: {
  token: string;
  showToast: (message: string, type: "success" | "error") => void;
}) {
  const [insights, setInsights] = useState<Insight[] | null>(null);
  const [isDeletingInsight, setIsDeletingInsight] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const response = await fetch("/api/insights", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
          signal,
        });
        if (!response.ok) throw new Error("Topics unavailable");
        const data = await response.json();
        if (!Array.isArray(data.insights)) throw new Error("Invalid topics");
        if (!signal.aborted) setInsights(data.insights);
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [token, attempt]);

  const handleDeleteInsight = async (id: string) => {
    setIsDeletingInsight(id);
    try {
      const res = await fetch(`/api/insights?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        setInsights((prev) => prev && prev.filter((i) => i.id !== id));
        showToast("Topic removed.", "success");
      } else {
        showToast("Failed to delete topic.", "error");
      }
    } catch {
      showToast("Connection error.", "error");
    }
    setIsDeletingInsight(null);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <h2 className="text-xl font-display font-semibold text-[#102c34] mb-1">
        Ask the Word topics
      </h2>
      {failed ? (
        <div role="alert" className="space-y-3">
          <p>We couldn’t load shared topics.</p>
          <Button variant="outline" onClick={() => {
            setFailed(false);
            setAttempt((value) => value + 1);
          }}>Try again</Button>
        </div>
      ) : !insights ? (
        <p role="status">Loading shared topics…</p>
      ) : (
        <>
          <p className="text-sm font-body text-[#455e60]">
            {insights.length} shared topic{insights.length !== 1 ? "s" : ""} from the community.
          </p>
          {insights.length > 0 ? (
            <div className="space-y-3">
              {insights.map((insight) => (
                <Card key={insight.id} className="shadow-sm border-0">
                  <CardContent className="py-4">
                    <div className="flex flex-col items-start justify-between gap-4 sm:flex-row">
                      <div className="min-w-0 w-full flex-1 [overflow-wrap:anywhere]">
                        <p className="whitespace-pre-wrap font-semibold font-body text-[#102c34] text-sm">
                          {insight.topic}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 mt-3">
                          <span className="text-xs font-body text-[#455e60]">
                            {formatTimestamp(insight.timestamp)}
                          </span>
                          {insight.scripture && (
                            <Badge variant="secondary" className="max-w-full font-body text-xs">
                              {insight.scripture}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <Button
                        variant="destructive"
                        size="icon"
                        onClick={() => handleDeleteInsight(insight.id)}
                        disabled={isDeletingInsight !== null}
                        aria-label="Delete topic"
                      >
                        {isDeletingInsight === insight.id ? (
                          <Spinner />
                        ) : (
                          <TrashIcon />
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="shadow-sm border-0">
              <CardContent className="text-center py-12">
                <p className="text-[#455e60] text-sm font-body">
                  No shared topics yet. Topics visitors choose to share will appear here.
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
