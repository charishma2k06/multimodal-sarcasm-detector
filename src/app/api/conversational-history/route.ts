import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { QueryDocumentSnapshot } from "firebase-admin/firestore";

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const userId = searchParams.get("userId") || "anonymous_user";

        // Standard mock list for clean demo testing
        const defaultMockHistory = [
            {
                messageId: "msg_1716942000000",
                userId: userId,
                textPrompt: "Oh, fantastic! Another 3 hours of debugging configuration issues.",
                videoUrl: "uploaded_video_1.mp4",
                sarcasmAnalysis: {
                    sarcasmScore: 0.95,
                    isSarcastic: true,
                    confidence: 0.92,
                    cues: {
                        auditory: "Vocal sarcasm indicators: exaggerated rising pitch contour on word 'fantastic'.",
                        visual: "Visual indicators: deliberate micro-expression of eye rolling.",
                        linguistic: "Hyperbolic positive sentiment clashes with tedious negative activity context (debugging configuration).",
                    },
                    rationale: "The literal phrase is positive, but situational context (3hr config debugging) makes it highly negative, showing clear sarcasm.",
                },
                timestamp: new Date(Date.now() - 3600000 * 2).toISOString(), // 2 hours ago
            },
            {
                messageId: "msg_1716945600000",
                userId: userId,
                textPrompt: "I really love it when the server crashes right before a release.",
                videoUrl: null,
                sarcasmAnalysis: {
                    sarcasmScore: 0.88,
                    isSarcastic: true,
                    confidence: 0.89,
                    cues: {
                        auditory: "N/A: No audio input provided.",
                        visual: "N/A: No video input provided.",
                        linguistic: "Literal phrasing 'really love' conflicts with highly critical software failure context.",
                    },
                    rationale: "Literal claim of 'loving' an adverse event is an ironic marker, showing sarcasm.",
                },
                timestamp: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
            },
        ];

        if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PRIVATE_KEY) {
            try {
                const snapshot = await adminDb
                    .collection("users")
                    .doc(userId)
                    .collection("conversational_history")
                    .orderBy("timestamp", "desc")
                    .limit(20)
                    .get();

                if (snapshot.empty) {
                    return NextResponse.json({ history: defaultMockHistory });
                }

                const history: Record<string, unknown>[] = [];
                snapshot.forEach((doc: QueryDocumentSnapshot) => {
                    const data = doc.data();
                    // parse timestamp
                    let formattedTime = data.timestamp;
                    if (data.timestamp && typeof data.timestamp.toDate === "function") {
                        formattedTime = data.timestamp.toDate().toISOString();
                    }
                    history.push({
                        ...data,
                        timestamp: formattedTime,
                    });
                });

                return NextResponse.json({ history });
            } catch (dbError) {
                console.error("Firestore fetch error, falling back to mock history:", dbError);
                return NextResponse.json({ history: defaultMockHistory });
            }
        } else {
            return NextResponse.json({ history: defaultMockHistory });
        }
    } catch (error) {
        const err = error as Error;
        console.error("Error in conversational history API:", err);
        return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
    }
}
