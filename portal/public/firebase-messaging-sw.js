// importScripts("https://www.gstatic.com/firebasejs/8.2.0/firebase-app.js");
// importScripts("https://www.gstatic.com/firebasejs/8.2.0/firebase-messaging.js");
importScripts(
  "https://www.gstatic.com/firebasejs/9.22.1/firebase-app-compat.js"
);
importScripts(
  "https://www.gstatic.com/firebasejs/9.22.1/firebase-messaging-compat.js"
);

const firebaseConfig = {
  apiKey: "AIzaSyAids5Gr7qZ2eKuHCj7ZDWorn3J-aNYz3g",
  authDomain: "security-saas-19052025.firebaseapp.com",
  projectId: "security-saas-19052025",
  storageBucket: "security-saas-19052025.firebasestorage.app",
  messagingSenderId: "708614847736",
  appId: "1:708614847736:web:f673a50b52274336aa4f0d",
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

messaging.onBackgroundMessage(function (payload) {
  // Messages that include a `notification` payload are already shown by the browser.
  // Calling showNotification again creates a duplicate OS notification.
  if (payload?.notification?.title || payload?.notification?.body) {
    return;
  }

  const notificationTitle = payload?.data?.title || "New Notification";
  const notificationOptions = {
    body: payload?.data?.body || payload?.data?.message || "",
    icon: "/assets/images/auth/newMaham.png",
    badge: "/assets/images/auth/newMaham.png",
    data: payload?.data || {},
    // Collapse duplicates for the same notification id when present
    tag: payload?.data?._id || payload?.data?.notificationId || undefined,
    renotify: false,
    requireInteraction: true,
    silent: false,
  };

  self.registration
    .showNotification(notificationTitle, notificationOptions)
    .then(() => {})
    .catch(() => {});
});
