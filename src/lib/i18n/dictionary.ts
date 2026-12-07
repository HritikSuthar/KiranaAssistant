export type AppLanguage = "en" | "hi";

export const LANGUAGE_COOKIE_NAME = "ks_lang";

export interface Dictionary {
  appName: string;
  tagline: string;
  nav: {
    home: string;
    bill: string;
    stock: string;
    udhaar: string;
    reorder: string;
  };
  auth: {
    signOut: string;
    signingOut: string;
    signInGetStarted: string;
    openMyShop: string;
  };
  landing: {
    badge: string;
    heroTitle: string;
    heroSubtitle: string;
    ctaStart: string;
    ctaSignIn: string;
    featuresTitle: string;
    features: {
      billingTitle: string;
      billingDesc: string;
      inventoryTitle: string;
      inventoryDesc: string;
      udhaarTitle: string;
      udhaarDesc: string;
      reorderTitle: string;
      reorderDesc: string;
    };
    privacyLink: string;
    termsLink: string;
  };
  dashboard: {
    todaysSales: string;
    billsToday: string;
    billToday: string;
    cashUpi: string;
    udhaar: string;
    newBill: string;
    fastCheckout: string;
    reorderList: string;
    demandForecast: string;
    lowStock: string;
    reorderPlan: string;
    allWellStocked: string;
    topPendingUdhaar: string;
    totalDue: string;
    allKhata: string;
    noPendingUdhaar: string;
    recentBills: string;
    createBill: string;
    noBillsYet: string;
    viewAllLowStock: string;
  };
  errors: {
    notFoundTitle: string;
    notFoundDesc: string;
    somethingWrong: string;
    tryAgain: string;
    backHome: string;
  };
}

export const DICTIONARIES: Record<AppLanguage, Dictionary> = {
  en: {
    appName: "Kirana Saathi",
    tagline: "Fast billing, stock & udhaar khata for your shop",
    nav: {
      home: "Home",
      bill: "Bill",
      stock: "Stock",
      udhaar: "Udhaar",
      reorder: "Reorder",
    },
    auth: {
      signOut: "Sign out",
      signingOut: "Signing out...",
      signInGetStarted: "Sign In / Get Started",
      openMyShop: "Open My Shop",
    },
    landing: {
      badge: "Made for Indian Kirana Shops",
      heroTitle: "Run your kirana shop faster from your phone",
      heroSubtitle:
        "Create cash & udhaar bills in seconds, track stock automatically, send WhatsApp reminders, and know what to reorder next.",
      ctaStart: "Get Started Free",
      ctaSignIn: "Already have a shop? Sign In",
      featuresTitle: "Everything a kirana owner needs",
      features: {
        billingTitle: "Fast Billing",
        billingDesc:
          "Tap items to build Cash or Udhaar bills; stock deducts automatically.",
        inventoryTitle: "Smart Inventory",
        inventoryDesc:
          "Track buy/sell prices, units, stock levels, and low-stock alerts.",
        udhaarTitle: "Udhaar & WhatsApp",
        udhaarDesc:
          "Running balance per customer, public bill links, PDF share & reminders.",
        reorderTitle: "Reorder Forecast",
        reorderDesc:
          "Daily demand estimates from your sales history so shelves stay full.",
      },
      privacyLink: "Privacy Policy",
      termsLink: "Terms of Service",
    },
    dashboard: {
      todaysSales: "Today's Sales",
      billsToday: "bills today",
      billToday: "bill today",
      cashUpi: "Cash / UPI",
      udhaar: "Udhaar",
      newBill: "New Bill",
      fastCheckout: "Fast checkout",
      reorderList: "Reorder List",
      demandForecast: "Demand forecast",
      lowStock: "Low Stock",
      reorderPlan: "Reorder plan",
      allWellStocked: "All active products are well stocked.",
      topPendingUdhaar: "Top Pending Udhaar",
      totalDue: "Total due",
      allKhata: "All Khata",
      noPendingUdhaar: "No pending udhaar balances right now.",
      recentBills: "Recent Bills",
      createBill: "+ Create Bill",
      noBillsYet: "No bills recorded yet.",
      viewAllLowStock: "View all low-stock items",
    },
    errors: {
      notFoundTitle: "Page not found",
      notFoundDesc: "The page or bill link you opened could not be found.",
      somethingWrong: "Something went wrong",
      tryAgain: "Try Again",
      backHome: "Back to Home",
    },
  },
  hi: {
    appName: "किराना साथी",
    tagline: "आपकी दुकान के लिए तेज़ बिलिंग, स्टॉक और उधार खाता",
    nav: {
      home: "होम",
      bill: "बिल",
      stock: "स्टॉक",
      udhaar: "उधार",
      reorder: "ऑर्डर",
    },
    auth: {
      signOut: "लॉग आउट",
      signingOut: "लॉग आउट...",
      signInGetStarted: "साइन इन / शुरू करें",
      openMyShop: "मेरी दुकान खोलें",
    },
    landing: {
      badge: "भारतीय किराना दुकानों के लिए बना",
      heroTitle: "अपने फ़ोन से किराना दुकान तेज़ी से चलाएं",
      heroSubtitle:
        "सेकंडों में नकद और उधार बिल बनाएं, स्टॉक अपने-आप घटाएं, WhatsApp पर रिमाइंडर भेजें और रीऑर्डर की सही सलाह पाएं।",
      ctaStart: "मुफ़्त शुरू करें",
      ctaSignIn: "पहले से खाता है? साइन इन करें",
      featuresTitle: "किराना दुकानदार की हर ज़रूरत एक जगह",
      features: {
        billingTitle: "तेज़ बिलिंग",
        billingDesc:
          "आइटम चुनकर नकद या उधार बिल बनाएं; स्टॉक अपने-आप कम होता है।",
        inventoryTitle: "आसान स्टॉक प्रबंधन",
        inventoryDesc:
          "खरीद/बिक्री मूल्य, यूनिट और कम स्टॉक की चेतावनी एक नज़र में।",
        udhaarTitle: "उधार खाता और WhatsApp",
        udhaarDesc:
          "हर ग्राहक का बकाया हिसाब, पब्लिक बिल लिंक, PDF और WhatsApp रिमाइंडर।",
        reorderTitle: "रीऑर्डर सुझाव",
        reorderDesc:
          "बिक्री के हिसाब से रोज़ की मांग का अनुमान ताकि सामान खत्म न हो।",
      },
      privacyLink: "गोपनीयता नीति",
      termsLink: "सेवा की शर्तें",
    },
    dashboard: {
      todaysSales: "आज की बिक्री",
      billsToday: "बिल आज",
      billToday: "बिल आज",
      cashUpi: "नकद / UPI",
      udhaar: "उधार",
      newBill: "नया बिल",
      fastCheckout: "तेज़ बिलिंग",
      reorderList: "रीऑर्डर लिस्ट",
      demandForecast: "मांग का अनुमान",
      lowStock: "कम स्टॉक",
      reorderPlan: "रीऑर्डर प्लान",
      allWellStocked: "सभी सक्रिय सामान पर्याप्त स्टॉक में हैं।",
      topPendingUdhaar: "प्रमुख बकाया उधार",
      totalDue: "कुल बकाया",
      allKhata: "पूरा खाता",
      noPendingUdhaar: "अभी कोई बकाया उधार नहीं है।",
      recentBills: "हाल के बिल",
      createBill: "+ नया बिल",
      noBillsYet: "अभी तक कोई बिल नहीं बना है।",
      viewAllLowStock: "सभी कम स्टॉक वाले आइटम देखें",
    },
    errors: {
      notFoundTitle: "पेज नहीं मिला",
      notFoundDesc: "आपने जो पेज या बिल लिंक खोला है वह उपलब्ध नहीं है।",
      somethingWrong: "कुछ तकनीकी समस्या आई",
      tryAgain: "फिर से कोशिश करें",
      backHome: "होम पर जाएं",
    },
  },
};

export function getDictionary(lang: AppLanguage): Dictionary {
  return DICTIONARIES[lang] ?? DICTIONARIES.en;
}
