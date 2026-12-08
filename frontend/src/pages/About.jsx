import { Link } from "react-router-dom";
import {
    ArrowRight,
    CheckCircle2,
    Globe2,
    MonitorSmartphone,
    ScanLine,
    Sparkles,
} from "lucide-react";
import webPreview from "../assets/web.png";
import qrImage from "../assets/qr.png";
import searchImage from "../assets/search.png";
import "./About.css";

const features = [
    "Live local forecasts",
    "Hourly & daily outlooks",
    "Your favourite places",
    "AI weather guidance",
];

export default function About() {
    return (
        <div className="about-page-wrapper">
            <section className="about-white-showcase" aria-labelledby="about-mission-title">
                <div className="about-mission-split">
                    <div className="about-mission-left">
                        <span className="about-blue-eyebrow">ABOUT WEATHER APP</span>
                        <h1 id="about-mission-title" className="about-mission-heading">
                            <span className="about-headline-line">A better way to find your</span>
                            <span className="about-headline-line">forecast</span>
                        </h1>
                    </div>

                    <div className="about-mission-right">
                        <p>
                            Weather App brings atmospheric clarity, your favourite locations, and personal forecasts
                            together in one place. Find the conditions that fit your schedule and keep planning
                            without losing your flow.
                        </p>
                        <p>
                            Explore diurnal shifts and hourly graphs, build a weather library that feels like yours,
                            and get fresh ideas from the AI assistant whenever you want something new to explore.
                        </p>
                    </div>
                </div>
            </section>

            <section className="about-web-showcase" aria-labelledby="about-web-title">
                <div className="about-web-content">
                    <span className="about-web-eyebrow"><Globe2 size={14} aria-hidden="true" /> YOUR WEATHER, CONNECTED</span>
                    <h2 id="about-web-title" className="about-web-title">
                        Your weather, everywhere
                        <span>Right in your browser</span>
                    </h2>
                    <p className="about-web-description">
                        A quick check before you head out. A clearer plan for the week.
                        Keep your forecasts, favourite places and AI guidance together,
                        wherever the day takes you.
                    </p>

                    <ul className="about-web-features" aria-label="Weather App features">
                        {features.map((feature) => (
                            <li key={feature}><CheckCircle2 size={19} aria-hidden="true" /><span>{feature}</span></li>
                        ))}
                    </ul>

                    <div className="about-web-qr">
                        <div className="about-web-qr-image">
                            <img src={qrImage} width="450" height="450" alt="Weather App website QR code" loading="lazy" />
                        </div>
                        <div className="about-web-qr-content">
                            <span className="about-web-qr-label"><ScanLine size={14} aria-hidden="true" /> SCAN & EXPLORE</span>
                            <h3>One scan, your next forecast</h3>
                            <p>Point your phone camera at the QR code to open the website.</p>
                        </div>
                    </div>

                    <Link className="about-web-ai-link" to="/ai"><Sparkles size={15} aria-hidden="true" /> Have a weather question? Ask Weather AI <ArrowRight size={14} aria-hidden="true" /></Link>
                </div>

                <div className="about-web-visual">
                    <div className="about-web-device-label"><MonitorSmartphone size={15} aria-hidden="true" /><span>Made for every screen</span></div>
                    <figure className="about-web-device">
                        <img src={webPreview} width="1536" height="1024" alt="Weather App on a laptop, showing the Colombo forecast and weather measurements" loading="lazy" />
                        <figcaption>Your forecast, a little more clarity</figcaption>
                    </figure>
                    <div className="about-web-search">
                        <img src={searchImage} width="2172" height="724" alt="Search bar displaying https://www.weatherapp.lk" loading="lazy" />
                    </div>
                    <span className="about-web-browser-note"><Globe2 size={13} aria-hidden="true" /> Open your browser. Find your forecast.</span>
                </div>
            </section>
        </div>
    );
}
