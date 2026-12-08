import { useState } from "react";
import { createPortal } from "react-dom";
import { Check, Moon, Settings, Sun, X } from "lucide-react";
import { useTheme } from "../hooks/useTheme";

const OPTIONS = [
    { id: "light", label: "Light", description: "Bright and clear", Icon: Sun },
    { id: "dark", label: "Dark", description: "Easy on the eyes", Icon: Moon },
];

export default function AppearanceSettings({ className = "" }) {
    const [open, setOpen] = useState(false);
    const { theme, setTheme } = useTheme();

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={`appearance-trigger ${className}`}
                title="Appearance settings"
                aria-label="Appearance settings"
            >
                <Settings size={16} />
            </button>

            {open && createPortal(
                <div className="appearance-backdrop" onClick={(event) => event.target === event.currentTarget && setOpen(false)}>
                    <div className="appearance-dialog" role="dialog" aria-modal="true" aria-labelledby="appearance-title">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <p className="appearance-eyebrow">Preferences</p>
                                <h2 id="appearance-title" className="appearance-title">Choose your appearance</h2>
                                <p className="appearance-copy">Your selection is saved on this device.</p>
                            </div>
                            <button type="button" onClick={() => setOpen(false)} className="appearance-close" aria-label="Close settings">
                                <X size={18} />
                            </button>
                        </div>

                        <div className="mt-6 grid grid-cols-2 gap-3">
                            {OPTIONS.map((option) => (
                                <button
                                    key={option.id}
                                    type="button"
                                    onClick={() => setTheme(option.id)}
                                    className={`appearance-option ${theme === option.id ? "is-active" : ""}`}
                                >
                                    <span className="appearance-option-icon"><option.Icon size={19} /></span>
                                    <span className="font-semibold">{option.label}</span>
                                    <span className="appearance-option-copy">{option.description}</span>
                                    {theme === option.id && <Check size={16} className="appearance-check" />}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </>
    );
}
