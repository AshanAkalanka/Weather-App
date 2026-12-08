import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Navbar from "./components/Navbar";
import Layout from "./components/Layout";
import PageTransition from "./components/PageTransition";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Favorites = lazy(() => import("./pages/Favorites"));
const WeatherDetails = lazy(() => import("./pages/WeatherDetails"));
const AiChat = lazy(() => import("./pages/AiChat"));
const About = lazy(() => import("./pages/About"));

function PageLoadingFallback() {
    return (
        <div className="flex-1 flex items-center justify-center min-h-[50vh] w-full" aria-busy="true" aria-label="Loading page">
            <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 rounded-full border-2 border-[var(--app-border)] border-t-[var(--app-accent)] animate-spin" />
            </div>
        </div>
    );
}

export default function App() {
    return (
        <div className="app-shell min-h-screen flex flex-col">
            <Navbar />
            <div className="app-content flex-1 flex flex-col pt-20 sm:pt-22">
                <PageTransition>
                    <Suspense fallback={<PageLoadingFallback />}>
                        <Routes>
                            <Route path="/" element={<Dashboard />} />
                            <Route path="/favorites" element={<Layout><Favorites /></Layout>} />
                            <Route path="/weather" element={<WeatherDetails />} />
                            <Route path="/ai" element={<AiChat />} />
                            <Route path="/about" element={<Layout><About /></Layout>} />
                            <Route path="*" element={<Navigate to="/" />} />
                        </Routes>
                    </Suspense>
                </PageTransition>
            </div>
        </div>
    );
}
