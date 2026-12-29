/* ============================================================
   HAYMEDICS SCHOLARSHIP · SETTINGS
   Edit the values below, save, and upload this file again.
   ============================================================ */
window.HM_SCHOLAR = {
  // Paystack PUBLIC key (starts pk_live_). Never put the secret key (sk_...) here.
  paystackKey: "pk_live_dedcc409056ed7771da6e239323c5668c3c0ab04",

  // Application fee in Naira. If you change it, change FEE_NGN in Scholarship.gs too.
  feeNGN: 6900,

  // Value of each course, used for the "worth" figures on the page
  courseValueNGN: 20000,

  // Meta (Facebook) Pixel IDs, separated by a comma. Leave "" to switch tracking off.
  // 2574617329673139 = HayMedics courses pixel · 987116174006028 = the ad account's pixel used by the scholarship ads
  pixelId: "2574617329673139, 987116174006028",

  // Web-app link (ends in /exec) of the "HayMedics Scholarship" Apps Script.
  // Leave "" until you have deployed it (see SETUP-SCHOLARSHIP.txt).
  appsScriptUrl: "https://script.google.com/macros/s/AKfycbxtdlMgDx5_gjWfqRNZudKKCMshfDrcbgOBaKiJXQYkITOvN99G55lqShzJXN6dh7cgyQ/exec",

  // Backup ways to pay when online payment fails
  whatsappNumber: "2348107820971",   // your WhatsApp, country code first, no + or spaces
  selarUrl: "https://selar.com/8397h7gi77",   // your Selar product link

  // Each visitor's countdown (a reminder only: it never blocks applying or paying),
  // and after how many days a fresh countdown starts on the same phone
  windowHours: 24,
  reopenAfterDays: 30,

  // Where applicants write for payment or access problems
  supportEmail: "haymedicsacademy@gmail.com",

  // Leave false on the live site
  preview: false
};
