import json
import base64
import re

# Load the original JSON payload captured from the browser
payload = loadBody("json")

# Try to fetch the certificate to encrypt the challenge
try:
    certUrl = licUrl.replace("fpsRequest", "widevineCert")
    cert_bytes = await corsFetch(certUrl, "GET", licHeaders, b"", "blob")
    challenge_b64 = getChallenge('b64', cert_bytes)
except Exception as e:
    # Fallback to no certificate if fetch fails
    challenge_b64 = getChallenge('b64')

# Replace the original challenge with the one from our CDM
if "streaming-request" in payload and "streaming-keys" in payload["streaming-request"]:
    payload["streaming-request"]["streaming-keys"][0]["challenge"] = challenge_b64

# Perform the license request
response_bytes = await corsFetch(licUrl, "POST", licHeaders, payload, "blob")

# Parse response to extract license
def findLicense(res_bytes):
    try:
        decodedResponse = res_bytes.decode('utf-8')
    except:
        return res_bytes

    # Search for base64 encoded license starting with CAIS
    match = re.search(r"(?<=(\"|\'|>))CAIS.*?(?=(\"|\'|<))", decodedResponse)
    if match:
        return base64.b64decode(match.group())
    
    match = re.search(r"^CAIS.*?=$", decodedResponse)
    if match:
        return base64.b64decode(match.group())

    return res_bytes

licence = findLicense(response_bytes)
