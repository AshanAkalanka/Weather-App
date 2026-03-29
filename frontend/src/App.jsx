import { Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Favorites from "./pages/Favorites";
import History from "./pages/History";
import PageTransition from "./components/PageTransition";

export default function App() {
    return (
        <Routes>
            <Route path="/" element={
                <PageTransition><Dashboard /></PageTransition>
            } />
            <Route path="/favorites" element={
                <PageTransition><Layout><Favorites /></Layout></PageTransition>
            } />
            <Route path="/history" element={
                <PageTransition><Layout><History /></Layout></PageTransition>
            } />
            <Route path="*" element={<Navigate to="/" />} />
        </Routes>
    );
}