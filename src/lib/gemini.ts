import { GoogleGenerativeAI, SchemaType, Schema } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY || "";

export const genAI = new GoogleGenerativeAI(apiKey);

// Structured JSON Schema definition for Sarcasm Analysis
export const sarcasmAnalysisSchema: Schema = {
    type: SchemaType.OBJECT,
    properties: {
        sarcasmScore: {
            type: SchemaType.NUMBER,
            description: "Sarcasm confidence score between 0.0 (completely genuine) and 1.0 (pure sarcasm).",
        },
        isSarcastic: {
            type: SchemaType.BOOLEAN,
            description: "Resulting flag indicating whether sarcasm is detected.",
        },
        confidence: {
            type: SchemaType.NUMBER,
            description: "Confidence rating of the detector system (0.0 to 1.0).",
        },
        cues: {
            type: SchemaType.OBJECT,
            properties: {
                auditory: {
                    type: SchemaType.STRING,
                    description: "Auditory cues if present, including vocal tone shifts, pitch patterns, and speed.",
                },
                visual: {
                    type: SchemaType.STRING,
                    description: "Visual indicators if present, including micro-expressions, eye rolls, or smirks.",
                },
                linguistic: {
                    type: SchemaType.STRING,
                    description: "Linguistic markers including hyperbolic adjectives, context clash, and excessive punctuation.",
                },
            },
            required: ["linguistic"],
        },
        rationale: {
            type: SchemaType.STRING,
            description: "Comprehensive breakdown of how temporal memory and input modalities combined to arrive at the classification decision.",
        },
    },
    required: ["sarcasmScore", "isSarcastic", "confidence", "rationale"],
};

// Generative Model instance configured with Structured JSON schema enforcement
export const getSarcasmDetectionModel = () => {
    return genAI.getGenerativeModel({
        model: "gemini-1.5-pro",
        generationConfig: {
            responseMimeType: "application/json",
            responseSchema: sarcasmAnalysisSchema,
            temperature: 0.1, // low temperature for consistent evaluation structure
        },
    });
};
