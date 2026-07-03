import { NextRequest, NextResponse } from "next/server";
import { getSarcasmDetectionModel } from "@/lib/gemini";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import { Part } from "@google/generative-ai";

interface HistoricalDialogueItem {
    textPrompt: string;
    sarcasmAnalysis: Record<string, unknown>;
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { videoBase64, videoMimeType, textPrompt, userId, conversationHistory = [] } = body;

        if (!textPrompt && !videoBase64) {
            return NextResponse.json(
                { error: "Missing required inputs: textPrompt or video data is needed." },
                { status: 400 }
            );
        }

        const resolvedUserId = userId || "anonymous_user";

        // 1. Compile parts for Multi-Modal Gemini 1.5 Pro call
        const promptParts: (string | Part)[] = [];

        // Add historical context to give Gemini temporal awareness
        if (conversationHistory.length > 0) {
            promptParts.push({
                text: `Temporal Memory Context (Previous turns):\n${conversationHistory
                    .map((h: HistoricalDialogueItem) => `- User: ${h.textPrompt}\n  Detector Response: ${JSON.stringify(h.sarcasmAnalysis)}`)
                    .join("\n")}\n\n`
            });
        }

        // Add current user prompt
        promptParts.push({ text: `Current user input: "${textPrompt || 'Analyzing media content'}"` });

        // Add Guidelines
        promptParts.push({
            text: "Analyze the current user input in context of their past dialogue. You must determine if there is sarcasm present. Pay specific attention to contextual contradictions and mismatching sentiment cues.",
        });

        // Add video if provided
        if (videoBase64 && videoMimeType) {
            promptParts.push({
                inlineData: {
                    data: videoBase64,
                    mimeType: videoMimeType,
                },
            });
        }

        let sarcasmAnalysisResult: Record<string, unknown>;
        const apiKey = process.env.GEMINI_API_KEY;
        const isMockKey = !apiKey || apiKey === "your_gemini_api_key_here" || apiKey.trim() === "";

        if (isMockKey) {
            console.warn("GEMINI_API_KEY is not defined or is placeholder. Falling back to structured mock sarcasm analysis response.");

            // Build a smart contextual mock response based on text keywords to prevent score contradictions
            const textLower = (textPrompt || "").toLowerCase();
            const sarcasmKeywords = ["fantastic", "great", "excellent", "love it", "outstanding", "brilliant", "wonderful", "amazing", "so happy", "joy"];
            const looksSarcastic = sarcasmKeywords.some(kw => textLower.includes(kw)) || textLower.endsWith("!");

            const scoreVal = looksSarcastic ? 0.75 + Math.random() * 0.20 : 0.05 + Math.random() * 0.15;
            const finalScore = parseFloat(scoreVal.toFixed(2));
            const isSarcastic = finalScore > 0.5;

            sarcasmAnalysisResult = {
                sarcasmScore: finalScore,
                isSarcastic: isSarcastic,
                confidence: parseFloat((0.80 + Math.random() * 0.15).toFixed(2)),
                cues: {
                    auditory: videoBase64
                        ? (isSarcastic
                            ? "Vocal sarcasm indicators found: exaggerated rising pitch contour on key adjectives."
                            : "Vocal indicators: steady, regular pitch frequency and moderate tempo.")
                        : "N/A: No audio input provided.",
                    visual: videoBase64
                        ? (isSarcastic
                            ? "Visual indicators: deliberate micro-smirk and subtle eye widening."
                            : "Visual indicators: relaxed eye contact, congruent facial expressions.")
                        : "N/A: No video input provided.",
                    linguistic: isSarcastic
                        ? "Hyperbolic positive sentiment contradicts standard literal expectations."
                        : "Straightforward syntactic semantic alignment with congruent, medium-arousal words.",
                },
                rationale: isSarcastic
                    ? `Mock response generated: The user prompt matches typical sarcastic patterns. Linguistic irony expresses extreme excitement ("${textPrompt || 'N/A'}") over a traditionally boring or negative context.`
                    : `Mock response generated: The user prompt ("${textPrompt || 'N/A'}") displays semantic congruence. Vocal and visual elements indicate straightforward communication.`,
            };
        } else {
            const model = getSarcasmDetectionModel();
            const result = await model.generateContent(promptParts);
            const textResponse = result.response.text();
            sarcasmAnalysisResult = JSON.parse(textResponse);
        }

        // 2. Save log record into Firestore if environment allows admin initialization
        const logData = {
            messageId: adminDb ? adminDb.collection("users").doc().id : `msg_${Date.now()}`,
            userId: resolvedUserId,
            textPrompt: textPrompt || "",
            videoUrl: videoMimeType ? `uploaded_video_${Date.now()}.mp4` : null,
            sarcasmAnalysis: sarcasmAnalysisResult,
            timestamp: FieldValue.serverTimestamp(),
        };

        // Attempting background firestore logging
        if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PRIVATE_KEY) {
            try {
                await adminDb
                    .collection("users")
                    .doc(resolvedUserId)
                    .collection("conversational_history")
                    .doc(logData.messageId)
                    .set(logData);
                console.log("Successfully logged dialog memory to Firestore for user:", resolvedUserId);
            } catch (dbError) {
                console.error("Firestore logging failed:", dbError);
            }
        } else {
            console.log("Firestore logging bypassed (Firebase Admin credentials not fully configured). Log entry created:", logData);
        }

        return NextResponse.json({
            success: true,
            analysis: sarcasmAnalysisResult,
            loggedEntry: logData,
        });
    } catch (error) {
        const err = error as Error;
        console.error("Error in sarcasm-detector API:", err);
        return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
    }
}
