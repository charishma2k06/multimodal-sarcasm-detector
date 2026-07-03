"use client";

import * as React from "react";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v14-appRouter";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";

// Define a premium dark mode theme with rich aesthetics: Indigo & Neon Cyan/Teal
const darkTheme = createTheme({
    palette: {
        mode: "dark",
        primary: {
            main: "#6366f1", // Indigo
            light: "#818cf8",
            dark: "#4f46e5",
        },
        secondary: {
            main: "#14b8a6", // Teal / Cyan
            light: "#2dd4bf",
            dark: "#0f766e",
        },
        background: {
            default: "#09090b", // Deep slate tailwind gray 950
            paper: "#18181b", // Gray 900
        },
        text: {
            primary: "#f4f4f5", // Zinc 100
            secondary: "#a1a1aa", // Zinc 400
        },
        divider: "rgba(255, 255, 255, 0.08)",
    },
    typography: {
        fontFamily: 'var(--font-geist-sans), "Roboto", "Helvetica", "Arial", sans-serif',
        h3: {
            fontWeight: 800,
            letterSpacing: "-0.02em",
        },
        h5: {
            fontWeight: 700,
            letterSpacing: "-0.01em",
        },
        subtitle1: {
            color: "#a1a1aa",
        },
        button: {
            textTransform: "none",
            fontWeight: 600,
        },
    },
    shape: {
        borderRadius: 12,
    },
    components: {
        MuiButton: {
            styleOverrides: {
                root: {
                    borderRadius: 8,
                    padding: "8px 20px",
                    transition: "all 0.2s ease-in-out",
                    "&:hover": {
                        transform: "translateY(-1px)",
                        boxShadow: "0 4px 12px rgba(99, 102, 241, 0.4)",
                    },
                },
            },
        },
        MuiPaper: {
            styleOverrides: {
                root: {
                    backgroundImage: "none",
                    border: "1px solid rgba(255, 255, 255, 0.05)",
                    backdropFilter: "blur(8px)",
                },
            },
        },
    },
});

export default function ThemeRegistry({ children }: { children: React.ReactNode }) {
    return (
        <AppRouterCacheProvider options={{ enableCssLayer: true }}>
            <ThemeProvider theme={darkTheme}>
                <CssBaseline />
                {children}
            </ThemeProvider>
        </AppRouterCacheProvider>
    );
}
