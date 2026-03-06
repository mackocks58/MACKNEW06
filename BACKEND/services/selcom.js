const { apigwCLient } = require("selcom-apigw-client");

// Selcom credentials - set via environment variables
// Contact support@selcom.net or info@selcom.net for API keys
const SELCOM_BASE_URL = process.env.SELCOM_BASE_URL || "https://api.selcommobile.com";
const SELCOM_API_KEY = process.env.SELCOM_API_KEY || "";
const SELCOM_API_SECRET = process.env.SELCOM_API_SECRET || "";
const SELCOM_VENDOR = process.env.SELCOM_VENDOR || "";
const SELCOM_PIN = process.env.SELCOM_PIN || "";

let client = null;

function getClient() {
    if (!client) {
        if (!SELCOM_API_KEY || !SELCOM_API_SECRET) {
            throw new Error("Selcom API credentials not configured. Set SELCOM_API_KEY and SELCOM_API_SECRET.");
        }
        client = new apigwCLient(SELCOM_BASE_URL, SELCOM_API_KEY, SELCOM_API_SECRET);
    }
    return client;
}

// Utility codes for Wallet Cashin (Tanzania)
const WALLET_CODES = {
    VMCASHIN: "Vodacom M-Pesa",
    AMCASHIN: "Airtel Money",
    TPCASHIN: "Tigo Pesa",
    CASHIN: "Auto-detect wallet"
};

/**
 * Wallet Cashin - Send money to a mobile wallet
 * @param {Object} params
 * @param {string} params.transid - Unique transaction ID
 * @param {string} params.utilitycode - VMCASHIN, AMCASHIN, CASHIN, etc.
 * @param {string} params.utilityref - Mobile number (e.g. 255755123456)
 * @param {number} params.amount - Amount in TZS
 * @param {string} [params.msisdn] - End-user mobile number
 */
async function walletCashin({ transid, utilitycode, utilityref, amount, msisdn }) {
    const data = {
        transid,
        utilitycode: utilitycode || "CASHIN",
        utilityref,
        amount: String(Math.round(amount)),
        vendor: SELCOM_VENDOR,
        pin: SELCOM_PIN
    };
    if (msisdn) data.msisdn = msisdn;

    const res = await getClient().postFunc("/v1/walletcashin/process", data);
    return res;
}

/**
 * Query Wallet Cashin transaction status
 */
async function walletCashinQuery(transid) {
    return getClient().getFunc("/v1/walletcashin/query", { transid });
}

/**
 * Wallet Name Lookup - Verify recipient before cashin
 */
async function walletNameLookup(utilitycode, utilityref, transid) {
    return getClient().getFunc("/v1/walletcashin/namelookup", {
        utilitycode: utilitycode || "CASHIN",
        utilityref,
        transid
    });
}

/**
 * Push USSD - Trigger mobile money payment request on customer's phone
 * Customer receives USSD prompt to enter PIN; completion is notified via C2B webhook
 */
async function walletPushUssd({ transid, utilityref, amount, msisdn }) {
    const data = {
        transid,
        utilityref,
        amount: String(Math.round(amount)),
        vendor: SELCOM_VENDOR,
        msisdn
    };
    return getClient().postFunc("/v1/wallet/pushussd", data);
}

/**
 * Utility Payment - Pay bills (LUKU electricity, etc.)
 */
async function utilityPayment({ transid, utilitycode, utilityref, amount, msisdn }) {
    const data = {
        transid,
        utilitycode,
        utilityref,
        amount: String(Math.round(amount)),
        vendor: SELCOM_VENDOR,
        pin: SELCOM_PIN
    };
    if (msisdn) data.msisdn = msisdn;

    return getClient().postFunc("/v1/utilitypayment/process", data);
}

module.exports = {
    getClient,
    walletCashin,
    walletCashinQuery,
    walletNameLookup,
    walletPushUssd,
    utilityPayment,
    WALLET_CODES,
    isConfigured: !!(SELCOM_API_KEY && SELCOM_API_SECRET)
};
