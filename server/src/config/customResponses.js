/**
 * ============================================================================
 * 🛡️ CUSTOM ABUSE WARNING & RETALIATION CONFIGURATION
 * ============================================================================
 * 
 * 📌 Kaam kaise karta hai:
 * 1. Strike 1 (First abuse): Bot user ko WARNING_MESSAGE bhejega.
 * 2. Strike 2+ (Next abuse): Bot CUSTOM_RETALIATION_REPLIES me se randomly ek
 *    reply pick karke user ko bhejega.
 */

// ⚠️ Strike 1: Jab user pehli baar galat bhasha use kare
const WARNING_MESSAGE = "⚠️ *Chetwani (Warning):* Kripya sabhya aur aadar-purvak bhasha ka prayog karein. Ashabhya bhasha yahan bilkul bardasht nahi ki jayegi.";

// 💥 Strike 2 aur uske baad: Firm and assertive reprimands (Dignified & Zero-Vulgarity)
const CUSTOM_RETALIATION_REPLIES = [
  "Aukat aur maryada mein reh kar baat karein, samjhe?",
  "Zabaan sambhal kar baat karna seekho pehle. Aisi ashabhya bhasha yahan bilkul nahi chalegi.",
  "Tameez se baat karein ya yahan se door rahein. Yeh koi gali-mohalle ka adda nahi hai.",
  "Apni hadd mein raho aur maryada mat bhulo.",
  "Mind your language and step back immediately.",
  "Sabhya bhasha ka prayog karein, aisi batameezi yahan bardasht nahi hogi.",
  "Dusron ki izzat karna seekhiye pehle, tabhi baat ho sakti hai.",
  "Aapki bhasha aapki tarbiyat dikhati hai. Tameez mein rahein.",
  "Bakwas band karein aur tameez se baat karein.",
  "Aisi ghatiya bhasha ka jawab dena bhi bekar hai. Zabaan par kaabu rakhein.",
  "Tameez aur tehzeeb se baat karna seekho pehle.",
  "Apne alfaaz par dhyaan do, warna yahan koi baat nahi hogi."
];

module.exports = {
  WARNING_MESSAGE,
  CUSTOM_RETALIATION_REPLIES,
};
