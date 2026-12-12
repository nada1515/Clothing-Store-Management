// Firebase Configuration for THREAD Boutique Storefront
// Follow these simple steps to connect your Firebase Firestore:
// 1. Go to Firebase Console: https://console.firebase.google.com/
// 2. Create a free project (e.g. "thread-store")
// 3. Go to Project Settings -> General -> "Your apps" -> Add Web app (</>)
// 4. Copy the firebaseConfig values and replace the placeholders below:

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Automatic Firestore initialization
window.threadDb = null;
(function () {
  try {
    if (typeof firebase !== 'undefined' && firebaseConfig.projectId && !firebaseConfig.projectId.includes("YOUR_PROJECT_ID")) {
      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
      window.threadDb = firebase.firestore();
      console.log('[Firebase] Connected to Firestore project:', firebaseConfig.projectId);
    } else {
      console.info('[Firebase] Using local/committed wallpaper fallback (Firebase config has placeholders).');
    }
  } catch (err) {
    console.warn('[Firebase] Initialization error:', err);
  }
})();

