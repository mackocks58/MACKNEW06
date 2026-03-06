const admin = require("firebase-admin");

const serviceAccount = require("./serviceAccount.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: "https://backend-system-2bde1-default-rtdb.firebaseio.com"
});

const db = admin.database();
const auth = admin.auth();

module.exports = {db, auth};