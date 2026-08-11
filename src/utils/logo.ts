import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../firebase";

const LOCAL_LOGO_KEY = "amk_saved_site_logo_url_v1";
export const DEFAULT_SITE_LOGO = "/icon-192.png";

/**
 * Resizes and compresses image data URLs or Files down to a lightweight PNG Base64 string (~20-40KB)
 * to prevent exceeding Firestore's 1MB document size limit.
 */
export function compressImageToBase64(
  fileOrDataUrl: File | string,
  maxWidth = 256,
  maxHeight = 256
): Promise<string> {
  return new Promise((resolve) => {
    // If it's a standard HTTP/HTTPS or local path, no compression needed
    if (
      typeof fileOrDataUrl === "string" &&
      (fileOrDataUrl.startsWith("http://") ||
        fileOrDataUrl.startsWith("https://") ||
        fileOrDataUrl.startsWith("/"))
    ) {
      return resolve(fileOrDataUrl);
    }

    const processSrc = (src: string) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          return resolve(src);
        }

        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/png");
        resolve(compressed);
      };

      img.onerror = () => {
        resolve(src);
      };

      img.src = src;
    };

    if (typeof fileOrDataUrl === "string") {
      processSrc(fileOrDataUrl);
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = (e.target?.result as string) || "";
        processSrc(result);
      };
      reader.onerror = () => resolve(DEFAULT_SITE_LOGO);
      reader.readAsDataURL(fileOrDataUrl);
    }
  });
}

function getInitialLogoUrl(): string {
  if (typeof window === "undefined") return DEFAULT_SITE_LOGO;
  const stored = localStorage.getItem(LOCAL_LOGO_KEY);
  if (
    !stored ||
    stored === "/logo.jpg" ||
    stored.startsWith("data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEBLAEsAAD/")
  ) {
    return DEFAULT_SITE_LOGO;
  }
  return stored;
}

let cachedLogoUrl: string = getInitialLogoUrl();

const listeners: Set<(url: string) => void> = new Set();

export function getSiteLogoUrl(): string {
  return cachedLogoUrl || DEFAULT_SITE_LOGO;
}

export function subscribeSiteLogo(callback: (url: string) => void): () => void {
  listeners.add(callback);
  callback(cachedLogoUrl || DEFAULT_SITE_LOGO);
  return () => {
    listeners.delete(callback);
  };
}

function notifyListeners(url: string) {
  cachedLogoUrl = url;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(LOCAL_LOGO_KEY, url);
    } catch {
      // ignore localStorage quota errors if any
    }
  }
  listeners.forEach((cb) => cb(url));
}

// Subscribe to Firestore real-time updates from dedicated stats/site_logo document (and stats/global fallback)
if (typeof window !== "undefined") {
  try {
    const dedicatedLogoDocRef = doc(db, "stats", "site_logo");
    onSnapshot(
      dedicatedLogoDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.siteLogoUrl && typeof data.siteLogoUrl === "string") {
            notifyListeners(data.siteLogoUrl);
          }
        }
      },
      (err) => {
        console.warn("Firestore dedicated logo listener warn:", err);
      }
    );

    const statsDocRef = doc(db, "stats", "global");
    onSnapshot(
      statsDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.siteLogoUrl && typeof data.siteLogoUrl === "string" && !localStorage.getItem(LOCAL_LOGO_KEY)) {
            notifyListeners(data.siteLogoUrl);
          }
        }
      },
      (err) => {
        console.warn("Firestore global logo sync warn:", err);
      }
    );
  } catch (err) {
    console.warn("Firestore logo listener error:", err);
  }
}

/**
 * Permanently saves the site logo image (Base64 string or image URL) to Firestore and localStorage
 */
export async function saveSiteLogoToFirestore(newLogoUrl: string): Promise<void> {
  const compressedLogo = await compressImageToBase64(newLogoUrl);
  notifyListeners(compressedLogo);

  // 1. Primary write to dedicated stats/site_logo document (never exceeds 1MB)
  const dedicatedLogoDocRef = doc(db, "stats", "site_logo");
  await setDoc(dedicatedLogoDocRef, { siteLogoUrl: compressedLogo }, { merge: true });

  // 2. Secondary write attempt to stats/global (safely caught in case stats/global document is oversized)
  try {
    const statsDocRef = doc(db, "stats", "global");
    await setDoc(statsDocRef, { siteLogoUrl: compressedLogo }, { merge: true });
  } catch (err) {
    console.warn("Note: stats/global doc update skipped due to size limits:", err);
  }

  console.log("Site logo permanently saved to Firestore!");
}

/**
 * Reset logo back to default /icon-192.png
 */
export async function resetSiteLogoToDefault(): Promise<void> {
  notifyListeners(DEFAULT_SITE_LOGO);

  const dedicatedLogoDocRef = doc(db, "stats", "site_logo");
  await setDoc(dedicatedLogoDocRef, { siteLogoUrl: DEFAULT_SITE_LOGO }, { merge: true });

  try {
    const statsDocRef = doc(db, "stats", "global");
    await setDoc(statsDocRef, { siteLogoUrl: DEFAULT_SITE_LOGO }, { merge: true });
  } catch (err) {
    console.warn("Note: stats/global reset skipped due to size limits:", err);
  }
}

