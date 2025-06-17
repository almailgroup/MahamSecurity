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
  console.log("[SW] Received background message: ", payload);
  const notificationTitle = payload.notification?.title || "New Notification";
  const notificationOptions = {
    body: payload.notification.body,
    icon: "/assets/images/auth/newMaham.png",
    badge: "/assets/images/auth/newMaham.png",
    data: payload.data,
    requireInteraction: true,
    silent: false,
  };
  console.log(notificationTitle, notificationOptions);
  // self.registration.showNotification(notificationTitle, notificationOptions);

  self.registration
    .showNotification(notificationTitle, notificationOptions)
    .then(() => {
      console.log("[SW] Notification shown successfully!");
    })
    .catch((err) => {
      console.error("[SW] UNABLE TO SHOW NOTIFICATION: ", err);
    });

  // self.addEventListener("notificationclick", (event) => {
  //   console.log("Notification clicked:", event);
  //   const url = "/dashboard/support-ticket";
  //   event.notification.close(); // Close the notification

  //   // Redirect to the URL
  //   event.waitUntil(clients.openWindow(url));
  // });
});
