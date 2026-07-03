import { getApps, initializeApp, cert, getApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

let app;
const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY;

// Helper to check if credentials are valid and not placeholders
const hasValidCredentials = () => {
    if (!projectId || !clientEmail || !privateKey) return false;
    if (projectId.includes("your_project_id")) return false;
    if (clientEmail.includes("your_project_id") || clientEmail.includes("xxxxx")) return false;
    if (privateKey.includes("your_") || privateKey.includes("MIIEvg")) return false;
    return true;
};

if (getApps().length === 0) {
    try {
        if (hasValidCredentials()) {
            app = initializeApp({
                credential: cert({
                    projectId,
                    clientEmail,
                    privateKey: privateKey!.replace(/\\n/g, "\n"),
                }),
                databaseURL: process.env.FIREBASE_DATABASE_URL,
            });
        } else {
            console.warn("Firebase Admin credentials not fully configured. Using mock environment for build/fallback.");
            app = initializeApp({
                projectId: "sarcasm-detector-mock",
            });
        }
    } catch (error) {
        console.error("Firebase Admin initialization error, falling back to mock project ID:", error);
        try {
            app = initializeApp({
                projectId: "sarcasm-detector-mock",
            });
        } catch {
            // In case fallback app was already initialized
            app = getApp();
        }
    }
} else {
    app = getApp();
}

const adminDb = getFirestore();

export { adminDb, app };
