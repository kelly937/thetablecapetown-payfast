const crypto = require("crypto");
const querystring = require("querystring");

exports.handler = async (event) => {
  const passphrase = "MY_SECRET_2026";

  const data = querystring.parse(event.body);

  // --- Build signature string ---
  let pfData = { ...data };
  const receivedSignature = pfData.signature;
  delete pfData.signature;

  let pfString = Object.keys(pfData)
    .filter(key => pfData[key] !== "")
    .map(key => `${key}=${encodeURIComponent(pfData[key])}`)
    .join("&");

  if (passphrase) {
    pfString += `&passphrase=${encodeURIComponent(passphrase)}`;
  }

  const generatedSignature = crypto
    .createHash("md5")
    .update(pfString)
    .digest("hex");

  if (generatedSignature !== receivedSignature) {
    console.log("❌ Invalid signature");
    return { statusCode: 400 };
  }

  // --- Validate with PayFast ---
  const fetch = (...args) => import("node-fetch").then(({default: fetch}) => fetch(...args));

  const response = await fetch("https://www.payfast.co.za/eng/query/validate", {
    method: "POST",
    body: pfString,
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
  });

  const result = await response.text();

  if (result !== "VALID") {
    console.log("❌ PayFast validation failed");
    return { statusCode: 400 };
  }

  // --- Payment check ---
  if (data.payment_status === "COMPLETE") {
    console.log("✅ Payment successful:", data.m_payment_id);

    // TODO:
    // - save to database
    // - send email
    // - log to Google Sheets
  }

  return {
    statusCode: 200,
    body: "OK",
  };
};