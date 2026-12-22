import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { apiRequest } from "./api.js";
import AuthDialog from "./AuthDialog.jsx";

const DashboardPortal = lazy(() => import("./DashboardPortal.jsx"));

const buyProperties = [
  { id: "skyline", location: "Kokapet", type: "Apartment", bedrooms: "3 BHK", title: "Skyline Residences", price: "₹1.45 Cr", value: 1.45, image: "photo-one", photos: "01 / 08" },
  { id: "courtyard", location: "Narsingi", type: "Villa", bedrooms: "4 BHK", title: "The Courtyard Villas", price: "₹2.80 Cr", value: 2.8, image: "photo-two", photos: "01 / 12" },
  { id: "palm-grove", location: "Tellapur", type: "Villa", bedrooms: "4 BHK", title: "Palm Grove Villas", price: "₹2.25 Cr", value: 2.25, image: "photo-four", photos: "01 / 10" },
  { id: "urban-square", location: "Hitec City", type: "Apartment", bedrooms: "3 BHK", title: "Urban Square", price: "₹1.82 Cr", value: 1.82, image: "photo-five", photos: "01 / 09" },
  { id: "greenwood", location: "Gachibowli", type: "Villa", bedrooms: "5 BHK", title: "Greenwood Estate", price: "₹3.40 Cr", value: 3.4, image: "photo-six", photos: "01 / 11" },
  { id: "maple", location: "Kondapur", type: "Apartment", bedrooms: "2 BHK", title: "Maple Residency", price: "₹98 L", value: 0.98, image: "photo-three", photos: "01 / 07" }
].map(property => ({ ...property, mode: "Buy" }));

const rentProperties = [
  { id: "olive", location: "Kondapur", type: "Apartment", bedrooms: "2 BHK", title: "Olive Park Living", price: "₹38,000", image: "photo-three", photos: "01 / 06" },
  { id: "horizon", location: "Hitec City", type: "Apartment", bedrooms: "3 BHK", title: "Horizon Heights", price: "₹52,000", image: "photo-four", photos: "01 / 10" },
  { id: "lakeview", location: "Financial District", type: "Apartment", bedrooms: "3 BHK", title: "Lakeview Residences", price: "₹68,000", image: "photo-five", photos: "01 / 08" },
  { id: "garden-villa", location: "Gachibowli", type: "Villa", bedrooms: "4 BHK", title: "The Garden Villa", price: "₹95,000", image: "photo-six", photos: "01 / 14" }
].map(property => ({ ...property, mode: "Rent" }));

const allProperties = [...buyProperties, ...rentProperties];
const heroSlides = [
  "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=2000&q=85",
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=2000&q=85",
  "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=2000&q=85",
  "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=2000&q=85"
];
const propertySlides = ["photo-one", "photo-two", "photo-three", "photo-four", "photo-five", "photo-six"];
const sellRates = { Kokapet: 9500, "Financial District": 8500, Kondapur: 7500, Narsingi: 7000, Tellapur: 6000, "Hitec City": 9000 };
const typeFactors = { Apartment: 1, Villa: 1.25, Plot: 0.7, Commercial: 1.4 };
const ageFactors = { new: 1, "1to5": 0.95, "5to10": 0.88, "10plus": 0.78 };

function formatPrice(value) {
  return value >= 10000000 ? `₹${(value / 10000000).toFixed(2)} Cr` : `₹${(value / 100000).toFixed(1)} L`;
}

function mapApiProperty(property) {
  return {
    ...property,
    price: property.priceLabel || `₹${property.price}`,
    value: property.mode === "Buy" ? Number(property.price) / 10000000 : undefined
  };
}

function Topbar() {
  return <div className="topbar">A more considered way to find your place <span>·</span> Hyderabad, India</div>;
}

function Header({ page, user, onOpenAuth, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const homePage = page === "home";
  const homeLink = homePage ? "" : "index.html";
  const nav = [
    { title: "Buy", href: page === "properties" ? "properties.html" : `${homeLink}#buy` },
    { title: "Rent", href: "rent.html" },
    { title: "Sell", href: `${homeLink}#sell` },
    { title: "Invest", href: `${homeLink}#invest` },
    { title: "Services", href: `${homeLink}#management` },
    { title: "NRI Desk", href: `${homeLink}#nri` }
  ];
  return <>
    <Topbar />
    <header className="site-header">
      <a className="brand" href={homePage ? "#home" : "index.html"} aria-label="Elevate Realty home"><img className="brand-logo" src="/elevate-realty-logo.png" alt="Elevate Realty" /></a>
      <button className="menu-toggle" type="button" aria-label="Open navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? "×" : "☰"}</button>
      <nav className={`main-nav${menuOpen ? " open" : ""}`} id="mainNav">
        {nav.map(item => <a key={item.title} className={(page === "rent" && item.title === "Rent") || (page === "properties" && item.title === "Buy") ? "active-page" : ""} href={item.href} onClick={() => setMenuOpen(false)}>{item.title}</a>)}
      </nav>
      <div className="header-actions">
        {user ? <>
          <span className="account-nav-name">Hi, {user.name.split(" ")[0]}</span>
          <button className="account-nav-link" type="button" onClick={onLogout}>Log out</button>
        </> : <>
          <button className="account-nav-link" type="button" onClick={() => onOpenAuth("login")}>Log in</button>
          <button className="account-nav-link" type="button" onClick={() => onOpenAuth("register")}>Register</button>
        </>}
        <a className="btn btn-dark btn-small" href={`${homeLink}#contact`}>Talk to an advisor <span className="phone-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.01-.24c1.12.37 2.33.56 3.58.56.55 0 1 .45 1 1V20c0 .55-.45 1-1 1C10.61 21 3 13.39 3 4c0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.19 2.46.56 3.59a1 1 0 01-.25 1.01l-2.19 2.19z" /></svg></span></a>
      </div>
    </header>
  </>;
}

function PropertyCard({ property, onDetails, saved, onSave }) {
  const initialPhotoIndex = propertySlides.indexOf(property.image);
  const [photoIndex, setPhotoIndex] = useState(initialPhotoIndex >= 0 ? initialPhotoIndex : 0);
  const [showPhotoArrows, setShowPhotoArrows] = useState(false);
  const photoTimer = useRef(null);

  useEffect(() => {
    const nextIndex = propertySlides.indexOf(property.image);
    setPhotoIndex(nextIndex >= 0 ? nextIndex : 0);
  }, [property.image]);

  useEffect(() => () => window.clearInterval(photoTimer.current), []);

  function startPhotoSlides() {
    if (photoTimer.current) return;
    photoTimer.current = window.setInterval(() => {
      setPhotoIndex(previous => (previous + 1) % propertySlides.length);
    }, 1800);
  }

  function stopPhotoSlides() {
    window.clearInterval(photoTimer.current);
    photoTimer.current = null;
  }

  function changePhoto(direction) {
    stopPhotoSlides();
    setPhotoIndex(previous => (previous + direction + propertySlides.length) % propertySlides.length);
  }

  return <article className="property-card">
    <div className={`property-photo ${propertySlides[photoIndex]}${showPhotoArrows ? " photo-controls-visible" : ""}`} onMouseEnter={startPhotoSlides} onMouseLeave={stopPhotoSlides} onClick={() => { setShowPhotoArrows(true); onDetails(property); }}>
      <span className="verified">✓ VERIFIED</span>
      <button className={`save-btn${saved ? " saved" : ""}`} type="button" aria-label={saved ? "Remove saved property" : "Save property"} onClick={event => { event.stopPropagation(); onSave(property.id); }}>{saved ? "♥" : "♡"}</button>
      <button className="photo-arrow photo-arrow-prev" type="button" aria-label={`Previous photo of ${property.title}`} onClick={event => { event.stopPropagation(); changePhoto(-1); }}>‹</button>
      <button className="photo-arrow photo-arrow-next" type="button" aria-label={`Next photo of ${property.title}`} onClick={event => { event.stopPropagation(); changePhoto(1); }}>›</button>
    </div>
    <div className="property-info">
      <div className="property-meta"><span>{property.location.toUpperCase()} · {property.type.toUpperCase()}</span><span>{property.bedrooms}</span></div>
      <h3><button className="property-title-button" type="button" onClick={() => onDetails(property)}>{property.title}</button></h3>
      <div className="property-bottom">
        <strong>{property.price}{property.mode === "Rent" && <small> / month</small>}</strong>
        <button className="detail-link" type="button" onClick={() => onDetails(property)}>View details ↗</button>
      </div>
    </div>
  </article>;
}

function PropertyGrid({ properties, onDetails, savedProperties, onSave, showAll = false }) {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => setCurrentIndex(0), [properties]);

  function moveSlide(direction) {
    if (properties.length <= 1) return;
    setCurrentIndex(previous => (previous + direction + properties.length) % properties.length);
  }

  const visibleProperties = !showAll && properties.length > 3
    ? Array.from({ length: 3 }, (_, offset) => properties[(currentIndex + offset) % properties.length])
    : properties;

  return <div className="property-carousel">
    {!showAll && properties.length > 3 && <div className="property-carousel-controls" aria-label="Property carousel controls">
      <button type="button" aria-label="Previous properties" onClick={() => moveSlide(-1)}>←</button>
      <button type="button" aria-label="Next properties" onClick={() => moveSlide(1)}>→</button>
    </div>}
    <div className={`property-grid${showAll ? " all-listings" : ""}`} key={showAll ? "all" : currentIndex}>
      {visibleProperties.map(property => <PropertyCard key={property.id} property={property} onDetails={onDetails} saved={savedProperties.has(property.id)} onSave={onSave} />)}
    </div>
  </div>;
}

function SiteFooter({ page }) {
  const root = page === "home" ? "" : "index.html";
  return <footer className={`footer${page !== "home" ? " rent-footer" : ""}`}>
    {page === "home" ? <>
      <div className="footer-top"><a className="brand brand-footer" href="#home" aria-label="Elevate Realty home"><img className="brand-logo" src="/elevate-realty-logo.png" alt="Elevate Realty" /></a><p>Hand us the headache.<br /><em>Enjoy the home.</em></p><a className="back-top" href="#home">Back to top ↑</a></div>
      <div className="footer-links">
        <div><small>EXPLORE</small><a href="#buy">Buy property</a><a href="rent.html">Rent property</a><a href="#sell">Sell property</a><a href="properties.html">All properties</a></div>
        <div><small>SERVICES</small><a href="#management">Property management</a><a href="#contact">Legal &amp; checks</a><a href="#nri">NRI desk</a><a href="#contact">Home services</a></div>
        <div><small>COMPANY</small><a href="#about">About us</a><a href="#contact">Contact</a></div>
        <Newsletter />
      </div>
    </> : null}
    <div className="footer-bottom"><span>© 2026 Elevate Realty. All rights reserved.</span>{page === "home" ? <span>Privacy · Terms · Hyderabad, India</span> : <a href={`${root}#home`}>Back to home ↑</a>}</div>
  </footer>;
}

function Newsletter() {
  const [status, setStatus] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = new FormData(form).get("email");
    setIsSubmitting(true);
    setStatus("");
    try {
      await apiRequest("/newsletter", { method: "POST", body: { email } });
      setStatus("Thanks for subscribing.");
      form.reset();
    } catch (error) {
      setStatus(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }
  return <div className="footer-news"><small>STAY IN THE KNOW</small><p>Property insights and new listings, occasionally.</p><form onSubmit={submit}><input type="email" name="email" required placeholder="Your email address" /><button aria-label="Subscribe" disabled={isSubmitting}>→</button></form><span aria-live="polite">{status}</span></div>;
}

function Assistant() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("menu");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([{ role: "bot", text: "Hello! I can help you explore properties, rental options, and investment guidance." }]);
  const messagesRef = useRef(null);
  useEffect(() => {
    if (open && mode === "chat") messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open, mode]);

  function reply(question) {
    const text = question.toLowerCase();
    if (text.includes("rent") || text.includes("rental")) return "Explore verified rental homes on our Rent page. Popular areas include Kondapur, Hitec City, Financial District, and Gachibowli.";
    if (text.includes("advisor") || text.includes("contact") || text.includes("enquiry")) return "Our advisors can help you find the right property. Use the enquiry form or choose “Talk to an advisor” in the header.";
    if (text.includes("invest")) return "The investment section includes an illustrative property value forecast. It is not a guaranteed return.";
    if (text.includes("sell") || text.includes("value")) return "We offer property valuation and guided selling assistance. Open the Sell section to estimate your property value.";
    if (text.includes("buy") || text.includes("property") || text.includes("show")) return "Compare featured homes or open “View all properties” to explore more Buy and Rent listings.";
    return "I can help with buying, renting, selling, investment planning, and contacting an advisor. What are you looking for?";
  }

  function send(text) {
    const question = text.trim();
    if (!question) return;
    setMessages(previous => [...previous, { role: "user", text: question }]);
    setInput("");
    window.setTimeout(() => setMessages(previous => [...previous, { role: "bot", text: reply(question) }]), 350);
  }

  function closeSupport() {
    setOpen(false);
    setMode("menu");
  }

  return <div className="ai-assistant">
    <button className="ai-toggle" type="button" aria-label="Open support" aria-expanded={open} onClick={() => open ? closeSupport() : setOpen(true)}>✦<span>Support</span></button>
    <div className={`ai-panel${open ? " open" : ""}`} aria-hidden={!open}>
      <div className="ai-header">
        {mode !== "menu" && <button className="ai-back" type="button" aria-label="Back to support options" onClick={() => setMode("menu")}>←</button>}
        <div><p>SUPPORT</p><strong>{mode === "chat" ? "Chat support" : mode === "call" ? "Call support" : "How can we help?"}</strong></div>
        <button type="button" aria-label="Close support" onClick={closeSupport}>×</button>
      </div>
      {mode === "menu" && <div className="support-options">
        <button type="button" onClick={() => setMode("chat")}><span className="support-option-icon">◉</span><span><strong>Chat support</strong><small>Get instant answers to your questions</small></span><span className="support-option-arrow">→</span></button>
        <button type="button" onClick={() => setMode("call")}><span className="support-option-icon">☎</span><span><strong>Call support</strong><small>Talk with an Elevate Realty advisor</small></span><span className="support-option-arrow">→</span></button>
      </div>}
      {mode === "chat" && <>
        <div className="ai-messages" ref={messagesRef} aria-live="polite">{messages.map((message, index) => <div key={`${index}-${message.role}`} className={`ai-message ${message.role}`}>{message.text}</div>)}</div>
        <div className="ai-suggestions">{["Show me properties", "Help me rent a home", "Contact an advisor"].map(question => <button key={question} type="button" onClick={() => send(question)}>{question === "Show me properties" ? "Show properties" : question === "Help me rent a home" ? "Rent a home" : "Contact advisor"}</button>)}</div>
        <form className="ai-form" onSubmit={event => { event.preventDefault(); send(input); }}><input value={input} onChange={event => setInput(event.target.value)} placeholder="Ask about a property..." autoComplete="off" /><button type="submit" aria-label="Send message">→</button></form>
      </>}
      {mode === "call" && <div className="call-support">
        <span className="call-support-icon">☎</span>
        <p className="eyebrow">SCHEDULE A CONVERSATION</p>
        <h3>Speak with an advisor</h3>
        <p>Share your details and preferred interest in the enquiry form. An Elevate Realty advisor will call you back.</p>
        <a className="support-call-button" href="#contact" onClick={closeSupport}>Request a call <span>→</span></a>
        <a className="support-email" href="mailto:hello@elevaterealty.in">hello@elevaterealty.in</a>
      </div>}
    </div>
  </div>;
}

function Dialogs({ selectedProperty, setSelectedProperty }) {
  const propertyRef = useRef(null);
  const dialogImage = propertySlides.includes(selectedProperty?.image) ? selectedProperty.image : "photo-one";
  useEffect(() => {
    if (selectedProperty) propertyRef.current?.showModal();
    else if (propertyRef.current?.open) propertyRef.current.close();
  }, [selectedProperty]);

  return <>
    <dialog ref={propertyRef} className="property-dialog" onClose={() => setSelectedProperty(null)} onClick={event => { if (event.target === propertyRef.current) propertyRef.current.close(); }}>
      <button className="dialog-close" type="button" aria-label="Close" onClick={() => propertyRef.current.close()}>×</button>
      <p className="eyebrow">PROPERTY OVERVIEW</p><h2>{selectedProperty?.title}</h2><div className="dialog-photo"><div className={`dialog-photo-image ${dialogImage}`} /></div>
      <p className="dialog-price">{selectedProperty?.price || "Price on request"}{selectedProperty?.mode === "Rent" && <small> / month</small>}</p>
      <p className="dialog-desc">Explore the details of this property and contact our team to confirm availability or arrange a visit.</p>
      <div className="dialog-facts"><span>✓ Verified listing</span>{selectedProperty?.bedrooms && <span>{selectedProperty.bedrooms}</span>}{selectedProperty?.type && <span>{selectedProperty.type}</span>}{selectedProperty?.location && <span>{selectedProperty.location}</span>}{selectedProperty?.mode && <span>Available to {selectedProperty.mode === "Rent" ? "rent" : "buy"}</span>}</div>
      <a className="btn btn-dark" href={window.location.pathname === "/index.html" || window.location.pathname === "/" ? "#contact" : "index.html#contact"} onClick={() => propertyRef.current.close()}>Enquire about this property ↗</a>
    </dialog>
  </>;
}

function HomePage({ onEnquiry, onProperty, savedProperties, onSave }) {
  const [searchMode, setSearchMode] = useState("Buy");
  const [location, setLocation] = useState("all");
  const [type, setType] = useState("all");
  const [budget, setBudget] = useState("all");
  const [filterMessage, setFilterMessage] = useState("");
  const [submittedFilters, setSubmittedFilters] = useState(null);
  const [buyListings, setBuyListings] = useState(buyProperties);
  const [listingNotice, setListingNotice] = useState("");
  const [investmentAmount, setInvestmentAmount] = useState(10000000);
  const [investmentLocation, setInvestmentLocation] = useState("Kokapet");
  const [forecastYears, setForecastYears] = useState(5);
  const [valuation, setValuation] = useState({ location: "Kokapet", type: "Apartment", area: 1650, age: "new" });
  const [listings, setListings] = useState([]);
  const [sellStatus, setSellStatus] = useState("");
  const [isSubmittingListing, setIsSubmittingListing] = useState(false);
  const [photoHint, setPhotoHint] = useState("Up to 8 images.");
  const [photoError, setPhotoError] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const sellFormRef = useRef(null);
  const storyVideoRef = useRef(null);
  const featured = buyListings;
  const shownFeatured = submittedFilters
    ? featured.filter(property =>
      (submittedFilters.location === "all" || property.location === submittedFilters.location) &&
      (submittedFilters.type === "all" || property.type === submittedFilters.type) &&
      (submittedFilters.budget === "all" || (submittedFilters.budget === "under1" && property.value < 1) || (submittedFilters.budget === "1to2" && property.value >= 1 && property.value <= 2) || (submittedFilters.budget === "above2" && property.value > 2))
    )
    : featured;
  const locationGrowthFactor = {
    Kokapet: 1,
    "Financial District": 0.98,
    Kondapur: 0.96,
    Narsingi: 0.94,
    Tellapur: 0.92,
    "Hitec City": 0.99,
    Gachibowli: 0.97
  }[investmentLocation] || 1;
  const investLow = investmentAmount * locationGrowthFactor * Math.pow(1.04, forecastYears);
  const investHigh = investmentAmount * locationGrowthFactor * Math.pow(1.06, forecastYears);
  useEffect(() => {
    let active = true;
    apiRequest("/properties?mode=Buy")
      .then(result => {
        if (!Array.isArray(result.properties)) throw new Error("The API returned an invalid properties list.");
        if (active) {
          setBuyListings(result.properties.map(mapApiProperty));
          setListingNotice("");
        }
      })
      .catch(error => {
        if (active) setListingNotice(`Showing sample listings because the API is unavailable: ${error.message}`);
      });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setHeroIndex(previous => (previous + 1) % heroSlides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    const video = storyVideoRef.current;
    if (!video) return;
    const updatePlayback = () => {
      const bounds = video.getBoundingClientRect();
      const visibleHeight = Math.max(0, Math.min(bounds.bottom, window.innerHeight) - Math.max(bounds.top, 0));
      const isVisible = visibleHeight / bounds.height >= 0.5;
      if (isVisible && video.paused) {
        video.muted = true;
        video.play().catch(error => {
          if (error.name !== "AbortError") console.error("Could not play the story video:", error);
        });
      } else if (!isVisible && !video.paused) {
        video.pause();
      }
    };
    const observer = new IntersectionObserver(updatePlayback, { threshold: [0, 0.5] });
    observer.observe(video);
    window.addEventListener("scroll", updatePlayback, { passive: true });
    window.addEventListener("resize", updatePlayback);
    updatePlayback();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updatePlayback);
      window.removeEventListener("resize", updatePlayback);
      video.pause();
    };
  }, []);
  useEffect(() => {
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const targets = document.querySelectorAll("main > section:not(.hero):not(.search-wrap), main > section article, main > section .service-card");
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -32px 0px" });
    targets.forEach(target => {
      target.classList.add("scroll-reveal");
      observer.observe(target);
    });
    return () => {
      observer.disconnect();
      targets.forEach(target => target.classList.remove("scroll-reveal", "is-visible"));
    };
  }, []);
  const rate = (sellRates[valuation.location] || 7500) * typeFactors[valuation.type] * ageFactors[valuation.age];
  const valuationValid = Number(valuation.area) >= 200 && Number(valuation.area) <= 50000;
  const valuationMid = rate * Number(valuation.area || 0);

  function onSearch(event) {
    event.preventDefault();
    if (searchMode === "Rent") {
      window.location.href = "rent.html";
      return;
    }
    if (searchMode === "Sell") {
      setValuation(previous => ({ ...previous, ...(location !== "all" ? { location } : {}), ...(type !== "all" ? { type } : {}) }));
      document.getElementById("sell").scrollIntoView({ behavior: "smooth" });
      return;
    }
    const matches = featured.filter(property =>
      (location === "all" || property.location === location) &&
      (type === "all" || property.type === type) &&
      (budget === "all" || (budget === "under1" && property.value < 1) || (budget === "1to2" && property.value >= 1 && property.value <= 2) || (budget === "above2" && property.value > 2))
    );
    setSubmittedFilters({ location, type, budget });
    setFilterMessage(matches.length ? `${matches.length} matching featured ${searchMode.toLowerCase()} listing(s) shown.` : "No featured properties match these filters. Try a wider search.");
    document.getElementById("buy").scrollIntoView({ behavior: "smooth" });
  }

  function setValuationField(field, value) {
    setValuation(previous => ({ ...previous, [field]: value }));
  }

  function handlePhotoChange(event) {
    const files = event.target.files;
    if (files.length > 8) {
      event.target.value = "";
      setPhotoHint("Please choose 8 images or fewer.");
      setPhotoError(true);
    } else {
      setPhotoHint(files.length ? `${files.length} photo(s) selected.` : "Up to 8 images.");
      setPhotoError(false);
    }
  }

  async function handleSellSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const locationValue = data.get("location");
    const typeValue = data.get("type");
    const area = Number(data.get("area"));
    const price = Number(data.get("price"));
    setIsSubmittingListing(true);
    setSellStatus("");
    try {
      const result = await apiRequest("/owner-listings", {
        method: "POST",
        body: {
          name: data.get("name"),
          email: data.get("email"),
          phone: data.get("phone"),
          location: locationValue,
          type: typeValue,
          area,
          price,
          message: data.get("message"),
          consent: data.get("consent") === "on"
        }
      });
      const ref = result.listing.reference;
      setListings(previous => [{ ref, name: data.get("name"), location: locationValue, type: typeValue, area, price }, ...previous]);
      setSellStatus(`Thank you! Your listing (${ref}) is ready for review.`);
      form.reset();
      setPhotoHint("Up to 8 images.");
      setPhotoError(false);
      setTimeout(() => document.getElementById("myListings")?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 0);
    } catch (error) {
      setSellStatus(`Unable to submit your listing: ${error.message}`);
    } finally {
      setIsSubmittingListing(false);
    }
  }

  function useValuation() {
    if (!valuationValid) {
      document.getElementById("valArea").focus();
      return;
    }
    const form = sellFormRef.current;
    form.elements.location.value = valuation.location;
    form.elements.type.value = valuation.type;
    form.elements.area.value = valuation.area;
    form.elements.price.value = Math.round(valuationMid / 100000) * 100000;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    form.elements.name.focus({ preventScroll: true });
  }

  return <>
    <section className="hero" id="home">
      <div className="hero-image" style={{ backgroundImage: `linear-gradient(90deg,rgba(19,29,23,.86) 0%,rgba(19,29,23,.57) 42%,rgba(19,29,23,.05) 100%),url("${heroSlides[heroIndex]}")` }}></div><div className="hero-content"><p className="eyebrow light">REAL ESTATE, REIMAGINED</p><h1>Find a place<br /><em>to belong.</em></h1><p className="hero-copy">Thoughtfully verified homes. Clear advice. A better experience from the first search to the keys in your hand.</p><a className="btn btn-light" href="#buy">Explore properties <span>↗</span></a></div>
      <div className="hero-note"><span className="note-line"></span><span>Curated homes across<br />Hyderabad</span></div>
      <div className="hero-controls" aria-label="Hero photo controls">
        {heroSlides.map((_, index) => <button key={index} type="button" className={index === heroIndex ? "active" : ""} aria-label={`Show photo ${index + 1}`} onClick={() => setHeroIndex(index)} />)}
      </div>
    </section>

    <section className="search-wrap" aria-label="Property search">
      <div className="search-tabs">{["Buy", "Rent", "Sell", "Invest"].map(mode => <button key={mode} className={`search-tab${searchMode === mode ? " active" : ""}`} type="button" onClick={() => setSearchMode(mode)}>{mode}</button>)}</div>
      <form className="search-panel" onSubmit={onSearch}>
        <label>LOCATION<select value={location} onChange={event => setLocation(event.target.value)}><option value="all">All Hyderabad</option>{Object.keys(sellRates).map(name => <option key={name}>{name}</option>)}<option>Gachibowli</option></select></label>
        <label>PROPERTY TYPE<select value={type} onChange={event => setType(event.target.value)}><option value="all">Any property</option>{Object.keys(typeFactors).map(name => <option key={name}>{name}</option>)}</select></label>
        <label>YOUR BUDGET<select value={budget} disabled={searchMode === "Sell"} onChange={event => setBudget(event.target.value)}><option value="all">Any budget</option><option value="under1">Under ₹1 Cr</option><option value="1to2">₹1–2 Cr</option><option value="above2">Above ₹2 Cr</option></select></label>
        <button className="btn btn-gold search-submit" type="submit">{searchMode === "Sell" ? "Value my property" : "Find a property"} <span>→</span></button>
      </form>
    </section>

    <section className="section intro-section"><div><p className="eyebrow">THE ELEVATE DIFFERENCE</p><h2>Property decisions,<br /><em>without the guesswork.</em></h2></div><div className="intro-copy"><p>Buying or managing a property should feel exciting, not exhausting. We bring verified information, real walkthroughs and dependable people together in one place.</p><a className="text-link" href="#about">Discover our approach <span>↗</span></a></div></section>

    <section className="section properties-section" id="buy">
      <div className="section-heading"><div><p className="eyebrow">A PLACE TO CALL YOURS</p><h2>Featured <em>properties</em></h2></div><a className="text-link" href="properties.html">View all properties <span>↗</span></a></div>
      <PropertyGrid properties={shownFeatured} onDetails={onProperty} savedProperties={savedProperties} onSave={onSave} />
      <p className={`filter-message${listingNotice ? " error" : ""}`} aria-live="polite">{filterMessage || listingNotice}</p>
    </section>

    <section className="video-banner"><div className="video-overlay"><p className="eyebrow light">SEE IT BEFORE YOU VISIT</p><h2>Every home has a story.<br /><em>See the real one.</em></h2><p>Explore agent-led video walkthroughs and get a feel for the space before booking a visit.</p></div><video className="story-video" id="story-video" ref={storyVideoRef} loop muted preload="metadata" playsInline><source src="/final-video.mp4?v=story-20261222" type="video/mp4" />Your browser does not support embedded videos.</video></section>

    <section className="section sell-section" id="sell">
      <div className="section-heading"><div><p className="eyebrow">SELL WITH ELEVATE</p><h2>Sell your property,<br /><em>without the stress.</em></h2></div><p className="section-side-copy">Get an indicative valuation in seconds, then list with our team. We verify, photograph and present your home to serious buyers.</p></div>
      <div className="sell-steps">
        {[
          ["01", "Know your value", "Use the estimator for an indicative price range in your area."],
          ["02", "List your property", "Share a few details. It takes about two minutes."],
          ["03", "We verify & showcase", "Document checks, professional photos and a video walkthrough."],
          ["04", "Close with support", "Buyer screening, negotiation help, agreements and registration."]
        ].map(([number, title, copy]) => <div className="sell-step" key={number}><span className="service-number">{number}</span><h3>{title}</h3><p>{copy}</p></div>)}
      </div>
      <div className="sell-layout">
        <div className="valuation-card">
          <p className="eyebrow light">FREE VALUATION</p><h3>What is your property worth?</h3><p>Adjust the details to see an illustrative range.</p>
          <div className="valuation-form">
            <label>LOCATION<select value={valuation.location} onChange={event => setValuationField("location", event.target.value)}>{Object.keys(sellRates).map(name => <option key={name}>{name}</option>)}</select></label>
            <label>PROPERTY TYPE<select value={valuation.type} onChange={event => setValuationField("type", event.target.value)}>{Object.keys(typeFactors).map(name => <option key={name}>{name}</option>)}</select></label>
            <label>AREA (SQ FT)<input id="valArea" type="number" value={valuation.area} min="200" max="50000" step="50" onChange={event => setValuationField("area", event.target.value)} /></label>
            <label>PROPERTY AGE<select value={valuation.age} onChange={event => setValuationField("age", event.target.value)}><option value="new">New / under construction</option><option value="1to5">1–5 years</option><option value="5to10">5–10 years</option><option value="10plus">10+ years</option></select></label>
            <div className="valuation-result" aria-live="polite"><span>ILLUSTRATIVE VALUE RANGE</span><strong>{valuationValid ? `${formatPrice(valuationMid * 0.94)} – ${formatPrice(valuationMid * 1.06)}` : "—"}</strong><em>{valuationValid ? `Approx. ₹${new Intl.NumberFormat("en-IN").format(Math.round(rate))} per sq ft` : "Enter an area between 200 and 50,000 sq ft."}</em><small>Illustration based on sample area rates, not a formal valuation or offer. An advisor will confirm a real figure after reviewing your documents.</small></div>
            <button className="btn btn-gold" type="button" onClick={useValuation}>Use this in my listing <span>↓</span></button>
          </div>
        </div>
        <form className="contact-form sell-form" id="sellForm" ref={sellFormRef} onSubmit={handleSellSubmit}>
          <div><p className="eyebrow">LIST YOUR PROPERTY</p><h3>Tell us about your property</h3></div>
          <div className="form-row"><label>Your name<input required name="name" placeholder="Enter your name" /></label><label>Phone number<input required name="phone" type="tel" pattern="(?:[0-9 +]|-){8,16}" placeholder="+91 98765 43210" /></label></div>
          <label>Email address<input type="email" required name="email" placeholder="you@example.com" /></label>
          <div className="form-row"><label>Location<select name="location">{Object.keys(sellRates).map(name => <option key={name}>{name}</option>)}</select></label><label>Property type<select name="type">{Object.keys(typeFactors).map(name => <option key={name}>{name}</option>)}</select></label></div>
          <div className="form-row"><label>Area (sq ft)<input required name="area" type="number" min="200" max="50000" placeholder="e.g. 1650" /></label><label>Expected price (₹)<input required name="price" type="number" min="100000" step="100000" placeholder="e.g. 15000000" /></label></div>
          <label>About the property<textarea name="message" rows="3" placeholder="Bedrooms, facing, amenities, floor, any loan on the property..." /></label>
          <label>Photos (optional)<input type="file" accept="image/*" multiple onChange={handlePhotoChange} /><span className={`field-hint${photoError ? " error" : ""}`}>{photoHint}</span></label>
          <label className="consent"><input type="checkbox" required name="consent" /><span>I am the owner, or authorised to sell this property, and agree to be contacted by Elevate Realty.</span></label>
          <button className="btn btn-dark" type="submit" disabled={isSubmittingListing}>{isSubmittingListing ? "Submitting..." : "Submit for review"} <span>→</span></button><p className={`form-status${sellStatus.startsWith("Unable") ? " error" : ""}`} id="sellStatus" aria-live="polite">{sellStatus}</p>
        </form>
      </div>
      {listings.length > 0 && <div className="my-listings" id="myListings"><p className="eyebrow">YOUR SUBMITTED LISTINGS · THIS SESSION</p><div className="my-listings-grid">{listings.map(listing => <article className="listing-card" key={listing.ref}><span className="listing-tag">PENDING VERIFICATION</span><div className="property-meta"><span>{listing.location} · {listing.type}</span><span>{new Intl.NumberFormat("en-IN").format(listing.area)} SQ FT</span></div><h4>{listing.type} in {listing.location}</h4><p className="listing-sub">Submitted by {listing.name}. An advisor will call to confirm details and documents.</p><div className="property-bottom"><strong>{formatPrice(listing.price)}</strong><button className="listing-withdraw" type="button" onClick={() => setListings(previous => previous.filter(row => row.ref !== listing.ref))}>Withdraw</button></div><p className="listing-ref">REF {listing.ref}</p></article>)}</div></div>}
    </section>

    <section className="section services-section" id="management">
      <div className="section-heading"><div><p className="eyebrow">MORE THAN A PROPERTY DEAL</p><h2>Care that goes<br /><em>beyond the keys.</em></h2></div><p className="section-side-copy">From tenant finding to monthly property reports, we look after the details so you can enjoy peace of mind.</p></div>
      <div className="service-grid">
        <a className="service-card" href="#sell"><span className="service-number">01</span><span className="service-icon">⌂</span><h3>Buy, sell &amp; rent</h3><p>Verified homes, transparent listings and guided visits.</p><span className="service-arrow">↗</span></a>
        <a className="service-card" href="#invest"><span className="service-number">02</span><span className="service-icon">↗</span><h3>Invest with clarity</h3><p>Explore opportunities with thoughtful forecasts and advice.</p><span className="service-arrow">↗</span></a>
        <a className="service-card" href="#management"><span className="service-number">03</span><span className="service-icon">✳</span><h3>Property care</h3><p>Tenant support, rent collection, repairs and regular updates.</p><span className="service-arrow">↗</span></a>
        <a className="service-card" href="#contact"><span className="service-number">04</span><span className="service-icon">▤</span><h3>Legal &amp; checks</h3><p>Document checks, agreements and registration assistance.</p><span className="service-arrow">↗</span></a>
      </div>
    </section>

    <section className="investment-section" id="invest">
      <div className="investment-image"></div><div className="investment-content"><p className="eyebrow light">THINK BEYOND TODAY</p><h2>Make your next move<br /><em>an informed one.</em></h2><p>Explore property opportunities with estimated value and rental ranges over time. Our advisors help you understand the factors behind every decision.</p>
        <div className="forecast-box"><label htmlFor="investmentAmount">PROPERTY VALUE</label><div className="forecast-input"><span>₹</span><input id="investmentAmount" type="number" value={investmentAmount} min="1000000" step="500000" onChange={event => setInvestmentAmount(Number(event.target.value))} /></div><label htmlFor="investmentLocation">LOCATION</label><select id="investmentLocation" value={investmentLocation} onChange={event => setInvestmentLocation(event.target.value)}>{["Kokapet", "Financial District", "Kondapur", "Narsingi", "Tellapur", "Hitec City", "Gachibowli"].map(name => <option key={name}>{name}</option>)}</select><label htmlFor="forecastYears">TIME HORIZON</label><select id="forecastYears" value={forecastYears} onChange={event => setForecastYears(Number(event.target.value))}><option value="3">3 years</option><option value="5">5 years</option><option value="7">7 years</option><option value="10">10 years</option></select><div className="forecast-result"><span>ILLUSTRATIVE VALUE RANGE</span><strong>{formatPrice(investLow)} – {formatPrice(investHigh)}</strong><small>Illustration only, not a guaranteed return or investment advice.</small></div></div>
        <a className="btn btn-light" href="#contact">Speak to an advisor <span>↗</span></a>
      </div>
    </section>

    <section className="section packages-section" id="management-packages">
      <div className="section-heading"><div><p className="eyebrow">PROPERTY MANAGEMENT</p><h2>Your property.<br /><em>Our responsibility.</em></h2></div><p className="section-side-copy">Choose a level of support that suits your property and the way you want it managed.</p></div>
      <div className="package-grid">
        <article className="package"><p className="eyebrow">ESSENTIAL CARE</p><h3>Silver</h3><p className="package-price">₹2,999 <small>/ month*</small></p><ul><li>Tenant coordination</li><li>Periodic property check</li><li>Maintenance coordination</li></ul><a href="#contact" className="text-link package-link">Enquire about Silver <span aria-hidden="true">↗</span></a></article>
        <article className="package featured-package"><span className="popular-tag">MOST POPULAR</span><p className="eyebrow">COMPLETE CARE</p><h3>Gold</h3><p className="package-price">₹5,999 <small>/ month*</small></p><ul><li>Everything in Silver</li><li>Rent collection support</li><li>Monthly photo report</li><li>Dedicated executive</li></ul><a href="#contact" className="text-link package-link">Enquire about Gold <span aria-hidden="true">↗</span></a></article>
        <article className="package"><p className="eyebrow">PRIVATE CARE</p><h3>Diamond</h3><p className="package-price">₹9,999+ <small>/ month*</small></p><ul><li>Everything in Gold</li><li>Priority service coordination</li><li>Tailored property reporting</li><li>Premium owner assistance</li></ul><a href="#contact" className="text-link package-link">Enquire about Diamond <span aria-hidden="true">↗</span></a></article>
      </div><p className="fine-print">*Indicative starting prices. Final scope and pricing will be confirmed after consultation.</p>
    </section>

    <section className="nri-section" id="nri"><div className="nri-content"><p className="eyebrow light">YOUR HOME, EVEN FROM FAR AWAY</p><h2>Hyderabad is home.<br /><em>Wherever you are.</em></h2><p>Our NRI desk helps you buy, rent out or manage your property from abroad, with scheduled calls and monthly photo and video updates.</p><a href="#contact" className="btn btn-light">Connect with NRI desk <span>↗</span></a></div><div className="nri-image"></div></section>

    <section className="section about-section" id="about"><div className="about-mark"><img className="about-logo" src="/elevate-realty-logo.png" alt="Elevate Realty" /></div><div><p className="eyebrow">A MORE TRUSTED PROPERTY EXPERIENCE</p><h2>Good decisions begin<br />with <em>good people.</em></h2><p>Elevate Realty brings buyers, owners, builders and trusted service partners together. Our approach is simple: verify before listing, communicate clearly and stay available after the deal.</p><div className="trust-points"><span>✓ Verified listings</span><span>✓ Video walkthroughs</span><span>✓ Human-led advice</span></div></div></section>

    <ContactSection onSubmit={onEnquiry} />
  </>;
}

function ContactSection({ onSubmit }) {
  const [status, setStatus] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus("");
    setIsSubmitting(true);
    try {
      await apiRequest("/enquiries", {
        method: "POST",
        body: {
          name: data.get("name"),
          phone: data.get("phone"),
          email: data.get("email"),
          interest: data.get("interest"),
          message: data.get("message")
        }
      });
      form.reset();
      setStatus("Enquiry submitted successfully.");
      onSubmit();
    } catch (error) {
      setStatus(`Unable to submit your enquiry: ${error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  }
  return <section className="section contact-section" id="contact">
    <div className="contact-copy"><p className="eyebrow">LET'S FIND YOUR NEXT STEP</p><h2>Tell us what<br />you're <em>looking for.</em></h2><p>Share a few details. An Elevate Realty advisor will get in touch to understand what matters to you.</p><div className="contact-detail"><span>✉</span><div><small>EMAIL</small><strong>hello@elevaterealty.in</strong></div></div><div className="contact-detail"><span>⌕</span><div><small>LOCATION</small><strong>Hyderabad, Telangana, India</strong></div></div></div>
    <form className="contact-form" onSubmit={submit}><div className="form-row"><label>Your name<input required name="name" placeholder="Enter your name" /></label><label>Phone number<input required name="phone" type="tel" pattern="(?:[0-9 +]|-){8,16}" placeholder="+91 98765 43210" /></label></div><label>Email address<input required name="email" type="email" placeholder="you@example.com" /></label><label>I'm interested in<select name="interest"><option>Buying a property</option><option>Renting a property</option><option>Selling a property</option><option>Property investment</option><option>Property management</option><option>NRI services</option></select></label><label>Tell us a little more<textarea name="message" rows="3" placeholder="Preferred location, budget or any questions..." /></label><button className="btn btn-dark" type="submit" disabled={isSubmitting}>{isSubmitting ? "Submitting..." : "Submit Enquiry"} <span>→</span></button><p className={`form-status${status.startsWith("Unable") ? " error" : " success"}`} aria-live="polite">{status}</p></form>
  </section>;
}

function SearchHero({ page }) {
  const isRent = page === "rent";
  return <section className="rent-hero"><p className="eyebrow light">{isRent ? "FIND YOUR NEXT HOME" : "CURATED HOMES ACROSS HYDERABAD"}</p><h1>{isRent ? <>Homes available<br /><em>for rent.</em></> : <>Explore all<br /><em>properties.</em></>}</h1></section>;
}

function ListingsPage({ page, onProperty, savedProperties, onSave }) {
  const [filter, setFilter] = useState("all");
  const [inventory, setInventory] = useState(page === "rent" ? rentProperties : allProperties);
  const [apiNotice, setApiNotice] = useState("");
  useEffect(() => {
    let active = true;
    const query = page === "rent" ? "?mode=Rent" : "";
    apiRequest(`/properties${query}`)
      .then(result => {
        if (!Array.isArray(result.properties)) throw new Error("The API returned an invalid properties list.");
        if (!active) return;
        setInventory(result.properties.map(mapApiProperty));
        setApiNotice("");
      })
      .catch(error => {
        if (active) setApiNotice(`Showing sample listings because the API is unavailable: ${error.message}`);
      });
    return () => { active = false; };
  }, [page]);
  const visible = inventory.filter(property => filter === "all" || (page === "rent" ? property.location === filter : property.mode === filter));
  const locations = [...new Set(rentProperties.map(property => property.location))];
  return <>
    <SearchHero page={page} />
    <section className="section properties-section rent-listings">
      <div className="section-heading">
        <div><p className="eyebrow">{page === "rent" ? "VERIFIED RENTAL HOMES" : "AVAILABLE LISTINGS"}</p><h2>{page === "rent" ? <>Explore <em>rent properties</em></> : <>Find your <em>next place</em></>}</h2></div>
        <label className="rent-location-filter">{page === "rent" ? "LOCATION" : "PROPERTY TYPE"}
          <select value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="all">{page === "rent" ? "All Hyderabad" : "All properties"}</option>
            {page === "rent" ? locations.map(location => <option key={location}>{location}</option>) : <><option value="Buy">Buy</option><option value="Rent">Rent</option></>}
          </select>
        </label>
      </div>
      <PropertyGrid properties={visible} onDetails={onProperty} savedProperties={savedProperties} onSave={onSave} showAll />
      <p className={`filter-message${apiNotice ? " error" : ""}`} aria-live="polite">{apiNotice || (filter !== "all" ? `${visible.length} ${page === "rent" ? "rental " : ""}properties shown.` : "")}</p>
    </section>
  </>;
}

function EnquiryToast({ message }) {
  if (!message) return null;
  return <div className="enquiry-notification show" role="status" aria-live="polite">
    <span className="notification-icon">✓</span><div><strong>{message}</strong><small>Thank you! Our team will contact you soon.</small></div>
  </div>;
}

export default function App() {
  const pathname = window.location.pathname.toLowerCase();
  const page = pathname === "/sales" || pathname.endsWith("/sales.html") ? "sales" : pathname === "/organization" || pathname === "/organisation" || pathname.endsWith("/organization.html") ? "organization" : pathname === "/admin" || pathname.endsWith("/admin.html") ? "admin" : pathname.endsWith("/rent.html") ? "rent" : pathname.endsWith("/properties.html") ? "properties" : "home";
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [savedProperties, setSavedProperties] = useState(new Set());
  const [toast, setToast] = useState("");
  const [user, setUser] = useState(null);
  const [authDialog, setAuthDialog] = useState({ open: false, mode: "login" });
  const [accountMessage, setAccountMessage] = useState("");
  const toastTimer = useRef(null);
  useEffect(() => {
    let active = true;
    apiRequest("/auth/me")
      .then(result => {
        if (active) setUser(result.user);
      })
      .catch(error => {
        if (active) setAccountMessage(`Unable to check account status: ${error.message}`);
      });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    document.title = page === "sales" ? "Sales Dashboard | Elevate Realty" : page === "organization" ? "Organization Dashboard | Elevate Realty" : page === "admin" ? "Admin Dashboard | Elevate Realty" : page === "rent" ? "Rent Properties | Elevate Realty" : page === "properties" ? "All Properties | Elevate Realty" : "Elevate Realty | Find a place to belong";
    return () => window.clearTimeout(toastTimer.current);
  }, [page]);
  function toggleSaved(id) {
    setSavedProperties(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function showEnquiry() {
    setToast("Enquiry submitted successfully");
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 4000);
  }
  function openAuth(mode) {
    setAccountMessage("");
    setAuthDialog({ open: true, mode });
  }
  async function logout() {
    setAccountMessage("");
    try {
      await apiRequest("/auth/logout", { method: "POST", body: {} });
      setUser(null);
    } catch (error) {
      setAccountMessage(`Unable to log out: ${error.message}`);
    }
  }
  if (page === "admin" || page === "organization" || page === "sales") {
    return <Suspense fallback={<p>Loading dashboard access…</p>}><DashboardPortal page={page} /></Suspense>;
  }
  return <>
    <Header page={page} user={user} onOpenAuth={openAuth} onLogout={logout} />
    {accountMessage && <p className="account-status" role="status">{accountMessage}</p>}
    <main>
      {page === "home" ? <HomePage onEnquiry={showEnquiry} onProperty={setSelectedProperty} savedProperties={savedProperties} onSave={toggleSaved} /> : <ListingsPage page={page} onProperty={setSelectedProperty} savedProperties={savedProperties} onSave={toggleSaved} />}
    </main>
    <SiteFooter page={page} />
    {page === "home" && <EnquiryToast message={toast} />}
    <Assistant />
    <Dialogs selectedProperty={selectedProperty} setSelectedProperty={setSelectedProperty} />
    <AuthDialog
      open={authDialog.open}
      mode={authDialog.mode}
      onModeChange={mode => setAuthDialog(current => ({ ...current, mode }))}
      onSuccess={authenticatedUser => {
        setUser(authenticatedUser);
        setAuthDialog(current => ({ ...current, open: false }));
      }}
      onClose={() => setAuthDialog(current => ({ ...current, open: false }))}
    />
  </>;
}
