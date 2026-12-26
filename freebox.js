import { getStoredKeys } from './utils.js';

const appInfo = {
    app_id: "debrid_link.dl",
    app_name : "DebridLink Download",
    app_version: "1.0",
    device_name: "Babal's Firefox"
}

const FREEBOX_API_BASE = "/api/v15"

export async function sendToFreebox(link) {
    const { freeboxUrl, freeboxPort } = await getStoredKeys(['freeboxUrl','freeboxPort']);
    const api_path = `${freeboxUrl}:${freeboxPort}${FREEBOX_API_BASE}`;
    console.log("requesting to :", api_path);

    const session_token = await getFreeboxSessionToken(api_path);
    // console.log("session_token", session_token);

    const res = await fetch(`${api_path}/downloads/add`, {
        method: "POST",
        credentials: "omit",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "X-Fbx-App-Auth": session_token
        },
        body: `download_url=${link}`
    });
    console.log("down post", res);

    const data = await res.json();
    if (!data.success) {
        throw new Error("Erreur Freebox: " + JSON.stringify(data.msg));
    }
}

async function getFreeboxSessionToken(api_url) {
    const challenge = await getFreeboxChallenge(api_url);
    console.log("challenge", challenge);
    const {freeboxToken} = await getStoredKeys(['freeboxToken']);
    console.log("token", freeboxToken);
    const password = await sha1Hmac(challenge, freeboxToken);
    // console.log("password", password);

    const res = await fetch(`${api_url}/login/session/`, {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            app_id: appInfo.app_id,
            password: password
        })
    });

    const data = await res.json();
    console.log("return : ", data);
    if (!data.success) throw new Error("Échec de l'authentification Freebox");
    return data.result.session_token;
}

async function getFreeboxChallenge(api_url) {
  const res = await fetch(`${api_url}/login/`, {
        credentials: "omit"
  });
  console.log("challenge req", res);
  const data = await res.json();
  if (!data.success) throw new Error("Erreur de challenge Freebox");
  console.log("challenge resp", data.result);
  return data.result.challenge;
}

async function sha1Hmac(message, key) {
  const enc = new TextEncoder();
  const keyData = enc.encode(key);
  const msgData = enc.encode(message);

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign("HMAC", cryptoKey, msgData);
  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function getFreeboxAppToken(url, port) {
    const res = await fetch(`${url}:${port}${FREEBOX_API_BASE}/login/authorize/`, {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(appInfo)
    });

    const data = await res.json();
    return {value: data.result.app_token, id: data.result.track_id};
}