import CryptoJS from "crypto-js";
import { createServerFn } from "@tanstack/react-start";

const PAYU_ENDPOINT = "https://secure.payu.in/_payment";

export interface PayUParams {
  amount: string;
  productinfo: string;
  firstname: string;
  email: string;
  phone: string;
}

export const generateTxnId = () => `txn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

/**
 * Server function: generates the PayU hash and returns the merchant key + hash.
 * The salt never leaves the server. Hash format:
 *   sha512(key|txnid|amount|productinfo|firstname|email|||||||||||salt)
 */
export const getPayUSignature = createServerFn({ method: "POST" })
  .inputValidator((input: { txnid: string; params: PayUParams }) => input)
  .handler(async ({ data }) => {
    const key = process.env.PAYU_MERCHANT_KEY;
    const salt = process.env.PAYU_MERCHANT_SALT;
    if (!key || !salt) {
      throw new Error("PayU credentials are not configured on the server.");
    }
    const { txnid, params } = data;
    const hashString = `${key}|${txnid}|${params.amount}|${params.productinfo}|${params.firstname}|${params.email}|||||||||||${salt}`;
    const hash = CryptoJS.SHA512(hashString).toString();
    return { key, hash };
  });

export const submitPayUForm = (
  key: string,
  hash: string,
  txnid: string,
  params: PayUParams,
) => {
  const origin = window.location.origin;
  const fields: Record<string, string> = {
    key,
    txnid,
    amount: params.amount,
    productinfo: params.productinfo,
    firstname: params.firstname,
    email: params.email,
    phone: params.phone,
    surl: `${origin}/payment-success`,
    furl: `${origin}/payment-failure`,
    hash,
  };

  const form = document.createElement("form");
  form.method = "POST";
  form.action = PAYU_ENDPOINT;
  form.style.display = "none";
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
};
